# Fall of Kingdoms Autoresearch Program

This is the simple architecture and curriculum for the always-on improvement
loop.

The goal is not to let an agent freely rewrite the game. The goal is to run many
small, measurable experiments and keep only patches that make the game better by
the scorecard.

## Mental Model

This file is the constitution for the loop. It explains what the loop is trying
to do and in what order.

The actual runner is `autoresearch/run-experiment.mjs`. It reads this file, reads
one lane brief from `autoresearch/programs/`, asks Claude for one patch, scores
the patch, then keeps or rejects it.

## Curriculum

Autoresearch must improve the project in this order:

1. Repair broken basics.
   Fix failing tests, typecheck errors, broken metric scripts, bad traces, or
   cleanup bugs before adding new game scope.
2. Stabilize existing simple gates.
   Keep rules, typecheck, invariants, socket contract, and UI playability green.
   Do not optimize coverage while any of these are failing.
3. Add small targeted tests.
   Add tests for existing intended behavior only after the current behavior is
   green. New tests must pass.
4. Grind coverage.
   Improve branch coverage only after the simple pass/fail gates are maxed.
5. Expand feature flows.
   Once the basics are reliable, add missing gameplay and UI flows such as
   Puppeteer, Prophet, swap return, destiny picks, reconnect, and richer E2E.

Never skip stages. If an earlier stage is not green, later-stage improvements do
not count. Coverage is not the first objective; it is a later objective after the
simple gates are already passing.

## Loop

```text
clean main
  -> create autoresearch/<program>/<experiment-id> branch
  -> run baseline scorecard
  -> give Claude one program brief + repo context + baseline metrics
  -> Claude returns one git diff
  -> apply patch
  -> run scorecard again
  -> keep only if strict gates pass and score improves
  -> commit/push winner, or reset/delete failed branch
  -> write trace JSON either way
```

## Programs

Each program is a narrow research lane in `autoresearch/programs/`.

- `rules-core`: server rules, rule tests, branch coverage for game logic.
- `socket-sync`: Socket.IO contract, state sync, reconnect safety.
- `ui-playability`: visible player intent, target selection, challenge/block UX.
- `meta-metrics`: metrics, traces, and runner quality.

Only one patch should be attempted per experiment. If a task needs several
changes, the loop should discover them as several experiments.

## Scoring

The scorecard is the judge:

```bash
npm run metric:scorecard
```

Current component metrics:

- `metric:rules`: Vitest rule pass rate.
- `metric:typecheck`: client and server TypeScript pass rate.
- `metric:invariants`: shared contracts, socket event parity, and UI contract.
- `metric:socket-e2e`: lightweight socket contract score.
- `metric:ui-playability`: static UI playability checks.
- `metric:coverage`: branch coverage for rule tests.

Strict gates must pass before a patch can be kept:

- rules pass
- client and server typecheck pass
- invariants pass
- aggregate score improves by at least `AUTORESEARCH_MIN_SCORE_DELTA`

## Patch Contract

Claude must return exactly one git unified diff.

Valid response starts with:

```text
diff --git
```

Invalid responses:

- prose before or after the patch
- markdown fences
- JSON
- patches for files or APIs that do not exist
- broad rewrites instead of a narrow experiment
- secrets, keys, tokens, or env values

## Cleanup Contract

Rejected experiments must leave the repo clean.

- Empty failed branches are deleted.
- Failed uncommitted patches are reset.
- Untracked files created by failed patches are deleted.
- The checkout returns to the starting branch.
- Winning patches stay on their experiment branch because they contain a commit.
- Every run writes a JSON trace under `autoresearch/traces/`.

## Human Workflow

Run one experiment manually before running the loop:

```bash
export AUTORESEARCH_PROVIDER=anthropic
export ANTHROPIC_API_KEY=...
export ANTHROPIC_MODEL=claude-sonnet-4-6
npm run autoresearch:experiment -- --program rules-core
```

If that behaves well, run the four programs manually once:

```bash
npm run autoresearch:experiment -- --program rules-core
npm run autoresearch:experiment -- --program socket-sync
npm run autoresearch:experiment -- --program ui-playability
npm run autoresearch:experiment -- --program meta-metrics
```

Then start the low-burn loop on the VPS:

```bash
npm run autoresearch:loop
```

## Operating Principle

The loop should be boring and strict. Creativity belongs in the proposed patch;
judgment belongs in the metrics, cleanup rules, and human review of kept
branches.
