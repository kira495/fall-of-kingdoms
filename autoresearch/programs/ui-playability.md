# Program: ui-playability

Make the online table easier and more exciting to play without changing rules.

Primary score:
- `ui_playability_static_score`
- future Playwright screenshot acceptance metrics

Allowed edit surfaces:
- `client/src/components/**/*.tsx`
- `client/src/styles/**/*.css`
- `client/src/types.ts`
- UI metric scripts

Instructions:
- The player should always know what to do next.
- Do not add decorative UI that hides required controls.
- Prefer server-derived `gameState.ui` over local phase guessing.
- Keep desktop and mobile layouts readable.
