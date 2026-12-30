const DAY_MS = 86400000;

/**
 * Calm SM-2-lite spaced repetition update.
 * quality: 'tricky' | 'good' | 'easy'
 */
export function scheduleNextReview(prevSrs, quality) {
  const srs = {
    intervalDays: prevSrs?.intervalDays || 0,
    ease: prevSrs?.ease || 2.5,
    reviewCount: (prevSrs?.reviewCount || 0) + 1,
    weak: Boolean(prevSrs?.weak),
    nextReviewAt: null,
  };

  if (quality === 'tricky') {
    srs.intervalDays = 1;
    srs.ease = Math.max(1.3, srs.ease - 0.2);
    srs.weak = true;
    srs.nextReviewAt = Date.now() + DAY_MS;
  } else if (quality === 'good') {
    srs.intervalDays = srs.intervalDays <= 0 ? 3 : Math.round(srs.intervalDays * srs.ease);
    srs.weak = false;
    srs.nextReviewAt = Date.now() + srs.intervalDays * DAY_MS;
  } else {
    // easy
    srs.ease = Math.min(3.2, srs.ease + 0.15);
    srs.intervalDays = srs.intervalDays <= 0 ? 7 : Math.round(srs.intervalDays * srs.ease * 1.3);
    srs.weak = false;
    srs.nextReviewAt = Date.now() + srs.intervalDays * DAY_MS;
  }

  return srs;
}

export function isTopicDue(topicProgress, now = Date.now()) {
  if (!topicProgress) return false;
  if (topicProgress.srs?.weak) return true;
  if (topicProgress.srs?.nextReviewAt && topicProgress.srs.nextReviewAt <= now) return true;
  return false;
}

export function getDueTopics(curriculum, appState) {
  const now = Date.now();
  return curriculum.topics.filter((t) => isTopicDue(appState.getTopic(t.id), now));
}

export function formatNextReview(srs) {
  if (!srs || !srs.nextReviewAt) return 'Not scheduled yet';
  const diffDays = Math.round((srs.nextReviewAt - Date.now()) / DAY_MS);
  if (srs.weak) return 'Marked as tricky — review soon';
  if (diffDays <= 0) return 'Due for a calm review today';
  if (diffDays === 1) return 'Next review tomorrow';
  return `Next review in ${diffDays} days`;
}

/**
 * Recommends the next calm step:
 * 1. First topic currently 'in_progress'
 * 2. First 'not_started' topic inside a category whose prerequisites are mostly mastered
 * 3. First 'not_started' topic overall
 * 4. First due topic
 */
export function recommendNextTopic(curriculum, appState) {
  const inProgress = curriculum.topics.find((t) => appState.getTopic(t.id).status === 'in_progress');
  if (inProgress) return inProgress;

  const catMasteredRatio = new Map();
  for (const cat of curriculum.categories) {
    const topics = curriculum.topics.filter((t) => t.categoryId === cat.id);
    const mastered = topics.filter((t) => appState.getTopic(t.id).status === 'mastered').length;
    catMasteredRatio.set(cat.id, topics.length ? mastered / topics.length : 1);
  }

  const prereqMap = new Map();
  for (const edge of curriculum.edges) {
    if (edge.type === 'prerequisite') {
      if (!prereqMap.has(edge.to)) prereqMap.set(edge.to, []);
      prereqMap.get(edge.to).push(edge.from);
    }
  }

  for (const cat of curriculum.categories) {
    const prereqs = prereqMap.get(cat.id) || [];
    const ready = prereqs.every((pId) => (catMasteredRatio.get(pId) || 0) >= 0.5);
    if (!ready) continue;
    const next = curriculum.topics.find(
      (t) => t.categoryId === cat.id && appState.getTopic(t.id).status === 'not_started'
    );
    if (next) return next;
  }

  const anyNotStarted = curriculum.topics.find((t) => appState.getTopic(t.id).status === 'not_started');
  if (anyNotStarted) return anyNotStarted;

  const due = getDueTopics(curriculum, appState);
  return due[0] || curriculum.topics[0];
}
