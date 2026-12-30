function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class GrammarSearch {
  constructor({ input, resultsEl, curriculum, onSelectTopic }) {
    this.input = input;
    this.resultsEl = resultsEl;
    this.curriculum = curriculum;
    this.onSelectTopic = onSelectTopic;
    this.activeIndex = -1;
    this.matches = [];

    this.catMap = new Map(curriculum.categories.map((c) => [c.id, c]));
    this.index = curriculum.topics.map((t) => {
      const cat = this.catMap.get(t.categoryId);
      const haystack = [
        t.title,
        t.tagline,
        t.shortSummary,
        cat?.title || '',
        cat?.swedishTitle || '',
        ...(t.rules || []).map((r) => r.heading),
        ...(t.examples || []).map((e) => `${e.sv} ${e.en}`),
      ]
        .join(' ')
        .toLowerCase();
      return {
        topic: t,
        cat,
        titleLower: t.title.toLowerCase(),
        taglineLower: t.tagline.toLowerCase(),
        haystack,
      };
    });

    this.bind();
  }

  bind() {
    this.input.addEventListener('input', () => this.update());
    this.input.addEventListener('focus', () => {
      if (this.input.value.trim()) this.update();
    });
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this.matches.length === 0) return;
        this.activeIndex = (this.activeIndex + 1) % this.matches.length;
        this.render();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this.matches.length === 0) return;
        this.activeIndex = (this.activeIndex - 1 + this.matches.length) % this.matches.length;
        this.render();
      } else if (e.key === 'Enter' && this.matches.length > 0) {
        e.preventDefault();
        const chosen = this.matches[Math.max(0, this.activeIndex)];
        if (chosen) this.choose(chosen.topic.id);
      } else if (e.key === 'Escape') {
        this.close();
        this.input.blur();
      }
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-wrap')) this.close();
    });
  }

  update() {
    const q = this.input.value.trim().toLowerCase();
    if (!q) {
      this.close();
      return;
    }

    const scored = [];
    for (const item of this.index) {
      let score = 0;
      if (item.titleLower.includes(q)) score += 10;
      if (item.taglineLower.includes(q)) score += 6;
      if (item.haystack.includes(q)) score += 2;
      if (score > 0) scored.push({ ...item, score });
    }
    scored.sort((a, b) => b.score - a.score);
    this.matches = scored.slice(0, 10);
    this.activeIndex = this.matches.length ? 0 : -1;
    this.render();
  }

  render() {
    this.resultsEl.hidden = false;
    this.input.setAttribute('aria-expanded', 'true');
    if (this.matches.length === 0) {
      this.resultsEl.innerHTML = '<div class="search-empty">No matching grammar topics found.</div>';
      return;
    }
    this.resultsEl.innerHTML = this.matches
      .map(
        (m, i) => `
        <button type="button" role="option" class="search-result-item${i === this.activeIndex ? ' is-active' : ''}" data-topic-id="${m.topic.id}">
          <span class="search-result-title">
            <span class="search-result-dot" style="background:${m.cat?.color || 'var(--accent)'}"></span>
            <span>${esc(m.topic.title)}</span>
          </span>
          <span class="search-result-meta">${esc(m.cat?.title || '')} · ${esc(m.topic.tagline)}</span>
        </button>
      `
      )
      .join('');
    this.resultsEl.querySelectorAll('.search-result-item').forEach((btn) => {
      btn.addEventListener('click', () => this.choose(btn.dataset.topicId));
    });
  }

  choose(topicId) {
    this.close();
    this.input.value = '';
    this.onSelectTopic(topicId);
  }

  close() {
    this.resultsEl.hidden = true;
    this.input.setAttribute('aria-expanded', 'false');
    this.activeIndex = -1;
  }
}
