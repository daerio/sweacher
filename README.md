# Sweacher

A calm, structured, visual learning app for Swedish grammar built around a **bird's-eye map** of the entire language system. Designed for clarity, overview, and low overwhelm.

## Overview & UX Principles

- **Bird's-eye first:** Start with the complete landscape of Swedish grammar at a glance before zooming into details.
- **Progressive disclosure:** Click any category to expand its sub-nodes; click a topic to open its drawer with all 7 deep-dive sections collapsed by default.
- **Real graph connections:** Prerequisites and related links connect topics both visually on the map and via clickable jump links inside every lesson.
- **Zero external dependencies:** Pure HTML/CSS/ES modules on the frontend and pure Node.js built-ins (`node:http`, `node:crypto`, `node:sqlite`) on the backend — strict CSP compatible.

## Curriculum Scope

Built from structured JSON files under `data/` and validated by `scripts/build.mjs`:

- **12 categories** across 4 tiers (*Foundations*, *Describing & Acting*, *Expanding & Nuance*, *Architecture & Mastery*)
- **59 grammar topics**
- **359 Swedish + English examples** (with optional browser `sv-SE` speech synthesis)
- **2,950 topic practice MCQs** (50 distinct 4-option multiple-choice questions per topic; 5 randomly selected per session with smart missed/unseen priority + *"New 5 questions"* button)
- **12 Module Tests** (10 randomly selected 4-option MCQs drawn from a **130–580 question pool per module**, combining 30 dedicated cross-topic exam questions with balanced topic draws; pass threshold `≥ 8/10`, no stress timer, synced to your account)
- **150 cross-topic connections**

Categories: *Pronouns*, *Nouns & Articles*, *Determiners & Quantifiers*, *Adjectives*, *Verbs*, *Numerals*, *Adverbs*, *Prepositions*, *Particles & Separable Verbs*, *Conjunctions & Subjunctions*, *Word Order*, and *Advanced & Special Topics*.

## Features

- Interactive zoom/pan map with circular progress rings, `Expand all` / `Collapse all`, and `Fit all`
- Accessible **Outline** view synced to the same filters and progress
- Instant search (`/` or `Ctrl+K`) across titles, tags, summaries, rules, and examples
- Filter pills: `All`, `Not started`, `In progress`, `Mastered`, `Bookmarked`, `Review due`
- Calm SM-2-lite **spaced repetition** review modal and smart **Continue learning** recommendation
- Optional daily goal (off by default — no stressful streaks)
- Light and dark mode
- JSON backup export/import + server-synced per-user progress via SQLite
- Manual account management (no public self-registration endpoint)

## Quick Start

Requires **Node.js >= 22.13** (for built-in `node:sqlite`).

```bash
# 1. Validate and build the curriculum bundle (public/data/curriculum.json)
npm run build

# 2. Create your first user account (password must be at least 8 characters)
node scripts/users.mjs add alice "choose-a-strong-password" "Alice"

# 3. Start the server (listens on http://127.0.0.1:3002 by default)
npm start
```

Open `http://127.0.0.1:3002` and sign in with the account you created.

## Environment Variables

See [`.env.example`](./.env.example).

| Variable | Default | Description |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Interface to bind the HTTP server to |
| `PORT` | `3002` | TCP port |
| `BASE_PATH` | *(empty)* | Optional URL subpath prefix, e.g. `/swe` |
| `DB_PATH` | `./var/sweacher.db` | Path to the SQLite database file |

When running behind a reverse proxy (e.g. Nginx/Caddy) with HTTPS, forward `Host`, `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto` so `Secure` session cookies and per-IP login rate limiting work correctly.

## User Management CLI

Accounts are managed locally via `scripts/users.mjs` (there is intentionally no public sign-up page or endpoint):

```bash
node scripts/users.mjs add <username> <password> [displayName]
node scripts/users.mjs passwd <username> <newPassword>
node scripts/users.mjs list
node scripts/users.mjs delete <username>
```

You can also inspect read-only progress stats (sessions, mastered topics, solved/missed exercises, and module test scores):

```bash
node scripts/stats.mjs                  # summary for all users
node scripts/stats.mjs <username>       # detailed breakdown for one user
node scripts/stats.mjs <username> --json
```

Passwords are salted and hashed with `scrypt` (`crypto.scryptSync`). Session tokens are random 256-bit values stored only as SHA-256 hashes in SQLite and sent in `HttpOnly; SameSite=Lax` cookies (plus `Secure` when served over HTTPS). Changing a password invalidates all other active sessions for that user.

## Project Structure

```text
data/
  graph.json              # 12 categories, tiers, and category graph edges
  topics/*.json           # 59 leaf grammar topics with rules, examples, exercises
scripts/
  build.mjs               # Strict schema validator & bundler -> public/data/curriculum.json
  users.mjs               # CLI for adding, listing, resetting, and deleting accounts
public/
  index.html              # Main app shell
  login.html              # Calm sign-in page
  styles.css              # Nordic light/dark theme & responsive layout
  js/                     # Zero-dependency ES modules (map, layout, detail, srs, search, state, login)
db.mjs                    # SQLite schema & scrypt password helpers
server.mjs                # Zero-dependency HTTP server with auth, rate limiting & state sync
```

## Editing the Curriculum

Edit `data/graph.json` or any file in `data/topics/`, then run:

```bash
npm run build
npm run check
```

`scripts/build.mjs` validates required fields, table shapes, exercise counts, duplicate IDs, and ensures every cross-topic connection resolves cleanly before writing `public/data/curriculum.json`.

## Security Notes

- Keep `var/`, `*.db`, `.env`, and any reverse-proxy / server deployment files **out of Git** (enforced by `.gitignore`).
- Always serve behind TLS (HTTPS) in production and set strict headers (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` / `frame-ancestors 'none'`).
