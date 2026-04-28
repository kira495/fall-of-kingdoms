#!/usr/bin/env node
/**
 * Autoresearch metric harness #1 — game-rules pass rate.
 *
 * Runs the rules vitest suite and emits a single JSON line to stdout:
 *   {"metric":"rules_pass_rate","passed":N,"total":M,"rate":N/M,"durationMs":...}
 *
 * Higher is better. Baseline = current code's pass rate. An autoresearch loop
 * proposes a change → runs this script → keeps the change if `rate` increased
 * (and tests stayed deterministic), reverts otherwise.
 */
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const serverRoot = join(__dirname, '..');
const outFile = join(serverRoot, '.metric-output', 'vitest.json');

if (!existsSync(dirname(outFile))) {
  mkdirSync(dirname(outFile), { recursive: true });
}
rmSync(outFile, { force: true });

const start = Date.now();

const child = spawn(
  'npx',
  ['vitest', 'run', '--reporter=json', `--outputFile=${outFile}`],
  { cwd: serverRoot, stdio: ['inherit', 'pipe', 'pipe'] }
);

let stderr = '';
child.stderr.on('data', (d) => {
  stderr += d.toString();
});
// Swallow stdout (vitest still writes some lines) so our single JSON line at the end is unambiguous.
child.stdout.on('data', () => {});

child.on('close', (code) => {
  const durationMs = Date.now() - start;
  let passed = 0;
  let total = 0;

  try {
    const raw = readFileSync(outFile, 'utf8');
    const json = JSON.parse(raw);
    passed = json.numPassedTests ?? 0;
    total = json.numTotalTests ?? 0;
  } catch (err) {
    process.stderr.write(`metric-rules: failed to parse vitest output: ${err.message}\n`);
    process.stderr.write(stderr);
    process.exit(2);
  }

  const rawRate = total === 0 ? 0 : passed / total;
  const ok = code === 0;
  const result = {
    metric: 'rules_pass_rate',
    ok,
    passed,
    total,
    rawRate: Number(rawRate.toFixed(4)),
    rate: ok ? Number(rawRate.toFixed(4)) : 0,
    durationMs,
    vitestExitCode: code,
  };
  process.stdout.write(JSON.stringify(result) + '\n');
  // Exit 0 even if some tests failed — failing tests are signal for the loop, not a script error.
  process.exit(0);
});
