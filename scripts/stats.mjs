import { DatabaseSync } from 'node:sqlite';
import { getDbPath } from '../db.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const targetUsername = args.find((a) => !a.startsWith('-')) || null;

const db = new DatabaseSync(getDbPath(), { readOnly: true });

function summarizeUser(row) {
  const sessions = db
    .prepare('SELECT s.created_at, s.expires_at FROM sessions s WHERE s.user_id = ? AND s.expires_at > ? ORDER BY s.created_at DESC')
    .all(row.id, Date.now());

  const state = row.state_json ? JSON.parse(row.state_json) : null;
  const progress = state?.progress || {};
  const moduleTestsRaw = state?.moduleTests || {};

  let topicsMastered = 0;
  let topicsInProgress = 0;
  let topicsBookmarked = 0;
  let exercisesSolved = 0;
  let exercisesMissed = 0;
  const topics = [];

  for (const [topicId, p] of Object.entries(progress)) {
    const solved = Array.isArray(p.solvedIds) ? p.solvedIds.length : 0;
    const missed = Array.isArray(p.missedIds) ? p.missedIds.length : 0;
    const status = p.status || 'not_started';
    const bookmarked = Boolean(p.bookmarked);

    if (status === 'mastered') topicsMastered += 1;
    if (status === 'in_progress') topicsInProgress += 1;
    if (bookmarked) topicsBookmarked += 1;
    exercisesSolved += solved;
    exercisesMissed += missed;

    if (status !== 'not_started' || solved > 0 || missed > 0 || bookmarked) {
      topics.push({ topicId, status, solved, missed, bookmarked });
    }
  }
  topics.sort((a, b) => a.topicId.localeCompare(b.topicId));

  const moduleTests = Object.entries(moduleTestsRaw)
    .map(([categoryId, t]) => ({
      categoryId,
      bestScore: t.bestScore ?? 0,
      lastScore: t.lastScore ?? 0,
      total: t.total ?? 10,
      passed: Boolean(t.passed),
      attempts: t.attempts ?? 1,
      lastTakenAt: t.lastTakenAt || null,
    }))
    .sort((a, b) => a.categoryId.localeCompare(b.categoryId));

  return {
    username: row.username,
    displayName: row.display_name,
    activeSessions: sessions.length,
    latestLoginAt: sessions.length ? new Date(sessions[0].created_at).toISOString() : null,
    lastSyncedAt: row.state_updated_at || null,
    topicsMastered,
    topicsInProgress,
    topicsBookmarked,
    exercisesSolved,
    exercisesMissed,
    moduleTestsTaken: moduleTests.length,
    moduleTestsPassed: moduleTests.filter((t) => t.passed).length,
    topics,
    moduleTests,
  };
}

const sql = `
  SELECT u.id, u.username, u.display_name, s.state_json, s.updated_at AS state_updated_at
  FROM users u
  LEFT JOIN user_state s ON s.user_id = u.id
  ${targetUsername ? 'WHERE u.username = ?' : ''}
  ORDER BY u.id ASC
`;

const rows = targetUsername ? db.prepare(sql).all(targetUsername) : db.prepare(sql).all();

if (targetUsername && rows.length === 0) {
  console.error(`Error: user "${targetUsername}" not found.`);
  process.exit(1);
}

const summaries = rows.map(summarizeUser);

if (asJson) {
  console.log(JSON.stringify(targetUsername ? summaries[0] : summaries, null, 2));
  process.exit(0);
}

if (summaries.length === 0) {
  console.log('(no users)');
  process.exit(0);
}

for (const s of summaries) {
  console.log(`${s.username} (${s.displayName})`);
  console.log(`  Sessions:    ${s.activeSessions}${s.latestLoginAt ? ` (latest: ${s.latestLoginAt})` : ''}`);
  console.log(`  Last synced: ${s.lastSyncedAt || 'never'}`);
  console.log(`  Topics:      ${s.topicsMastered} mastered · ${s.topicsInProgress} in progress · ${s.topicsBookmarked} bookmarked`);
  console.log(`  Exercises:   ${s.exercisesSolved} solved · ${s.exercisesMissed} currently missed`);
  console.log(`  Module tests:${s.moduleTestsTaken} taken · ${s.moduleTestsPassed} passed`);

  if (targetUsername) {
    if (s.topics.length > 0) {
      console.log('  Topic breakdown:');
      for (const t of s.topics) {
        const star = t.bookmarked ? ' ★' : '';
        console.log(`    - ${t.topicId}: ${t.status} (${t.solved} solved, ${t.missed} missed)${star}`);
      }
    }
    if (s.moduleTests.length > 0) {
      console.log('  Module tests breakdown:');
      for (const m of s.moduleTests) {
        console.log(`    - ${m.categoryId}: best ${m.bestScore}/${m.total}${m.passed ? ' ✓' : ''} (last ${m.lastScore}/${m.total}, ${m.attempts}x)`);
      }
    }
  }
  console.log('');
}
