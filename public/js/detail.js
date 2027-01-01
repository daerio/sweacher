import { formatNextReview } from './srs.js';
import { loadCategoryBank, pickTopicQuestions } from './exercises.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function highlightText(sentence, highlight) {
  if (!highlight) return esc(sentence);
  const parts = highlight.split('...').map((s) => s.trim()).filter(Boolean);
  let html = esc(sentence);
  for (const part of parts) {
    const safePart = esc(part);
    const idx = html.toLowerCase().indexOf(safePart.toLowerCase());
    if (idx !== -1) {
      html =
        html.slice(0, idx) +
        `<mark>${html.slice(idx, idx + safePart.length)}</mark>` +
        html.slice(idx + safePart.length);
    }
  }
  return html;
}

function speakSwedish(text) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'sv-SE';
  utter.rate = 0.92;
  window.speechSynthesis.speak(utter);
}

export class DetailDrawer {
  constructor({ drawer, backdrop, contentEl, curriculum, state, glossary = null, onNavigateTopic, onClose }) {
    this.drawer = drawer;
    this.backdrop = backdrop;
    this.contentEl = contentEl;
    this.qdictWrap = drawer.querySelector('#qdict-wrap');
    this.qdictOpen = false;
    this.curriculum = curriculum;
    this.state = state;
    this.glossary = glossary;
    this.onNavigateTopic = onNavigateTopic;
    this.onClose = onClose;
    this.currentTopicId = null;
    this.openSections = new Set(); // Progressive disclosure: all collapsed by default
    this.speechSupported = 'speechSynthesis' in window;
    this.practiceSet = [];
    this.practiceSetTopicId = null;
    this.practiceLoading = false;

    // Floating draggable & resizable panel state (desktop)
    this.position = null; // { x, y }
    this.size = null; // { w, h }
    this.dragState = null;
    this.resizeState = null;

    this.backdrop.addEventListener('click', () => this.close());
    this.drawer.querySelectorAll('.resize-handle').forEach((handle) => {
      handle.addEventListener('pointerdown', (e) => this.startResize(e, handle.dataset.resize));
    });
    window.addEventListener('resize', () => this.handleResize());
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
  }

  g(text) {
    return this.glossary ? this.glossary.annotateHtml(text) : esc(text);
  }

  isMobile() {
    return window.innerWidth <= 640;
  }

  getDefaultHeight() {
    return Math.round(Math.min(window.innerHeight * 0.82, 760));
  }

  updateFontScale() {
    if (this.isMobile()) {
      this.drawer.style.setProperty('--dfs', '1');
      return;
    }
    const baseW = 620;
    const baseH = Math.max(420, this.getDefaultHeight());
    const w = this.size?.w || Math.min(baseW, window.innerWidth - 32);
    const h = this.size?.h || baseH;
    const wRatio = w / baseW;
    const hRatio = h / baseH;
    const rawScale = 1 + (wRatio - 1) * 0.72 + (hRatio - 1) * 0.28;
    const dfs = Math.max(0.88, Math.min(1.75, Math.round(rawScale * 100) / 100));
    this.drawer.style.setProperty('--dfs', String(dfs));
  }

  clampPosition(x, y) {
    const rect = this.drawer.getBoundingClientRect();
    const w = rect.width || Math.min(620, window.innerWidth - 32);
    const minLeft = 100 - w;
    const maxLeft = window.innerWidth - 100;
    const minTop = 8;
    const maxTop = Math.max(minTop, window.innerHeight - 64);
    return {
      x: Math.round(Math.max(minLeft, Math.min(maxLeft, x))),
      y: Math.round(Math.max(minTop, Math.min(maxTop, y))),
    };
  }

