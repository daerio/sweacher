function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class GrammarGlossary {
  constructor() {
    this.languages = [];
    this.terms = [];
    this.termMap = new Map();
    this.aliasToId = new Map();
    this.regex = null;
    this.packCache = new Map();
    this.activeCode = '';
    this.activePack = null;

    this.popover = null;
    this.pinned = false;
    this.activeAnchor = null;
    this.hideTimer = null;
    this.bound = false;
  }

  async init() {
    try {
      const res = await fetch('./data/glossary/index.json', { cache: 'no-cache', credentials: 'same-origin' });
      if (!res.ok) return;
      const data = await res.json();
      this.languages = Array.isArray(data.languages) ? data.languages : [];
      this.terms = Array.isArray(data.terms) ? data.terms : [];
      this.termMap.clear();
      this.aliasToId.clear();

      const aliases = [];
      for (const term of this.terms) {
        this.termMap.set(term.id, term);
        for (const alias of term.aliases || []) {
          const clean = String(alias).trim();
          const key = clean.toLowerCase();
          if (clean && !this.aliasToId.has(key)) {
            this.aliasToId.set(key, term.id);
            aliases.push(clean);
          }
        }
      }

      if (aliases.length > 0) {
        aliases.sort((a, b) => b.length - a.length);
        const body = aliases.map(escapeRegex).join('|');
        this.regex = new RegExp(`(^|[^A-Za-zÀ-ÖØ-öø-ÿ0-9_-])(${body})(?=$|[^A-Za-zÀ-ÖØ-öø-ÿ0-9_-])`, 'gi');
      }
      this.ensurePopover();
      this.bindEvents();
    } catch {
      // Glossary is progressive enhancement; fail quietly if unavailable.
    }
  }

  getLanguages() {
    return this.languages;
  }

  isActive() {
    return Boolean(this.activeCode && this.activePack && this.regex);
  }

  async setLanguage(code) {
    const clean = typeof code === 'string' ? code.trim() : '';
    this.hide();
    if (!clean) {
      this.activeCode = '';
      this.activePack = null;
      return;
    }
    if (!this.languages.some((l) => l.code === clean)) {
      this.activeCode = '';
      this.activePack = null;
      return;
    }
    if (this.packCache.has(clean)) {
      this.activeCode = clean;
      this.activePack = this.packCache.get(clean);
      return;
    }
    try {
      const res = await fetch(`./data/glossary/${encodeURIComponent(clean)}.json`, {
        cache: 'no-cache',
        credentials: 'same-origin',
      });
      if (!res.ok) return;
      const pack = await res.json();
      this.packCache.set(clean, pack);
      this.activeCode = clean;
      this.activePack = pack;
    } catch {
      this.activeCode = '';
      this.activePack = null;
    }
  }

  annotateHtml(plainText) {
    const raw = String(plainText ?? '');
    if (!this.isActive() || !raw) return esc(raw);

    this.regex.lastIndex = 0;
    let out = '';
    let lastIndex = 0;
    let match;

    while ((match = this.regex.exec(raw)) !== null) {
      const prefix = match[1];
      const matched = match[2];
      const matchStart = match.index + prefix.length;
      const matchEnd = matchStart + matched.length;
      const termId = this.aliasToId.get(matched.toLowerCase());

      if (!termId || !this.activePack.entries?.[termId]) {
        continue;
      }

      out += esc(raw.slice(lastIndex, matchStart));
      out += `<span class="gterm" tabindex="0" role="button" data-gterm="${esc(termId)}">${esc(matched)}</span>`;
      lastIndex = matchEnd;
    }

    out += esc(raw.slice(lastIndex));
    return out;
  }

  ensurePopover() {
    if (this.popover) return;
    const el = document.createElement('div');
    el.id = 'glossary-popover';
    el.className = 'glossary-popover';
    el.setAttribute('role', 'tooltip');
    el.hidden = true;
    document.body.appendChild(el);
    this.popover = el;

    el.addEventListener('mouseenter', () => {
      if (this.hideTimer) {
        clearTimeout(this.hideTimer);
        this.hideTimer = null;
      }
    });
    el.addEventListener('mouseleave', () => {
      if (!this.pinned) this.scheduleHide();
    });
  }

  bindEvents() {
    if (this.bound) return;
    this.bound = true;

    document.addEventListener('mouseover', (e) => {
      if (!this.isActive() || this.pinned) return;
      const target = e.target.closest?.('.gterm');
      if (!target) return;
      if (this.hideTimer) {
        clearTimeout(this.hideTimer);
        this.hideTimer = null;
      }
      this.show(target, false);
    });

    document.addEventListener('mouseout', (e) => {
      if (!this.isActive() || this.pinned) return;
      const target = e.target.closest?.('.gterm');
      if (!target) return;
      const related = e.relatedTarget;
      if (related && (target.contains(related) || this.popover?.contains(related))) return;
      this.scheduleHide();
    });

    document.addEventListener('click', (e) => {
      if (!this.isActive()) return;

      // Keep popover open if clicking inside it (except close button)
      if (this.popover && this.popover.contains(e.target)) {
        if (e.target.closest('.glossary-close-btn')) {
          this.hide();
        }
        return;
      }

      const target = e.target.closest?.('.gterm');
      if (target) {
        // Inside interactive map/outline cards, let clicks expand/open the card normally.
        if (target.closest('.cat-card, .topic-node')) {
          return;
        }
        e.stopPropagation();
        if (this.pinned && this.activeAnchor === target) {
          this.hide();
        } else {
          this.show(target, true);
        }
        return;
      }

      if (this.isOpen()) {
        this.hide();
      }
    });

    document.addEventListener('focusin', (e) => {
      if (!this.isActive() || this.pinned) return;
      const target = e.target.closest?.('.gterm');
      if (!target || target.closest('.cat-card, .topic-node')) return;
      this.show(target, false);
    });

    document.addEventListener('keydown', (e) => {
      if (!this.isActive()) return;
      const target = e.target.closest?.('.gterm');
      if (!target || target.closest('.cat-card, .topic-node')) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        if (this.pinned && this.activeAnchor === target) {
          this.hide();
        } else {
          this.show(target, true);
        }
      }
    });

    document.addEventListener('scroll', () => {
      if (this.isOpen() && !this.pinned) {
        this.hide();
      } else if (this.isOpen() && this.pinned && this.activeAnchor) {
        this.positionPopover(this.activeAnchor);
      }
    }, true);

    window.addEventListener('resize', () => {
      if (this.isOpen() && this.activeAnchor) {
        this.positionPopover(this.activeAnchor);
      }
    });
  }

  scheduleHide() {
    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => {
      if (!this.pinned) this.hide();
    }, 160);
  }

  isOpen() {
    return Boolean(this.popover && !this.popover.hidden);
  }

  hide() {
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
    this.pinned = false;
    if (this.activeAnchor) {
      this.activeAnchor.classList.remove('is-active');
      this.activeAnchor = null;
    }
    if (this.popover) {
      this.popover.hidden = true;
    }
  }

  show(anchorEl, pinned) {
    if (!this.isActive() || !this.popover) return;
    const termId = anchorEl.dataset.gterm;
    const term = this.termMap.get(termId);
    const entry = this.activePack.entries?.[termId];
    if (!term || !entry) return;

    if (this.activeAnchor && this.activeAnchor !== anchorEl) {
      this.activeAnchor.classList.remove('is-active');
    }
    this.activeAnchor = anchorEl;
    this.pinned = Boolean(pinned);
    anchorEl.classList.add('is-active');

    const langMeta = this.languages.find((l) => l.code === this.activeCode);
    const langLabel = langMeta ? `${langMeta.code.toUpperCase()} · ${langMeta.nativeName}` : this.activeCode.toUpperCase();
    const examplePrefix = this.activePack.ui?.examplePrefix || 'Example:';

    this.popover.dir = langMeta?.dir || 'ltr';
    this.popover.innerHTML = `
      <div class="glossary-pop-head">
        <span class="glossary-lang-pill">${esc(langLabel)}</span>
        <span class="glossary-term-ref">${esc(term.en)} · ${esc(term.sv)}</span>
        ${this.pinned ? '<button type="button" class="glossary-close-btn" aria-label="Close explanation">✕</button>' : ''}
      </div>
      <div class="glossary-pop-term">${esc(entry.term)}</div>
      <p class="glossary-pop-desc">${esc(entry.explanation)}</p>
      ${entry.example ? `<div class="glossary-pop-example"><span class="glossary-ex-label">${esc(examplePrefix)}</span> ${esc(entry.example)}</div>` : ''}
    `;

    this.popover.hidden = false;
    this.positionPopover(anchorEl);
  }

  positionPopover(anchorEl) {
    if (!this.popover || !anchorEl || !document.body.contains(anchorEl)) {
      this.hide();
      return;
    }
    const pad = 12;
    const gap = 8;
    const aRect = anchorEl.getBoundingClientRect();
    const popRect = this.popover.getBoundingClientRect();

    let left = aRect.left + aRect.width / 2 - popRect.width / 2;
    left = Math.max(pad, Math.min(window.innerWidth - popRect.width - pad, left));

    let top = aRect.bottom + gap;
    if (top + popRect.height > window.innerHeight - pad && aRect.top - gap - popRect.height >= pad) {
      top = aRect.top - gap - popRect.height;
    } else if (top + popRect.height > window.innerHeight - pad) {
      top = Math.max(pad, window.innerHeight - popRect.height - pad);
    }

    this.popover.style.left = `${Math.round(left)}px`;
    this.popover.style.top = `${Math.round(top)}px`;
  }
}
