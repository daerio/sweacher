const STORAGE_PREFIX = 'sweacher_state_v1_';
const VALID_THEMES = new Set(['light', 'dark', 'black']);

const defaultTopicProgress = () => ({
  status: 'not_started', // 'not_started' | 'in_progress' | 'mastered'
  bookmarked: false,
  checkedCriteria: [],
  solvedIds: [],
  missedIds: [],
  practiceHistory: {}, // backward-compat
  srs: {
    intervalDays: 0,
    ease: 2.5,
    nextReviewAt: null,
    weak: false,
    reviewCount: 0,
  },
  updatedAt: null,
});

const todayIso = () => new Date().toISOString().slice(0, 10);

const defaultState = () => ({
  version: 1,
  theme: window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  helperLanguage: '',
  expandedCategories: [], // Calm bird's-eye first: categories collapsed on initial open
  dailyGoal: {
    enabled: false,
    target: 2,
    date: todayIso(),
    completedTopicIds: [],
  },
  progress: {}, // { [topicId]: topicProgress }
  moduleTests: {}, // { [categoryId]: { bestScore, lastScore, total, passed, attempts, lastTakenAt } }
});

function normalizeState(parsed) {
  const base = defaultState();
  if (!parsed || typeof parsed !== 'object') return base;
  const merged = {
    ...base,
    ...parsed,
    theme: VALID_THEMES.has(parsed.theme) ? parsed.theme : base.theme,
    helperLanguage: typeof parsed.helperLanguage === 'string' ? parsed.helperLanguage : '',
    dailyGoal: {
      ...base.dailyGoal,
      ...(parsed.dailyGoal || {}),
    },
    progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
    moduleTests: parsed.moduleTests && typeof parsed.moduleTests === 'object' ? parsed.moduleTests : {},
    expandedCategories: Array.isArray(parsed.expandedCategories) ? parsed.expandedCategories : [],
  };
  if (merged.dailyGoal.date !== todayIso()) {
    merged.dailyGoal.date = todayIso();
    merged.dailyGoal.completedTopicIds = [];
  }
  return merged;
}

export class AppState {
  constructor(username = 'default', onSyncStatus = null) {
    this.storageKey = `${STORAGE_PREFIX}${username}`;
    this.onSyncStatus = onSyncStatus;
    this.data = this.load();
    this.listeners = new Set();
    this.syncTimer = null;
    this.syncEnabled = false;
  }

