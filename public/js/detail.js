import { formatNextReview } from './srs.js';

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
  constructor({ drawer, backdrop, contentEl, curriculum, state, onNavigateTopic, onClose }) {
    this.drawer = drawer;
    this.backdrop = backdrop;
    this.contentEl = contentEl;
    this.curriculum = curriculum;
    this.state = state;
    this.onNavigateTopic = onNavigateTopic;
    this.onClose = onClose;
    this.currentTopicId = null;
    this.openSections = new Set(); // Progressive disclosure: all collapsed by default
    this.speechSupported = 'speechSynthesis' in window;

    this.backdrop.addEventListener('click', () => this.close());
  }

  open(topicId) {
    const isNew = topicId !== this.currentTopicId;
    this.currentTopicId = topicId;
    if (isNew) {
      this.openSections.clear(); // Always start collapsed on a new topic for low overwhelm
    }
    this.drawer.hidden = false;
    this.backdrop.hidden = false;
    this.render();
  }

  close() {
    this.currentTopicId = null;
    this.drawer.hidden = true;
    this.backdrop.hidden = true;
    this.onClose();
  }

  refreshIfOpen() {
    if (this.currentTopicId) this.render();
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

    const explainHtml = topic.fullExplanation.map((p) => `<p>${esc(p)}</p>`).join('');

    const rulesHtml = topic.rules
      .map((r) => {
        let inner = `<h4>${esc(r.heading)}</h4>`;
        if (r.table) {
          inner += `
            <div class="table-scroll">
              <table class="grammar-table">
                <thead><tr>${r.table.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
                <tbody>
                  ${r.table.rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}
                </tbody>
              </table>
            </div>
          `;
        }
        if (r.bullets && r.bullets.length) {
          inner += `<ul>${r.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`;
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
          ${ex.note ? `<div class="example-note">${esc(ex.note)}</div>` : ''}
        </div>
      `
      )
      .join('');

    const mistakesHtml = topic.trickyPoints
      .map(
        (tp) => `
        <div class="mistake-card">
          <h4>${esc(tp.title)}</h4>
          ${
            tp.wrong || tp.right
              ? `<div class="mistake-pair">
                  ${tp.wrong ? `<div class="mistake-wrong">✗ ${esc(tp.wrong)}</div>` : ''}
                  ${tp.right ? `<div class="mistake-right">✓ ${esc(tp.right)}</div>` : ''}
                </div>`
              : ''
          }
          <p class="muted-small" style="margin:0;color:var(--ink-soft)">${esc(tp.explanation)}</p>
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
            <span class="conn-reason">${esc(conn.reason)}</span>
          </button>
        `;
      })
      .join('');

    const practiceHtml = topic.practice
      .map((ex, i) => {
        const hist = prog.practiceHistory[i];
        const statusTag = hist ? (hist.correct ? ' · ✓ Solved' : ' · Try again') : '';
        if (ex.type === 'mcq') {
          return `
            <div class="exercise-card" data-ex-idx="${i}">
              <p class="exercise-prompt">${i + 1}. ${esc(ex.prompt)}<span class="muted-small">${statusTag}</span></p>
              <div class="mcq-options">
                ${ex.options.map((opt, oi) => `<button type="button" class="mcq-opt" data-ex-idx="${i}" data-opt-idx="${oi}">${esc(opt)}</button>`).join('')}
              </div>
              <div class="exercise-feedback" id="fb-${topic.id}-${i}" hidden></div>
            </div>
          `;
        }
        return `
          <div class="exercise-card" data-ex-idx="${i}">
            <p class="exercise-prompt">${i + 1}. ${esc(ex.prompt)}<span class="muted-small">${statusTag}</span></p>
            <div class="fill-row">
              <input type="text" class="fill-input" id="fill-${topic.id}-${i}" placeholder="${esc(ex.hint || 'Type your answer…')}" autocomplete="off" />
              <button type="button" class="btn btn-soft" data-check-fill="${i}">Check</button>
            </div>
            <div class="char-pills">
              <span>Insert:</span>
              ${['å', 'ä', 'ö'].map((ch) => `<button type="button" class="char-pill" data-insert-for="${i}" data-char="${ch}">${ch}</button>`).join('')}
            </div>
            <div class="exercise-feedback" id="fb-${topic.id}-${i}" hidden></div>
          </div>
        `;
      })
      .join('');

    const masteryHtml = `
      ${topic.masteryCriteria
        .map((c, i) => {
          const checked = prog.checkedCriteria.includes(i);
          return `
            <label class="criteria-item">
              <input type="checkbox" data-criterion-idx="${i}"${checked ? ' checked' : ''} />
              <span>${esc(c)}</span>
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
        <div class="detail-top-row">
          <span class="cat-pill" style="background:${cat?.color || 'var(--accent)'}">${esc(cat?.title || '')}</span>
          <div class="detail-actions">
            <button type="button" class="btn btn-icon bookmark-btn${prog.bookmarked ? ' is-active' : ''}" id="detail-bookmark-btn" title="Bookmark for later" aria-label="Bookmark topic">
              ${prog.bookmarked ? '★' : '☆'}
            </button>
            <button type="button" class="btn btn-icon" id="detail-close-btn" aria-label="Close topic details" title="Close (Esc)">✕</button>
          </div>
        </div>
        <h2 class="detail-title">${esc(topic.title)}</h2>
        <p class="detail-tagline">${esc(topic.tagline)}</p>
        <div class="status-segment" role="group" aria-label="Topic status">
          <button type="button" class="status-btn${prog.status === 'not_started' ? ' is-active' : ''}" data-status="not_started">Not started</button>
          <button type="button" class="status-btn${prog.status === 'in_progress' ? ' is-active' : ''}" data-status="in_progress">In progress</button>
          <button type="button" class="status-btn${prog.status === 'mastered' ? ' is-active' : ''}" data-status="mastered">Mastered</button>
        </div>
        <div class="srs-line">${esc(formatNextReview(prog.srs))}</div>
      </div>

      <div class="detail-scroll">
        <div class="summary-box">
          <p>${esc(topic.shortSummary)}</p>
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
        ${sec('practice', 'Practice exercises', `${topic.practice.length} exercises`, practiceHtml)}
        ${sec('mastery', 'Mastery criteria', `${prog.checkedCriteria.length}/${topic.masteryCriteria.length} checked`, masteryHtml)}
      </div>

      <div class="detail-footer">
        <button type="button" class="btn btn-soft" id="prev-topic-btn"${prevTopic ? '' : ' disabled'}>← ${prevTopic ? esc(prevTopic.title) : 'Start'}</button>
        <button type="button" class="btn btn-soft" id="next-topic-btn"${nextTopic ? '' : ' disabled'}>${nextTopic ? esc(nextTopic.title) : 'End'} →</button>
      </div>
    `;

    // Wire header actions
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
      else allSectionKeys.forEach((k) => this.openSections.add(k));
      this.render();
    });

    // Individual accordion triggers
    this.contentEl.querySelectorAll('.acc-section').forEach((sectionEl) => {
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
      });
    });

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

    // MCQ practice
    this.contentEl.querySelectorAll('.mcq-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        const exIdx = Number(btn.dataset.exIdx);
        const optIdx = Number(btn.dataset.optIdx);
        const ex = topic.practice[exIdx];
        const card = btn.closest('.exercise-card');
        const fb = this.contentEl.querySelector(`#fb-${topic.id}-${exIdx}`);
        const isCorrect = optIdx === ex.answerIndex;

        card.querySelectorAll('.mcq-opt').forEach((o, i) => {
          o.classList.remove('is-correct', 'is-wrong');
          if (i === ex.answerIndex) o.classList.add('is-correct');
          else if (i === optIdx && !isCorrect) o.classList.add('is-wrong');
        });
        fb.hidden = false;
        fb.className = `exercise-feedback ${isCorrect ? 'ok' : 'err'}`;
        fb.textContent = `${isCorrect ? 'Correct! ' : 'Not quite — '}${ex.explanation}`;
        this.state.recordPractice(topic.id, exIdx, isCorrect);
      });
    });

    // Fill-in practice
    this.contentEl.querySelectorAll('[data-insert-for]').forEach((pill) => {
      pill.addEventListener('click', () => {
        const inp = this.contentEl.querySelector(`#fill-${topic.id}-${pill.dataset.insertFor}`);
        if (!inp) return;
        const start = inp.selectionStart ?? inp.value.length;
        const end = inp.selectionEnd ?? inp.value.length;
        inp.value = inp.value.slice(0, start) + pill.dataset.char + inp.value.slice(end);
        inp.focus();
        inp.setSelectionRange(start + 1, start + 1);
      });
    });

    const checkFill = (exIdx) => {
      const ex = topic.practice[exIdx];
      const inp = this.contentEl.querySelector(`#fill-${topic.id}-${exIdx}`);
      const fb = this.contentEl.querySelector(`#fb-${topic.id}-${exIdx}`);
      if (!inp || !fb) return;
      const val = inp.value.trim().toLowerCase().replace(/\s+/g, ' ');
      const ok = ex.acceptedAnswers.some((a) => a.trim().toLowerCase() === val);
      fb.hidden = false;
      fb.className = `exercise-feedback ${ok ? 'ok' : 'err'}`;
      fb.textContent = ok
        ? `Correct! ${ex.explanation}`
        : `Accepted: ${ex.acceptedAnswers.join(' / ')}. ${ex.explanation}`;
      this.state.recordPractice(topic.id, exIdx, ok);
    };

    this.contentEl.querySelectorAll('[data-check-fill]').forEach((btn) => {
      btn.addEventListener('click', () => checkFill(Number(btn.dataset.checkFill)));
    });
    this.contentEl.querySelectorAll('.fill-input').forEach((inp) => {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const exIdx = Number(inp.id.split('-').pop());
          checkFill(exIdx);
        }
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
