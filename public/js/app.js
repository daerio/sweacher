import { AppState } from './state.js';
import { getDueTopics, recommendNextTopic } from './srs.js';
import { GrammarMap } from './map.js';
import { DetailDrawer } from './detail.js';
import { GrammarSearch } from './search.js';
import { ReviewModal } from './review.js';
import { ModuleExamModal } from './exam.js';
import { GrammarGlossary } from './glossary.js';

const showError = (msg) => {
  const el = document.getElementById('app-error');
  el.textContent = msg;
  el.hidden = false;
};

async function init() {
  // 1. Require authenticated session first
  let currentUser;
  try {
    const meRes = await fetch('./api/me', { cache: 'no-store', credentials: 'same-origin' });
    if (meRes.status === 401) {
      window.location.replace('./login');
      return;
    }
    if (!meRes.ok) throw new Error(`HTTP ${meRes.status}`);
    const meData = await meRes.json();
    currentUser = meData.user;
  } catch (err) {
    showError(`Could not verify session (${err.message}).`);
    return;
  }

  // 2. Load curriculum and synced server state in parallel
  let curriculum;
  let serverState = null;
  try {
    const [curRes, stRes] = await Promise.all([
      fetch('./data/curriculum.json', { cache: 'no-cache', credentials: 'same-origin' }),
      fetch('./api/state', { cache: 'no-store', credentials: 'same-origin' }),
    ]);
    if (curRes.status === 401 || stRes.status === 401) {
      window.location.replace('./login');
      return;
    }
    if (!curRes.ok) throw new Error(`HTTP ${curRes.status}`);
    curriculum = await curRes.json();
    if (stRes.ok) {
      const stData = await stRes.json();
      serverState = stData.state || null;
    }
  } catch (err) {
    showError(`Could not load Swedish grammar curriculum (${err.message}).`);
    return;
  }

  const syncLine = document.getElementById('sync-status-line');
  const state = new AppState(currentUser.username, (statusText) => {
    if (syncLine) syncLine.textContent = statusText;
  });
  state.hydrateFromServer(serverState);

  const glossary = new GrammarGlossary();
  await glossary.init();
  await glossary.setLanguage(state.data.helperLanguage);

  const userPill = document.getElementById('user-pill');
  if (userPill) {
    userPill.textContent = currentUser.displayName || currentUser.username;
    userPill.hidden = false;
  }

  document.getElementById('logout-btn').addEventListener('click', async () => {
    try {
      await fetch('./api/logout', { method: 'POST', credentials: 'same-origin' });
    } finally {
      window.location.replace('./login');
    }
  });

  const themeSelect = document.getElementById('theme-select');
  const applyTheme = () => {
    const theme = ['light', 'dark', 'black'].includes(state.data.theme) ? state.data.theme : 'light';
    document.documentElement.dataset.theme = theme;
    if (themeSelect) themeSelect.value = theme;
    try {
      localStorage.setItem('sweacher_last_theme', theme);
    } catch {
      // ignore storage errors
    }
  };
  applyTheme();

  const updateProgressSummary = () => {
    const total = curriculum.topics.length;
    const mastered = curriculum.topics.filter((t) => state.getTopic(t.id).status === 'mastered').length;
    const pct = total ? Math.round((mastered / total) * 100) : 0;
    document.getElementById('overall-progress-fill').style.width = `${pct}%`;
    document.getElementById('overall-progressbar').setAttribute('aria-valuenow', String(pct));
    document.getElementById('overall-progress-label').textContent = `${mastered} / ${total} mastered`;

    const dueCount = getDueTopics(curriculum, state).length;
    const badge = document.getElementById('review-badge');
    badge.textContent = String(dueCount);
    badge.hidden = dueCount === 0;

    const goalChip = document.getElementById('daily-goal-chip');
    if (state.data.dailyGoal.enabled) {
      const done = state.data.dailyGoal.completedTopicIds.length;
      const target = state.data.dailyGoal.target;
      goalChip.hidden = false;
      goalChip.textContent = `Today: ${done}/${target}`;
    } else {
      goalChip.hidden = true;
    }
  };

  let map;
  let drawer;
  let examModal;

  const openTopic = (topicId, updateHash = true) => {
    if (!curriculum.topics.some((t) => t.id === topicId)) return;
    map.focusTopic(topicId);
    map.setSelectedTopic(topicId);
    drawer.open(topicId);
    if (updateHash && window.location.hash !== `#topic=${topicId}`) {
      history.replaceState(null, '', `#topic=${topicId}`);
    }
  };

  examModal = new ModuleExamModal({
    modal: document.getElementById('exam-modal'),
    titleEl: document.getElementById('exam-modal-title'),
    bodyEl: document.getElementById('exam-body'),
    closeBtn: document.getElementById('exam-close-btn'),
    curriculum,
    state,
    onOpenTopic: (id) => openTopic(id),
  });

  map = new GrammarMap({
    viewport: document.getElementById('map-view'),
    canvas: document.getElementById('map-canvas'),
    edgesSvg: document.getElementById('map-edges'),
    nodesEl: document.getElementById('map-nodes'),
    outlineEl: document.getElementById('outline-view'),
    zoomReadout: document.getElementById('zoom-level'),
    emptyToast: document.getElementById('map-empty-toast'),
    curriculum,
    state,
    glossary,
    onSelectTopic: (id) => openTopic(id),
    onStartModuleTest: (catId) => examModal.open(catId),
  });

  drawer = new DetailDrawer({
    drawer: document.getElementById('detail-drawer'),
    backdrop: document.getElementById('drawer-backdrop'),
    contentEl: document.getElementById('detail-content'),
    curriculum,
    state,
    glossary,
    onNavigateTopic: (id) => openTopic(id),
    onClose: () => {
      map.setSelectedTopic(null);
      if (window.location.hash.startsWith('#topic=')) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    },
  });

  new GrammarSearch({
    input: document.getElementById('search-input'),
    resultsEl: document.getElementById('search-results'),
    curriculum,
    onSelectTopic: (id) => openTopic(id),
  });

  const reviewModal = new ReviewModal({
    modal: document.getElementById('review-modal'),
    bodyEl: document.getElementById('review-body'),
    closeBtn: document.getElementById('review-close-btn'),
    curriculum,
    state,
    onOpenTopic: (id) => openTopic(id),
  });

  // Initial render + fit bird's-eye map cleanly
  map.render();
  updateProgressSummary();
  requestAnimationFrame(() => map.fitAll());
  window.addEventListener('resize', () => {
    if (!document.getElementById('map-view').hidden && !drawer.currentTopicId) {
      map.fitAll();
    }
  });

  // Subscribe to state updates
  state.subscribe(async (reason) => {
    if (reason === 'theme' || reason === 'import') applyTheme();
    updateProgressSummary();
    if (reason === 'language' || reason === 'import' || reason === 'reset') {
      await glossary.setLanguage(state.data.helperLanguage);
      map.render();
      drawer.refreshIfOpen();
      if (reason === 'import' || reason === 'reset') {
        requestAnimationFrame(() => map.fitAll());
      }
      return;
    }
    if (reason !== 'theme' && reason !== 'goal') {
      map.render();
    }
  });

  // Topbar controls
  document.getElementById('continue-btn').addEventListener('click', () => {
    const rec = recommendNextTopic(curriculum, state);
    if (rec) openTopic(rec.id);
  });

  document.getElementById('review-btn').addEventListener('click', () => reviewModal.open());

  // Filter pills
  document.querySelectorAll('.filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('is-active'));
      pill.classList.add('is-active');
      map.setFilter(pill.dataset.filter);
    });
  });

  // Map / Outline view toggle
  const mapViewEl = document.getElementById('map-view');
  const outlineViewEl = document.getElementById('outline-view');
  const viewMapBtn = document.getElementById('view-map-btn');
  const viewOutlineBtn = document.getElementById('view-outline-btn');

  viewMapBtn.addEventListener('click', () => {
    mapViewEl.hidden = false;
    outlineViewEl.hidden = true;
    viewMapBtn.classList.add('is-active');
    viewOutlineBtn.classList.remove('is-active');
    requestAnimationFrame(() => map.fitAll());
  });
  viewOutlineBtn.addEventListener('click', () => {
    mapViewEl.hidden = true;
    outlineViewEl.hidden = false;
    viewOutlineBtn.classList.add('is-active');
    viewMapBtn.classList.remove('is-active');
  });

  // Map controls
  document.getElementById('expand-all-btn').addEventListener('click', () => {
    state.setExpandedCategories(curriculum.categories.map((c) => c.id));
    requestAnimationFrame(() => map.fitAll());
  });
  document.getElementById('collapse-all-btn').addEventListener('click', () => {
    state.setExpandedCategories([]);
    requestAnimationFrame(() => map.fitAll());
  });
  document.getElementById('zoom-in-btn').addEventListener('click', () => map.zoomBy(1.18));
  document.getElementById('zoom-out-btn').addEventListener('click', () => map.zoomBy(0.84));
  document.getElementById('fit-btn').addEventListener('click', () => map.fitAll());

  // Settings modal
  const settingsModal = document.getElementById('settings-modal');
  const helperLangSelect = document.getElementById('helper-lang-select');
  const goalEnabled = document.getElementById('goal-enabled-input');
  const goalTarget = document.getElementById('goal-target-input');
  const feedback = document.getElementById('settings-feedback');

  if (themeSelect) {
    themeSelect.value = state.data.theme || 'light';
    themeSelect.addEventListener('change', () => {
      state.setTheme(themeSelect.value);
    });
  }

  if (helperLangSelect) {
    for (const lang of glossary.getLanguages()) {
      const opt = document.createElement('option');
      opt.value = lang.code;
      opt.textContent = `${lang.name} (${lang.nativeName})`;
      helperLangSelect.appendChild(opt);
    }
    helperLangSelect.value = state.data.helperLanguage || '';
    helperLangSelect.addEventListener('change', () => {
      state.setHelperLanguage(helperLangSelect.value);
    });
  }

  document.getElementById('settings-btn').addEventListener('click', () => {
    if (themeSelect) themeSelect.value = state.data.theme || 'light';
    if (helperLangSelect) helperLangSelect.value = state.data.helperLanguage || '';
    goalEnabled.checked = state.data.dailyGoal.enabled;
    goalTarget.value = String(state.data.dailyGoal.target);
    feedback.textContent = '';
    settingsModal.hidden = false;
  });
  document.getElementById('settings-close-btn').addEventListener('click', () => {
    settingsModal.hidden = true;
  });
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) settingsModal.hidden = true;
  });
  goalEnabled.addEventListener('change', () => state.setDailyGoal(goalEnabled.checked, goalTarget.value));
  goalTarget.addEventListener('change', () => state.setDailyGoal(goalEnabled.checked, goalTarget.value));

  document.getElementById('export-btn').addEventListener('click', () => {
    const blob = new Blob([state.exportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `swedish-grammar-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    feedback.textContent = 'Progress exported.';
  });

  document.getElementById('import-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      state.importJson(text);
      feedback.textContent = 'Progress imported cleanly.';
    } catch (err) {
      feedback.textContent = `Import failed: ${err.message}`;
    } finally {
      e.target.value = '';
    }
  });

  document.getElementById('reset-btn').addEventListener('click', () => {
    if (window.confirm('Reset all progress, bookmarks, and review schedules for your account?')) {
      state.resetProgress();
      feedback.textContent = 'Progress reset.';
    }
  });

  // Change password form inside Settings modal
  const pwForm = document.getElementById('password-form');
  const pwCurrent = document.getElementById('pw-current');
  const pwNew = document.getElementById('pw-new');
  const pwFeedback = document.getElementById('pw-feedback');
  pwForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    pwFeedback.textContent = 'Updating…';
    try {
      const res = await fetch('./api/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          currentPassword: pwCurrent.value,
          newPassword: pwNew.value,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        pwFeedback.textContent = data.error || 'Could not update password.';
        return;
      }
      pwCurrent.value = '';
      pwNew.value = '';
      pwFeedback.textContent = 'Password updated. Other sessions signed out.';
    } catch {
      pwFeedback.textContent = 'Network error. Please try again.';
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && tag !== 'INPUT' && tag !== 'TEXTAREA') {
      e.preventDefault();
      document.getElementById('search-input').focus();
    } else if (e.key === 'Escape') {
      if (glossary.isOpen()) glossary.hide();
      else if (!document.getElementById('exam-modal').hidden) examModal.close();
      else if (!settingsModal.hidden) settingsModal.hidden = true;
      else if (!document.getElementById('review-modal').hidden) reviewModal.close();
      else if (drawer.currentTopicId) drawer.close();
    }
  });

  // Deep link support (#topic=...)
  const openFromHash = () => {
    if (window.location.hash.startsWith('#topic=')) {
      const id = decodeURIComponent(window.location.hash.slice(7));
      openTopic(id, false);
    }
  };
  window.addEventListener('hashchange', openFromHash);
  openFromHash();
}

init();
