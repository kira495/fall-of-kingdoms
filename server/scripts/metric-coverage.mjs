#!/usr/bin/env node
/**
 * Autoresearch metric harness #1b — game-engine branch coverage.
 *
 * Runs the rules vitest suite with v8 coverage and emits a single JSON line:
 *   {"metric":"branch_coverage_pct","branches":N/M,"lines":..,"functions":..,"statements":..}
 *
 * Higher is better. Tells the loop which code paths are NOT exercised so it
 * can write scenarios that hit them.
 */
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const serverRoot = join(__dirname, '..');
const summaryFile = join(serverRoot, '.metric-output', 'coverage', 'coverage-summary.json');
const coverageDir = join(serverRoot, '.metric-output', 'coverage');

const start = Date.now();
rmSync(coverageDir, { recursive: true, force: true });

const child = spawn(
  'npx',
  [
    'vitest',
    'run',
    '--coverage',
    '--coverage.reporter=json-summary',
    '--coverage.reportsDirectory=.metric-output/coverage',
  ],
  { cwd: serverRoot, stdio: ['inherit', 'pipe', 'pipe'] }
);

let stderr = '';
child.stderr.on('data', (d) => (stderr += d.toString()));
child.stdout.on('data', () => {});

child.on('close', (code) => {
  const durationMs = Date.now() - start;
  if (!existsSync(summaryFile)) {
    process.stderr.write(`metric-coverage: no coverage summary at ${summaryFile}\n`);
    process.stderr.write(stderr);
    process.exit(2);
  }
  let summary;
  try {
    summary = JSON.parse(readFileSync(summaryFile, 'utf8'));
  } catch (err) {
    process.stderr.write(`metric-coverage: parse failed: ${err.message}\n`);
    process.exit(2);
  }
  const total = summary.total;
  const pct = (kind) => ({
    pct: Number((total[kind].pct / 100).toFixed(4)),
    covered: total[kind].covered,
    total: total[kind].total,
  });
  const branches = pct('branches');
  const ok = code === 0;
  const result = {
    metric: 'branch_coverage_pct',
    ok,
    rate: ok ? branches.pct : 0,
    rawRate: branches.pct,
    branches,
    lines: pct('lines'),
    functions: pct('functions'),
    statements: pct('statements'),
    durationMs,
    vitestExitCode: code,
  };
  process.stdout.write(JSON.stringify(result) + '\n');
  process.exit(0);
});
