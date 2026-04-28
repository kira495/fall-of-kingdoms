import type { GameState, GameAction, CharacterType, ChallengeResult } from '../../src/types.js';
import {
  validateAction,
  declareAction,
  initiateChallenge,
  resolveChallengeResult,
  initiateBlock,
  challengeBlock,
  acceptBlock,
  resolveAction,
  getPlayer,
  getUnrevealedCharacters,
  playerHasCharacter,
  getCurrentPlayer,
} from '../../src/game/gameLogic.js';

/**
 * Run an action through validate + declare. Returns the resulting state.
 * Throws if validation fails — tests for invalid actions should call validateAction directly.
 */
export function act(state: GameState, action: GameAction): GameState {
  const v = validateAction(state, action);
  if (!v.valid) throw new Error(`invalid action: ${v.error}`);
  return declareAction(state, action);
}

/**
 * Have `challengerId` challenge whatever character claim is currently in flight,
 * resolving the proof step automatically: discards the bluffer's first
 * unrevealed card if caught, or the challenger's first unrevealed card if truthful.
 */
export function challenge(
  state: GameState,
  challengerId: string
): { state: GameState; result: ChallengeResult } {
  const current = getCurrentPlayer(state);
  const claimed = state.currentAction!.action as CharacterType;
  const hasCard = playerHasCharacter(current, claimed);

  const challenged = initiateChallenge(state, challengerId);
  const challenger = getPlayer(challenged, challengerId)!;
  const discardIndex = hasCard
    ? getUnrevealedCharacters(challenger).findIndex(() => true)
    : getUnrevealedCharacters(current).findIndex((c) => c.type === claimed);

  return resolveChallengeResult(challenged, hasCard, discardIndex >= 0 ? discardIndex : 0);
}

/** Allow the action (no challenge, no block). Resolves and advances. */
export function allow(state: GameState): GameState {
  return resolveAction(state);
}

/**
 * Target performs a block claim. `accepted=true` => action cancelled.
 * `accepted=false` => the original actor challenges the block, auto-resolved.
 */
export function block(
  state: GameState,
  blockerId: string,
  claim: CharacterType,
  opts: { accept: true } | { accept: false; challengerId: string }
): GameState {
  const blocked = initiateBlock(state, blockerId, claim);
  if (opts.accept) {
    return acceptBlock(blocked);
  }
  // The other player challenges the block claim
  const challengeState = challengeBlock(blocked, opts.challengerId);
  const blocker = getPlayer(challengeState, blockerId)!;
  const hasCard = playerHasCharacter(blocker, claim);
  const challenger = getPlayer(challengeState, opts.challengerId)!;
  const discardIndex = hasCard
    ? getUnrevealedCharacters(challenger).findIndex(() => true)
    : getUnrevealedCharacters(blocker).findIndex((c) => c.type === claim);
  const { state: resolved } = resolveChallengeResult(
    challengeState,
    hasCard,
    discardIndex >= 0 ? discardIndex : 0
  );
  return resolved;
}

export { getPlayer, getUnrevealedCharacters, playerHasCharacter };
