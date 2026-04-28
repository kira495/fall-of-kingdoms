# Program: rules-core

Improve server-authoritative rules correctness for the current repo rule oracle.

Primary score:
- `rules_pass_rate`
- `invariants_pass_rate`

Allowed edit surfaces:
- `server/src/game/gameLogic.ts`
- `server/src/types.ts`
- `server/tests/**/*.ts`
- metric scripts that reveal rule regressions

Instructions:
- Make exactly one narrow behavioral improvement per experiment.
- Prefer adding a failing test first, then code.
- Do not change README rules unless a test encodes the same intended behavior.
- Keep all strict gates green.
