import { v4 as uuidv4 } from 'uuid';
import {
  GameState,
  GamePhase,
  Player,
  CharacterType,
  CharacterCard,
  GameAction,
  Challenge,
  Block,
  GameLogEntry,
  GameSettings,
  CHARACTERS,
  ChallengeResult,
  ActionEffect,
  PlayerStatusEffects,
  ClientLegalActions,
  ClientUIState,
  TacticalActionType,
} from '../types.js';
import { createDestinyDeck, DESTINY_CARDS, DestinyCardType, type DestinyCardEffect, isDefenseCard } from './destinyCards.js';

// ============================================
// GAME INITIALIZATION
// ============================================

const ALL_CHARACTERS: CharacterType[] = [
  'Saint', 'Saint', 'Saint', 'Saint',
  'Prophet', 'Prophet', 'Prophet', 'Prophet',
  'Assassin', 'Assassin', 'Assassin', 'Assassin',
  'General', 'General', 'General', 'General',
  'Informant', 'Informant', 'Informant', 'Informant',
  'Puppeteer', 'Puppeteer', 'Puppeteer', 'Puppeteer',
];

export function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function createInitialGameState(
  roomCode: string,
  players: { id: string; socketId: string; name: string }[],
  settings: Partial<GameSettings> = {}
): GameState {
  const characterDeck = shuffleArray([...ALL_CHARACTERS]);
  const destinyDeck = shuffleArray(createDestinyDeck());
  const destinyCardIdToType: Record<string, string> = {};

  const defaultSettings: GameSettings = {
    maxPlayers: 6,
    turnTimeLimit: 0,
    challengeWindow: 0,
    blockWindow: 0,
    ...settings,
  };

  // Default status effects (all false)
  const defaultStatusEffects: PlayerStatusEffects = {
    isImmune: false,
    immuneFrom: [],
    immuneFromKingdomAttacks: false,
    cannotAccessBank: false,
    cannotSwap: false,
    nextActionDoubleCost: false,
    skipNextTurn: false,
    nextAccuseFree: false,
  };

  // Create players with starting resources
  const gamePlayers: Player[] = players.map((p) => {
    // Deal 3 character cards
    const characters: CharacterCard[] = [];
    for (let i = 0; i < 3; i++) {
      const cardType = characterDeck.pop()!;
      characters.push({
        id: uuidv4(),
        type: cardType,
        isRevealed: false,
      });
    }

    // Deal 2 destiny cards
    const destinyCards: string[] = [];
    for (let i = 0; i < 2; i++) {
      if (destinyDeck.length > 0) {
        const cardType = destinyDeck.pop()!;
        const id = uuidv4();
        destinyCards.push(id);
        destinyCardIdToType[id] = cardType;
      }
    }

    return {
      id: p.id,
      socketId: p.socketId,
      name: p.name,
      morale: 2,      // Starting morale
      defense: 3,     // Starting defense
      coins: 3,       // Starting coins
      coinLimit: 10,  // Default coin limit
      characters,
      visibleCardCount: 2,  // Can see 2 of 3 cards
      destinyCards,
      destinyCardLimit: 4,  // Default destiny card limit
      isAlive: true,
      isConnected: true,
      statusEffects: { ...defaultStatusEffects },
    };
  });

  // Randomize turn order
  const shuffledPlayers = shuffleArray(gamePlayers);

  const now = Date.now();

  return {
    roomCode,
    phase: 'starting',
    players: shuffledPlayers,
    currentPlayerIndex: 0,
    turnNumber: 1,
    roundNumber: 1,
    currentAction: null,
    currentChallenge: null,
    currentBlock: null,
    pendingResponses: [],
    playerResponses: {},
    characterDeck,
    destinyDeck,
    destinyDiscard: [],
    destinyCardIdToType,
    lastPlayedDestinyCard: null,
    extraActionsRemaining: 0,
    swapDrawnCardIds: [],
    turnStartTime: now,
    phaseStartTime: now,
    phaseTimeLimit: defaultSettings.turnTimeLimit,
    log: [{
      timestamp: now,
      type: 'system',
      message: 'Game started!',
    }],
    settings: defaultSettings,
  };
}

// ============================================
// PLAYER HELPERS
// ============================================

export function getPlayer(state: GameState, playerId: string): Player | undefined {
  return state.players.find(p => p.id === playerId);
}

export function getCurrentPlayer(state: GameState): Player {
  return state.players[state.currentPlayerIndex];
}

export function getAlivePlayers(state: GameState): Player[] {
  return state.players.filter(p => p.isAlive);
}

export function isPlayerTurn(state: GameState, playerId: string): boolean {
  return getCurrentPlayer(state).id === playerId;
}

export function canAfford(player: Player, cost: number): boolean {
  return player.coins >= cost;
}

export function playerHasCharacter(player: Player, character: CharacterType): boolean {
  return player.characters.some(c => c.type === character && !c.isRevealed);
}

export function getUnrevealedCharacters(player: Player): CharacterCard[] {
  return player.characters.filter(c => !c.isRevealed);
}

// ============================================
// PHASE MANAGEMENT
// ============================================

export function setPhase(state: GameState, phase: GamePhase, timeLimit?: number): GameState {
  return {
    ...state,
    phase,
    phaseStartTime: Date.now(),
    phaseTimeLimit: timeLimit ?? state.settings.turnTimeLimit,
    pendingResponses: [],
    playerResponses: {},
  };
}

export function startIncome(state: GameState): GameState {
  const currentPlayer = getCurrentPlayer(state);
  const limit = currentPlayer.coinLimit ?? 10;
  const coinsToAdd = Math.min(currentPlayer.morale, limit - currentPlayer.coins);
  
  const updatedPlayers = state.players.map(p => 
    p.id === currentPlayer.id 
      ? { ...p, coins: p.coins + coinsToAdd }
      : p
  );

  const newState = {
    ...state,
    players: updatedPlayers,
    log: [...state.log, {
      timestamp: Date.now(),
      type: 'action' as const,
      message: `${currentPlayer.name} collected ${coinsToAdd} coins`,
      playerId: currentPlayer.id,
    }],
  };

  return setPhase(newState, 'action');
}

export function startNextTurn(state: GameState): GameState {
  const alivePlayers = getAlivePlayers(state);
  
  // Check for winner
  if (alivePlayers.length === 1) {
    return {
      ...state,
      phase: 'game-over',
      log: [...state.log, {
        timestamp: Date.now(),
        type: 'system',
        message: `${alivePlayers[0].name} wins!`,
        playerId: alivePlayers[0].id,
      }],
    };
  }

  // Find next alive player; skip any who have skipNextTurn (Hypnosis) and clear the flag
  let nextIndex = (state.currentPlayerIndex + 1) % state.players.length;
  while (!state.players[nextIndex].isAlive) {
    nextIndex = (nextIndex + 1) % state.players.length;
  }
  let players = [...state.players];
  while (players[nextIndex].statusEffects.skipNextTurn) {
    players = players.map(p =>
      p.id === players[nextIndex].id ? { ...p, statusEffects: { ...p.statusEffects, skipNextTurn: false } } : p
    );
    nextIndex = (nextIndex + 1) % state.players.length;
    while (!players[nextIndex].isAlive) {
      nextIndex = (nextIndex + 1) % state.players.length;
    }
  }

  const newState = {
    ...state,
    players,
    currentPlayerIndex: nextIndex,
    turnNumber: state.turnNumber + 1,
    currentAction: null,
    currentChallenge: null,
    currentBlock: null,
    turnStartTime: Date.now(),
  };

  return setPhase(newState, 'income');
}

// ============================================
// ACTION VALIDATION
// ============================================

