const bankCache = new Map();

function shuffleArray(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function shuffleOptions(question) {
  const correctText = question.options[question.answerIndex];
  const shuffled = shuffleArray(question.options);
  return {
    ...question,
    options: shuffled,
    answerIndex: shuffled.indexOf(correctText),
  };
}

export async function loadCategoryBank(categoryId) {
  if (bankCache.has(categoryId)) return bankCache.get(categoryId);
  const res = await fetch(`./data/exercises/${encodeURIComponent(categoryId)}.json`, {
    cache: 'no-cache',
    credentials: 'same-origin',
  });
  if (res.status === 401) {
    window.location.replace('./login');
    throw new Error('Authentication required');
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  bankCache.set(categoryId, data);
  return data;
}

/**
 * Picks `count` random 4-option MCQs from a topic's 50-question bank.
 * Priority: missed questions → unseen questions → solved questions.
 */
export function pickTopicQuestions(allQuestions, topicProgress, count = 5) {
  if (!Array.isArray(allQuestions) || allQuestions.length === 0) return [];
  const solvedSet = new Set(topicProgress?.solvedIds || []);
  const missedSet = new Set(topicProgress?.missedIds || []);

  const missed = shuffleArray(allQuestions.filter((q) => missedSet.has(q.id)));
  const unseen = shuffleArray(allQuestions.filter((q) => !missedSet.has(q.id) && !solvedSet.has(q.id)));
  const solved = shuffleArray(allQuestions.filter((q) => solvedSet.has(q.id) && !missedSet.has(q.id)));

  return [...missed, ...unseen, ...solved].slice(0, count).map(shuffleOptions);
}

/**
 * Picks `count` (10) unique 4-option MCQs balanced across a module:
 * ~4 from dedicated cross-topic `moduleExam` + ~6 spread evenly across all topics.
 */
export function pickModuleExamQuestions(moduleBank, catTopicIds, state, count = 10) {
  const chosen = [];
  const usedPrompts = new Set();

  const tryAdd = (q) => {
    if (!q || chosen.length >= count) return false;
    const key = q.prompt.trim().toLowerCase();
    if (usedPrompts.has(key)) return false;
    usedPrompts.add(key);
    chosen.push(shuffleOptions(q));
    return true;
  };

  // 1. Draw up to 4 cross-topic module exam questions
  const examPool = shuffleArray(moduleBank.moduleExam || []);
  const examTarget = Math.min(4, Math.max(2, count - catTopicIds.length), examPool.length);
  for (const q of examPool) {
    if (chosen.length >= examTarget) break;
    tryAdd(q);
  }

  // 2. Round-robin across every topic in the category (preferring missed/unseen)
  const shuffledTopics = shuffleArray(catTopicIds);
  const perTopicQueues = shuffledTopics.map((tid) => {
    const bank = moduleBank.topics?.[tid] || [];
    const prog = state.getTopic(tid);
    return pickTopicQuestions(bank, prog, bank.length);
  });

  let round = 0;
  while (chosen.length < count && round < 50) {
    let added = false;
    for (const queue of perTopicQueues) {
      if (chosen.length >= count) break;
      if (round < queue.length) {
        if (tryAdd(queue[round])) added = true;
      }
    }
    if (!added) break;
    round += 1;
  }

  // 3. Fallback from remaining cross-topic questions if needed
  for (const q of examPool) {
    if (chosen.length >= count) break;
    tryAdd(q);
  }

  return shuffleArray(chosen);
}
