#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..', '..');
const start = Date.now();
const read = (path) => readFileSync(join(repoRoot, path), 'utf8');

const game = read('client/src/components/Game.tsx');
const actionPanel = read('client/src/components/ActionPanel.tsx');
const challengeModal = read('client/src/components/ChallengeModal.tsx');
const yourKingdom = read('client/src/components/YourKingdom.tsx');
const playerBoard = read('client/src/components/PlayerBoard.tsx');
const store = read('client/src/store/gameStore.ts');

const checks = [
  { name: 'visible_now_prompt', passed: game.includes('gameState.ui.prompt') },
  { name: 'actions_follow_required_action', passed: actionPanel.includes("gameState.ui.requiredAction === 'choose-action'") },
  { name: 'target_selection_from_ui_contract', passed: playerBoard.includes('ui.selectableTargetIds') },
  { name: 'challenge_modal_exists', passed: challengeModal.includes('YOUR RESPONSE') && challengeModal.includes('ACCEPT BLOCK') },
  { name: 'swap_return_ui_exists', passed: yourKingdom.includes('SELECT 2 CARDS TO RETURN TO DECK') },
  { name: 'destiny_pick_ui_exists', passed: game.includes('view-destiny-pile') && game.includes('pickDestinyCard') },
  { name: 'error_toast_exists', passed: store.includes("socket.on('error'") },
];

const passed = checks.filter((c) => c.passed).length;
process.stdout.write(JSON.stringify({
  metric: 'ui_playability_static_score',
  passed,
  total: checks.length,
  rate: Number((passed / checks.length).toFixed(4)),
  durationMs: Date.now() - start,
  checks,
}) + '\n');