export function validateAction(state: GameState, action: GameAction): { valid: boolean; error?: string } {
  const player = getPlayer(state, action.playerId);
  if (!player) return { valid: false, error: 'Player not found' };
  if (!player.isAlive) return { valid: false, error: 'Player is eliminated' };
  if (!isPlayerTurn(state, action.playerId)) return { valid: false, error: 'Not your turn' };
  if (state.phase !== 'action') return { valid: false, error: 'Cannot perform action in this phase' };

  if (action.type === 'tactical') {
    return validateTacticalAction(state, player, action);
  } else {
    return validateCharacterAction(state, player, action);
  }
}

function validateTacticalAction(state: GameState, player: Player, action: GameAction): { valid: boolean; error?: string } {
  switch (action.action) {
    case 'Interest':
      // Check if player is affected by Bank Freeze
      if (player.statusEffects.cannotAccessBank) {
        return { valid: false, error: 'Bank is frozen - cannot take coins' };
      }
      return { valid: true };
    
    case 'Accuse': {
      const accuseCost = player.statusEffects.nextAccuseFree ? 0 : 5;
      if (!canAfford(player, accuseCost)) return { valid: false, error: 'Not enough coins (need 5)' };
      if (!action.targetPlayerId) return { valid: false, error: 'Must select a target player' };
      if (!action.claimedCharacter) return { valid: false, error: 'Must guess a character' };
      const accuseTarget = getPlayer(state, action.targetPlayerId);
      if (!accuseTarget?.isAlive) return { valid: false, error: 'Target is not alive' };
      if (accuseTarget.statusEffects.immuneFrom?.includes(player.id)) return { valid: false, error: 'That player is protected from your actions' };
      return { valid: true };
    }
    
    case 'KingdomAttack':
      if (!canAfford(player, 4)) return { valid: false, error: 'Not enough coins (need 4)' };
      if (!action.targetPlayerId) return { valid: false, error: 'Must select a target player' };
      const attackTarget = getPlayer(state, action.targetPlayerId);
      if (!attackTarget?.isAlive) return { valid: false, error: 'Target is not alive' };
      if (attackTarget.statusEffects.immuneFrom?.includes(player.id)) return { valid: false, error: 'That player is protected from your actions' };
      if (attackTarget.statusEffects.immuneFromKingdomAttacks) {
        return { valid: false, error: 'Target is protected from Kingdom Attacks' };
      }
      return { valid: true };
    
    case 'Build':
      if (!canAfford(player, 5)) return { valid: false, error: 'Not enough coins (need 5)' };
      if (player.defense >= 4) return { valid: false, error: 'Defense already at maximum' };
      return { valid: true };
    
    case 'Swap':
      if (!canAfford(player, 4)) return { valid: false, error: 'Not enough coins (need 4)' };
      // Check if swapping is blocked by Stormy Nights
      if (player.statusEffects.cannotSwap) {
        return { valid: false, error: 'Swapping is blocked this round' };
      }
      return { valid: true };
    
    case 'DestinyCard':
      // Playing a destiny card (free) or drawing one (5 coins)
      if (action.destinyCardId) {
        // Playing a card from hand
        if (!player.destinyCards.includes(action.destinyCardId)) {
          return { valid: false, error: 'You do not have this destiny card' };
        }
        return { valid: true };
      } else {
        // Drawing a new card
        if (!canAfford(player, 5)) return { valid: false, error: 'Not enough coins to draw (need 5)' };
        if (player.destinyCards.length >= player.destinyCardLimit) {
          return { valid: false, error: `Destiny card limit reached (${player.destinyCardLimit})` };
        }
        if (state.destinyDeck.length === 0) {
          return { valid: false, error: 'Destiny deck is empty' };
        }
        return { valid: true };
      }
    
    default:
      return { valid: false, error: 'Unknown action' };
  }
}

function validateCharacterAction(state: GameState, player: Player, action: GameAction): { valid: boolean; error?: string } {
  const character = action.action as CharacterType;
  const charInfo = CHARACTERS[character];
  
  if (!canAfford(player, charInfo.cost)) {
    return { valid: false, error: `Not enough coins (need ${charInfo.cost})` };
  }

  switch (character) {
    case 'Saint':
      if (action.targetPlayerId) return { valid: false, error: 'Saint can only increase your own Morale or block Kingdom Attack' };
      if (player.morale >= 4) return { valid: false, error: 'Morale already at maximum' };
      return { valid: true };
    
    case 'Prophet':
      if (!action.targetPlayerId) return { valid: false, error: 'Must select a target player' };
      const prophetTarget = getPlayer(state, action.targetPlayerId);
      if (!prophetTarget?.isAlive) return { valid: false, error: 'Target is not alive' };
      if (prophetTarget.statusEffects.immuneFrom?.includes(player.id)) return { valid: false, error: 'That player is protected from your actions' };
      return { valid: true };
    
    case 'Assassin':
      if (!action.targetPlayerId) return { valid: false, error: 'Must select a target player' };
      const assassinTarget = getPlayer(state, action.targetPlayerId);
      if (!assassinTarget?.isAlive) return { valid: false, error: 'Target is not alive' };
      if (assassinTarget.statusEffects.immuneFrom?.includes(player.id)) return { valid: false, error: 'That player is protected from your actions' };
      return { valid: true };
    
    case 'General':
      if (!action.targetPlayerId) return { valid: false, error: 'Must select a target player' };
      const generalTarget = getPlayer(state, action.targetPlayerId);
      if (!generalTarget?.isAlive) return { valid: false, error: 'Target is not alive' };
      if (generalTarget.statusEffects.immuneFrom?.includes(player.id)) return { valid: false, error: 'That player is protected from your actions' };
      return { valid: true };
    
    case 'Informant':
      if (!action.targetPlayerId) return { valid: false, error: 'Must select a target player' };
      const informantTarget = getPlayer(state, action.targetPlayerId);
      if (!informantTarget?.isAlive) return { valid: false, error: 'Target is not alive' };
      if (informantTarget.statusEffects.immuneFrom?.includes(player.id)) return { valid: false, error: 'That player is protected from your actions' };
      if (informantTarget.morale <= 1) return { valid: false, error: 'Target morale is at 1' };
      return { valid: true };
    
    case 'Puppeteer':
      if (!action.targetPlayerId) return { valid: false, error: 'Must select a target player' };
      const puppeteerTarget = getPlayer(state, action.targetPlayerId);
      if (!puppeteerTarget?.isAlive) return { valid: false, error: 'Target is not alive' };
      if (puppeteerTarget.statusEffects.immuneFrom?.includes(player.id)) return { valid: false, error: 'That player is protected from your actions' };
      return { valid: true };
    
    default:
      return { valid: false, error: 'Unknown character' };
  }
}

// ============================================
// ACTION EXECUTION
// ============================================

export function declareAction(state: GameState, action: GameAction): GameState {
  const player = getCurrentPlayer(state);
  
  // Deduct cost
  let cost = 0;
  if (action.type === 'tactical') {
    switch (action.action) {
      case 'Accuse': cost = player.statusEffects.nextAccuseFree ? 0 : 5; break;
      case 'KingdomAttack': cost = 4; break;
      case 'Build': cost = 5; break;
      case 'Swap': cost = 4; break;
      case 'DestinyCard': cost = action.destinyCardId ? 0 : 5; break;  // 5 to draw
    }
  } else {
    cost = CHARACTERS[action.action as CharacterType].cost;
  }

  const updatedPlayers = state.players.map(p => {
    if (p.id !== player.id) return p;
    const next = { ...p, coins: p.coins - cost };
    if (action.type === 'tactical' && action.action === 'Accuse' && p.statusEffects.nextAccuseFree) {
      next.statusEffects = { ...next.statusEffects, nextAccuseFree: false };
    }
    return next;
  });

  // Check if action can be challenged/blocked
  const canBeChallengd = action.type === 'character';
  const canBeBlocked = getBlockingCharacter(action) !== null;

  const newState: GameState = {
    ...state,
    players: updatedPlayers,
    currentAction: action,
    log: [...state.log, {
      timestamp: Date.now(),
      type: 'action',
      message: `${player.name} uses ${action.action}${action.targetPlayerId ? ` on ${getPlayer(state, action.targetPlayerId)?.name}` : ''}`,
      playerId: player.id,
      details: { action },
    }],
  };

  // If can be challenged or blocked, open challenge window
  if (canBeChallengd || canBeBlocked) {
    return setPhase(newState, 'challenge-window', state.settings.challengeWindow);
  }

  // Otherwise resolve immediately
  return resolveAction(newState);
}

