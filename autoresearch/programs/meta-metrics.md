# Program: meta-metrics

Improve the autoresearch scorecard and traces after core gates are already green.

Primary score:
- reliability of `metric:scorecard`
- clarity/completeness of experiment traces

Allowed edit surfaces:
- `server/scripts/metric-*.mjs`
- `autoresearch/**/*.md`
- `autoresearch/**/*.mjs`
- GitHub workflow/config files

Instructions:
- Do not inflate scores by weakening checks.
- Add new metrics only when they catch a real failure mode.
- Keep every metric as single-line JSON on stdout.
