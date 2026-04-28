# Program: rules-core

Improve server-authoritative rules correctness for the current repo rule oracle.

Primary score:
- `rules_pass_rate`
- `invariants_pass_rate`
- `branch_coverage_pct` when rules/invariants are already perfect

Allowed edit surfaces:
- `server/src/game/gameLogic.ts`
- `server/src/types.ts`
- `server/tests/**/*.ts`
- metric scripts that reveal rule regressions

Instructions:
- Make exactly one narrow behavioral improvement per experiment.
- Prefer adding a failing test first, then code.
- If rules and invariants are already at 100%, add one focused test for an existing untested rule branch instead of inventing new APIs.
- For coverage-only improvements, prefer adding a small new test file under `server/tests/rules/` unless an existing file's exact contents are present in the prompt.
- Use existing test helpers from `server/tests/helpers/makeState.ts` and `server/tests/helpers/runner.ts`.
- Import server modules with the existing `.js` suffix style used by current tests.
- The actual game is Fall of Kingdoms with `Saint`, `Prophet`, `Assassin`, `General`, `Informant`, and `Puppeteer`; do not use Coup cards or action names.
- Do not change README rules unless a test encodes the same intended behavior.
- Keep all strict gates green.
