import { loadCategoryBank, pickModuleExamQuestions } from './exercises.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class ModuleExamModal {
  constructor({ modal, titleEl, bodyEl, closeBtn, curriculum, state, onOpenTopic }) {
    this.modal = modal;
    this.titleEl = titleEl;
    this.bodyEl = bodyEl;
    this.closeBtn = closeBtn;
    this.curriculum = curriculum;
    this.state = state;
    this.onOpenTopic = onOpenTopic;

    this.cat = null;
    this.poolSize = 0;
    this.questions = [];
    this.current = 0;
    this.answers = []; // { q, chosenIdx, correct }

    this.closeBtn.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });
  }

  async open(categoryId) {
    const cat = this.curriculum.categories.find((c) => c.id === categoryId);
    if (!cat) return;
    this.cat = cat;
    this.titleEl.textContent = `${cat.title} · Module Test`;
    this.modal.hidden = false;
    this.bodyEl.innerHTML = '<p class="muted-small">Loading question pool…</p>';

    try {
      const bank = await loadCategoryBank(categoryId);
      const catTopicIds = this.curriculum.topics
        .filter((t) => t.categoryId === categoryId)
        .map((t) => t.id);
      this.poolSize = bank.totalPool || 0;
      this.questions = pickModuleExamQuestions(bank, catTopicIds, this.state, 10);
      this.current = 0;
      this.answers = [];
      this.renderQuestion();
    } catch (err) {
      this.bodyEl.innerHTML = `<p class="muted-small">Could not load module test (${esc(err.message)}).</p>`;
    }
  }

  close() {
    this.modal.hidden = true;
  }

  renderQuestion() {
    if (this.current >= this.questions.length) {
      this.renderResults();
      return;
    }

    const q = this.questions[this.current];
    const total = this.questions.length;
    const pct = Math.round(((this.current + 1) / total) * 100);
    const prev = this.state.data.moduleTests?.[this.cat.id];

    this.bodyEl.innerHTML = `
      <div class="exam-meta-row">
        <span class="cat-pill" style="background:${this.cat.color}">${esc(this.cat.swedishTitle)}</span>
        <span class="muted-small">Question ${this.current + 1} of ${total} · Pool: ${this.poolSize} questions</span>
      </div>
      <div class="exam-progress-track" aria-hidden="true">
        <div class="exam-progress-fill" style="width:${pct}%;background:${this.cat.color}"></div>
      </div>
      <div class="exercise-card exam-card">
        <p class="exercise-prompt exam-prompt">${esc(q.prompt)}</p>
        <div class="mcq-options">
          ${q.options
            .map((opt, oi) => `<button type="button" class="mcq-opt" data-exam-opt="${oi}">${esc(opt)}</button>`)
            .join('')}
        </div>
        <div class="exercise-feedback" id="exam-fb" hidden></div>
      </div>
      <div class="exam-footer-row">
        <span class="muted-small">${prev ? `Best: ${prev.bestScore}/${prev.total}${prev.passed ? ' ✓' : ''}` : 'Pass threshold: 8 / 10 · No timer'}</span>
        <button type="button" class="btn btn-primary" id="exam-next-btn" hidden>
          ${this.current + 1 === total ? 'See results' : 'Next question →'}
        </button>
      </div>
    `;

    let answered = false;
    this.bodyEl.querySelectorAll('[data-exam-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (answered) return;
        answered = true;
        const chosenIdx = Number(btn.dataset.examOpt);
        const correct = chosenIdx === q.answerIndex;
        this.answers.push({ q, chosenIdx, correct });

        if (q.topicId && q.topicId !== this.cat.id) {
          this.state.recordPractice(q.topicId, q.id, correct);
        }

        this.bodyEl.querySelectorAll('[data-exam-opt]').forEach((o, i) => {
          o.disabled = true;
          if (i === q.answerIndex) o.classList.add('is-correct');
          else if (i === chosenIdx && !correct) o.classList.add('is-wrong');
        });

        const fb = this.bodyEl.querySelector('#exam-fb');
        fb.hidden = false;
        fb.className = `exercise-feedback ${correct ? 'ok' : 'err'}`;
        fb.textContent = `${correct ? 'Correct! ' : 'Not quite — '}${q.explanation}`;

        this.bodyEl.querySelector('#exam-next-btn').hidden = false;
      });
    });

    this.bodyEl.querySelector('#exam-next-btn').addEventListener('click', () => {
      this.current += 1;
      this.renderQuestion();
    });
  }

  renderResults() {
    const score = this.answers.filter((a) => a.correct).length;
    const total = this.questions.length;
    const passed = score >= 8;
    const missed = this.answers.filter((a) => !a.correct);

    this.state.recordModuleTest(this.cat.id, score, total);

    const topicMap = new Map(this.curriculum.topics.map((t) => [t.id, t]));

    this.bodyEl.innerHTML = `
      <div class="exam-result-banner ${passed ? 'is-pass' : 'is-retry'}">
        <div class="exam-score">${score} / ${total}</div>
        <div>
          <strong>${passed ? 'Module test passed! ✓' : 'Good practice — keep going!'}</strong>
          <p class="muted-small" style="margin:2px 0 0">
            Drawn randomly from ${this.poolSize} questions in ${esc(this.cat.title)}.
            ${passed ? 'Result saved and synced to your account.' : 'Score 8/10 or higher to earn the passed badge.'}
          </p>
        </div>
      </div>

      ${
        missed.length > 0
          ? `<div class="exam-review-list">
               <h4 style="margin:14px 0 8px">Review missed questions (${missed.length})</h4>
               ${missed
                 .map((m) => {
                   const topic = topicMap.get(m.q.topicId);
                   return `
                     <div class="mistake-card">
                       <p style="margin:0 0 6px;font-weight:600;font-size:13px">${esc(m.q.prompt)}</p>
                       <div class="mistake-pair">
                         <div class="mistake-wrong">✗ ${esc(m.q.options[m.chosenIdx])}</div>
                         <div class="mistake-right">✓ ${esc(m.q.options[m.q.answerIndex])}</div>
                       </div>
                       <p class="muted-small" style="margin:0">${esc(m.q.explanation)}</p>
                       ${topic ? `<button type="button" class="text-link-btn" data-open-missed="${topic.id}" style="margin-top:6px;padding-left:0">Open ${esc(topic.title)} →</button>` : ''}
                     </div>
                   `;
                 })
                 .join('')}
             </div>`
          : `<p style="margin:14px 0;font-size:14px">Perfect score — zero missed questions!</p>`
      }

      <div class="btn-row" style="margin-top:16px">
        <button type="button" class="btn btn-primary" id="exam-retake-btn">Retake (10 new questions)</button>
        <button type="button" class="btn btn-soft" id="exam-done-btn">Back to map</button>
      </div>
    `;

    this.bodyEl.querySelectorAll('[data-open-missed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.close();
        this.onOpenTopic(btn.dataset.openMissed);
      });
    });

    this.bodyEl.querySelector('#exam-retake-btn').addEventListener('click', () => this.open(this.cat.id));
    this.bodyEl.querySelector('#exam-done-btn').addEventListener('click', () => this.close());
  }
}
