import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateAllExercises } from './generate_exercises.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const topicsDir = path.join(dataDir, 'topics');
const outFile = path.join(rootDir, 'public', 'data', 'curriculum.json');

const EXPECTED_CATEGORY_COUNT = 12;
const EXPECTED_TOPIC_IDS = [
  // 1. Pronouns
  'pron-personal', 'pron-possessive', 'pron-reflexive', 'pron-relative',
  'pron-demonstrative', 'pron-interrogative', 'pron-indefinite',
  // 2. Nouns
  'noun-gender', 'noun-four-forms', 'noun-plurals', 'noun-definite-articles',
  'noun-compounds', 'noun-irregular', 'noun-countability',
  // 3. Adjectives
  'adj-agreement', 'adj-definiteness', 'adj-comparison', 'adj-irregular',
  'adj-as-nouns', 'adj-position',
  // 4. Verbs
  'verb-present', 'verb-past', 'verb-perfect', 'verb-future',
  'verb-infinitive-supine', 'verb-imperative', 'verb-modals', 'verb-irregular',
  'verb-particles', 'verb-passive', 'verb-subjunctive',
  // 5. Adverbs
  'adv-types', 'adv-vs-adj', 'adv-common', 'adv-sentence',
  // 6. Prepositions
  'prep-time', 'prep-place', 'prep-common', 'prep-fixed',
  // 7. Conjunctions
  'conj-coordinating', 'conj-subordinating', 'conj-bisats-huvudsats',
  // 8. Word Order
  'wo-v2', 'wo-subordinate', 'wo-inte', 'wo-adverbs', 'wo-inversion',
  // 9. Determiners
  'det-articles', 'det-demonstratives', 'det-quantifiers',
  // 10. Numerals
  'num-cardinal-ordinal', 'num-dates-times-ages',
  // 11. Particles
  'part-common', 'part-word-order',
  // 12. Advanced
  'adv-indirect-speech', 'adv-relative-clauses', 'adv-emphasis-focus',
  'adv-fixed-expressions', 'adv-style',
];

const errors = [];
const assert = (cond, msg) => {
  if (!cond) errors.push(msg);
};

const graph = JSON.parse(fs.readFileSync(path.join(dataDir, 'graph.json'), 'utf8'));
assert(Array.isArray(graph.categories), 'graph.categories must be an array');
assert(
  graph.categories.length === EXPECTED_CATEGORY_COUNT,
  `Expected ${EXPECTED_CATEGORY_COUNT} categories, got ${graph.categories.length}`
);

const categoryIds = new Set();
for (const cat of graph.categories) {
  assert(cat.id && !categoryIds.has(cat.id), `Duplicate or missing category id: ${cat.id}`);
  categoryIds.add(cat.id);
  for (const field of ['title', 'swedishTitle', 'shortSummary', 'color', 'icon', 'topicFile']) {
    assert(typeof cat[field] === 'string' && cat[field].trim().length > 0, `Category ${cat.id} missing ${field}`);
  }
}

for (const edge of graph.edges || []) {
  assert(categoryIds.has(edge.from), `Edge.from unknown category: ${edge.from}`);
  assert(categoryIds.has(edge.to), `Edge.to unknown category: ${edge.to}`);
  assert(['prerequisite', 'related'].includes(edge.type), `Invalid edge type: ${edge.type}`);
}

const allTopics = [];
const topicIds = new Set();