function getBlockingCharacter(action: GameAction): CharacterType | null {
  if (action.type === 'tactical') {
    if (action.action === 'KingdomAttack') return 'Saint';
    return null;
  }
  
  const character = action.action as CharacterType;
  // Find which character blocks this one
  for (const [charType, info] of Object.entries(CHARACTERS)) {
    if (info.blocks === character) {
      return charType as CharacterType;
    }
  }
  return null;
}

// ============================================
// CHALLENGE LOGIC
// ============================================

export function initiateChallenge(
  state: GameState,
  challengerId: string
): GameState {
  const challenger = getPlayer(state, challengerId);
  const currentPlayer = getCurrentPlayer(state);
  
  if (!state.currentAction || state.currentAction.type !== 'character') {
    return state;
  }

  const challenge: Challenge = {
    challengerId,
    challengedPlayerId: currentPlayer.id,
    claimedCharacter: state.currentAction.action as CharacterType,
    isBlock: false,
    originalAction: state.currentAction,
  };

  return {
    ...setPhase(state, 'challenge-result'),
    currentChallenge: challenge,
    log: [...state.log, {
      timestamp: Date.now(),
      type: 'challenge',
      message: `${challenger?.name} challenges ${currentPlayer.name}'s ${challenge.claimedCharacter} claim!`,
      playerId: challengerId,
    }],
  };
}

export function resolveChallengeResult(
  state: GameState,
  challengedPlayerHasCard: boolean,
  discardedCardIndex: number
): { state: GameState; result: ChallengeResult } {
  const challenge = state.currentChallenge!;
  const challenger = getPlayer(state, challenge.challengerId)!;
  const challenged = getPlayer(state, challenge.challengedPlayerId)!;

  let newState = { ...state };
  const result: ChallengeResult = {
    success: !challengedPlayerHasCard, // Challenger succeeds if bluff caught
    challengerId: challenger.id,
    challengedId: challenged.id,
    claimedCharacter: challenge.claimedCharacter,
    actualHadCard: challengedPlayerHasCard,
  };

  if (challengedPlayerHasCard) {
    // Challenged player was telling truth - challenger loses a card
    result.discardedByPlayerId = challenger.id;
    
    // Find and reveal the discarded card
    const challengerCards = getUnrevealedCharacters(challenger);
    const discardedCard = challengerCards[discardedCardIndex];
    result.discardedCard = discardedCard.type;
    
    // Show proof card and reshuffle
    const proofCard = challenged.characters.find(
      c => c.type === challenge.claimedCharacter && !c.isRevealed
    )!;
    result.proofShown = proofCard.type;

    newState = eliminateCard(newState, challenger.id, discardedCard.id);
    newState = reshuffleCard(newState, challenged.id, proofCard.id);

    newState.log.push({
      timestamp: Date.now(),
      type: 'challenge',
      message: `${challenged.name} proves they have ${challenge.claimedCharacter}! ${challenger.name} loses ${discardedCard.type}.`,
      playerId: challenged.id,
    });

  } else {
    // Challenged player was bluffing - they lose a card and +1 morale to challenger
    result.discardedByPlayerId = challenged.id;
    result.moralChange = { playerId: challenger.id, change: 1 };
    
    const challengedCards = getUnrevealedCharacters(challenged);
    const discardedCard = challengedCards[discardedCardIndex];
    result.discardedCard = discardedCard.type;

    newState = eliminateCard(newState, challenged.id, discardedCard.id);
    newState = adjustMorale(newState, challenger.id, 1);

    newState.log.push({
      timestamp: Date.now(),
      type: 'challenge',
      message: `${challenged.name} was bluffing! They lose ${discardedCard.type}. ${challenger.name} gains +1 Morale.`,
      playerId: challenger.id,
    });
  }

  // Clear challenge state
  newState.currentChallenge = null;

  if (challenge.isBlock) {
    if (challengedPlayerHasCard) {
      newState.currentAction = null;
      newState.currentBlock = null;
      newState.log.push({
        timestamp: Date.now(),
        type: 'block',
        message: `${challenged.name}'s block stands. The action is cancelled.`,
        playerId: challenged.id,
      });
      return { state: setPhase(newState, 'turn-end'), result };
    }

    newState.currentBlock = null;
    newState.log.push({
      timestamp: Date.now(),
      type: 'block',
      message: `${challenged.name}'s block was a bluff. The original action proceeds.`,
      playerId: challenger.id,
    });
    return { state: resolveAction(newState), result };
  }

  // If bluff was caught, action is cancelled, move to next turn
  if (!challengedPlayerHasCard) {
    newState.currentAction = null;
    return { state: setPhase(newState, 'turn-end'), result };
  }

  // Otherwise, action proceeds
  return { state: resolveAction(newState), result };
}

// ============================================
// BLOCK LOGIC
// ============================================

export function initiateBlock(
  state: GameState,
  blockerId: string,
  claimedCharacter: CharacterType
): GameState {
  const blocker = getPlayer(state, blockerId);
  
  const block: Block = {
    blockerId,
    blockerClaimedCharacter: claimedCharacter,
    originalAction: state.currentAction!,
  };

  return {
    ...setPhase(state, 'block-window', state.settings.challengeWindow),
    currentBlock: block,
    log: [...state.log, {
      timestamp: Date.now(),
      type: 'block',
      message: `${blocker?.name} claims ${claimedCharacter} to block!`,
      playerId: blockerId,
    }],
  };
}

export function challengeBlock(state: GameState, challengerId: string): GameState {
  const block = state.currentBlock!;
  
  const challenge: Challenge = {
    challengerId,
    challengedPlayerId: block.blockerId,
    claimedCharacter: block.blockerClaimedCharacter,
    isBlock: true,
    originalAction: block.originalAction,
  };

  return {
    ...setPhase(state, 'challenge-result'),
    currentChallenge: challenge,
    log: [...state.log, {
      timestamp: Date.now(),
      type: 'challenge',
      message: `${getPlayer(state, challengerId)?.name} challenges the block!`,
      playerId: challengerId,
    }],
  };
}

export function acceptBlock(state: GameState): GameState {
  // Block accepted, action is cancelled
  const newState: GameState = {
    ...state,
    currentAction: null,
    currentBlock: null,
    log: [...state.log, {
      timestamp: Date.now(),
      type: 'block' as const,
      message: 'Block accepted, action cancelled.',
    }],
  };

  return setPhase(newState, 'turn-end');
}

// ============================================
// ACTION RESOLUTION
// ============================================

