import { computeGraphLayout, buildCategoryEdgePath } from './layout.js';
import { isTopicDue } from './srs.js';

const ICON_PATHS = {
  person: '<circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0114 0" stroke-linecap="round"/>',
  cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" stroke-linejoin="round"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" stroke-linejoin="round"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5 9-5z" stroke-linejoin="round"/><path d="M3 13l9 5 9-5M3 17.5l9 5 9-5" stroke-linecap="round" stroke-linejoin="round"/>',
  sparkle: '<path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3z" stroke-linejoin="round"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" stroke-linejoin="round"/>',
  hash: '<path d="M5 9h14M5 15h14M10 4L8 20M16 4l-2 16" stroke-linecap="round"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" stroke-linejoin="round"/>',
  pin: '<path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.5"/>',
  puzzle: '<path d="M10 4h4v2a2 2 0 104 0V4h2v5h-2a2 2 0 100 4h2v5h-5v-2a2 2 0 10-4 0v2H4v-5h2a2 2 0 100-4H4V4h6z" stroke-linejoin="round"/>',
  link: '<path d="M10 13a5 5 0 007.5.5l2-2a5 5 0 00-7-7l-1.2 1.2M14 11a5 5 0 00-7.5-.5l-2 2a5 5 0 007 7l1.2-1.2" stroke-linecap="round"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  star: '<path d="M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.8-5.4 2.8 1-6.1-4.4-4.3 6.1-.9L12 3z" stroke-linejoin="round"/>',
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class GrammarMap {
  constructor({ viewport, canvas, edgesSvg, nodesEl, outlineEl, zoomReadout, emptyToast, curriculum, state, glossary = null, onSelectTopic, onStartModuleTest }) {
    this.viewport = viewport;
    this.canvas = canvas;
    this.edgesSvg = edgesSvg;
    this.nodesEl = nodesEl;
    this.outlineEl = outlineEl;
    this.zoomReadout = zoomReadout;
    this.emptyToast = emptyToast;
    this.curriculum = curriculum;
    this.state = state;
    this.glossary = glossary;
    this.onSelectTopic = onSelectTopic;
    this.onStartModuleTest = onStartModuleTest;

    this.scale = 1;
    this.tx = 20;
    this.ty = 20;
    this.selectedTopicId = null;
    this.hoveredCatId = null;
    this.filter = 'all';
    this.layout = null;

    this.isPanning = false;
    this.panStart = { x: 0, y: 0, tx: 0, ty: 0 };
    this.movedDuringDrag = false;

    this.bindPanZoom();
  }

  matchesFilter(topic) {
    if (this.filter === 'all') return true;
    const p = this.state.getTopic(topic.id);
    if (this.filter === 'not_started') return p.status === 'not_started';
    if (this.filter === 'in_progress') return p.status === 'in_progress';
    if (this.filter === 'mastered') return p.status === 'mastered';
    if (this.filter === 'bookmarked') return p.bookmarked;
    if (this.filter === 'review_due') return isTopicDue(p);
    return true;
  }

  setFilter(filter) {
    this.filter = filter;
    if (filter !== 'all') {
      const catIdsWithMatches = new Set();
      for (const t of this.curriculum.topics) {
        if (this.matchesFilter(t)) catIdsWithMatches.add(t.categoryId);
      }
      if (catIdsWithMatches.size > 0) {
        const merged = new Set([...this.state.data.expandedCategories, ...catIdsWithMatches]);
        this.state.data.expandedCategories = [...merged];
      }
    }
    this.render();
  }

  setSelectedTopic(topicId) {
    this.selectedTopicId = topicId;
    this.render();
  }

  applyTransform() {
    const rx = Math.round(this.tx);
    const ry = Math.round(this.ty);
    const s = Math.abs(this.scale - 1) < 0.015 ? 1 : Number(this.scale.toFixed(4));
    this.canvas.style.transform = `translate(${rx}px, ${ry}px) scale(${s})`;
    this.zoomReadout.textContent = `${Math.round(s * 100)}%`;
  }

  zoomAt(factor, clientX, clientY) {
    const rect = this.viewport.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const nextScale = Math.min(1.65, Math.max(0.32, this.scale * factor));
    const ratio = nextScale / this.scale;
    this.tx = px - (px - this.tx) * ratio;
    this.ty = py - (py - this.ty) * ratio;
    this.scale = nextScale;
    this.applyTransform();
  }

  zoomBy(factor) {
    const rect = this.viewport.getBoundingClientRect();
    this.zoomAt(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  fitAll() {
    if (!this.layout) return;
    const rect = this.viewport.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const pad = 28;
    const scaleX = (rect.width - pad * 2) / this.layout.width;
    const scaleY = (rect.height - pad * 2) / this.layout.height;
    const rawScale = Math.min(1.05, Math.max(0.32, Math.min(scaleX, scaleY)));
    const snapped = rawScale >= 0.97 && rawScale <= 1.03 ? 1 : Math.round(rawScale * 100) / 100;
    this.scale = snapped;
    this.tx = Math.round((rect.width - this.layout.width * this.scale) / 2);
    this.ty = Math.max(12, Math.round((rect.height - this.layout.height * this.scale) / 2));
    this.applyTransform();
  }

  focusTopic(topicId) {
    const topic = this.curriculum.topics.find((t) => t.id === topicId);
    if (!topic) return;
    this.state.ensureCategoryExpanded(topic.categoryId);
    this.render();
    const box = this.layout.topicBoxes.get(topicId);
    if (!box) return;
    const rect = this.viewport.getBoundingClientRect();
    const targetScale = Math.max(this.scale, 0.9);
    this.scale = Math.min(1.15, targetScale);
    this.tx = Math.round(rect.width / 2 - (box.x + box.w / 2) * this.scale);
    this.ty = Math.round(rect.height / 2 - (box.y + box.h / 2) * this.scale);
    this.applyTransform();
  }

  bindPanZoom() {
    this.viewport.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.cat-card, .topic-node, .map-controls, .map-legend')) return;
      this.isPanning = true;
      this.movedDuringDrag = false;
      this.panStart = { x: e.clientX, y: e.clientY, tx: this.tx, ty: this.ty };
      this.viewport.classList.add('is-panning');
      this.viewport.setPointerCapture(e.pointerId);
    });

    this.viewport.addEventListener('pointermove', (e) => {
      if (!this.isPanning) return;
      const dx = e.clientX - this.panStart.x;
      const dy = e.clientY - this.panStart.y;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) this.movedDuringDrag = true;
      this.tx = this.panStart.tx + dx;
      this.ty = this.panStart.ty + dy;
      this.applyTransform();
    });

    const endPan = () => {
      this.isPanning = false;
      this.viewport.classList.remove('is-panning');
    };
    this.viewport.addEventListener('pointerup', endPan);
    this.viewport.addEventListener('pointercancel', endPan);

    this.viewport.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= 4) {
        const factor = e.deltaY < 0 ? 1.09 : 0.92;
        this.zoomAt(factor, e.clientX, e.clientY);
      } else {
        this.tx -= e.deltaX;
        this.ty -= e.deltaY;
        this.applyTransform();
      }
    }, { passive: false });
  }

  getActiveHighlightCategoryId() {
    if (this.hoveredCatId) return this.hoveredCatId;
    if (this.selectedTopicId) {
      const t = this.curriculum.topics.find((x) => x.id === this.selectedTopicId);
      if (t) return t.categoryId;
    }
    return null;
  }

  render() {
    const expandedSet = new Set(this.state.data.expandedCategories);
    this.layout = computeGraphLayout(this.curriculum, expandedSet);
    this.canvas.style.width = `${this.layout.width}px`;
    this.canvas.style.height = `${this.layout.height}px`;
    this.edgesSvg.setAttribute('width', String(this.layout.width));
    this.edgesSvg.setAttribute('height', String(this.layout.height));
    this.edgesSvg.setAttribute('viewBox', `0 0 ${this.layout.width} ${this.layout.height}`);

    const catMap = new Map(this.curriculum.categories.map((c) => [c.id, c]));
    const topicsByCat = new Map(this.curriculum.categories.map((c) => [c.id, []]));
    let totalMatches = 0;
    for (const t of this.curriculum.topics) {
      if (this.matchesFilter(t)) totalMatches += 1;
      topicsByCat.get(t.categoryId).push(t);
    }
    this.emptyToast.hidden = this.filter === 'all' || totalMatches > 0;

    const highlightCat = this.getActiveHighlightCategoryId();
    const connectedCats = new Set();
    if (highlightCat) {
      for (const edge of this.curriculum.edges) {
        if (edge.from === highlightCat) connectedCats.add(edge.to);
        if (edge.to === highlightCat) connectedCats.add(edge.from);
      }
    }

    // 1. Render SVG Edges
    const svgParts = [
      '<defs>' +
        '<marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">' +
          '<path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="currentColor" opacity="0.65"></path>' +
        '</marker>' +
      '</defs>',
    ];

    for (const edge of this.curriculum.edges) {
      const fromBox = this.layout.categoryBoxes.get(edge.from);
      const toBox = this.layout.categoryBoxes.get(edge.to);
      if (!fromBox || !toBox) continue;
      const d = buildCategoryEdgePath(fromBox, toBox);
      const isHi = highlightCat && (edge.from === highlightCat || edge.to === highlightCat);
      const isDim = highlightCat && !isHi;
      const stroke = isHi ? catMap.get(highlightCat)?.color || 'var(--accent)' : '';
      const cls = `edge-path ${edge.type}${isHi ? ' is-highlighted' : ''}${isDim ? ' is-dimmed' : ''}`;
      svgParts.push(
        `<path class="${cls}" d="${d}"${stroke ? ` style="stroke:${stroke}"` : ''}${edge.type === 'prerequisite' ? ' marker-end="url(#arrow)"' : ''}></path>`
      );
    }

    // Internal vertical stem connecting expanded category card to its sub-nodes
    for (const cat of this.curriculum.categories) {
      const catBox = this.layout.categoryBoxes.get(cat.id);
      if (!catBox || !catBox.isExpanded) continue;
      const catTopics = topicsByCat.get(cat.id) || [];
      if (!catTopics.length) continue;
      const stemX = catBox.x + 8;
      const startY = catBox.y + catBox.h;
      const lastBox = this.layout.topicBoxes.get(catTopics[catTopics.length - 1].id);
      if (!lastBox) continue;
      svgParts.push(
        `<path class="edge-path subnode-link" style="stroke:${cat.color}" d="M ${stemX} ${startY} L ${stemX} ${lastBox.cy}"></path>`
      );
      for (const t of catTopics) {
        const tb = this.layout.topicBoxes.get(t.id);
        svgParts.push(
          `<path class="edge-path subnode-link" style="stroke:${cat.color}" d="M ${stemX} ${tb.cy} L ${tb.x} ${tb.cy}"></path>`
        );
      }
    }

    this.edgesSvg.innerHTML = svgParts.join('');

    // 2. Render Tier Labels + Category Cards + Sub-nodes
    const nodeHtml = [];

    for (const lbl of this.layout.tierLabels) {
      nodeHtml.push(`<div class="tier-label" style="left:${lbl.x}px;top:${lbl.y}px">${esc(lbl.text)}</div>`);
    }

    for (const cat of this.curriculum.categories) {
      const box = this.layout.categoryBoxes.get(cat.id);
      const catTopics = topicsByCat.get(cat.id) || [];
      const masteredCount = catTopics.filter((t) => this.state.getTopic(t.id).status === 'mastered').length;
      const pct = catTopics.length ? Math.round((masteredCount / catTopics.length) * 100) : 0;
      const circ = 2 * Math.PI * 15;
      const offset = circ * (1 - pct / 100);
      const hasMatch = this.filter === 'all' || catTopics.some((t) => this.matchesFilter(t));
      const isConnected = highlightCat && connectedCats.has(cat.id);
      const testInfo = this.state.data.moduleTests?.[cat.id];
      const testLabel = testInfo
        ? `Test ${testInfo.bestScore}/${testInfo.total}${testInfo.passed ? ' ✓' : ''}`
        : 'Module test';

      nodeHtml.push(`
        <div
          class="cat-card${box.isExpanded ? ' is-expanded' : ''}${!hasMatch ? ' is-dimmed' : ''}${isConnected ? ' is-connected' : ''}"
          data-cat-id="${cat.id}"
          role="button"
          tabindex="0"
          aria-expanded="${box.isExpanded ? 'true' : 'false'}"
          style="left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;--cat-color:${cat.color}"
        >
          <div class="cat-header">
            <div class="cat-icon-wrap" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
                ${ICON_PATHS[cat.icon] || ICON_PATHS.grid}
              </svg>
            </div>
            <div class="cat-title-block">
              <h3 class="cat-title">${this.glossary ? this.glossary.annotateHtml(cat.title) : esc(cat.title)}</h3>
              <span class="cat-swedish">${esc(cat.swedishTitle)}</span>
            </div>
            <div class="cat-ring-wrap" title="${masteredCount} of ${catTopics.length} mastered">
              <svg viewBox="0 0 38 38" aria-hidden="true">
                <circle class="ring-bg" cx="19" cy="19" r="15"></circle>
                <circle class="ring-fg" cx="19" cy="19" r="15" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"></circle>
              </svg>
              <span class="ring-text">${masteredCount}/${catTopics.length}</span>
            </div>
          </div>
          <p class="cat-desc">${this.glossary ? this.glossary.annotateHtml(cat.shortSummary) : esc(cat.shortSummary)}</p>
          <div class="cat-footer">
            <button type="button" class="cat-test-btn${testInfo?.passed ? ' is-passed' : ''}" data-test-cat="${cat.id}" title="Take 10-question module test">${esc(testLabel)}</button>
            <span class="cat-expand-label">${box.isExpanded ? 'Collapse ▴' : 'Expand ▾'}</span>
          </div>
        </div>
      `);

      if (box.isExpanded) {
        for (const t of catTopics) {
          const tb = this.layout.topicBoxes.get(t.id);
          const prog = this.state.getTopic(t.id);
          const matched = this.matchesFilter(t);
          const isSel = this.selectedTopicId === t.id;
          const due = isTopicDue(prog);
          const statusSymbol = prog.status === 'mastered' ? '✓' : prog.status === 'in_progress' ? '•' : '';
          nodeHtml.push(`
            <button
              type="button"
              class="topic-node${isSel ? ' is-selected' : ''}${!matched ? ' is-dimmed' : ''}"
              data-topic-id="${t.id}"
              style="left:${tb.x}px;top:${tb.y}px;width:${tb.w}px;height:${tb.h}px;--cat-color:${cat.color}"
            >
              <span class="node-status-dot ${prog.status}" aria-hidden="true">${statusSymbol}</span>
              <span class="node-text">
                <span class="node-title">${this.glossary ? this.glossary.annotateHtml(t.title) : esc(t.title)}</span>
                <span class="node-tagline">${this.glossary ? this.glossary.annotateHtml(t.tagline) : esc(t.tagline)}</span>
              </span>
              <span class="node-badges">
                ${prog.bookmarked ? '<span class="badge-star" title="Bookmarked">★</span>' : ''}
                ${due ? '<span class="badge-due" title="Due for review"></span>' : ''}
              </span>
            </button>
          `);
        }
      }
    }

    this.nodesEl.innerHTML = nodeHtml.join('');

    // Wire events
    this.nodesEl.querySelectorAll('.cat-card').forEach((el) => {
      const catId = el.dataset.catId;
      el.addEventListener('click', () => {
        this.state.toggleCategoryExpanded(catId);
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.state.toggleCategoryExpanded(catId);
        }
      });
      el.addEventListener('mouseenter', () => {
        this.hoveredCatId = catId;
        this.updateEdgeHighlights();
      });
      el.addEventListener('mouseleave', () => {
        if (this.hoveredCatId === catId) {
          this.hoveredCatId = null;
          this.updateEdgeHighlights();
        }
      });
    });

    this.nodesEl.querySelectorAll('.cat-test-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.onStartModuleTest) this.onStartModuleTest(btn.dataset.testCat);
      });
    });

    this.nodesEl.querySelectorAll('.topic-node').forEach((el) => {
      el.addEventListener('click', () => {
        this.onSelectTopic(el.dataset.topicId);
      });
    });

    this.applyTransform();
    this.renderOutline(topicsByCat);
  }

  updateEdgeHighlights() {
    const highlightCat = this.getActiveHighlightCategoryId();
    const catMap = new Map(this.curriculum.categories.map((c) => [c.id, c]));
    const connected = new Set();
    if (highlightCat) {
      for (const e of this.curriculum.edges) {
        if (e.from === highlightCat) connected.add(e.to);
        if (e.to === highlightCat) connected.add(e.from);
      }
    }
    const edgePaths = this.edgesSvg.querySelectorAll('.edge-path:not(.subnode-link)');
    this.curriculum.edges.forEach((edge, i) => {
      const path = edgePaths[i];
      if (!path) return;
      const isHi = highlightCat && (edge.from === highlightCat || edge.to === highlightCat);
      const isDim = highlightCat && !isHi;
      path.classList.toggle('is-highlighted', Boolean(isHi));
      path.classList.toggle('is-dimmed', Boolean(isDim));
      path.style.stroke = isHi ? catMap.get(highlightCat)?.color || 'var(--accent)' : '';
    });
    this.nodesEl.querySelectorAll('.cat-card').forEach((card) => {
      card.classList.toggle('is-connected', Boolean(highlightCat && connected.has(card.dataset.catId)));
    });
  }

  renderOutline(topicsByCat) {
    const parts = ['<div class="outline-inner">'];
    let shownAny = false;

    for (const cat of this.curriculum.categories) {
      const catTopics = (topicsByCat.get(cat.id) || []).filter((t) => this.matchesFilter(t));
      if (this.filter !== 'all' && catTopics.length === 0) continue;
      shownAny = true;
      const allInCat = topicsByCat.get(cat.id) || [];
      const mastered = allInCat.filter((t) => this.state.getTopic(t.id).status === 'mastered').length;

      const testInfo = this.state.data.moduleTests?.[cat.id];
      const testLabel = testInfo
        ? `Test ${testInfo.bestScore}/${testInfo.total}${testInfo.passed ? ' ✓' : ''}`
        : 'Module test';

      parts.push(`
        <section class="outline-cat" style="--cat-color:${cat.color}">
          <div class="outline-cat-header">
            <span class="outline-cat-bar" aria-hidden="true"></span>
            <div>
              <h3>${esc(cat.title)}</h3>
              <small>${esc(cat.swedishTitle)}</small>
            </div>
            <div class="outline-cat-actions">
              <span class="outline-cat-meta">${mastered}/${allInCat.length} mastered</span>
              <button type="button" class="cat-test-btn${testInfo?.passed ? ' is-passed' : ''}" data-test-cat="${cat.id}">${esc(testLabel)}</button>
            </div>
          </div>
          <div class="outline-list">
            ${catTopics.map((t) => {
              const p = this.state.getTopic(t.id);
              const sym = p.status === 'mastered' ? '✓' : p.status === 'in_progress' ? '•' : '';
              return `
                <button type="button" class="outline-item" data-topic-id="${t.id}">
                  <span class="node-status-dot ${p.status}" aria-hidden="true">${sym}</span>
                  <span class="node-text">
                    <span class="node-title">${esc(t.title)}</span>
                    <span class="node-tagline">${esc(t.tagline)}</span>
                  </span>
                  ${p.bookmarked ? '<span class="badge-star">★</span>' : ''}
                </button>
              `;
            }).join('')}
          </div>
        </section>
      `);
    }

    if (!shownAny) {
      parts.push('<p class="search-empty">No topics match this filter yet.</p>');
    }
    parts.push('</div>');
    this.outlineEl.innerHTML = parts.join('');
    this.outlineEl.querySelectorAll('.outline-item').forEach((btn) => {
      btn.addEventListener('click', () => this.onSelectTopic(btn.dataset.topicId));
    });
    this.outlineEl.querySelectorAll('.cat-test-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.onStartModuleTest) this.onStartModuleTest(btn.dataset.testCat);
      });
    });
  }
}
