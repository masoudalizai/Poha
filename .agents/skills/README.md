# Architecture review setup

Before running [`improve-codebase-architecture`](improve-codebase-architecture/SKILL.md)
in Codex, restore its three companion skills from the repository root.

```bash
npx --yes skills@1.11.0 install --agent codex --frozen-lockfile --no-telemetry
```

The review uses `codebase-design` to define its architecture vocabulary.
When you choose a proposal, `grilling` guides the discussion and
`domain-modeling` helps maintain the project glossary and decision records.

The command installs the companions in `.agents/skills/` at the revision
pinned in [`skills-lock.json`](../../skills-lock.json). Start a new Codex
session so it can discover them.