export function resolveAction(state: GameState): GameState {
  const action = state.currentAction;
  if (!action) return setPhase(state, 'turn-end');

  // Resolve one "target allowed" destiny kingdom attack (no block): apply damage, then next attack or turn-end
  const pending = state.pendingDestinyKingdomAttacks ?? [];
  if (
    pending.length > 0 &&
    action.action === 'KingdomAttack' &&
    action.targetPlayerId === pending[0].targetId
  ) {
    const targetId = pending[0].targetId;
    let newState = adjustDefense(state, targetId, -1);
    newState = checkElimination(newState, targetId);
    const rest = pending.slice(1);
    newState = {
      ...newState,
      pendingDestinyKingdomAttacks: rest.length > 0 ? rest : undefined,
      currentAction: null,
      currentChallenge: null,
      currentBlock: null,
      playerResponses: {},
    };
    if (rest.length > 0) {
      newState.currentAction = {
        type: 'tactical',
        action: 'KingdomAttack',
        playerId: rest[0].sourcePlayerId,
        targetPlayerId: rest[0].targetId,
      };
      return setPhase(newState, 'challenge-window');
    }
    return setPhase(newState, 'turn-end');
  }

  let newState = { ...state };
  const effects: ActionEffect[] = [];
  const actor = getPlayer(state, action.playerId)!;
  const target = action.targetPlayerId ? getPlayer(state, action.targetPlayerId) : null;

  if (action.type === 'tactical') {
    switch (action.action) {
      case 'Interest':
        newState = adjustCoins(newState, actor.id, 1);
        effects.push({ type: 'coins', playerId: actor.id, value: 1 });
        break;

      case 'KingdomAttack':
        // Only apply damage here for tactical KingdomAttack; destiny-card attacks are queued and resolved above
        if (target && !(state.pendingDestinyKingdomAttacks?.length)) {
          newState = adjustDefense(newState, target.id, -1);
          effects.push({ type: 'defense', playerId: target.id, value: -1 });
          newState = checkElimination(newState, target.id);
        }
        break;

      case 'Build':
        newState = adjustDefense(newState, actor.id, 1);
        effects.push({ type: 'defense', playerId: actor.id, value: 1 });
        break;

      case 'Accuse':
        if (target && action.claimedCharacter) {
          const hasCard = playerHasCharacter(target, action.claimedCharacter);
          if (hasCard) {
            // Find and eliminate the card
            const card = target.characters.find(
              c => c.type === action.claimedCharacter && !c.isRevealed
            );
            if (card) {
              newState = eliminateCard(newState, target.id, card.id);
              newState = adjustMorale(newState, actor.id, 1);
              effects.push({ type: 'card-eliminated', playerId: target.id, cardType: card.type });
              effects.push({ type: 'morale', playerId: actor.id, value: 1 });
              newState = checkElimination(newState, target.id);
            }
          }
          newState.log.push({
            timestamp: Date.now(),
            type: 'action' as const,
            message: hasCard 
              ? `Accusation correct! ${target.name} loses their ${action.claimedCharacter}.`
              : `Accusation wrong! ${target.name} doesn't have ${action.claimedCharacter}.`,
          });
        }
        break;

      case 'DestinyCard': {
        if (action.destinyCardId) {
          // Playing a destiny card from hand: remove from hand, add to discard, then apply effect
          const cardType = newState.destinyCardIdToType?.[action.destinyCardId] as DestinyCardType | undefined;
          if (cardType && actor.destinyCards.includes(action.destinyCardId)) {
            const { [action.destinyCardId]: _, ...restIdToType } = newState.destinyCardIdToType ?? {};
            newState = {
              ...newState,
              destinyCardIdToType: restIdToType,
              destinyDiscard: [...(newState.destinyDiscard ?? []), cardType],
              lastPlayedDestinyCard: { playerId: actor.id, cardType },
              players: newState.players.map(p =>
                p.id === actor.id
                  ? { ...p, destinyCards: p.destinyCards.filter(id => id !== action.destinyCardId) }
                  : p
              ),
            };
            const cardDef = DESTINY_CARDS[cardType];
            if (cardDef?.effect) {
              newState = applyDestinyCardEffect(newState, actor.id, cardType, action);
            }
            // View destiny pile (Oracle's Vision): show top N, player picks one to keep
            const viewDestiny = cardDef?.effect?.viewDestinyPile;
            if (viewDestiny && newState.destinyDeck.length >= viewDestiny.count) {
              const deck = [...newState.destinyDeck];
              const options: string[] = [];
              for (let i = 0; i < viewDestiny.count; i++) options.push(deck.pop()!);
              newState = {
                ...newState,
                destinyDeck: deck,
                viewDestinyOptions: options,
                viewOptionsPlayerId: actor.id,
                currentAction: null,
              };
              return setPhase(newState, 'view-destiny-pile');
            }
            // View house (Bloodstone, Eye of Truth): show N character cards, player picks one to keep (or view only)
            const viewHouse = cardDef?.effect?.viewHouse;
            if (viewHouse) {
              const count = viewHouse.count === 'all' ? newState.characterDeck.length : Math.min(viewHouse.count, newState.characterDeck.length);
              if (count > 0) {
                const deck = [...newState.characterDeck];
                const options: string[] = [];
                for (let i = 0; i < count && deck.length > 0; i++) options.push(deck.pop()!);
                newState = {
                  ...newState,
                  characterDeck: deck,
                  viewHouseOptions: options,
                  viewOptionsPlayerId: actor.id,
                  currentAction: null,
                };
                return setPhase(newState, 'view-house');
              }
            }
          }
        } else if (newState.destinyDeck.length > 0) {
          // Draw a destiny card (pay 5 already deducted in declareAction)
          const deck = [...newState.destinyDeck];
          const cardType = deck.pop()!;
          const id = uuidv4();
          newState = {
            ...newState,
            destinyDeck: deck,
            destinyCardIdToType: { ...newState.destinyCardIdToType, [id]: cardType },
            players: newState.players.map(p =>
              p.id === actor.id
                ? { ...p, destinyCards: [...p.destinyCards, id] }
                : p
            ),
          };
        }
        break;
      }

      case 'Swap': {
        // Draw 2 from character deck, add to actor's hand (now 5 cards). Only 4 are eligible for return (2 visible original + 2 drawn); the 3rd original stays hidden.
        const deck = [...newState.characterDeck];
        const drawn: CharacterCard[] = [];
        for (let i = 0; i < 2 && deck.length > 0; i++) {
          const cardType = deck.pop()!;
          drawn.push({
            id: uuidv4(),
            type: cardType,
            isRevealed: false,
          });
        }
        const drawnIds = drawn.map(c => c.id);
        const swapState: GameState = {
          ...newState,
          characterDeck: deck,
          swapDrawnCardIds: drawnIds,
          players: newState.players.map(p =>
            p.id === actor.id
              ? { ...p, characters: [...p.characters, ...drawn] }
              : p
          ),
          currentAction: null,
        };
        return setPhase(swapState, 'swap-return');
      }
    }
  } else {
    // Character abilities
    const character = action.action as CharacterType;
    
    switch (character) {
      case 'Saint':
        newState = adjustMorale(newState, actor.id, 1);
        effects.push({ type: 'morale', playerId: actor.id, value: 1 });
        break;

      case 'Prophet':
        newState = adjustCoins(newState, actor.id, 1);
        effects.push({ type: 'coins', playerId: actor.id, value: 1 });
        // TODO: Implement peek mechanic
        break;

      case 'Assassin':
        if (target) {
          // Target must choose which card to lose (handled by UI)
          // For now, eliminate first unrevealed card
          const targetCard = getUnrevealedCharacters(target)[0];
          if (targetCard) {
            newState = eliminateCard(newState, target.id, targetCard.id);
            newState = adjustMorale(newState, target.id, -1);
            effects.push({ type: 'card-eliminated', playerId: target.id, cardType: targetCard.type });
            effects.push({ type: 'morale', playerId: target.id, value: -1 });
            newState = checkElimination(newState, target.id);
          }
        }
        break;

      case 'General':
        if (target) {
          newState = adjustDefense(newState, target.id, -1);
          newState = adjustMorale(newState, actor.id, 1);
          effects.push({ type: 'defense', playerId: target.id, value: -1 });
          effects.push({ type: 'morale', playerId: actor.id, value: 1 });
          newState = checkElimination(newState, target.id);
        }
        break;

      case 'Informant':
        if (target && target.morale > 1) {
          newState = adjustMorale(newState, target.id, -1);
          newState = adjustMorale(newState, actor.id, 1);
          effects.push({ type: 'morale', playerId: target.id, value: -1 });
          effects.push({ type: 'morale', playerId: actor.id, value: 1 });
        }
        break;

      case 'Puppeteer':
        // TODO: Implement puppeteer mechanic
        break;
    }
  }

  newState.currentAction = null;
  // If a destiny card queued kingdom attacks, open challenge window for first target to block
  const pendingAttacks = newState.pendingDestinyKingdomAttacks ?? [];
  if (pendingAttacks.length > 0) {
    const first = pendingAttacks[0];
    newState.currentAction = {
      type: 'tactical',
      action: 'KingdomAttack',
      playerId: first.sourcePlayerId,
      targetPlayerId: first.targetId,
    };
    newState.playerResponses = {};
    return setPhase(newState, 'challenge-window');
  }
  return setPhase(newState, 'turn-end');
}

