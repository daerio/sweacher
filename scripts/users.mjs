import { hashPassword, isValidUsername, openDatabase } from '../db.mjs';

const [, , cmd, ...args] = process.argv;

function usage() {
  console.log(`Usage:
  node scripts/users.mjs add <username> <password> [displayName]
  node scripts/users.mjs passwd <username> <newPassword>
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