for (const cat of graph.categories) {
  const filePath = path.join(topicsDir, cat.topicFile);
  if (!fs.existsSync(filePath)) {
    errors.push(`Missing topic file: ${filePath}`);
    continue;
  }
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  assert(Array.isArray(raw), `${cat.topicFile} must export a JSON array of topics`);
  for (const topic of raw) {
    assert(topic.id && !topicIds.has(topic.id), `Duplicate or missing topic id: ${topic.id} in ${cat.topicFile}`);
    topicIds.add(topic.id);
    assert(topic.categoryId === cat.id, `Topic ${topic.id} has categoryId=${topic.categoryId}, expected ${cat.id}`);
    assert(typeof topic.order === 'number', `Topic ${topic.id} missing numeric order`);
    assert(typeof topic.title === 'string' && topic.title.trim().length > 0, `Topic ${topic.id} missing title`);
    assert(typeof topic.tagline === 'string' && topic.tagline.trim().length > 0, `Topic ${topic.id} missing tagline`);
    assert(typeof topic.shortSummary === 'string' && topic.shortSummary.trim().length >= 30, `Topic ${topic.id} shortSummary too short`);
    assert(Array.isArray(topic.fullExplanation) && topic.fullExplanation.length >= 2, `Topic ${topic.id} needs >= 2 fullExplanation entries`);
    assert(Array.isArray(topic.rules) && topic.rules.length >= 1, `Topic ${topic.id} needs >= 1 rule`);
    for (const r of topic.rules || []) {
      assert(typeof r.heading === 'string' && r.heading.trim().length > 0, `Topic ${topic.id} rule missing heading`);
      if (r.table) {
        assert(Array.isArray(r.table.headers) && r.table.headers.length >= 2, `Topic ${topic.id} rule table needs >= 2 headers`);
        assert(Array.isArray(r.table.rows) && r.table.rows.length >= 1, `Topic ${topic.id} rule table needs >= 1 row`);
      }
    }
    assert(Array.isArray(topic.examples) && topic.examples.length >= 6, `Topic ${topic.id} needs >= 6 examples (got ${topic.examples?.length || 0})`);
    for (const ex of topic.examples || []) {
      assert(ex.sv && ex.en, `Topic ${topic.id} example missing sv/en`);
    }
    assert(Array.isArray(topic.trickyPoints) && topic.trickyPoints.length >= 2, `Topic ${topic.id} needs >= 2 trickyPoints`);
    assert(Array.isArray(topic.connections) && topic.connections.length >= 2, `Topic ${topic.id} needs >= 2 connections`);
    assert(Array.isArray(topic.practice) && topic.practice.length >= 3 && topic.practice.length <= 5, `Topic ${topic.id} needs 3-5 practice items (got ${topic.practice?.length || 0})`);
    for (const p of topic.practice || []) {
      assert(['mcq', 'fill'].includes(p.type), `Topic ${topic.id} invalid practice type: ${p.type}`);
      assert(p.prompt && p.explanation, `Topic ${topic.id} practice missing prompt or explanation`);
      if (p.type === 'mcq') {
        assert(Array.isArray(p.options) && p.options.length >= 3, `Topic ${topic.id} mcq needs >= 3 options`);
        assert(Number.isInteger(p.answerIndex) && p.answerIndex >= 0 && p.answerIndex < p.options.length, `Topic ${topic.id} mcq invalid answerIndex`);
      } else {
        assert(Array.isArray(p.acceptedAnswers) && p.acceptedAnswers.length >= 1, `Topic ${topic.id} fill needs acceptedAnswers`);
      }
    }
    assert(Array.isArray(topic.masteryCriteria) && topic.masteryCriteria.length >= 3, `Topic ${topic.id} needs >= 3 masteryCriteria`);
    allTopics.push(topic);
  }
}

// Verify canonical topic set
for (const expectedId of EXPECTED_TOPIC_IDS) {
  assert(topicIds.has(expectedId), `Missing expected canonical topic id: ${expectedId}`);
}
for (const foundId of topicIds) {
  assert(EXPECTED_TOPIC_IDS.includes(foundId), `Unexpected non-canonical topic id: ${foundId}`);
}

// Verify all topic connections resolve
for (const topic of allTopics) {
  for (const conn of topic.connections || []) {
    assert(topicIds.has(conn.targetId), `Topic ${topic.id} has broken connection targetId: ${conn.targetId}`);
    assert(conn.targetId !== topic.id, `Topic ${topic.id} connects to itself`);
    assert(['prerequisite', 'related', 'builds_on'].includes(conn.type), `Topic ${topic.id} invalid connection type: ${conn.type}`);
    assert(typeof conn.reason === 'string' && conn.reason.trim().length > 0, `Topic ${topic.id} connection missing reason`);
  }
}

