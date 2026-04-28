# Fall of Kingdoms Autoresearch

This directory contains the low-burn experiment loop for improving the game.

The intended deployment is a small Ubuntu VPS running Docker or a persistent
shell service. GitHub remains the control surface: each kept experiment is a
branch/commit with JSON traces in CI artifacts or PR comments.

## Quick Start

```bash
export OPENAI_API_KEY=...
export OPENAI_MODEL=gpt-5
export AUTORESEARCH_MAX_EXPERIMENTS_PER_DAY=12
export AUTORESEARCH_MIN_SCORE_DELTA=0.0001

npm run autoresearch:experiment -- --program rules-core
npm run autoresearch:loop
```

Use `AUTORESEARCH_DRY_RUN=1` to validate the runner without making API calls or
applying patches.

## Strict Keep Gates

An experiment is kept only when:

- `npm run metric:scorecard` reports `strictGatesPass: true`
- the aggregate score improves by at least `AUTORESEARCH_MIN_SCORE_DELTA`
- the generated patch applies cleanly
- no secret-looking strings are introduced into the diff

Failed experiments write a trace and stop without committing.