/**
 * Complete Swap: player returns 2 character cards to the deck.
 */
export function completeSwapReturn(
  state: GameState,
  playerId: string,
  cardIds: [string, string]
): { state: GameState; error?: string } {
  if (state.phase !== 'swap-return') {
    return { state, error: 'Not in swap-return phase' };
  }
  const player = getPlayer(state, playerId);
  if (!player) return { state, error: 'Player not found' };
  if (state.players[state.currentPlayerIndex].id !== playerId) {
    return { state, error: 'Not your turn to return cards' };
  }
  if (player.characters.length !== 5) {
    return { state, error: 'Must have 5 cards to return 2' };
  }
  const [id1, id2] = cardIds;
  // Only the 4 eligible cards (indices 0,1,3,4; exclude index 2 = hidden) can be returned
  const eligibleIds = state.swapDrawnCardIds?.length === 2
    ? [
        player.characters[0]?.id,
        player.characters[1]?.id,
        ...state.swapDrawnCardIds,
      ].filter(Boolean) as string[]
    : player.characters.map(c => c.id);
  if (!eligibleIds.includes(id1) || !eligibleIds.includes(id2) || id1 === id2) {
    return { state, error: 'Invalid card selection' };
  }
  const card1 = player.characters.find(c => c.id === id1);
  const card2 = player.characters.find(c => c.id === id2);
  if (!card1 || !card2) {
    return { state, error: 'Invalid card selection' };
  }
  const remaining = player.characters.filter(c => c.id !== id1 && c.id !== id2);
  const typesReturned = [card1.type, card2.type];
  const newDeck = [...state.characterDeck, ...typesReturned];
  const newState = {
    ...state,
    characterDeck: newDeck,
    swapDrawnCardIds: [],
    players: state.players.map(p =>
      p.id === playerId ? { ...p, characters: remaining } : p
    ),
  };
  return { state: setPhase(newState, 'turn-end') };
}

/**
 * Resolve "view destiny pile, keep one" (Oracle's Vision): player picks one of the shown cards to keep.
 */
export function completeViewDestinyPick(
  state: GameState,
  playerId: string,
  index: number
): { state: GameState; error?: string } {
  if (state.phase !== 'view-destiny-pile') return { state, error: 'Not in view-destiny-pile phase' };
  if (state.viewOptionsPlayerId !== playerId) return { state, error: 'Not your pick' };
  const options = state.viewDestinyOptions ?? [];
  if (index < 0 || index >= options.length) return { state, error: 'Invalid card index' };
  const kept = options[index];
  const id = uuidv4();
  const rest = options.filter((_, i) => i !== index);
  const newDeck = shuffleArray([...(state.destinyDeck ?? []), ...rest]);
  const newState: GameState = {
    ...state,
    destinyDeck: newDeck,
    destinyCardIdToType: { ...state.destinyCardIdToType, [id]: kept },
    players: state.players.map(p =>
      p.id === playerId ? { ...p, destinyCards: [...p.destinyCards, id] } : p
    ),
    viewDestinyOptions: undefined,
    viewOptionsPlayerId: undefined,
  };
  return { state: setPhase(newState, 'turn-end') };
}

/**
 * Resolve "view house, keep one" (Bloodstone, Eye of Truth): player picks one character card to add to hand.
 */
export function completeViewHousePick(
  state: GameState,
  playerId: string,
  index: number
): { state: GameState; error?: string } {
  if (state.phase !== 'view-house') return { state, error: 'Not in view-house phase' };
  if (state.viewOptionsPlayerId !== playerId) return { state, error: 'Not your pick' };
  const options = state.viewHouseOptions ?? [];
  if (index < 0 || index >= options.length) return { state, error: 'Invalid card index' };
  const keptType = options[index] as CharacterType;
  const rest = options.filter((_, i) => i !== index) as CharacterType[];
  const newDeck = shuffleArray([...(state.characterDeck ?? []), ...rest]);
  const newCard: CharacterCard = { id: uuidv4(), type: keptType, isRevealed: false };
  const newState: GameState = {
    ...state,
    characterDeck: newDeck,
    players: state.players.map(p =>
      p.id === playerId ? { ...p, characters: [...p.characters, newCard] } : p
    ),
    viewHouseOptions: undefined,
    viewOptionsPlayerId: undefined,
  };
  return { state: setPhase(newState, 'turn-end') };
}

// ============================================
// DESTINY CARD EFFECTS
// ============================================

/**
 * Resolve target player IDs for a destiny card based on its targetType and the action.
 */
function getDestinyTargetPlayers(
  state: GameState,
  actorId: string,
  targetType: string,
  targetPlayerId?: string,
  targetPlayerIds?: string[]
): string[] {
  const alive = getAlivePlayers(state).map(p => p.id);
  switch (targetType) {
    case 'none':
      return [];
    case 'self':
      return actorId ? [actorId] : [];
    case 'one_player':
    case 'one_kingdom':
    case 'character_card':
    case 'destiny_card':
      return targetPlayerId && alive.includes(targetPlayerId) ? [targetPlayerId] : [];
    case 'two_players':
      const twoIds = targetPlayerIds ?? (targetPlayerId ? [targetPlayerId] : []);
      return twoIds.filter(id => alive.includes(id)).slice(0, 2);
    case 'all_others':
      return alive.filter(id => id !== actorId);
    case 'three_consecutive':
      return (targetPlayerIds ?? []).filter(id => alive.includes(id)).slice(0, 3);
    default:
      return [];
  }
}

/**
 * Apply a destiny card's effect to the game state.
 */