  applyPosition() {
    if (this.isMobile()) {
      this.drawer.style.left = '';
      this.drawer.style.top = '';
      this.drawer.style.width = '';
      this.drawer.style.height = '';
      this.drawer.style.setProperty('--dfs', '1');
      this.backdrop.hidden = !this.currentTopicId;
      return;
    }
    this.backdrop.hidden = true;
    if (this.size) {
      const maxW = Math.max(420, window.innerWidth - 24);
      const maxH = Math.max(360, window.innerHeight - 24);
      this.size = {
        w: Math.round(Math.max(420, Math.min(maxW, this.size.w))),
        h: Math.round(Math.max(360, Math.min(maxH, this.size.h))),
      };
      this.drawer.style.width = `${this.size.w}px`;
      this.drawer.style.height = `${this.size.h}px`;
    } else {
      this.drawer.style.width = '';
      this.drawer.style.height = '';
    }
    this.updateFontScale();
    if (!this.position) {
      this.centerPanel(false);
      return;
    }
    this.position = this.clampPosition(this.position.x, this.position.y);
    this.drawer.style.left = `${this.position.x}px`;
    this.drawer.style.top = `${this.position.y}px`;
    this.updateQuickDictPlacement();
  }

  updateQuickDictPlacement() {
    if (!this.qdictWrap || this.qdictWrap.hidden || this.isMobile()) return;
    const rect = this.drawer.getBoundingClientRect();
    let side = 'left';
    if (rect.left >= 285) {
      side = 'left';
    } else if (window.innerWidth - rect.right >= 285) {
      side = 'right';
    } else {
      side = 'inside';
    }
    this.qdictWrap.dataset.side = side;
    this.qdictWrap.classList.toggle('is-open', this.qdictOpen);
    this.qdictWrap.classList.toggle('is-tab-inside', !this.qdictOpen && rect.left < 44);
  }