  load() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return defaultState();
      return normalizeState(JSON.parse(raw));
    } catch {
      return defaultState();
    }
  }

  hydrateFromServer(serverState) {
    this.syncEnabled = true;
    if (serverState && typeof serverState === 'object') {
      this.data = normalizeState(serverState);
      this.saveLocal();
      this.setSyncStatus('Synced to your account');
    } else {
      // First login for this account: push initial/local state up so server has a baseline
      this.saveLocal();
      this.pushToServer();
    }
  }

  setSyncStatus(text) {
    if (typeof this.onSyncStatus === 'function') this.onSyncStatus(text);
  }

  saveLocal() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.data));
    } catch {
      // Storage unavailable; keep in-memory state working calmly.
    }
  }

  scheduleSync() {
    if (!this.syncEnabled) return;
    this.setSyncStatus('Saving…');
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => this.pushToServer(), 400);
  }

  async pushToServer() {
    if (!this.syncEnabled) return;
    try {
      const res = await fetch('./api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ state: this.data }),
      });
      if (res.status === 401) {
        window.location.replace('./login');
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      this.setSyncStatus('Synced to your account');
    } catch {
      this.setSyncStatus('Offline — saved locally');
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(reason = 'update') {
    this.saveLocal();
    this.scheduleSync();
    for (const fn of this.listeners) fn(reason, this.data);
  }

  getTopic(topicId) {
    const entry = this.data.progress[topicId];
    if (!entry) return defaultTopicProgress();
    return {
      ...defaultTopicProgress(),
      ...entry,
      srs: { ...defaultTopicProgress().srs, ...(entry.srs || {}) },
      solvedIds: Array.isArray(entry.solvedIds) ? entry.solvedIds : [],
      missedIds: Array.isArray(entry.missedIds) ? entry.missedIds : [],
      practiceHistory: { ...(entry.practiceHistory || {}) },
      checkedCriteria: Array.isArray(entry.checkedCriteria) ? entry.checkedCriteria : [],
    };
  }

  touchDailyGoal(topicId) {
    const g = this.data.dailyGoal;
    if (g.date !== todayIso()) {
      g.date = todayIso();
      g.completedTopicIds = [];
    }
    if (!g.completedTopicIds.includes(topicId)) {
      g.completedTopicIds.push(topicId);
    }
  }

  setStatus(topicId, status) {
    const entry = this.getTopic(topicId);
    entry.status = status;
    entry.updatedAt = new Date().toISOString();
    if (status === 'mastered' && !entry.srs.nextReviewAt) {
      entry.srs.intervalDays = 3;
      entry.srs.nextReviewAt = Date.now() + 3 * 86400000;
    }
    if (status === 'in_progress' || status === 'mastered') {
      this.touchDailyGoal(topicId);
    }
    this.data.progress[topicId] = entry;
    this.emit('progress');
  }

  toggleBookmark(topicId) {
    const entry = this.getTopic(topicId);
    entry.bookmarked = !entry.bookmarked;
    entry.updatedAt = new Date().toISOString();
    this.data.progress[topicId] = entry;
    this.emit('progress');
  }

  toggleCriterion(topicId, idx) {
    const entry = this.getTopic(topicId);
    const set = new Set(entry.checkedCriteria);
    if (set.has(idx)) set.delete(idx);
    else set.add(idx);
    entry.checkedCriteria = [...set].sort((a, b) => a - b);
    entry.updatedAt = new Date().toISOString();
    if (entry.status === 'not_started' && entry.checkedCriteria.length > 0) {
      entry.status = 'in_progress';
      this.touchDailyGoal(topicId);
    }
    this.data.progress[topicId] = entry;
    this.emit('progress');
  }

  recordPractice(topicId, questionId, correct) {
    const entry = this.getTopic(topicId);
    const qid = String(questionId);
    const solved = new Set(entry.solvedIds);
    const missed = new Set(entry.missedIds);
    if (correct) {
      solved.add(qid);
      missed.delete(qid);
    } else {
      missed.add(qid);
    }
    entry.solvedIds = [...solved];
    entry.missedIds = [...missed];

    if (entry.status === 'not_started') {
      entry.status = 'in_progress';
    }
    entry.srs.weak = !correct ? true : entry.srs.weak;
    if (!correct) {
      entry.srs.intervalDays = 1;
      entry.srs.nextReviewAt = Date.now() + 86400000 * 0.25;
    } else if (!entry.srs.nextReviewAt) {
      entry.srs.intervalDays = 2;
      entry.srs.nextReviewAt = Date.now() + 86400000 * 2;
    }
    entry.updatedAt = new Date().toISOString();
    this.touchDailyGoal(topicId);
    this.data.progress[topicId] = entry;
    this.emit('progress');
  }

  recordModuleTest(categoryId, score, total = 10) {
    if (!this.data.moduleTests || typeof this.data.moduleTests !== 'object') {
      this.data.moduleTests = {};
    }
    const prev = this.data.moduleTests[categoryId] || { bestScore: 0, attempts: 0, passed: false };
    const passed = score >= Math.ceil(total * 0.8);
    this.data.moduleTests[categoryId] = {
      bestScore: Math.max(prev.bestScore || 0, score),
      lastScore: score,
      total,
      passed: Boolean(prev.passed || passed),
      attempts: (prev.attempts || 0) + 1,
      lastTakenAt: new Date().toISOString(),
    };
    this.emit('progress');
  }

  updateSrs(topicId, srs) {
    const entry = this.getTopic(topicId);
    entry.srs = srs;
    entry.updatedAt = new Date().toISOString();
    this.touchDailyGoal(topicId);
    this.data.progress[topicId] = entry;
    this.emit('progress');
  }

  toggleCategoryExpanded(catId) {
    const set = new Set(this.data.expandedCategories);
    if (set.has(catId)) set.delete(catId);
    else set.add(catId);
    this.data.expandedCategories = [...set];
    this.emit('layout');
  }

  setExpandedCategories(catIds) {
    this.data.expandedCategories = [...new Set(catIds)];
    this.emit('layout');
  }

  ensureCategoryExpanded(catId) {
    if (!this.data.expandedCategories.includes(catId)) {
      this.data.expandedCategories.push(catId);
      this.emit('layout');
    }
  }

  setTheme(theme) {
    this.data.theme = VALID_THEMES.has(theme) ? theme : 'light';
    this.emit('theme');
  }

  setHelperLanguage(code) {
    this.data.helperLanguage = typeof code === 'string' ? code.trim() : '';
    this.emit('language');
  }

  setDailyGoal(enabled, target) {
    this.data.dailyGoal.enabled = Boolean(enabled);
    this.data.dailyGoal.target = Math.max(1, Math.min(15, Number(target) || 2));
    this.emit('goal');
  }

  exportJson() {
    return JSON.stringify(this.data, null, 2);
  }

  importJson(raw) {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.progress !== 'object') {
      throw new Error('Invalid backup file format.');
    }
    this.data = normalizeState(parsed);
    this.emit('import');
  }

  resetProgress() {
    this.data.progress = {};
    this.data.moduleTests = {};
    this.data.dailyGoal.completedTopicIds = [];
    this.emit('reset');
  }
}
