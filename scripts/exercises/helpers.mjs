/**
 * Shared helpers for deterministic, validated 4-option Swedish grammar MCQ banks.
 */

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle(arr, seed) {
  const out = [...arr];
  const rng = mulberry32(typeof seed === 'string' ? hashString(seed) : seed);
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Creates a strictly unique 4-option MCQ object from a correct answer + distractors.
 * Returns null if 4 unique non-empty options cannot be assembled.
 */
export function makeMcq({ id, topicId, prompt, correct, distractors, explanation }) {
  const c = String(correct ?? '').trim();
  const p = String(prompt ?? '').trim();
  const ex = String(explanation ?? '').trim();
  if (!c || !p || !ex) return null;

  const unique = [c];
  const seen = new Set([c.toLowerCase()]);
  for (const d of distractors || []) {
    const s = String(d ?? '').trim();
    if (!s || seen.has(s.toLowerCase())) continue;
    seen.add(s.toLowerCase());
    unique.push(s);
    if (unique.length === 4) break;
  }
  if (unique.length !== 4) return null;

  const shuffled = seededShuffle(unique, `${topicId}|${p}|${c}`);
  const answerIndex = shuffled.indexOf(c);
  return {
    id,
    type: 'mcq',
    topicId,
    prompt: p,
    options: shuffled,
    answerIndex,
    explanation: ex,
  };
}

/**
 * Ensures an array of candidate MCQs contains exact `targetCount` unique questions
 * (deduplicated by normalized prompt + correct answer).
 */
export function finalizeBank(candidates, { prefix, topicId, targetCount }) {
  const seenKeys = new Set();
  const out = [];
  for (const cand of candidates) {
    if (!cand) continue;
    const correct = cand.options?.[cand.answerIndex] ?? '';
    const key = `${cand.prompt.trim().toLowerCase()}||${String(correct).trim().toLowerCase()}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    out.push({
      ...cand,
      id: `${prefix}-${out.length + 1}`,
      topicId: cand.topicId || topicId,
      type: 'mcq',
    });
    if (out.length === targetCount) break;
  }
  return out;
}

/**
 * Helper to generate rich prompt variations across structured fact tuples.
 * Each tuple builder receives (item, styleIdx, variantIdx) and returns makeMcq args.
 */
export function expandPatterns(topicId, items, builders, targetCount = 50, fallbackPrefix = 'ex') {
  const candidates = [];
  for (let pass = 0; pass < builders.length + 4 && candidates.length < targetCount * 2; pass += 1) {
    const builder = builders[pass % builders.length];
    const order = seededShuffle(items, `${topicId}-pass-${pass}`);
    for (let i = 0; i < order.length; i += 1) {
      const spec = builder(order[i], pass, i);
      if (!spec) continue;
      candidates.push(
        makeMcq({
          id: `${topicId}-${fallbackPrefix}-${candidates.length + 1}`,
          topicId,
          ...spec,
        })
      );
    }
  }
  return finalizeBank(candidates, { prefix: topicId, topicId, targetCount });
}
