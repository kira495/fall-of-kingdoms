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
const provider = (process.env.AUTORESEARCH_PROVIDER ?? 'anthropic').toLowerCase();
const model = provider === 'openai'
  ? (process.env.OPENAI_MODEL ?? 'gpt-5')
  : (process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-4-6');
const minDelta = Number(process.env.AUTORESEARCH_MIN_SCORE_DELTA ?? '0.0001');
const traceDir = join(repoRoot, 'autoresearch', 'traces');
const id = `${startedAt.toISOString().replace(/[:.]/g, '-')}-${program}`;
const tracePath = join(traceDir, `${id}.json`);
const anthropicBaseUrl = process.env.ANTHROPIC_BASE_URL ?? 'https://api.anthropic.com';
const anthropicVersion = process.env.ANTHROPIC_VERSION ?? '2023-06-01';
const anthropicMaxTokens = Number(process.env.ANTHROPIC_MAX_TOKENS ?? '6000');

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
  const candidate = (fenced?.[1] ?? text).trim();
  const diffStart = candidate.indexOf('diff --git');
  return diffStart >= 0 ? candidate.slice(diffStart).trim() : candidate;
}

function outputOpenAIText(response) {
  if (typeof response.output_text === 'string') return response.output_text;
  const chunks = [];
  for (const item of response.output ?? []) {
    for (const content of item.content ?? []) {
      if (content.type === 'output_text' || content.type === 'text') chunks.push(content.text);
    }
  }
  return chunks.join('\n');
}

function outputAnthropicText(response) {
  return (response.content ?? [])
    .filter((item) => item.type === 'text')
    .map((item) => item.text)
    .join('\n');
}

async function callOpenAI(prompt) {
  if (!process.env.OPENAI_API_KEY) {
    return {
      ok: false,
      decision: 'missing-openai-api-key',
      error: 'Set OPENAI_API_KEY in the environment or GitHub secret.',
    };
  }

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
    return {
      ok: false,
      decision: 'openai-request-failed',
      error: `${response.status} ${await response.text()}`,
    };
  }

  const body = await response.json();
  return {
    ok: true,
    text: outputOpenAIText(body),
    usage: body.usage ?? null,
  };
}