  renderQuickDict(topic) {
    if (!this.qdictWrap) return;
    const entries = Array.isArray(topic?.quickDictionary) ? topic.quickDictionary : [];
    if (!entries.length) {
      this.qdictWrap.hidden = true;
      this.qdictWrap.innerHTML = '';
      return;
    }
    this.qdictWrap.hidden = false;
    const bookSvg =
      '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 3.5h5a2 2 0 012 2v11a1.5 1.5 0 00-1.5-1.5H4a1 1 0 01-1-1v-9.5a1 1 0 011-1z"/><path d="M16 3.5h-5a2 2 0 00-2 2v11a1.5 1.5 0 011.5-1.5H16a1 1 0 001-1v-9.5a1 1 0 00-1-1z"/></svg>';
    const speakSvg =
      '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 8h3l4-3.5v11L7 12H4z" stroke-linejoin="round"/><path d="M14 7.5a3.5 3.5 0 010 5M16 5.5a6.5 6.5 0 010 9" stroke-linecap="round"/></svg>';

    this.qdictWrap.innerHTML = `
      <button type="button" class="qdict-tab" aria-expanded="${this.qdictOpen ? 'true' : 'false'}" title="Quick dictionary for this lesson"${this.qdictOpen ? ' hidden' : ''}>
        ${bookSvg}
        <span>Quick dictionary</span>
        <span class="qdict-count">${entries.length}</span>
      </button>
      <div class="qdict-panel"${this.qdictOpen ? '' : ' hidden'} role="region" aria-label="Quick dictionary for ${esc(topic.title)}">
        <div class="qdict-head">
          <div class="qdict-head-text">
            <strong>Quick dictionary</strong>
            <span class="qdict-sub">${esc(topic.title)}</span>
          </div>
          <button type="button" class="btn btn-icon qdict-close-btn" id="qdict-close-btn" aria-label="Collapse quick dictionary" title="Collapse">✕</button>
        </div>
        <div class="qdict-list">
          ${entries
            .map(
              (item, idx) => `
              <div class="qdict-item">
                <div class="qdict-item-top">
                  <span class="qdict-sv">${esc(item.sv)}</span>
                  ${
                    this.speechSupported
                      ? `<button type="button" class="qdict-speak-btn" data-qdict-speak="${idx}" title="Listen in Swedish" aria-label="Listen to ${esc(item.sv)}">${speakSvg}</button>`
                      : ''
                  }
                </div>
                <div class="qdict-en">${esc(item.en)}</div>
                ${item.note ? `<div class="qdict-note">${this.g(item.note)}</div>` : ''}
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    `;

    const tabBtn = this.qdictWrap.querySelector('.qdict-tab');
    if (tabBtn) {
      tabBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.qdictOpen = true;
        this.renderQuickDict(topic);
      });
    }
    const closeBtn = this.qdictWrap.querySelector('#qdict-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.qdictOpen = false;
        this.renderQuickDict(topic);
      });
    }
    this.qdictWrap.querySelectorAll('[data-qdict-speak]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const entry = entries[Number(btn.dataset.qdictSpeak)];
        if (entry) speakSwedish(entry.sv.split('→')[0].replace(/\(.*?\)/g, '').trim());
      });
    });

    this.updateQuickDictPlacement();
  }

  centerPanel(resetSize = false) {
    if (this.isMobile()) return;
    if (resetSize) {
      this.size = null;
      this.drawer.style.width = '';
      this.drawer.style.height = '';
      this.drawer.style.setProperty('--dfs', '1');
    }
    const rect = this.drawer.getBoundingClientRect();
    const w = rect.width || Math.min(620, window.innerWidth - 32);
    const h = rect.height || this.getDefaultHeight();
    const x = (window.innerWidth - w) / 2;
    const y = Math.max(16, (window.innerHeight - h) / 2);
    this.position = this.clampPosition(x, y);
    this.drawer.style.left = `${this.position.x}px`;
    this.drawer.style.top = `${this.position.y}px`;
    this.updateFontScale();
  }

  handleResize() {
    if (!this.currentTopicId) return;
    this.applyPosition();
  }

  startResize(e, dir) {
    if (this.isMobile() || e.button !== 0 || !dir) return;
    const rect = this.drawer.getBoundingClientRect();
    this.resizeState = {
      dir,
      startX: e.clientX,
      startY: e.clientY,
      left: Math.round(rect.left),
      top: Math.round(rect.top),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    };
    this.drawer.classList.add('is-resizing');
    this.glossary?.hide();
    e.preventDefault();
    e.stopPropagation();
  }

  handleResizeMove(e) {
    if (!this.resizeState) return;
    const s = this.resizeState;
    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;
    const minW = 420;
    const minH = 360;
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
    this.drawer.style.width = `${width}px`;
    this.drawer.style.height = `${height}px`;
    this.drawer.style.left = `${left}px`;
    this.drawer.style.top = `${top}px`;
    this.updateFontScale();
    this.updateQuickDictPlacement();
  }

  endResize() {
    if (!this.resizeState) return;
    this.resizeState = null;
    this.drawer.classList.remove('is-resizing');
  }

  startDrag(e) {
    if (this.isMobile() || e.button !== 0) return;
    if (e.target.closest('button, a, input, select, textarea, label, .gterm, .resize-handle')) return;
    const rect = this.drawer.getBoundingClientRect();
    this.dragState = {
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
    };
    this.drawer.classList.add('is-dragging');
    this.glossary?.hide();
    e.preventDefault();
  }

  handleDragMove(e) {
    if (!this.dragState) return;
    const dx = e.clientX - this.dragState.startX;
    const dy = e.clientY - this.dragState.startY;
    this.position = this.clampPosition(this.dragState.originX + dx, this.dragState.originY + dy);
    this.drawer.style.left = `${this.position.x}px`;
    this.drawer.style.top = `${this.position.y}px`;
    this.updateQuickDictPlacement();
  }

  endDrag() {
    if (!this.dragState) return;
    this.dragState = null;
    this.drawer.classList.remove('is-dragging');
  }

  open(topicId) {
    const isNew = topicId !== this.currentTopicId;
    this.currentTopicId = topicId;
    if (isNew) {
      this.openSections.clear(); // Always start collapsed on a new topic for low overwhelm
      this.practiceSet = [];
      this.practiceSetTopicId = null;
    }
    this.drawer.hidden = false;
    this.render();
    this.applyPosition();
  }

  close() {
    this.endResize();
    this.endDrag();
    this.glossary?.hide();
    this.currentTopicId = null;
    if (this.qdictWrap) this.qdictWrap.hidden = true;
    this.drawer.hidden = true;
    this.backdrop.hidden = true;
    this.onClose();
  }

  refreshIfOpen() {
    if (this.currentTopicId) this.render();
  }

  async loadPracticeSet(topic, forceNew = false) {
    if (!forceNew && this.practiceSetTopicId === topic.id && this.practiceSet.length > 0) return;
    this.practiceLoading = true;
    this.renderPracticeArea(topic);
    try {
      const bank = await loadCategoryBank(topic.categoryId);
      const all50 = bank.topics?.[topic.id] || [];
      const prog = this.state.getTopic(topic.id);
      this.practiceSet = pickTopicQuestions(all50, prog, 5);
      this.practiceSetTopicId = topic.id;
    } catch {
      this.practiceSet = [];
    } finally {
      this.practiceLoading = false;
      if (this.currentTopicId === topic.id) {
        this.renderPracticeArea(topic);
      }
    }
  }

  renderPracticeArea(topic) {
    const container = this.contentEl.querySelector(`#practice-area-${topic.id}`);
    if (!container) return;
    const prog = this.state.getTopic(topic.id);
    const solvedCount = prog.solvedIds?.length || 0;

    if (this.practiceLoading) {
      container.innerHTML = '<p class="muted-small" style="margin:10px 0">Loading 5 random questions from the 50-question bank…</p>';
      return;
    }

    if (!this.practiceSet.length) {
      container.innerHTML = '<p class="muted-small" style="margin:10px 0">Click "New 5 questions" to draw a random set.</p>';
      return;
    }

    container.innerHTML = `
      <div class="practice-bar">
        <span class="muted-small">Showing 5 random questions · <strong id="practice-solved-count">${solvedCount}</strong> / 50 solved</span>
        <button type="button" class="btn btn-soft btn-sm" id="new-practice-set-btn">New 5 questions</button>
      </div>
      ${this.practiceSet
        .map(
          (ex, i) => `
          <div class="exercise-card" data-ex-idx="${i}">
            <p class="exercise-prompt">${i + 1}. ${esc(ex.prompt)}</p>
            <div class="mcq-options">
              ${ex.options
                .map((opt, oi) => `<button type="button" class="mcq-opt" data-ex-idx="${i}" data-opt-idx="${oi}">${esc(opt)}</button>`)
                .join('')}
            </div>
            <div class="exercise-feedback" id="fb-${topic.id}-${i}" hidden></div>
          </div>
        `
        )
        .join('')}
    `;

    const newBtn = container.querySelector('#new-practice-set-btn');
    if (newBtn) {
      newBtn.addEventListener('click', () => this.loadPracticeSet(topic, true));
    }

    container.querySelectorAll('.mcq-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        const exIdx = Number(btn.dataset.exIdx);
        const optIdx = Number(btn.dataset.optIdx);
        const ex = this.practiceSet[exIdx];
        const card = btn.closest('.exercise-card');
        const fb = container.querySelector(`#fb-${topic.id}-${exIdx}`);
        const isCorrect = optIdx === ex.answerIndex;

        card.querySelectorAll('.mcq-opt').forEach((o, i) => {
          o.classList.remove('is-correct', 'is-wrong');
          if (i === ex.answerIndex) o.classList.add('is-correct');
          else if (i === optIdx && !isCorrect) o.classList.add('is-wrong');
        });
        fb.hidden = false;
        fb.className = `exercise-feedback ${isCorrect ? 'ok' : 'err'}`;
        fb.textContent = `${isCorrect ? 'Correct! ' : 'Not quite — '}${ex.explanation}`;
        this.state.recordPractice(topic.id, ex.id, isCorrect);
        const countEl = container.querySelector('#practice-solved-count');
        if (countEl) countEl.textContent = String(this.state.getTopic(topic.id).solvedIds.length);
      });
    });
  }

  render() {
    const idx = this.curriculum.topics.findIndex((t) => t.id === this.currentTopicId);
    if (idx === -1) return;
    const topic = this.curriculum.topics[idx];
    const cat = this.curriculum.categories.find((c) => c.id === topic.categoryId);
    const prog = this.state.getTopic(topic.id);
    const prevTopic = this.curriculum.topics[idx - 1] || null;
    const nextTopic = this.curriculum.topics[idx + 1] || null;
    const allCriteriaChecked =
      topic.masteryCriteria.length > 0 && prog.checkedCriteria.length >= topic.masteryCriteria.length;

    const allSectionKeys = ['explain', 'rules', 'examples', 'mistakes', 'connections', 'practice', 'mastery'];
    const allOpen = allSectionKeys.every((k) => this.openSections.has(k));

    const sec = (key, title, countText, bodyHtml) => {
      const open = this.openSections.has(key);
      return `
        <div class="acc-section${open ? ' is-open' : ''}" data-section="${key}">
          <button type="button" class="acc-trigger" aria-expanded="${open ? 'true' : 'false'}">
            <span class="acc-trigger-left">
              <span class="acc-chevron" aria-hidden="true">▸</span>
              <span>${esc(title)}</span>
            </span>
            <span class="acc-count">${esc(countText)}</span>
          </button>
          <div class="acc-body"${open ? '' : ' hidden'}>
            ${bodyHtml}
          </div>
        </div>
      `;
    };

    const explainHtml = topic.fullExplanation.map((p) => `<p>${this.g(p)}</p>`).join('');

    const rulesHtml = topic.rules
      .map((r) => {
        let inner = `<h4>${this.g(r.heading)}</h4>`;
        if (r.table) {
          inner += `
            <div class="table-scroll">
              <table class="grammar-table">
                <thead><tr>${r.table.headers.map((h) => `<th>${this.g(h)}</th>`).join('')}</tr></thead>
                <tbody>
                  ${r.table.rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}
                </tbody>
              </table>
            </div>
          `;
        }
        if (r.bullets && r.bullets.length) {
          inner += `<ul>${r.bullets.map((b) => `<li>${this.g(b)}</li>`).join('')}</ul>`;
        }
        return `<div class="rule-block">${inner}</div>`;
      })
      .join('');

    const examplesHtml = topic.examples
      .map(
        (ex, i) => `
        <div class="example-card">
          <div class="example-head">
            <div class="example-sv">${highlightText(ex.sv, ex.highlight)}</div>
            ${this.speechSupported ? `<button type="button" class="speak-btn" data-speak-idx="${i}" title="Listen in Swedish">Listen</button>` : ''}
          </div>
          <div class="example-en">${esc(ex.en)}</div>
          ${ex.note ? `<div class="example-note">${this.g(ex.note)}</div>` : ''}
        </div>
      `
      )
      .join('');

    const mistakesHtml = topic.trickyPoints
      .map(
        (tp) => `
        <div class="mistake-card">
          <h4>${this.g(tp.title)}</h4>
          ${
            tp.wrong || tp.right
              ? `<div class="mistake-pair">
                  ${tp.wrong ? `<div class="mistake-wrong">✗ ${esc(tp.wrong)}</div>` : ''}
                  ${tp.right ? `<div class="mistake-right">✓ ${esc(tp.right)}</div>` : ''}
                </div>`
              : ''
          }
          <p class="muted-small" style="margin:0;color:var(--ink-soft)">${this.g(tp.explanation)}</p>
        </div>
      `
      )
      .join('');

    const topicMap = new Map(this.curriculum.topics.map((t) => [t.id, t]));
    const catMap = new Map(this.curriculum.categories.map((c) => [c.id, c]));
    const connectionsHtml = topic.connections
      .map((conn) => {
        const target = topicMap.get(conn.targetId);
        if (!target) return '';
        const tCat = catMap.get(target.categoryId);
        const typeLabel = conn.type === 'builds_on' ? 'builds on' : conn.type;
        return `
          <button type="button" class="conn-link" data-jump-id="${target.id}">
            <span class="conn-head">
              <span class="search-result-dot" style="background:${tCat?.color || 'var(--accent)'}"></span>
              <span>${esc(target.title)}</span>
              <span class="conn-type">${esc(typeLabel)}</span>
            </span>
            <span class="conn-reason">${this.g(conn.reason)}</span>
          </button>
        `;
      })
      .join('');

    const solvedCount = prog.solvedIds?.length || 0;
    const practiceHtml = `<div id="practice-area-${topic.id}"></div>`;

    const masteryHtml = `
      ${topic.masteryCriteria
        .map((c, i) => {
          const checked = prog.checkedCriteria.includes(i);
          return `
            <label class="criteria-item">
              <input type="checkbox" data-criterion-idx="${i}"${checked ? ' checked' : ''} />
              <span>${this.g(c)}</span>
            </label>
          `;
        })
        .join('')}
      ${
        allCriteriaChecked && prog.status !== 'mastered'
          ? `<div class="mastery-nudge">
               <span>All criteria checked — ready to mark mastered?</span>
               <button type="button" class="btn btn-primary" id="mark-mastered-nudge">Mark mastered</button>
             </div>`
          : ''
      }
    `;

    this.contentEl.innerHTML = `
      <div class="detail-header">
        <div class="detail-drag-bar" title="Drag to move · Double-click to reset position &amp; size">
          <span class="detail-drag-pill" aria-hidden="true"></span>
        </div>
        <div class="detail-top-row">
          <span class="cat-pill" style="background:${cat?.color || 'var(--accent)'}">${this.g(cat?.title || '')}</span>
          <div class="detail-actions">
            <button type="button" class="btn btn-icon bookmark-btn${prog.bookmarked ? ' is-active' : ''}" id="detail-bookmark-btn" title="Bookmark for later" aria-label="Bookmark topic">
              ${prog.bookmarked ? '★' : '☆'}
            </button>
            <button type="button" class="btn btn-icon" id="detail-close-btn" aria-label="Close topic details" title="Close (Esc)">✕</button>
          </div>
        </div>
        <h2 class="detail-title">${this.g(topic.title)}</h2>
        <p class="detail-tagline">${this.g(topic.tagline)}</p>
        <div class="status-segment" role="group" aria-label="Topic status">
          <button type="button" class="status-btn${prog.status === 'not_started' ? ' is-active' : ''}" data-status="not_started">Not started</button>
          <button type="button" class="status-btn${prog.status === 'in_progress' ? ' is-active' : ''}" data-status="in_progress">In progress</button>
          <button type="button" class="status-btn${prog.status === 'mastered' ? ' is-active' : ''}" data-status="mastered">Mastered</button>
        </div>
        <div class="srs-line">${esc(formatNextReview(prog.srs))}</div>
      </div>

      <div class="detail-scroll">
        ${
          Array.isArray(topic.quickDictionary) && topic.quickDictionary.length
            ? `<div class="acc-section qdict-mobile${this.qdictOpen ? ' is-open' : ''}" data-section="qdict-mobile">
                 <button type="button" class="acc-trigger qdict-mobile-trigger" aria-expanded="${this.qdictOpen ? 'true' : 'false'}">
                   <span class="acc-trigger-left">
                     <span class="acc-chevron" aria-hidden="true">▸</span>
                     <span>Quick dictionary</span>
                   </span>
                   <span class="acc-count">${topic.quickDictionary.length} terms</span>
                 </button>
                 <div class="acc-body"${this.qdictOpen ? '' : ' hidden'}>
                   <div class="qdict-mobile-list">
                     ${topic.quickDictionary
                       .map(
                         (item) => `
                         <div class="qdict-item">
                           <div class="qdict-sv">${esc(item.sv)}</div>
                           <div class="qdict-en">${esc(item.en)}</div>
                           ${item.note ? `<div class="qdict-note">${this.g(item.note)}</div>` : ''}
                         </div>
                       `
                       )
                       .join('')}
                   </div>
                 </div>
               </div>`
            : ''
        }
        <div class="summary-box">
          <p>${this.g(topic.shortSummary)}</p>
        </div>

        <div class="section-toolbar">
          <span>Click any section to expand</span>
          <button type="button" class="text-link-btn" id="toggle-all-sections">${allOpen ? 'Collapse all' : 'Expand all'}</button>
        </div>

        ${sec('explain', 'Full explanation', `${topic.fullExplanation.length} parts`, explainHtml)}
        ${sec('rules', 'Rules & patterns', `${topic.rules.length} ${topic.rules.length === 1 ? 'guide' : 'guides'}`, rulesHtml)}
        ${sec('examples', 'Examples', `${topic.examples.length} examples`, examplesHtml)}
        ${sec('mistakes', 'Common mistakes & tricky points', `${topic.trickyPoints.length} notes`, mistakesHtml)}
        ${sec('connections', 'Connections', `${topic.connections.length} links`, connectionsHtml)}
        ${sec('practice', 'Practice exercises', `${solvedCount}/50 solved`, practiceHtml)}
        ${sec('mastery', 'Mastery criteria', `${prog.checkedCriteria.length}/${topic.masteryCriteria.length} checked`, masteryHtml)}
      </div>

      <div class="detail-footer">
        <button type="button" class="btn btn-soft" id="prev-topic-btn"${prevTopic ? '' : ' disabled'}>← ${prevTopic ? esc(prevTopic.title) : 'Start'}</button>
        <button type="button" class="btn btn-soft" id="next-topic-btn"${nextTopic ? '' : ' disabled'}>${nextTopic ? esc(nextTopic.title) : 'End'} →</button>
      </div>
    `;

    // Wire drag handle & header actions
    const headerEl = this.contentEl.querySelector('.detail-header');
    const dragBarEl = this.contentEl.querySelector('.detail-drag-bar');
    if (headerEl) headerEl.addEventListener('pointerdown', (e) => this.startDrag(e));
    if (dragBarEl) dragBarEl.addEventListener('dblclick', () => this.centerPanel(true));
    this.contentEl.querySelector('#detail-close-btn').addEventListener('click', () => this.close());
    this.contentEl.querySelector('#detail-bookmark-btn').addEventListener('click', () => {
      this.state.toggleBookmark(topic.id);
      this.render();
    });
    this.contentEl.querySelectorAll('.status-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.setStatus(topic.id, btn.dataset.status);
        this.render();
      });
    });

    // Toggle all sections
    this.contentEl.querySelector('#toggle-all-sections').addEventListener('click', () => {
      if (allOpen) this.openSections.clear();
      else {
        allSectionKeys.forEach((k) => this.openSections.add(k));
        this.loadPracticeSet(topic, false);
      }
      this.render();
    });

    // Wire mobile quick dictionary toggle & desktop left-side quick dictionary
    const mobileQdict = this.contentEl.querySelector('.qdict-mobile-trigger');
    if (mobileQdict) {
      mobileQdict.addEventListener('click', () => {
        this.qdictOpen = !this.qdictOpen;
        const secEl = mobileQdict.closest('.qdict-mobile');
        const bodyEl = secEl?.querySelector('.acc-body');
        secEl?.classList.toggle('is-open', this.qdictOpen);
        mobileQdict.setAttribute('aria-expanded', String(this.qdictOpen));
        if (bodyEl) bodyEl.hidden = !this.qdictOpen;
        this.renderQuickDict(topic);
      });
    }
    this.renderQuickDict(topic);

    // Individual accordion triggers
    this.contentEl.querySelectorAll('.acc-section:not(.qdict-mobile)').forEach((sectionEl) => {
      const key = sectionEl.dataset.section;
      const trigger = sectionEl.querySelector('.acc-trigger');
      const body = sectionEl.querySelector('.acc-body');
      trigger.addEventListener('click', () => {
        const isOpen = this.openSections.has(key);
        if (isOpen) this.openSections.delete(key);
        else this.openSections.add(key);
        sectionEl.classList.toggle('is-open', !isOpen);
        trigger.setAttribute('aria-expanded', String(!isOpen));
        body.hidden = isOpen;
        if (key === 'practice' && !isOpen) {
          this.loadPracticeSet(topic, false);
        }
      });
    });

    if (this.openSections.has('practice')) {
      this.renderPracticeArea(topic);
    }

    // Listen buttons
    this.contentEl.querySelectorAll('.speak-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ex = topic.examples[Number(btn.dataset.speakIdx)];
        if (ex) speakSwedish(ex.sv);
      });
    });

    // Connection jump links
    this.contentEl.querySelectorAll('.conn-link').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.onNavigateTopic(btn.dataset.jumpId);
      });
    });

    // Mastery criteria
    this.contentEl.querySelectorAll('[data-criterion-idx]').forEach((cb) => {
      cb.addEventListener('change', () => {
        this.state.toggleCriterion(topic.id, Number(cb.dataset.criterionIdx));
        this.render();
      });
    });
    const nudgeBtn = this.contentEl.querySelector('#mark-mastered-nudge');
    if (nudgeBtn) {
      nudgeBtn.addEventListener('click', () => {
        this.state.setStatus(topic.id, 'mastered');
        this.render();
      });
    }

    // Prev / Next footer
    if (prevTopic) {
      this.contentEl.querySelector('#prev-topic-btn').addEventListener('click', () => this.onNavigateTopic(prevTopic.id));
    }
    if (nextTopic) {
      this.contentEl.querySelector('#next-topic-btn').addEventListener('click', () => this.onNavigateTopic(nextTopic.id));
    }
  }
}