function applyDestinyCardEffect(
  state: GameState,
  actorId: string,
  cardType: DestinyCardType,
  action: GameAction
): GameState {
  const cardDef = DESTINY_CARDS[cardType];
  if (!cardDef?.effect) return state;
  const effect = cardDef.effect as DestinyCardEffect;
  const targetType = cardDef.targetType ?? 'none';
  const targets = getDestinyTargetPlayers(
    state,
    actorId,
    targetType,
    action.targetPlayerId,
    action.targetPlayerIds
  );
  const targetId = targets[0];
  const targetId2 = targets[1];
  let s = { ...state };

  const actor = getPlayer(s, actorId)!;
  const target = targetId ? getPlayer(s, targetId) : null;
  const target2 = targetId2 ? getPlayer(s, targetId2) : null;

  // --- Coin effects ---
  if (effect.gainCoins != null) {
    s = adjustCoins(s, actorId, effect.gainCoins);
  }
  if (effect.stealCoins) {
    const amount = effect.stealCoins.amount === 'all' ? (target?.coins ?? 0) : Math.min(effect.stealCoins.amount, target?.coins ?? 0);
    if (effect.stealCoins.from === 'target' && target && amount > 0) {
      s = adjustCoins(s, target.id, -amount);
      s = adjustCoins(s, actorId, amount);
    } else if (effect.stealCoins.from === 'all') {
      const others = getAlivePlayers(s).filter(p => p.id !== actorId);
      let total = 0;
      for (const p of others) {
        const take = effect.stealCoins.amount === 'all' ? p.coins : Math.min(effect.stealCoins.amount, p.coins);
        s = adjustCoins(s, p.id, -take);
        total += take;
      }
      s = adjustCoins(s, actorId, total);
    }
  }

  // --- Morale effects ---
  if (effect.gainMorale != null) {
    s = adjustMorale(s, actorId, effect.gainMorale);
  }
  if (effect.loseMorale) {
    if (effect.loseMorale.target === 'self') {
      s = adjustMorale(s, actorId, -effect.loseMorale.amount);
    } else if (effect.loseMorale.target === 'target' && target) {
      s = adjustMorale(s, target.id, -effect.loseMorale.amount);
    } else if (effect.loseMorale.target === 'targets') {
      for (const id of targets) {
        s = adjustMorale(s, id, -effect.loseMorale.amount);
      }
    }
  }
  if (effect.stealMorale) {
    const count = effect.stealMorale.fromCount ?? 1;
    const victims = targets.slice(0, count);
    let total = 0;
    for (const id of victims) {
      const p = getPlayer(s, id);
      if (p && p.morale > 0) {
        const take = Math.min(effect.stealMorale.amount, p.morale);
        s = adjustMorale(s, id, -take);
        total += take;
      }
    }
    s = adjustMorale(s, actorId, total);
  }

  // --- Defense effects ---
  if (effect.gainDefense != null) {
    s = adjustDefense(s, actorId, effect.gainDefense);
  }
  if (effect.loseDefense) {
    if (effect.loseDefense.target === 'target' && target) {
      s = adjustDefense(s, target.id, -effect.loseDefense.amount);
    } else if (effect.loseDefense.target === 'targets') {
      for (const id of targets) {
        s = adjustDefense(s, id, -effect.loseDefense.amount);
      }
    }
  }
  if (effect.stealDefense) {
    const count = effect.stealDefense.fromCount ?? 1;
    const victims = targets.slice(0, count);
    let total = 0;
    for (const id of victims) {
      const p = getPlayer(s, id);
      if (p && p.defense > 0) {
        const take = Math.min(effect.stealDefense.amount, p.defense);
        s = adjustDefense(s, id, -take);
        total += take;
      }
    }
    s = adjustDefense(s, actorId, total);
  }

  // --- Cursed Relic: self + target both gain 1 morale ---
  if (cardType === 'CursedRelic' && target) {
    s = adjustMorale(s, actorId, 1);
    s = adjustMorale(s, target.id, 1);
  }

  // --- Kingdom Attack effects (queued so targets can block with Saint or Holy Shield) ---
  if (effect.launchKingdomAttacks) {
    const rawTargets =
      effect.launchKingdomAttacks.targets === 'one' && targetId
        ? [targetId]
        : effect.launchKingdomAttacks.targets === 'two' && targets.length >= 2
          ? targets.slice(0, 2)
          : effect.launchKingdomAttacks.targets === 'all'
            ? getAlivePlayers(s).filter(p => p.id !== actorId).map(p => p.id)
            : [];
    // Peace Treaty: skip targets immune to kingdom attacks
    const attackTargets = rawTargets.filter(
      (id) => !getPlayer(s, id)?.statusEffects.immuneFromKingdomAttacks
    );
    const attacks: { targetId: string; sourcePlayerId: string }[] = [];
    for (let i = 0; i < effect.launchKingdomAttacks.count; i++) {
      for (const id of attackTargets) {
        const t = getPlayer(s, id);
        if (t && t.isAlive) attacks.push({ targetId: id, sourcePlayerId: actorId });
      }
    }
    s = {
      ...s,
      pendingDestinyKingdomAttacks: [...(s.pendingDestinyKingdomAttacks ?? []), ...attacks],
    };
  }

  // --- Eliminate character ---
  if (effect.eliminateCharacter) {
    const typeFilter = effect.eliminateCharacter.type;
    const count = effect.eliminateCharacter.count;
    const targetCount = effect.eliminateCharacter.targetCount;
    const victimIds = targets.slice(0, targetCount);
    for (const vid of victimIds) {
      const victim = getPlayer(s, vid);
      if (!victim) continue;
      const visibleCount = victim.visibleCardCount ?? 2;
      const chars =
        typeFilter === 'active'
          ? getUnrevealedCharacters(victim)
          : typeFilter === 'inactive'
            ? victim.characters.filter((c, idx) => !c.isRevealed && idx >= visibleCount) // hidden (inactive) card(s)
            : victim.characters.filter(c => !c.isRevealed);
      const toEliminate = chars.slice(0, count);
      for (const c of toEliminate) {
        s = eliminateCard(s, vid, c.id);
        s = checkElimination(s, vid);
      }
    }
  }

  // --- Reveal character ---
  if (effect.revealCharacter && target) {
    const unrevealed = getUnrevealedCharacters(target);
    const toReveal = unrevealed.slice(0, effect.revealCharacter.count);
    for (const c of toReveal) {
      s = eliminateCard(s, target.id, c.id); // reveal = eliminate (flip)
    }
  }

  // --- Gain destiny cards ---
  if (effect.gainDestinyCards != null) {
    const deck = [...(s.destinyDeck ?? [])];
    const drawn: string[] = [];
    const idToType = { ...(s.destinyCardIdToType ?? {}) };
    for (let i = 0; i < effect.gainDestinyCards && deck.length > 0; i++) {
      const t = deck.pop()!;
      const id = uuidv4();
      drawn.push(id);
      idToType[id] = t;
    }
    s = {
      ...s,
      destinyDeck: deck,
      destinyCardIdToType: idToType,
      players: s.players.map(p =>
        p.id === actorId
          ? { ...p, destinyCards: [...p.destinyCards, ...drawn] }
          : p
      ),
    };
  }

  // --- Steal destiny card (from one or multiple targets, one card each) ---
  if (effect.stealDestinyCard) {
    const fromCount = effect.stealDestinyCard.fromCount ?? 1;
    const victimIds = targets.slice(0, fromCount);
    const stolenIds: string[] = [];
    const idToType = { ...(s.destinyCardIdToType ?? {}) };
    let nextPlayers = s.players;
    for (const vid of victimIds) {
      const victim = getPlayer({ ...s, players: nextPlayers }, vid);
      if (!victim) continue;
      const victimCards = (victim.destinyCards ?? []).slice(0, 1);
      if (victimCards.length > 0) {
        const stolenId = victimCards[0];
        stolenIds.push(stolenId);
        nextPlayers = nextPlayers.map(p => {
          if (p.id === victim.id) return { ...p, destinyCards: p.destinyCards.filter(id => id !== stolenId) };
          return p;
        });
      }
    }
    if (stolenIds.length > 0) {
      s = {
        ...s,
        destinyCardIdToType: idToType,
        players: nextPlayers.map(p =>
          p.id === actorId ? { ...p, destinyCards: [...p.destinyCards, ...stolenIds] } : p
        ),
      };
    }
  }

  // --- Gain character from deck ---
  if (effect.gainCharacter && s.characterDeck.length > 0) {
    const deck = [...s.characterDeck];
    const newType = deck.pop()!;
    const newCard: CharacterCard = {
      id: uuidv4(),
      type: newType,
      isRevealed: false,
    };
    s = {
      ...s,
      characterDeck: deck,
      players: s.players.map(p =>
        p.id === actorId
          ? { ...p, characters: [...p.characters, newCard] }
          : p
      ),
    };
  }

  // --- Limit / status effects ---
  if (effect.increaseDestinyLimit != null) {
    s = {
      ...s,
      players: s.players.map(p =>
        p.id === actorId
          ? { ...p, destinyCardLimit: Math.min(5, (p.destinyCardLimit ?? 4) + effect.increaseDestinyLimit!) }
          : p
      ),
    };
  }
  if (effect.increaseCoinLimit != null) {
    s = {
      ...s,
      players: s.players.map(p =>
        p.id === actorId
          ? { ...p, coinLimit: Math.min(12, (p.coinLimit ?? 10) + effect.increaseCoinLimit!) }
          : p
      ),
    };
  }
  if (effect.immunity) {
    s = {
      ...s,
      players: s.players.map(p =>
        p.id === actorId
          ? {
              ...p,
              statusEffects: {
                ...p.statusEffects,
                isImmune: true,
                immuneFromKingdomAttacks: effect.immunity!.from === 'kingdom_attacks' || effect.immunity!.from === 'all',
                // Grand Alliance: two chosen players cannot target this player
                immuneFrom: cardType === 'GrandAlliance' && targets.length >= 2 ? [...targets] : (p.statusEffects.immuneFrom ?? []),
              },
            }
          : p
      ),
    };
  }
  if (effect.blockBankAccess) {
    s = {
      ...s,
      players: s.players.map(p =>
        p.id !== actorId
          ? { ...p, statusEffects: { ...p.statusEffects, cannotAccessBank: true } }
          : p
      ),
    };
  }
  if (effect.blockSwap) {
    s = {
      ...s,
      players: s.players.map(p =>
        p.id !== actorId
          ? { ...p, statusEffects: { ...p.statusEffects, cannotSwap: true } }
          : p
      ),
    };
  }
  if (effect.doubleCost && target) {
    s = {
      ...s,
      players: s.players.map(p =>
        p.id === target.id
          ? { ...p, statusEffects: { ...p.statusEffects, nextActionDoubleCost: true } }
          : p
      ),
    };
  }
  if (effect.protectFromEverything) {
    s = {
      ...s,
      players: s.players.map(p =>
        p.id === actorId
          ? { ...p, statusEffects: { ...p.statusEffects, isImmune: true } }
          : p
      ),
    };
  }

  // --- Take another action (DoubleInAction grants 2) ---
  if (effect.takeAnotherAction) {
    const extra = cardType === 'DoubleInAction' ? 2 : 1;
    s = {
      ...s,
      extraActionsRemaining: (s.extraActionsRemaining ?? 0) + extra,
    };
  }

  // --- Free Accuse (The Grand Judge) ---
  if (effect.freeAccuse) {
    s = {
      ...s,
      players: s.players.map(p =>
        p.id === actorId ? { ...p, statusEffects: { ...p.statusEffects, nextAccuseFree: true } } : p
      ),
    };
  }

  // --- Skip turn (Hypnosis) ---
  if (effect.skipTurn && targetId) {
    s = {
      ...s,
      players: s.players.map(p =>
        p.id === targetId ? { ...p, statusEffects: { ...p.statusEffects, skipNextTurn: true } } : p
      ),
    };
  }

  // --- Force exchange destiny (Doom's Gambit): each other player returns one random destiny card to pile and draws one ---
  if (effect.forceExchangeDestiny) {
    const otherIds = getAlivePlayers(s).filter(p => p.id !== actorId).map(p => p.id);
    let deck = [...(s.destinyDeck ?? [])];
    const idToType = { ...(s.destinyCardIdToType ?? {}) };
    let nextPlayers = s.players;
    for (const otherId of otherIds) {
      const other = nextPlayers.find(p => p.id === otherId);
      if (!other) continue;
      const hand = (other.destinyCards ?? []).slice();
      if (hand.length === 0) continue;
      const idx = Math.floor(Math.random() * hand.length);
      const returnedId = hand[idx];
      const cardType = idToType[returnedId];
      if (cardType == null) continue;
      deck.push(cardType);
      deck = shuffleArray(deck);
      const newId = uuidv4();
      const drawnType = deck.pop()!;
      idToType[newId] = drawnType;
      nextPlayers = nextPlayers.map(p =>
        p.id !== otherId ? p : { ...p, destinyCards: [...p.destinyCards.filter(id => id !== returnedId), newId] }
      );
    }
    s = { ...s, destinyDeck: deck, destinyCardIdToType: idToType, players: nextPlayers };
  }

  // --- Copy last destiny card (Mimicry) ---
  if (effect.copyLastDestinyCard && s.lastPlayedDestinyCard && s.lastPlayedDestinyCard.playerId !== actorId) {
    const lastType = s.lastPlayedDestinyCard.cardType as DestinyCardType;
    if (DESTINY_CARDS[lastType]?.effect) {
      s = applyDestinyCardEffect(s, actorId, lastType, action);
    }
  }

  return s;
}

