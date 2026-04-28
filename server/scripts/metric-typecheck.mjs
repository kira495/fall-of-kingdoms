#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..', '..');
const start = Date.now();

function run(command, args, cwd) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d.toString()));
    child.stderr.on('data', (d) => (stderr += d.toString()));
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

const checks = [
  { name: 'server', cwd: join(repoRoot, 'server') },
  { name: 'client', cwd: join(repoRoot, 'client') },
];

const results = [];
for (const check of checks) {
  const result = await run('npx', ['tsc', '--noEmit'], check.cwd);
  results.push({
    name: check.name,
    passed: result.code === 0,
    exitCode: result.code,
    output: `${result.stdout}\n${result.stderr}`.trim().slice(0, 4000),
  });
}

const passed = results.filter((r) => r.passed).length;
process.stdout.write(JSON.stringify({
  metric: 'typecheck_pass_rate',
  passed,
  total: results.length,
  rate: Number((passed / results.length).toFixed(4)),
  durationMs: Date.now() - start,
  results,
}) + '\n');
