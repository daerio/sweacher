# AGENTS.md — Sweacher

Project-specific rules for agents working in this repository.

## Pronoun & Language Policy
- **Do NOT use `hen` or `hens`** anywhere in the curriculum, rule tables, examples, practice questions, module exams, UI text, or glossary entries.
- Always use **`han`** (he) and **`hon`** (she) for third-person singular people, alongside **`den`/`det`** for things and **`de`/`dem`** for plural.

## Curriculum & Build Workflow
- Edit source content under `data/` (`data/graph.json`, `data/topics/*.json`, `data/glossary/`) and exercise generators under `scripts/exercises/`.
- After any curriculum, exercise, or glossary change, run:
  ```bash
  npm run build
  npm run check
  ```
  so generated bundles under `public/data/` stay validated and up to date.
- The grammar helper glossary under `data/glossary/` is modular: `languages.json` registers available helper languages, `terms.json` holds the language-agnostic term list, and `<lang>.json` holds each language's translations and explanations.

## Security
- Never commit `.env`, SQLite database files (`var/`, `*.db`), credentials, IP addresses, or server/deployment configs to this public repository.