// ============================================
// STATE MODIFIERS
// ============================================

function adjustCoins(state: GameState, playerId: string, amount: number): GameState {
  return {
    ...state,
    players: state.players.map(p =>
      p.id === playerId
        ? { ...p, coins: Math.max(0, Math.min(p.coinLimit ?? 10, p.coins + amount)) }
        : p
    ),
  };
}

function adjustMorale(state: GameState, playerId: string, amount: number): GameState {
  return {
    ...state,
    players: state.players.map(p =>
      p.id === playerId
        ? { ...p, morale: Math.max(1, Math.min(4, p.morale + amount)) }
        : p
    ),
  };
}

function adjustDefense(state: GameState, playerId: string, amount: number): GameState {
  return {
    ...state,
    players: state.players.map(p =>
      p.id === playerId
        ? { ...p, defense: Math.max(0, Math.min(4, p.defense + amount)) }
        : p
    ),
  };
}

function eliminateCard(state: GameState, playerId: string, cardId: string): GameState {
  return {
    ...state,
    players: state.players.map(p =>
      p.id === playerId
        ? {
            ...p,
            characters: p.characters.map(c =>
              c.id === cardId ? { ...c, isRevealed: true } : c
            ),
            // Reveal next hidden card if they had one hidden
            visibleCardCount: Math.min(
              p.visibleCardCount + 1,
              p.characters.filter(c => !c.isRevealed).length
            ),
          }
        : p
    ),
  };
}

function reshuffleCard(state: GameState, playerId: string, cardId: string): GameState {
  const player = getPlayer(state, playerId)!;
  const card = player.characters.find(c => c.id === cardId)!;
  
  // Add card back to deck and shuffle
  const newDeck = shuffleArray([...state.characterDeck, card.type]);
  
  // Draw new card
  const newCardType = newDeck.pop()!;
  const newCard: CharacterCard = {
    id: uuidv4(),
    type: newCardType,
    isRevealed: false,
  };

  return {
    ...state,
    characterDeck: newDeck,
    players: state.players.map(p =>
      p.id === playerId
        ? {
            ...p,
            characters: p.characters.map(c =>
              c.id === cardId ? newCard : c
            ),
          }
        : p
    ),
  };
}

function checkElimination(state: GameState, playerId: string): GameState {
  const player = getPlayer(state, playerId)!;
  const aliveCards = getUnrevealedCharacters(player);
  
  // Player eliminated if defense = 0 OR no cards left
  const isEliminated = player.defense <= 0 || aliveCards.length === 0;

  if (isEliminated && player.isAlive) {
    return {
      ...state,
      players: state.players.map(p =>
        p.id === playerId ? { ...p, isAlive: false } : p
      ),
      log: [...state.log, {
        timestamp: Date.now(),
        type: 'elimination',
        message: `${player.name}'s kingdom has fallen!`,
        playerId,
      }],
    };
  }

  return state;
}

// ============================================
// CLIENT STATE FILTER
// ============================================

