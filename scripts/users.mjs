import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword, isValidUsername, openDatabase } from '../db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const [, , cmd, ...args] = process.argv;

function usage() {
  console.log(`Usage:
  node scripts/users.mjs add <username> <password> [displayName]
  node scripts/users.mjs passwd <username> <newPassword>
  node scripts/users.mjs lang <username> <code|off>
  node scripts/users.mjs list
  node scripts/users.mjs delete <username>`);
  process.exit(1);
}

if (!cmd) usage();

const db = openDatabase();
const now = new Date().toISOString();

if (cmd === 'add') {
  const [username, password, ...displayParts] = args;
  if (!username || !password) usage();
  if (!isValidUsername(username)) {
    console.error('Error: username must be 2–32 chars (letters, digits, ., _, -).');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('Error: password must be at least 8 characters.');
    process.exit(1);
  }
  const displayName = displayParts.join(' ').trim() || username;
  try {
    db.prepare(
      'INSERT INTO users (username, display_name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
    ).run(username, displayName, hashPassword(password), now, now);
    console.log(`Created user "${username}" (${displayName}).`);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      console.error(`Error: user "${username}" already exists.`);
      process.exit(1);
    }
    throw err;
  }
} else if (cmd === 'passwd') {
  const [username, newPassword] = args;
  if (!username || !newPassword) usage();
  if (newPassword.length < 8) {
    console.error('Error: password must be at least 8 characters.');
    process.exit(1);
  }
  const row = db.prepare('SELECT id, username FROM users WHERE username = ?').get(username);
  if (!row) {
    console.error(`Error: user "${username}" not found.`);
    process.exit(1);
  }
  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    hashPassword(newPassword),
    now,
    row.id
  );
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.id);
  console.log(`Password updated for "${row.username}" (existing sessions revoked).`);
} else if (cmd === 'lang') {
  const [username, rawCode] = args;
  if (!username || !rawCode) usage();
  const code = rawCode.trim().toLowerCase();
  const isOff = code === 'off' || code === 'none';

  if (!isOff) {
    const langCfgPath = path.join(rootDir, 'data', 'glossary', 'languages.json');
    const langCfg = JSON.parse(fs.readFileSync(langCfgPath, 'utf8'));
    const validCodes = (langCfg.languages || []).map((l) => l.code);
    if (!validCodes.includes(code)) {
      console.error(`Error: unknown helper language "${code}". Available: ${validCodes.join(', ')}, off`);
      process.exit(1);
    }
  }

  const row = db.prepare('SELECT id, username FROM users WHERE username = ?').get(username);
  if (!row) {
    console.error(`Error: user "${username}" not found.`);
    process.exit(1);
  }
  const stRow = db.prepare('SELECT state_json FROM user_state WHERE user_id = ?').get(row.id);
  const state = stRow?.state_json ? JSON.parse(stRow.state_json) : { version: 1, progress: {}, moduleTests: {} };
  state.helperLanguage = isOff ? '' : code;

  db.prepare(
    `INSERT INTO user_state (user_id, state_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`
  ).run(row.id, JSON.stringify(state), now);
  console.log(`Set helper language for "${row.username}" to ${isOff ? 'off' : code}.`);
} else if (cmd === 'list') {
  const rows = db
    .prepare('SELECT id, username, display_name, created_at FROM users ORDER BY id ASC')
    .all();
  if (rows.length === 0) {
    console.log('(no users)');
  } else {
    for (const r of rows) {
      console.log(`${r.username}\t${r.display_name}\t${r.created_at}`);
    }
  }
} else if (cmd === 'delete') {
  const [username] = args;
  if (!username) usage();
  const row = db.prepare('SELECT id, username FROM users WHERE username = ?').get(username);
  if (!row) {
    console.error(`Error: user "${username}" not found.`);
    process.exit(1);
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(row.id);
  console.log(`Deleted user "${row.username}" and all associated sessions/progress.`);
} else {
  usage();
}
