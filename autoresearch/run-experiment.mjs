#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const startedAt = new Date();
const args = process.argv.slice(2);
const program = readArg('--program') ?? 'rules-core';
const dryRun = process.env.AUTORESEARCH_DRY_RUN === '1' || args.includes('--dry-run');
const model = process.env.OPENAI_MODEL ?? 'gpt-5';
const minDelta = Number(process.env.AUTORESEARCH_MIN_SCORE_DELTA ?? '0.0001');
const traceDir = join(repoRoot, 'autoresearch', 'traces');
const id = `${startedAt.toISOString().replace(/[:.]/g, '-')}-${program}`;
const tracePath = join(traceDir, `${id}.json`);

function readArg(name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : null;
}

function run(command, commandArgs, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, commandArgs, {
      cwd: options.cwd ?? repoRoot,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d.toString()));
    child.stderr.on('data', (d) => (stderr += d.toString()));
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

function parseLastJson(stdout) {
  const line = stdout.trim().split('\n').reverse().find((candidate) => candidate.trim().startsWith('{'));
  if (!line) return null;
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

function writeTrace(trace) {
  if (!existsSync(traceDir)) mkdirSync(traceDir, { recursive: true });
  writeFileSync(tracePath, JSON.stringify(trace, null, 2));
}

function extractPatch(text) {
  const fenced = text.match(/```(?:diff|patch)?\n([\s\S]*?)```/);
  return (fenced?.[1] ?? text).trim();
}

function outputText(response) {
  if (typeof response.output_text === 'string') return response.output_text;
  const chunks = [];
  for (const item of response.output ?? []) {
    for (const content of item.content ?? []) {
      if (content.type === 'output_text' || content.type === 'text') chunks.push(content.text);
    }
  }
  return chunks.join('\n');
}

function diffLooksSecret(diff) {
  return /(OPENAI_API_KEY|ANTHROPIC_API_KEY|GH_TOKEN|GITHUB_TOKEN|sk-[A-Za-z0-9_-]{20,})/.test(diff);
}

const trace = {
  id,
  program,
  branch: null,
  startedAt: startedAt.toISOString(),
  completedAt: null,
  status: 'started',
  model,
  baseline: null,
  candidate: null,
  decision: 'pending',
  costEstimate: null,
  diffSummary: null,
  errors: [],
};

const programPath = join(repoRoot, 'autoresearch', 'programs', `${program}.md`);
if (!existsSync(programPath)) {
  trace.status = 'failed';
  trace.decision = 'unknown-program';
  trace.errors.push(`No program file at ${programPath}`);
  trace.completedAt = new Date().toISOString();
  writeTrace(trace);
  process.stdout.write(JSON.stringify(trace) + '\n');
  process.exit(1);
}

const gitCheck = await run('git', ['rev-parse', '--show-toplevel']);
if (gitCheck.code !== 0) {
  trace.status = 'setup-required';
  trace.decision = 'not-a-git-repo';
  trace.errors.push('Initialize this workspace as a Git repo and push it before running cloud autoresearch.');
  trace.completedAt = new Date().toISOString();
  writeTrace(trace);
  process.stdout.write(JSON.stringify(trace) + '\n');
  process.exit(0);
}

const status = await run('git', ['status', '--porcelain']);
if (status.stdout.trim()) {
  trace.status = 'blocked';
  trace.decision = 'dirty-worktree';
  trace.errors.push('Worktree must be clean before an autoresearch experiment starts.');
  trace.completedAt = new Date().toISOString();
  writeTrace(trace);
  process.stdout.write(JSON.stringify(trace) + '\n');
  process.exit(1);
}

const branch = `autoresearch/${program}/${id}`;
trace.branch = branch;
await run('git', ['switch', '-c', branch]);

const baselineRun = await run('npm', ['run', 'metric:scorecard']);
trace.baseline = parseLastJson(baselineRun.stdout);
if (!trace.baseline?.strictGatesPass) {
  trace.status = 'blocked';
  trace.decision = 'baseline-gates-failed';
  trace.errors.push(baselineRun.stderr || 'Baseline scorecard did not pass strict gates.');
  trace.completedAt = new Date().toISOString();
  writeTrace(trace);
  process.stdout.write(JSON.stringify(trace) + '\n');
  process.exit(1);
}

if (dryRun) {
  trace.status = 'dry-run';
  trace.decision = 'no-api-call';
  trace.completedAt = new Date().toISOString();
  writeTrace(trace);
  process.stdout.write(JSON.stringify(trace) + '\n');
  process.exit(0);
}

if (!process.env.OPENAI_API_KEY) {
  trace.status = 'blocked';
  trace.decision = 'missing-openai-api-key';
  trace.errors.push('Set OPENAI_API_KEY in the VPS environment or GitHub secret.');
  trace.completedAt = new Date().toISOString();
  writeTrace(trace);
  process.stdout.write(JSON.stringify(trace) + '\n');
  process.exit(1);
}

const programText = readFileSync(programPath, 'utf8');
const prompt = [
  'You are an autonomous patch researcher for Fall of Kingdoms.',
  'Return exactly one unified diff patch. Do not include prose outside the patch.',
  'Keep the patch narrow and obey the program constraints.',
  '',
  programText,
  '',
  `Baseline scorecard:\n${JSON.stringify(trace.baseline, null, 2)}`,
].join('\n');

const response = await fetch('https://api.openai.com/v1/responses', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
  },
  body: JSON.stringify({
    model,
    instructions: 'Produce a minimal safe patch for the requested program.',
    input: prompt,
  }),
});