if (errors.length > 0) {
  console.error(`VALIDATION FAILED (${errors.length} errors):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

const sortedCategories = [...graph.categories].sort((a, b) => a.order - b.order);
const sortedTopics = [];
for (const cat of sortedCategories) {
  const catTopics = allTopics
    .filter((t) => t.categoryId === cat.id)
    .sort((a, b) => a.order - b.order);
  sortedTopics.push(...catTopics);
}

const exResult = generateAllExercises(sortedCategories, sortedTopics);
if (exResult.errors.length > 0) {
  console.error(`EXERCISE VALIDATION FAILED (${exResult.errors.length} errors):`);
  for (const e of exResult.errors) console.error(`  - ${e}`);
  process.exit(1);
}

// Validate & attach per-lesson Quick Dictionary
const qdictPath = path.join(dataDir, 'quick_dictionary.json');
const qdictErrors = [];
const assertQdict = (cond, msg) => {
  if (!cond) qdictErrors.push(msg);
};
const quickDict = JSON.parse(fs.readFileSync(qdictPath, 'utf8'));
assertQdict(quickDict && typeof quickDict === 'object' && !Array.isArray(quickDict), 'quick_dictionary.json must be a JSON object keyed by topic id');
let quickDictTotal = 0;
for (const expectedId of EXPECTED_TOPIC_IDS) {
  const entries = quickDict?.[expectedId];
  assertQdict(Array.isArray(entries) && entries.length >= 4, `quick_dictionary.json missing or too few entries (<4) for "${expectedId}"`);
  for (const item of entries || []) {
    assertQdict(item && typeof item.sv === 'string' && item.sv.trim().length > 0, `quick_dictionary.json "${expectedId}" entry missing sv`);
    assertQdict(item && typeof item.en === 'string' && item.en.trim().length > 0, `quick_dictionary.json "${expectedId}" entry missing en`);
    if (item && item.note !== undefined) {
      assertQdict(typeof item.note === 'string', `quick_dictionary.json "${expectedId}" entry note must be a string`);
    }
    quickDictTotal += 1;
  }
}
for (const key of Object.keys(quickDict || {})) {
  assertQdict(EXPECTED_TOPIC_IDS.includes(key), `quick_dictionary.json has unknown topic id "${key}"`);
}
if (qdictErrors.length > 0) {
  console.error(`QUICK DICTIONARY VALIDATION FAILED (${qdictErrors.length} errors):`);
  for (const e of qdictErrors) console.error(`  - ${e}`);
  process.exit(1);
}
for (const topic of sortedTopics) {
  topic.quickDictionary = quickDict[topic.id];
}

// Validate & bundle modular grammar glossary
const glossarySrcDir = path.join(dataDir, 'glossary');
const glossaryOutDir = path.join(rootDir, 'public', 'data', 'glossary');
const glossaryErrors = [];
const assertGlossary = (cond, msg) => {
  if (!cond) glossaryErrors.push(msg);
};

const glossaryLangConfig = JSON.parse(fs.readFileSync(path.join(glossarySrcDir, 'languages.json'), 'utf8'));
const glossaryTerms = JSON.parse(fs.readFileSync(path.join(glossarySrcDir, 'terms.json'), 'utf8'));
assertGlossary(Array.isArray(glossaryLangConfig.languages) && glossaryLangConfig.languages.length >= 1, 'glossary/languages.json must contain a non-empty languages array');
assertGlossary(Array.isArray(glossaryTerms) && glossaryTerms.length >= 1, 'glossary/terms.json must contain a non-empty array');

const termIds = new Set();
const seenAliases = new Map();
for (const term of glossaryTerms || []) {
  assertGlossary(term.id && !termIds.has(term.id), `Duplicate or missing glossary term id: ${term.id}`);
  termIds.add(term.id);
  assertGlossary(typeof term.en === 'string' && term.en.trim().length > 0, `Glossary term ${term.id} missing en`);
  assertGlossary(typeof term.sv === 'string' && term.sv.trim().length > 0, `Glossary term ${term.id} missing sv`);
  assertGlossary(Array.isArray(term.aliases) && term.aliases.length >= 1, `Glossary term ${term.id} must have >= 1 alias`);
  for (const alias of term.aliases || []) {
    const key = String(alias).trim().toLowerCase();
    assertGlossary(key.length >= 2, `Glossary term ${term.id} has empty/too-short alias: "${alias}"`);
    if (seenAliases.has(key)) {
      glossaryErrors.push(`Duplicate glossary alias "${alias}" in ${term.id} and ${seenAliases.get(key)}`);
    } else {
      seenAliases.set(key, term.id);
    }
  }
}

const langCodes = new Set();
const validatedPacks = [];
for (const lang of glossaryLangConfig.languages || []) {
  assertGlossary(lang.code && !langCodes.has(lang.code), `Duplicate or missing glossary language code: ${lang.code}`);
  langCodes.add(lang.code);
  assertGlossary(typeof lang.name === 'string' && lang.name.trim().length > 0, `Glossary language ${lang.code} missing name`);
  assertGlossary(typeof lang.nativeName === 'string' && lang.nativeName.trim().length > 0, `Glossary language ${lang.code} missing nativeName`);
  assertGlossary(typeof lang.file === 'string' && lang.file.trim().length > 0, `Glossary language ${lang.code} missing file`);
  const packPath = path.join(glossarySrcDir, lang.file);
  if (!fs.existsSync(packPath)) {
    glossaryErrors.push(`Missing glossary language file: ${packPath}`);
    continue;
  }
  const pack = JSON.parse(fs.readFileSync(packPath, 'utf8'));
  assertGlossary(pack.lang === lang.code, `Glossary file ${lang.file} has lang=${pack.lang}, expected ${lang.code}`);
  assertGlossary(pack.entries && typeof pack.entries === 'object', `Glossary file ${lang.file} missing entries object`);
  for (const tid of termIds) {
    const entry = pack.entries?.[tid];
    assertGlossary(entry && typeof entry.term === 'string' && entry.term.trim().length > 0, `Glossary ${lang.code} missing term for "${tid}"`);
    assertGlossary(entry && typeof entry.explanation === 'string' && entry.explanation.trim().length > 0, `Glossary ${lang.code} missing explanation for "${tid}"`);
  }
  for (const tid of Object.keys(pack.entries || {})) {
    assertGlossary(termIds.has(tid), `Glossary ${lang.code} has unknown term id "${tid}"`);
  }
  validatedPacks.push({ code: lang.code, pack });
}

if (glossaryErrors.length > 0) {
  console.error(`GLOSSARY VALIDATION FAILED (${glossaryErrors.length} errors):`);
  for (const e of glossaryErrors) console.error(`  - ${e}`);
  process.exit(1);
}

const bundle = {
  title: graph.title,
  subtitle: graph.subtitle,
  version: graph.version,
  generatedAt: new Date().toISOString(),
  stats: {
    categories: sortedCategories.length,
    topics: sortedTopics.length,
    examples: sortedTopics.reduce((sum, t) => sum + t.examples.length, 0),
    exercises: exResult.stats.totalTopicQuestions,
    moduleExamQuestions: exResult.stats.totalModuleExamQuestions,
    connections: sortedTopics.reduce((sum, t) => sum + t.connections.length, 0),
    categoryPools: exResult.stats.categories,
    glossaryTerms: glossaryTerms.length,
    glossaryLanguages: validatedPacks.length,
    quickDictionaryEntries: quickDictTotal,
  },
  categories: sortedCategories.map(({ topicFile, ...rest }) => rest),
  edges: graph.edges,
  topics: sortedTopics,
};

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(bundle, null, 2), 'utf8');

fs.mkdirSync(glossaryOutDir, { recursive: true });
const glossaryIndex = {
  languages: glossaryLangConfig.languages.map(({ file, ...meta }) => meta),
  terms: glossaryTerms,
};
fs.writeFileSync(path.join(glossaryOutDir, 'index.json'), JSON.stringify(glossaryIndex, null, 2), 'utf8');
for (const { code, pack } of validatedPacks) {
  fs.writeFileSync(path.join(glossaryOutDir, `${code}.json`), JSON.stringify(pack, null, 2), 'utf8');
}

console.log('BUILD OK');
console.log(`  Categories:            ${bundle.stats.categories}`);
console.log(`  Topics:                ${bundle.stats.topics}`);
console.log(`  Examples:              ${bundle.stats.examples}`);
console.log(`  Topic MCQ Bank:        ${bundle.stats.exercises} (50 per topic)`);
console.log(`  Module Exam Questions: ${bundle.stats.moduleExamQuestions} (30 per module)`);
console.log(`  Connections:           ${bundle.stats.connections}`);
console.log(`  Glossary Terms:        ${bundle.stats.glossaryTerms} (${bundle.stats.glossaryLanguages} helper language${bundle.stats.glossaryLanguages === 1 ? '' : 's'})`);
console.log(`  Quick Dictionary:      ${bundle.stats.quickDictionaryEntries} entries across ${bundle.stats.topics} topics`);
console.log(`  Output:                ${outFile}`);
