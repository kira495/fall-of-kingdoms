#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..', '..');
const start = Date.now();

function read(path) {
  return readFileSync(join(repoRoot, path), 'utf8');
}

function extractUnionValues(source, typeName) {
  const match = source.match(new RegExp(`export\\s+type\\s+${typeName}\\s*=([\\s\\S]*?);`));
  if (!match) return [];
  const withoutComments = match[1].replace(/\/\/.*$/gm, '');
  return Array.from(withoutComments.matchAll(/'([^']+)'/g)).map((m) => m[1]).sort();
}

function extractInterfaceBlock(source, interfaceName) {
  const start = source.indexOf(`export interface ${interfaceName}`);
  if (start < 0) return '';
  const open = source.indexOf('{', start);
  if (open < 0) return '';
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}') depth--;
    if (depth === 0) return source.slice(open + 1, i);
  }
  return '';
}

function extractInterfaceEvents(source, interfaceName) {
  return Array.from(extractInterfaceBlock(source, interfaceName).matchAll(/'([^']+)'\s*:/g)).map((m) => m[1]).sort();
}

function extractCalls(source, callName) {
  return Array.from(source.matchAll(new RegExp(`\\.${callName}\\('([^']+)'`, 'g'))).map((m) => m[1]).sort();
}

const serverTypes = read('server/src/types.ts');
const clientTypes = read('client/src/types.ts');
const serverIndex = read('server/src/index.ts');
const clientStore = read('client/src/store/gameStore.ts');
const sharedContract = JSON.parse(read('shared/gameContract.json'));

const serverPhases = extractUnionValues(serverTypes, 'GamePhase');
const clientPhases = extractUnionValues(clientTypes, 'GamePhase');
const contractPhases = [...sharedContract.gamePhases].sort();
const clientToServer = extractInterfaceEvents(serverTypes, 'ClientToServerEvents');
const serverToClient = extractInterfaceEvents(serverTypes, 'ServerToClientEvents');
const contractClientToServer = [...sharedContract.clientToServerEvents].sort();
const contractServerToClient = [...sharedContract.serverToClientEvents].sort();
const clientEmits = extractCalls(clientStore, 'emit');
const clientListeners = extractCalls(clientStore, 'on').filter((event) => event !== 'connect' && event !== 'disconnect');
const serverHandlers = extractCalls(serverIndex, 'on').filter((event) => event !== 'connection' && event !== 'disconnect');
const serverEmits = [...new Set(extractCalls(serverIndex, 'emit'))];

const checks = [
  {
    name: 'gitignore_exists',
    passed: existsSync(join(repoRoot, '.gitignore')),
  },
  {
    name: 'game_phase_contract_matches',
    passed: JSON.stringify(serverPhases) === JSON.stringify(clientPhases) &&
      JSON.stringify(serverPhases) === JSON.stringify(contractPhases),
    detail: { serverPhases, clientPhases, contractPhases },
  },
  {
    name: 'socket_event_contract_matches',
    passed: JSON.stringify(clientToServer) === JSON.stringify(contractClientToServer) &&
      JSON.stringify(serverToClient) === JSON.stringify(contractServerToClient),
    detail: { clientToServer, serverToClient },
  },
  {
    name: 'client_emits_are_declared',
    passed: clientEmits.every((event) => clientToServer.includes(event)),
    detail: { missing: clientEmits.filter((event) => !clientToServer.includes(event)) },
  },
  {
    name: 'client_emits_are_handled',
    passed: clientEmits.every((event) => serverHandlers.includes(event)),
    detail: { missing: clientEmits.filter((event) => !serverHandlers.includes(event)) },
  },
  {
    name: 'server_emits_are_declared',
    passed: serverEmits.every((event) => serverToClient.includes(event)),
    detail: { missing: serverEmits.filter((event) => !serverToClient.includes(event)) },
  },
  {
    name: 'server_emits_have_client_listeners',
    passed: serverEmits.every((event) => clientListeners.includes(event) || event === 'error'),
    detail: { missing: serverEmits.filter((event) => !clientListeners.includes(event) && event !== 'error') },
  },
  {
    name: 'client_ui_contract_present',
    passed: serverTypes.includes('interface ClientUIState') &&
      clientTypes.includes('interface ClientUIState') &&
      read('server/src/game/gameLogic.ts').includes('getClientUIState'),
  },
];

const passed = checks.filter((c) => c.passed).length;
process.stdout.write(JSON.stringify({
  metric: 'invariants_pass_rate',
  passed,
  total: checks.length,
  rate: Number((passed / checks.length).toFixed(4)),
  durationMs: Date.now() - start,
  checks,
}) + '\n');
