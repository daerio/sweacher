import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { finalizeBank } from './exercises/helpers.mjs';
import { buildGroup1 } from './exercises/group1.mjs';
import { buildGroup2 } from './exercises/group2.mjs';
import { buildGroup3 } from './exercises/group3.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'public', 'data', 'exercises');

const TARGET_PER_TOPIC = 50;
const TARGET_MODULE_EXAM = 30;

export function generateAllExercises(categories, allTopics) {
  const g1 = buildGroup1();
  const g2 = buildGroup2();
  const g3 = buildGroup3();

  const generatedTopics = { ...g1.topics, ...g2.topics, ...g3.topics };
  const generatedExams = { ...g1.moduleExams, ...g2.moduleExams, ...g3.moduleExams };

  fs.mkdirSync(outDir, { recursive: true });

  const errors = [];
  const categoryStats = {};
  let totalTopicQuestions = 0;
  let totalModuleExamQuestions = 0;

  for (const cat of categories) {
    const catTopics = allTopics.filter((t) => t.categoryId === cat.id);
    const topicBanks = {};
    let catPoolSize = 0;

    for (const topic of catTopics) {
      // Seed with existing hand-written 4-option MCQs from data/topics/*.json first
      const seedMcqs = (topic.practice || [])
        .filter((p) => p.type === 'mcq' && Array.isArray(p.options) && p.options.length === 4)
        .map((p, i) => ({
          id: `${topic.id}-seed-${i + 1}`,
          type: 'mcq',
          topicId: topic.id,
          prompt: p.prompt,
          options: p.options,
          answerIndex: p.answerIndex,
          explanation: p.explanation,
        }));

      const extra = generatedTopics[topic.id] || [];
      const bank = finalizeBank([...seedMcqs, ...extra], {
        prefix: topic.id,
        topicId: topic.id,
        targetCount: TARGET_PER_TOPIC,
      });

      if (bank.length !== TARGET_PER_TOPIC) {
        errors.push(`Topic ${topic.id}: expected ${TARGET_PER_TOPIC} MCQs, got ${bank.length}`);
      }

      // Strict per-question validation
      const seenIds = new Set();
      for (const q of bank) {
        if (seenIds.has(q.id)) errors.push(`Duplicate id ${q.id} in ${topic.id}`);
        seenIds.add(q.id);
        if (q.type !== 'mcq') errors.push(`Question ${q.id} not mcq`);
        if (!Array.isArray(q.options) || q.options.length !== 4) {
          errors.push(`Question ${q.id} must have 4 options`);
        } else {
          const uniq = new Set(q.options.map((o) => String(o).trim()));
          if (uniq.size !== 4) errors.push(`Question ${q.id} has duplicate options: ${JSON.stringify(q.options)}`);
        }
        if (!Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex > 3) {
          errors.push(`Question ${q.id} invalid answerIndex: ${q.answerIndex}`);
        }
        if (!q.prompt || !q.explanation) {
          errors.push(`Question ${q.id} missing prompt or explanation`);
        }
      }

      topicBanks[topic.id] = bank;
      catPoolSize += bank.length;
      totalTopicQuestions += bank.length;
    }

    const moduleExam = finalizeBank(generatedExams[cat.id] || [], {
      prefix: `${cat.id}-exam`,
      topicId: cat.id,
      targetCount: TARGET_MODULE_EXAM,
    });
    if (moduleExam.length !== TARGET_MODULE_EXAM) {
      errors.push(`Module ${cat.id}: expected ${TARGET_MODULE_EXAM} cross-topic exam MCQs, got ${moduleExam.length}`);
    }
    for (const q of moduleExam) {
      if (!Array.isArray(q.options) || q.options.length !== 4) {
        errors.push(`Exam question ${q.id} must have 4 options`);
      } else {
        const uniq = new Set(q.options.map((o) => String(o).trim()));
        if (uniq.size !== 4) errors.push(`Exam question ${q.id} has duplicate options`);
      }
      if (!Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex > 3) {
        errors.push(`Exam question ${q.id} invalid answerIndex`);
      }
    }

    catPoolSize += moduleExam.length;
    totalModuleExamQuestions += moduleExam.length;

    const payload = {
      categoryId: cat.id,
      title: cat.title,
      totalPool: catPoolSize,
      topics: topicBanks,
      moduleExam,
    };
    fs.writeFileSync(path.join(outDir, `${cat.id}.json`), JSON.stringify(payload), 'utf8');
    categoryStats[cat.id] = {
      topics: catTopics.length,
      topicQuestions: catTopics.length * TARGET_PER_TOPIC,
      moduleExamQuestions: moduleExam.length,
      totalPool: catPoolSize,
    };
  }

  return {
    errors,
    stats: {
      totalTopicQuestions,
      totalModuleExamQuestions,
      categories: categoryStats,
    },
  };
}
