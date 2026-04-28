#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const programs = (process.env.AUTORESEARCH_PROGRAMS ?? 'rules-core,socket-sync,ui-playability,meta-metrics')
  .split(',')
  .map((p) => p.trim())
  .filter(Boolean);
const sleepMs = Number(process.env.AUTORESEARCH_SLEEP_MS ?? 30 * 60 * 1000);
const maxPerDay = Number(process.env.AUTORESEARCH_MAX_EXPERIMENTS_PER_DAY ?? 12);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function runExperiment(program) {
  return new Promise((resolve) => {
    const child = spawn('node', ['autoresearch/run-experiment.mjs', '--program', program], {
      cwd: repoRoot,
      stdio: 'inherit',
      env: process.env,
    });
    child.on('close', (code) => resolve(code));
  });
}

let count = 0;
let day = new Date().toISOString().slice(0, 10);
let index = 0;

while (true) {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    count = 0;
  }

  if (count >= maxPerDay) {
    await sleep(sleepMs);
    continue;
  }

  const program = programs[index % programs.length];
  index++;
  count++;
  await runExperiment(program);
  await sleep(sleepMs);
}
