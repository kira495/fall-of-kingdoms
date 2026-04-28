#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const serverRoot = join(__dirname, '..');
const start = Date.now();

const metrics = [
  { name: 'rules', command: ['node', ['scripts/metric-rules.mjs']], weight: 0.25 },
  { name: 'typecheck', command: ['node', ['scripts/metric-typecheck.mjs']], weight: 0.2 },
  { name: 'invariants', command: ['node', ['scripts/metric-invariants.mjs']], weight: 0.2 },
  { name: 'socket', command: ['node', ['scripts/metric-socket-e2e.mjs']], weight: 0.15 },
  { name: 'ui', command: ['node', ['scripts/metric-ui-playability.mjs']], weight: 0.1 },
  { name: 'coverage', command: ['node', ['scripts/metric-coverage.mjs']], weight: 0.1 },
];

function run(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd: serverRoot, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d.toString()));
    child.stderr.on('data', (d) => (stderr += d.toString()));
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

function parseMetric(output) {
  const line = output.trim().split('\n').reverse().find((candidate) => candidate.trim().startsWith('{'));
  if (!line) return null;
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

const results = [];
for (const metric of metrics) {
  const [command, args] = metric.command;
  const result = await run(command, args);
  const parsed = parseMetric(result.stdout);
  const rate =
    parsed?.rate ??
    parsed?.branches?.pct ??
    0;
  results.push({
    name: metric.name,
    weight: metric.weight,
    rate,
    exitCode: result.code,
    metric: parsed,
    stderr: result.stderr.trim().slice(0, 2000),
  });
}

const score = results.reduce((sum, result) => sum + result.weight * result.rate, 0);
const metricsExecuted = results.every((result) => result.exitCode === 0 && result.metric);
const coreGatesPass = results
  .filter((result) => ['rules', 'typecheck', 'invariants'].includes(result.name))
  .every((result) => result.rate === 1);
const strictGatesPass = metricsExecuted && coreGatesPass;

process.stdout.write(JSON.stringify({
  metric: 'fall_of_kingdoms_scorecard',
  score: Number(score.toFixed(4)),
  strictGatesPass,
  metricsExecuted,
  coreGatesPass,
  durationMs: Date.now() - start,
  results,
}) + '\n');