if (!response.ok) {
  trace.status = 'failed';
  trace.decision = 'openai-request-failed';
  trace.errors.push(`${response.status} ${await response.text()}`);
  trace.completedAt = new Date().toISOString();
  writeTrace(trace);
  process.stdout.write(JSON.stringify(trace) + '\n');
  process.exit(1);
}

const responseJson = await response.json();
trace.costEstimate = responseJson.usage ?? null;
const patch = extractPatch(outputText(responseJson));
trace.diffSummary = patch.slice(0, 2000);

if (!patch.startsWith('diff --git')) {
  trace.status = 'rejected';
  trace.decision = 'no-unified-diff';
  trace.completedAt = new Date().toISOString();
  writeTrace(trace);
  process.stdout.write(JSON.stringify(trace) + '\n');
  process.exit(1);
}

if (diffLooksSecret(patch)) {
  trace.status = 'rejected';
  trace.decision = 'secret-like-diff';
  trace.completedAt = new Date().toISOString();
  writeTrace(trace);
  process.stdout.write(JSON.stringify(trace) + '\n');
  process.exit(1);
}

if (!existsSync(traceDir)) mkdirSync(traceDir, { recursive: true });
writeFileSync(join(traceDir, `${id}.patch`), patch);
const applyCheck = await run('git', ['apply', '--check', join(traceDir, `${id}.patch`)]);
if (applyCheck.code !== 0) {
  trace.status = 'rejected';
  trace.decision = 'patch-check-failed';
  trace.errors.push(applyCheck.stderr);
  trace.completedAt = new Date().toISOString();
  writeTrace(trace);
  process.stdout.write(JSON.stringify(trace) + '\n');
  process.exit(1);
}

await run('git', ['apply', join(traceDir, `${id}.patch`)]);
const candidateRun = await run('npm', ['run', 'metric:scorecard']);
trace.candidate = parseLastJson(candidateRun.stdout);

const baselineScore = trace.baseline?.score ?? 0;
const candidateScore = trace.candidate?.score ?? 0;
if (trace.candidate?.strictGatesPass && candidateScore >= baselineScore + minDelta) {
  await run('git', ['add', '.']);
  await run('git', ['commit', '-m', `autoresearch(${program}): improve scorecard to ${candidateScore.toFixed(4)}`]);
  if (process.env.AUTORESEARCH_PUSH === '1') {
    await run('git', ['push', '-u', 'origin', branch]);
  }
  trace.status = 'kept';
  trace.decision = 'committed-winner';
} else {
  trace.status = 'rejected';
  trace.decision = 'scorecard-not-improved';
}

trace.completedAt = new Date().toISOString();
writeTrace(trace);
process.stdout.write(JSON.stringify(trace) + '\n');
