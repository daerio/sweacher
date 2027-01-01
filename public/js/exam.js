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
    this.card = modal.querySelector('#exam-card') || modal.querySelector('.modal-card');
    this.header = this.card?.querySelector('.modal-header') || null;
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

    // Floating draggable & resizable state (desktop)
    this.position = null; // { x, y }
    this.size = null; // { w, h }
    this.initialHeight = 480;
    this.resizeState = null;
    this.dragState = null;
    this.suppressBackdropClose = false;

    this.closeBtn.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal && !this.suppressBackdropClose) this.close();
    });

    if (this.card) {
      this.card.querySelectorAll('.resize-handle').forEach((handle) => {
        handle.addEventListener('pointerdown', (e) => this.startResize(e, handle.dataset.resize));
      });
    }
    if (this.header) {
      this.header.addEventListener('pointerdown', (e) => this.startDrag(e));
      this.header.addEventListener('dblclick', () => this.resetLayout());
    }
    window.addEventListener('pointermove', (e) => {
      if (this.resizeState) this.handleResizeMove(e);
      else if (this.dragState) this.handleDragMove(e);
    });
    window.addEventListener('pointerup', () => {
      this.endResize();
      this.endDrag();
    });
    window.addEventListener('pointercancel', () => {
      this.endResize();
      this.endDrag();
    });
    window.addEventListener('resize', () => {
      if (!this.modal.hidden) this.applyLayout();
    });
  }

  isMobile() {
    return window.innerWidth <= 640;
  }

  updateFontScale() {
    if (!this.card) return;
    if (this.isMobile() || !this.size) {
      this.card.style.setProperty('--dfs', '1');
      return;
    }
    const wRatio = this.size.w / 560;
    const hRatio = this.size.h / Math.max(360, this.initialHeight || 480);
    const rawScale = 1 + (wRatio - 1) * 0.72 + (hRatio - 1) * 0.28;
    const dfs = Math.max(0.88, Math.min(1.75, Math.round(rawScale * 100) / 100));
    this.card.style.setProperty('--dfs', String(dfs));
  }

  applyLayout() {
    if (!this.card) return;
    if (this.isMobile()) {
      this.card.classList.remove('is-positioned');
      this.card.style.left = '';
      this.card.style.top = '';
      this.card.style.width = '';
      this.card.style.height = '';
      this.card.style.setProperty('--dfs', '1');
      return;
    }
    if (this.size || this.position) {
      this.card.classList.add('is-positioned');
      if (this.size) {
        const maxW = Math.max(400, window.innerWidth - 16);
        const maxH = Math.max(320, window.innerHeight - 16);
        this.size = {
          w: Math.round(Math.max(400, Math.min(maxW, this.size.w))),
          h: Math.round(Math.max(320, Math.min(maxH, this.size.h))),
        };
        this.card.style.width = `${this.size.w}px`;
        this.card.style.height = `${this.size.h}px`;
      }
      if (this.position) {
        const rect = this.card.getBoundingClientRect();
        const w = this.size?.w || rect.width || 560;
        const minLeft = 100 - w;
        const maxLeft = window.innerWidth - 100;
        const minTop = 8;
        const maxTop = Math.max(minTop, window.innerHeight - 64);
        this.position = {
          x: Math.round(Math.max(minLeft, Math.min(maxLeft, this.position.x))),
          y: Math.round(Math.max(minTop, Math.min(maxTop, this.position.y))),
        };
        this.card.style.left = `${this.position.x}px`;
        this.card.style.top = `${this.position.y}px`;
      }
      this.updateFontScale();
    } else {
      this.card.classList.remove('is-positioned');
      this.card.style.left = '';
      this.card.style.top = '';
      this.card.style.width = '';
      this.card.style.height = '';
      this.card.style.setProperty('--dfs', '1');
    }
  }

  resetLayout() {
    if (this.isMobile() || !this.card) return;
    this.size = null;
    this.position = null;
    this.applyLayout();
  }

  pinCurrentRect() {
    const rect = this.card.getBoundingClientRect();
    const snapped = {
      left: Math.round(rect.left),
      top: Math.round(rect.top),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    };
    this.card.classList.add('is-positioned');
    this.card.style.left = `${snapped.left}px`;
    this.card.style.top = `${snapped.top}px`;
    this.card.style.width = `${snapped.width}px`;
    this.card.style.height = `${snapped.height}px`;
    return snapped;
  }

  startResize(e, dir) {
    if (this.isMobile() || e.button !== 0 || !dir || !this.card) return;
    const rect = this.pinCurrentRect();
    if (!this.size) this.initialHeight = Math.max(360, rect.height);
    this.resizeState = {
      dir,
      startX: e.clientX,
      startY: e.clientY,
      ...rect,
    };
    this.card.classList.add('is-resizing');
    e.preventDefault();
    e.stopPropagation();
  }

  handleResizeMove(e) {
    if (!this.resizeState || !this.card) return;
    const s = this.resizeState;
    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;
    const minW = 400;
    const minH = 320;
    const maxW = Math.max(minW, window.innerWidth - 16);
    const maxH = Math.max(minH, window.innerHeight - 16);

    let left = s.left;
    let top = s.top;
    let width = s.width;
    let height = s.height;

    if (s.dir.includes('e')) {
      width = Math.max(minW, Math.min(maxW, s.width + dx));
      width = Math.min(width, window.innerWidth - 8 - left);
    }
    if (s.dir.includes('w')) {
      const rightEdge = s.left + s.width;
      const nextW = Math.max(minW, Math.min(maxW, s.width - dx));
      left = Math.max(8, rightEdge - nextW);
      width = rightEdge - left;
    }
    if (s.dir.includes('s')) {
      height = Math.max(minH, Math.min(maxH, s.height + dy));
      height = Math.min(height, window.innerHeight - 8 - top);
    }
    if (s.dir.includes('n')) {
      const bottomEdge = s.top + s.height;
      const nextH = Math.max(minH, Math.min(maxH, s.height - dy));
      top = Math.max(8, bottomEdge - nextH);
      height = bottomEdge - top;
    }

    width = Math.round(width);
    height = Math.round(height);
    left = Math.round(left);
    top = Math.round(top);

    this.size = { w: width, h: height };
    this.position = { x: left, y: top };
    this.card.style.width = `${width}px`;
    this.card.style.height = `${height}px`;
    this.card.style.left = `${left}px`;
    this.card.style.top = `${top}px`;
    this.updateFontScale();
  }

  endResize() {
    if (!this.resizeState) return;
    this.resizeState = null;
    this.card?.classList.remove('is-resizing');
    this.suppressBackdropClose = true;
    setTimeout(() => {
      this.suppressBackdropClose = false;
    }, 0);
  }

  startDrag(e) {
    if (this.isMobile() || e.button !== 0 || !this.card) return;
    if (e.target.closest('button, a, input, select, textarea, label, .resize-handle')) return;
    const rect = this.pinCurrentRect();
    this.dragState = {
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width,
    };
    this.card.classList.add('is-dragging');
    e.preventDefault();
  }

  handleDragMove(e) {
    if (!this.dragState || !this.card) return;
    const dx = e.clientX - this.dragState.startX;
    const dy = e.clientY - this.dragState.startY;
    const minLeft = 100 - this.dragState.width;
    const maxLeft = window.innerWidth - 100;
    const minTop = 8;
    const maxTop = Math.max(minTop, window.innerHeight - 64);
    const x = Math.round(Math.max(minLeft, Math.min(maxLeft, this.dragState.originX + dx)));
    const y = Math.round(Math.max(minTop, Math.min(maxTop, this.dragState.originY + dy)));
    this.position = { x, y };
    this.card.style.left = `${x}px`;
    this.card.style.top = `${y}px`;
  }

  endDrag() {
    if (!this.dragState) return;
    this.dragState = null;
    this.card?.classList.remove('is-dragging');
    this.suppressBackdropClose = true;
    setTimeout(() => {
      this.suppressBackdropClose = false;
    }, 0);
  }

  async open(categoryId) {
    const cat = this.curriculum.categories.find((c) => c.id === categoryId);
    if (!cat) return;
    this.cat = cat;
    this.titleEl.textContent = `${cat.title} · Module Test`;
    this.modal.hidden = false;
    this.applyLayout();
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
      if (!this.size && this.card) {
        requestAnimationFrame(() => {
          const rect = this.card.getBoundingClientRect();
          if (rect.height > 200) this.initialHeight = Math.round(rect.height);
        });
      }
    } catch (err) {
      this.bodyEl.innerHTML = `<p class="muted-small">Could not load module test (${esc(err.message)}).</p>`;
    }
  }

  close() {
    this.endResize();
    this.endDrag();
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
                       <p class="exam-missed-prompt">${esc(m.q.prompt)}</p>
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
          : `<p class="exam-perfect-msg">Perfect score — zero missed questions!</p>`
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
