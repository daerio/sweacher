import { getDueTopics, scheduleNextReview } from './srs.js';
import { loadCategoryBank, pickTopicQuestions } from './exercises.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class ReviewModal {
  constructor({ modal, bodyEl, closeBtn, curriculum, state, onOpenTopic }) {
    this.modal = modal;
    this.bodyEl = bodyEl;
    this.closeBtn = closeBtn;
    this.curriculum = curriculum;
    this.state = state;
    this.onOpenTopic = onOpenTopic;
    this.queue = [];
    this.current = 0;

    this.closeBtn.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });
  }

  open() {
    this.queue = getDueTopics(this.curriculum, this.state);
    this.current = 0;
    this.modal.hidden = false;
    this.render();
  }

  close() {
    this.modal.hidden = true;
  }

  async render() {
    if (this.queue.length === 0) {
      this.bodyEl.innerHTML = `
        <p style="margin-top:0">You have no overdue or tricky topics right now. Enjoy the calm!</p>
        <p class="muted-small">Topics appear here when you miss a practice question or when a mastered topic reaches its gentle spaced-repetition interval.</p>
        <div class="btn-row">
          <button type="button" class="btn btn-primary" id="review-done-btn">Back to map</button>
        </div>
      `;
      this.bodyEl.querySelector('#review-done-btn').addEventListener('click', () => this.close());
      return;
    }

    if (this.current >= this.queue.length) {
      this.bodyEl.innerHTML = `
        <p style="margin-top:0"><strong>Session complete.</strong> You calmly reviewed ${this.queue.length} ${this.queue.length === 1 ? 'topic' : 'topics'}.</p>
        <div class="btn-row">
          <button type="button" class="btn btn-primary" id="review-finish-btn">Back to map</button>
        </div>
      `;
      this.bodyEl.querySelector('#review-finish-btn').addEventListener('click', () => this.close());
      return;
    }

    const topic = this.queue[this.current];
    const cat = this.curriculum.categories.find((c) => c.id === topic.categoryId);
    let ex = null;
    try {
      const bank = await loadCategoryBank(topic.categoryId);
      const picked = pickTopicQuestions(bank.topics?.[topic.id] || [], this.state.getTopic(topic.id), 1);
      ex = picked[0] || null;
    } catch {
      ex = topic.practice.find((p) => p.type === 'mcq') || null;
    }

    this.bodyEl.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
        <span class="cat-pill" style="background:${cat?.color || 'var(--accent)'}">${esc(cat?.title || '')}</span>
        <span class="muted-small">${this.current + 1} of ${this.queue.length}</span>
      </div>
      <h3 style="margin:6px 0 4px">${esc(topic.title)}</h3>
      <p class="muted-small" style="margin-bottom:12px">${esc(topic.shortSummary)}</p>
      ${
        ex && ex.type === 'mcq'
          ? `<div class="exercise-card">
               <p class="exercise-prompt">${esc(ex.prompt)}</p>
               <div class="mcq-options">
                 ${ex.options.map((opt, oi) => `<button type="button" class="mcq-opt" data-opt="${oi}">${esc(opt)}</button>`).join('')}
               </div>
               <div class="exercise-feedback" id="rev-fb" hidden></div>
             </div>`
          : `<div class="exercise-card">
               <p class="exercise-prompt">${esc(ex?.prompt || topic.tagline)}</p>
               <p class="muted-small">Answer mentally, then tap a confidence rating below.</p>
             </div>`
      }
      <div class="review-rate-row">
        <button type="button" class="btn btn-danger-soft" data-rate="tricky">Still tricky (1d)</button>
        <button type="button" class="btn btn-soft" data-rate="good">Got it</button>
        <button type="button" class="btn btn-primary" data-rate="easy">Easy</button>
        <button type="button" class="text-link-btn" id="rev-open-topic" style="margin-left:auto">Open full guide</button>
      </div>
    `;

    this.bodyEl.querySelectorAll('.mcq-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        const oi = Number(btn.dataset.opt);
        const ok = oi === ex.answerIndex;
        this.bodyEl.querySelectorAll('.mcq-opt').forEach((o, i) => {
          o.classList.remove('is-correct', 'is-wrong');
          if (i === ex.answerIndex) o.classList.add('is-correct');
          else if (i === oi && !ok) o.classList.add('is-wrong');
        });
        const fb = this.bodyEl.querySelector('#rev-fb');
        fb.hidden = false;
        fb.className = `exercise-feedback ${ok ? 'ok' : 'err'}`;
        fb.textContent = `${ok ? 'Nice! ' : 'Good catch — '}${ex.explanation}`;
      });
    });

    this.bodyEl.querySelectorAll('[data-rate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prog = this.state.getTopic(topic.id);
        const nextSrs = scheduleNextReview(prog.srs, btn.dataset.rate);
        this.state.updateSrs(topic.id, nextSrs);
        this.current += 1;
        this.render();
      });
    });

    this.bodyEl.querySelector('#rev-open-topic').addEventListener('click', () => {
      this.close();
      this.onOpenTopic(topic.id);
    });
  }
}
