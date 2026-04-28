# Fall of Kingdoms Autoresearch

This directory contains the low-burn experiment loop for improving the game.

The intended deployment is a small Ubuntu VPS running Docker or a persistent
shell service. GitHub remains the control surface: each kept experiment is a
branch/commit with JSON traces in CI artifacts or PR comments.

Read [program.md](./program.md) first. It is the canonical architecture for the
loop: branch, score, patch, score again, keep winners, clean up rejects.

## Quick Start

```bash
export ANTHROPIC_API_KEY=...
export AUTORESEARCH_PROVIDER=anthropic
export ANTHROPIC_MODEL=claude-sonnet-4-6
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

## Model Provider

The runner defaults to Anthropic's Messages API:

- `AUTORESEARCH_PROVIDER=anthropic`
- `ANTHROPIC_API_KEY=...`
- `ANTHROPIC_MODEL=claude-sonnet-4-6`
- `ANTHROPIC_BASE_URL=https://api.anthropic.com`
- `ANTHROPIC_VERSION=2023-06-01`
- `ANTHROPIC_MAX_TOKENS=6000`

OpenAI is still supported as an optional fallback with:

- `AUTORESEARCH_PROVIDER=openai`
- `OPENAI_API_KEY=...`
- `OPENAI_MODEL=gpt-5`