function getLegalActions(state: GameState, player: Player | undefined): ClientLegalActions {
  const empty: ClientLegalActions = {
    tactical: [],
    character: [],
    canDrawDestiny: false,
    playableDestinyCardIds: [],
  };
  if (!player || !player.isAlive || state.phase !== 'action' || getCurrentPlayer(state).id !== player.id) {
    return empty;
  }

  const targets = getAlivePlayers(state).filter(p => p.id !== player.id);
  const tactical: TacticalActionType[] = [];
  const accuseCost = player.statusEffects.nextAccuseFree ? 0 : 5;
  if (!player.statusEffects.cannotAccessBank) tactical.push('Interest');
  if (player.coins >= accuseCost && targets.length > 0) tactical.push('Accuse');
  if (player.coins >= 4 && targets.length > 0) tactical.push('KingdomAttack');
  if (player.coins >= 5 && player.defense < 4) tactical.push('Build');
  if (player.coins >= 4 && !player.statusEffects.cannotSwap) tactical.push('Swap');
  const canDrawDestiny =
    player.coins >= 5 &&
    player.destinyCards.length < player.destinyCardLimit &&
    state.destinyDeck.length > 0;
  if (canDrawDestiny || player.destinyCards.length > 0) tactical.push('DestinyCard');

  const character: CharacterType[] = [];
  for (const characterType of Object.keys(CHARACTERS) as CharacterType[]) {
    const info = CHARACTERS[characterType];
    const needsTarget = characterType !== 'Saint';
    if (player.coins < info.cost) continue;
    if (characterType === 'Saint' && player.morale >= 4) continue;
    if (needsTarget && targets.length === 0) continue;
    character.push(characterType);
  }

  return {
    tactical,
    character,
    canDrawDestiny,
    playableDestinyCardIds: [...player.destinyCards],
  };
}

function getClientUIState(state: GameState, forPlayerId: string): ClientUIState {
  const player = getPlayer(state, forPlayerId);
  const currentPlayer = getCurrentPlayer(state);
  const isYourTurn = currentPlayer.id === forPlayerId;
  const selectableTargetIds = getAlivePlayers(state)
    .filter(p => p.id !== forPlayerId)
    .map(p => p.id);

  const ui: ClientUIState = {
    prompt: isYourTurn ? 'Choose your action.' : `Waiting for ${currentPlayer.name}.`,
    requiredAction: 'none',
    isYourTurn,
    selectableTargetIds,
    legalActions: getLegalActions(state, player),
    canChallenge: false,
    canAllow: false,
    canAcceptBlock: false,
    canBlockWithCharacter: null,
    canBlockWithDestinyCardIds: [],
  };

  if (!player || !player.isAlive) {
    return { ...ui, prompt: 'Your kingdom has fallen.' };
  }

  if (state.phase === 'game-over') {
    return { ...ui, requiredAction: 'game-over', prompt: 'Game over.' };
  }

  if (state.phase === 'action' && isYourTurn) {
    return { ...ui, requiredAction: 'choose-action', prompt: 'Choose a tactical action, character claim, or destiny card.' };
  }

  if (state.phase === 'challenge-window' && state.currentAction) {
    const action = state.currentAction;
    const isActor = action.playerId === forPlayerId;
    const isTarget = action.targetPlayerId === forPlayerId;
    const blockingCharacter = getBlockingCharacter(action);
    const canBlockWithDestinyCardIds = isTarget && action.type === 'tactical' && action.action === 'KingdomAttack'
      ? player.destinyCards.filter((id) => isDefenseCard((state.destinyCardIdToType ?? {})[id] as DestinyCardType))
      : [];
    return {
      ...ui,
      requiredAction: isActor ? 'none' : 'respond-to-action',
      prompt: isActor
        ? 'Waiting for other players to challenge, block, or allow.'
        : `${currentPlayer.name} declared ${action.action}. Respond now.`,
      canChallenge: !isActor && action.type === 'character',
      canAllow: !isActor,
      canBlockWithCharacter: isTarget ? blockingCharacter : null,
      canBlockWithDestinyCardIds,
    };
  }

  if (state.phase === 'block-window' && state.currentBlock) {
    return {
      ...ui,
      requiredAction: isYourTurn ? 'respond-to-block' : 'none',
      prompt: isYourTurn
        ? `${getPlayer(state, state.currentBlock.blockerId)?.name ?? 'A player'} blocked your action. Challenge or accept.`
        : 'Waiting for the action player to resolve the block.',
      canChallenge: isYourTurn,
      canAcceptBlock: isYourTurn,
    };
  }

  if (state.phase === 'swap-return') {
    return {
      ...ui,
      requiredAction: isYourTurn ? 'return-swap-cards' : 'none',
      prompt: isYourTurn ? 'Return two eligible character cards to the House.' : `Waiting for ${currentPlayer.name} to finish swapping.`,
    };
  }

  if (state.phase === 'view-destiny-pile') {
    const isPicker = state.viewOptionsPlayerId === forPlayerId;
    return {
      ...ui,
      requiredAction: isPicker ? 'pick-destiny-card' : 'none',
      prompt: isPicker ? 'Pick one destiny card to keep.' : 'Waiting for a destiny card choice.',
    };
  }

  if (state.phase === 'view-house') {
    const isPicker = state.viewOptionsPlayerId === forPlayerId;
    return {
      ...ui,
      requiredAction: isPicker ? 'pick-house-card' : 'none',
      prompt: isPicker ? 'Pick one character card to keep.' : 'Waiting for a House card choice.',
    };
  }

  if (state.phase === 'discard-selection') {
    return {
      ...ui,
      requiredAction: 'select-discard',
      prompt: 'A player must choose a card to discard.',
    };
  }

  return ui;
}

export function getClientGameState(state: GameState, forPlayerId: string) {
  const player = getPlayer(state, forPlayerId);
  
  return {
    roomCode: state.roomCode,
    phase: state.phase,
    players: state.players.map(p => ({
      id: p.id,
      name: p.name,
      morale: p.morale,
      defense: p.defense,
      coins: p.coins,
      characterCount: p.characters.filter(c => !c.isRevealed).length,
      revealedCharacters: p.characters.filter(c => c.isRevealed).map(c => c.type),
      destinyCardCount: p.destinyCards.length,
      isAlive: p.isAlive,
      isConnected: p.isConnected,
      isCurrentTurn: state.players[state.currentPlayerIndex].id === p.id,
    })),
    currentPlayerIndex: state.currentPlayerIndex,
    currentPlayerId: state.players[state.currentPlayerIndex].id,
    turnNumber: state.turnNumber,
    currentAction: state.currentAction,
    currentChallenge: state.currentChallenge,
    currentBlock: state.currentBlock,
    pendingResponses: state.pendingResponses,
    playerResponses: state.playerResponses,
    phaseTimeRemaining: Math.max(0, 
      state.phaseTimeLimit - Math.floor((Date.now() - state.phaseStartTime) / 1000)
    ),
    log: state.log.slice(-20), // Last 20 entries
    settings: state.settings,
    
    // Private info for this player
    yourPlayerId: forPlayerId,
    yourCards: (state.phase === 'swap-return' && state.players[state.currentPlayerIndex].id === forPlayerId)
      ? (player?.characters ?? []).filter((_, i) => i !== 2)  // Only 4 eligible (exclude original 3rd/hidden)
      : (player?.characters.filter(c => !c.isRevealed).slice(0, Math.max(1, player?.visibleCardCount ?? 2)) ?? []),
    yourVisibleCardCount: player?.visibleCardCount ?? 0,
    yourDestinyCards: (player?.destinyCards ?? []).map(id => ({
      id,
      type: (state.destinyCardIdToType ?? {})[id] ?? 'Unknown',
    })),
    viewDestinyOptions: state.viewOptionsPlayerId === forPlayerId ? state.viewDestinyOptions : undefined,
    viewHouseOptions: state.viewOptionsPlayerId === forPlayerId ? state.viewHouseOptions : undefined,
    viewOptionsPlayerId: state.viewOptionsPlayerId,
    ui: getClientUIState(state, forPlayerId),
  };
}
