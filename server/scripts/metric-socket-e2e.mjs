#!/usr/bin/env node
/**
 * Lightweight socket contract metric.
 *
 * This is not a full browser E2E yet. It scores whether the Socket.IO contract
 * is internally testable: client emits are declared and handled, server emits
 * are declared and listened to, and request-state exists for reconnect recovery.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..', '..');
const start = Date.now();
const read = (path) => readFileSync(join(repoRoot, path), 'utf8');
const extractCalls = (source, callName) =>
  Array.from(source.matchAll(new RegExp(`\\.${callName}\\('([^']+)'`, 'g'))).map((m) => m[1]).sort();
const extractInterfaceBlock = (source, interfaceName) => {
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
};
const extractEvents = (source, interfaceName) => {
  return Array.from(extractInterfaceBlock(source, interfaceName).matchAll(/'([^']+)'\s*:/g)).map((m) => m[1]).sort();
};

const serverTypes = read('server/src/types.ts');
const serverIndex = read('server/src/index.ts');
const clientStore = read('client/src/store/gameStore.ts');
const clientToServer = extractEvents(serverTypes, 'ClientToServerEvents');
const serverToClient = extractEvents(serverTypes, 'ServerToClientEvents');
const clientEmits = extractCalls(clientStore, 'emit');
const clientListeners = extractCalls(clientStore, 'on').filter((event) => event !== 'connect' && event !== 'disconnect');
const serverHandlers = extractCalls(serverIndex, 'on').filter((event) => event !== 'connection' && event !== 'disconnect');
const serverEmits = [...new Set(extractCalls(serverIndex, 'emit'))];

const checks = [
  { name: 'client_emits_declared', passed: clientEmits.every((event) => clientToServer.includes(event)) },
  { name: 'client_emits_handled', passed: clientEmits.every((event) => serverHandlers.includes(event)) },
  { name: 'server_emits_declared', passed: serverEmits.every((event) => serverToClient.includes(event)) },
  { name: 'server_emits_listened', passed: serverEmits.every((event) => clientListeners.includes(event) || event === 'error') },
  { name: 'request_state_recovery_hook', passed: clientToServer.includes('request-state') && serverHandlers.includes('request-state') },
];

const passed = checks.filter((c) => c.passed).length;
process.stdout.write(JSON.stringify({
  metric: 'socket_contract_score',
  passed,
  total: checks.length,
  rate: Number((passed / checks.length).toFixed(4)),
  durationMs: Date.now() - start,
  checks,
}) + '\n');