async function callAnthropic(prompt) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return {
      ok: false,
      decision: 'missing-anthropic-api-key',
      error: 'Set ANTHROPIC_API_KEY in the environment, VPS secret, or GitHub secret.',
    };
  }

  const response = await fetch(`${anthropicBaseUrl}/v1/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': anthropicVersion,
    },
    body: JSON.stringify({
      model,
      max_tokens: anthropicMaxTokens,
      system: 'Produce a minimal safe patch for the requested program. Return only a unified diff patch.',
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    }),
  });

  if (!response.ok) {
    return {
      ok: false,
      decision: 'anthropic-request-failed',
      error: `${response.status} ${await response.text()}`,
    };
  }

  const body = await response.json();
  return {
    ok: true,
    text: outputAnthropicText(body),
    usage: body.usage ?? null,
  };
}

async function callModel(prompt) {
  if (provider === 'openai') return callOpenAI(prompt);
  if (provider === 'anthropic') return callAnthropic(prompt);
  return {
    ok: false,
    decision: 'unknown-provider',
    error: `Unsupported AUTORESEARCH_PROVIDER "${provider}". Use "anthropic" or "openai".`,
  };
}

function diffLooksSecret(diff) {
  return /(OPENAI_API_KEY|ANTHROPIC_API_KEY|ANTHROPIC_BASE_URL|GH_TOKEN|GITHUB_TOKEN|sk-[A-Za-z0-9_-]{20,})/.test(diff);
}

function readRepoFile(path, maxChars = 6000) {
  try {
    return readFileSync(join(repoRoot, path), 'utf8').slice(0, maxChars);
  } catch {
    return '';
  }
}

function formatRepoFile(path, maxChars = 6000) {
  const contents = readRepoFile(path, maxChars);
  if (!contents) return '';
  return [
    `--- ${path} ---`,
    contents,
  ].join('\n');
}

function extractUnionValues(source, typeName) {
  const match = source.match(new RegExp(`export\\s+type\\s+${typeName}\\s*=([\\s\\S]*?);`));
  if (!match) return [];
  return Array.from(match[1].replace(/\/\/.*$/gm, '').matchAll(/'([^']+)'/g)).map((m) => m[1]);
}

function buildCurrentObjective(scorecard) {
  const simpleGateNames = ['rules', 'typecheck', 'invariants', 'socket', 'ui'];
  const simpleGateResults = simpleGateNames.map((name) => {
    const result = scorecard?.results?.find((candidate) => candidate.name === name);
    return {
      name,
      rate: result?.rate ?? 0,
      ok: result?.metric?.ok !== false && result?.exitCode === 0 && Boolean(result?.metric),
    };
  });
  const failing = simpleGateResults.filter((result) => !result.ok || result.rate < 1);

  if (failing.length === 0) {
    return [
      'Current default objective: keep simple gates green, then improve the active program.',
      'The simple gates are currently green: rules, typecheck, invariants, socket, and ui are all at 1.',
      'Coverage may be improved now, but only with passing tests and no simple-gate regression.',
    ].join('\n');
  }

  return [
    'Current default objective: repair and stabilize simple gates before expanding scope.',
    `Simple gates not green: ${failing.map((result) => `${result.name}=${result.rate}`).join(', ')}.`,
    'Do not optimize coverage or add broad feature scope until rules/typecheck/invariants/socket/ui are already green.',
  ].join('\n');
}

async function buildRepoContext() {
  const tracked = await run('git', ['ls-files']);
  const files = tracked.stdout
    .split('\n')
    .filter(Boolean)
    .filter((file) => !file.includes('package-lock.json'))
    .filter((file) => !file.startsWith('client/dist/') && !file.startsWith('server/dist/'));
  const gameLogic = readRepoFile('server/src/game/gameLogic.ts', 14000);
  const serverTypes = readRepoFile('server/src/types.ts', 10000);
  const makeState = readRepoFile('server/tests/helpers/makeState.ts', 5000);
  const runner = readRepoFile('server/tests/helpers/runner.ts', 5000);
  const exports = Array.from(gameLogic.matchAll(/export function\s+([A-Za-z0-9_]+)/g)).map((m) => m[1]);
  const characters = extractUnionValues(serverTypes, 'CharacterType');
  const tacticalActions = extractUnionValues(serverTypes, 'TacticalActionType');
  const phases = extractUnionValues(serverTypes, 'GamePhase');
  const ruleTests = files.filter((file) => file.startsWith('server/tests/rules/'));
  const ruleTestContents = ruleTests
    .map((file) => formatRepoFile(file, 9000))
    .filter(Boolean)
    .join('\n\n');

  return [
    'Repository context. Use this exact codebase, not Coup or another game.',
    '',
    'Tracked source/test files:',
    files.filter((file) =>
      file.startsWith('server/src/') ||
      file.startsWith('server/tests/') ||
      file.startsWith('server/scripts/') ||
      file.startsWith('client/src/') ||
      file.startsWith('shared/') ||
      file.startsWith('autoresearch/')
    ).join('\n'),
    '',
    `Existing server/src/game/gameLogic.ts exports: ${exports.join(', ')}`,
    `CharacterType values: ${characters.join(', ')}`,
    `TacticalActionType values: ${tacticalActions.join(', ')}`,
    `GamePhase values: ${phases.join(', ')}`,
    `Existing rule tests: ${ruleTests.join(', ')}`,
    '',
    'Current server rule test file contents. If you modify an existing test, anchor hunks to these exact contents:',
    ruleTestContents,
    '',
    'Existing test helpers are available; prefer them over inventing setup APIs:',
    'server/tests/helpers/makeState.ts excerpt:',
    makeState,
    '',
    'server/tests/helpers/runner.ts excerpt:',
    runner,
    '',
    'Forbidden hallucinated APIs/terms from prior rejected run:',
    '- Do not use processAction, processBlock, processChallenge, processAllowAction, processRevealProof, processAdmitBluff, isValidAction, getAvailableActions, canPlayerAct.',
    '- Do not use Coup card names like duke, captain, contessa, ambassador.',
    '- Do not assume Player has cards/eliminated/ready fields; use server/src/types.ts.',
    '',
    'Patch format contract:',
    '- Return ONLY a git unified diff that starts with "diff --git".',
    '- No markdown fences, no prose, no JSON.',
    '- Keep the patch narrow; target 250 changed lines or fewer.',
    '- Every import path in tests must match the existing NodeNext .js style used by current tests.',
  ].join('\n');
}

const trace = {
  id,
  program,
  branch: null,
  startingBranch: null,
  startedAt: startedAt.toISOString(),
  completedAt: null,
  status: 'started',
  provider,
  model,
  baseline: null,
  candidate: null,
  decision: 'pending',
  costEstimate: null,
  diffSummary: null,
  cleanupBranchDeleted: false,
  cleanupUntrackedDeleted: false,
  cleanupError: null,
  errors: [],
};

async function currentBranch() {
  const result = await run('git', ['branch', '--show-current']);
  return result.code === 0 ? result.stdout.trim() : null;
}

async function branchHasUniqueCommits(branch, baseBranch) {
  const result = await run('git', ['rev-list', '--count', `${baseBranch}..${branch}`]);
  if (result.code !== 0) return true;
  return Number(result.stdout.trim() || '0') > 0;
}

async function cleanupExperimentBranch({ keepBranch = false } = {}) {
  if (!trace.branch || !trace.startingBranch || keepBranch) return;

  const branch = await currentBranch();
  if (branch === trace.branch) {
    const reset = await run('git', ['reset', '--hard', 'HEAD']);
    if (reset.code !== 0) {
      trace.cleanupError = reset.stderr || `Failed to reset ${trace.branch}`;
      return;
    }

    const clean = await run('git', ['clean', '-fd']);
    if (clean.code !== 0) {
      trace.cleanupError = clean.stderr || `Failed to clean untracked files on ${trace.branch}`;
      return;
    }
    trace.cleanupUntrackedDeleted = clean.stdout.trim().length > 0;

    const switched = await run('git', ['switch', trace.startingBranch]);
    if (switched.code !== 0) {
      trace.cleanupError = switched.stderr || `Failed to switch back to ${trace.startingBranch}`;
      return;
    }
  }

  const hasUniqueCommits = await branchHasUniqueCommits(trace.branch, trace.startingBranch);
  if (!hasUniqueCommits) {
    const deleted = await run('git', ['branch', '-D', trace.branch]);
    if (deleted.code === 0) {
      trace.cleanupBranchDeleted = true;
    } else {
      trace.cleanupError = deleted.stderr || `Failed to delete ${trace.branch}`;
    }
  }
}

async function finishExperiment(exitCode, { keepBranch = false } = {}) {
  trace.completedAt = new Date().toISOString();
  await cleanupExperimentBranch({ keepBranch });
  writeTrace(trace);
  process.stdout.write(JSON.stringify(trace) + '\n');
  process.exit(exitCode);
}

const programPath = join(repoRoot, 'autoresearch', 'programs', `${program}.md`);
const loopProgramPath = join(repoRoot, 'autoresearch', 'program.md');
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

trace.startingBranch = await currentBranch();
if (!trace.startingBranch) {
  trace.status = 'blocked';
  trace.decision = 'detached-head';
  trace.errors.push('Autoresearch requires a named starting branch so it can restore the checkout after failed experiments.');
  trace.completedAt = new Date().toISOString();
  writeTrace(trace);
  process.stdout.write(JSON.stringify(trace) + '\n');
  process.exit(1);
}

const branch = `autoresearch/${program}/${id}`;
trace.branch = branch;
const switchResult = await run('git', ['switch', '-c', branch]);
if (switchResult.code !== 0) {
  trace.status = 'failed';
  trace.decision = 'branch-create-failed';
  trace.errors.push(switchResult.stderr || `Failed to create ${branch}`);
  trace.completedAt = new Date().toISOString();
  writeTrace(trace);
  process.stdout.write(JSON.stringify(trace) + '\n');
  process.exit(1);
}

const baselineRun = await run('npm', ['run', 'metric:scorecard']);
trace.baseline = parseLastJson(baselineRun.stdout);
if (!trace.baseline?.strictGatesPass) {
  trace.status = 'blocked';
  trace.decision = 'baseline-gates-failed';
  trace.errors.push(baselineRun.stderr || 'Baseline scorecard did not pass strict gates.');
  await finishExperiment(1);
}

if (dryRun) {
  trace.status = 'dry-run';
  trace.decision = 'no-api-call';
  await finishExperiment(0);
}

const programText = readFileSync(programPath, 'utf8');
const loopProgramText = existsSync(loopProgramPath) ? readFileSync(loopProgramPath, 'utf8') : '';
const repoContext = await buildRepoContext();
const currentObjective = buildCurrentObjective(trace.baseline);
const prompt = [
  'You are an autonomous patch researcher for Fall of Kingdoms.',
  'Return exactly one git unified diff patch. It must begin with "diff --git".',
  'Do not include prose, markdown fences, or commentary outside the patch.',
  'Keep the patch narrow and obey the program constraints.',
  'The patch must apply to the repository context below.',
  '',
  'Autoresearch curriculum from program.md:',
  loopProgramText,
  '',
  currentObjective,
  '',
  'Specific program brief:',
  programText,
  '',
  repoContext,
  '',
  `Baseline scorecard:\n${JSON.stringify(trace.baseline, null, 2)}`,
].join('\n');

const modelResponse = await callModel(prompt);
if (!modelResponse.ok) {
  trace.status = 'failed';
  trace.decision = modelResponse.decision;
  trace.errors.push(modelResponse.error);
  await finishExperiment(1);
}

trace.costEstimate = modelResponse.usage;
const patch = extractPatch(modelResponse.text);
trace.diffSummary = patch.slice(0, 2000);

if (!patch.startsWith('diff --git')) {
  trace.status = 'rejected';
  trace.decision = 'no-unified-diff';
  await finishExperiment(1);
}

if (diffLooksSecret(patch)) {
  trace.status = 'rejected';
  trace.decision = 'secret-like-diff';
  await finishExperiment(1);
}

if (!existsSync(traceDir)) mkdirSync(traceDir, { recursive: true });
writeFileSync(join(traceDir, `${id}.patch`), patch);
const applyCheck = await run('git', ['apply', '--check', join(traceDir, `${id}.patch`)]);
if (applyCheck.code !== 0) {
  trace.status = 'rejected';
  trace.decision = 'patch-check-failed';
  trace.errors.push(applyCheck.stderr);
  await finishExperiment(1);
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
  await finishExperiment(0, { keepBranch: true });
} else {
  trace.status = 'rejected';
  trace.decision = 'scorecard-not-improved';
  await finishExperiment(1);
}
