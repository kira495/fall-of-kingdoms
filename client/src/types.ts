// ============================================
// THE FALL OF KINGDOMS - CLIENT TYPES
// ============================================

export type CharacterType = 
  | 'Saint' 
  | 'Prophet' 
  | 'Assassin' 
  | 'General' 
  | 'Informant' 
  | 'Puppeteer';

export const CHARACTERS: Record<CharacterType, {
  cost: number;
  ability: string;
  blocks: CharacterType | 'KingdomAttack' | null;
  color: string;
  icon: string;
}> = {
  Saint: {
    cost: 2,
    ability: 'Increase your Morale by one',
    blocks: 'KingdomAttack',
    color: '#f4e7c1',
    icon: '✨',
  },
  Prophet: {
    cost: 0,
    ability: 'Gain 1 coin and peek at a Character or Destiny Card',
    blocks: 'Assassin',
    color: '#7eb8da',
    icon: '👁',
  },
  Assassin: {
    cost: 3,
    ability: 'Eliminate a Character Card from one player, -1 Morale for opponent',
    blocks: null,
    color: '#8b0000',
    icon: '🗡️',
  },
  General: {
    cost: 2,
    ability: 'Launch one Kingdom Attack (NOT stackable), +1 Morale if successful',
    blocks: 'Prophet',
    color: '#c9a227',
    icon: '⚔️',
  },
  Informant: {
    cost: 0,
    ability: 'Steal one Morale from another Kingdom (not if at 1)',
    blocks: 'Informant',
    color: '#4a5568',
    icon: '🎭',
  },
  Puppeteer: {
    cost: 3,
    ability: "Blindly choose a player's Character Card and use its ability on another player",
    blocks: 'Puppeteer',
    color: '#6b21a8',
    icon: '🎪',
  },
};

export type TacticalActionType = 
  | 'Interest'
  | 'Accuse'
  | 'DestinyCard'
  | 'KingdomAttack'
  | 'Build'
  | 'Swap';

export const TACTICAL_ACTIONS: Record<TacticalActionType, {
  cost: number | string;
  description: string;
  icon: string;
}> = {
  Interest: {
    cost: 0,
    description: 'Take 1 coin from the Bank',
    icon: '🪙',
  },
  Accuse: {
    cost: 5,
    description: 'Guess a character to eliminate it',
    icon: '👁',
  },
  DestinyCard: {
    cost: '0/5',
    description: 'Play free or pay 5 to draw',
    icon: '✨',
  },
  KingdomAttack: {
    cost: 4,
    description: 'Target loses 1 Defense',
    icon: '⚔️',
  },
  Build: {
    cost: 5,
    description: '+1 Defense for your Kingdom',
    icon: '🏰',
  },
  Swap: {
    cost: 4,
    description: 'Swap characters from the House',
    icon: '🔄',
  },
};

export interface CharacterCard {
  id: string;
  type: CharacterType;
  isRevealed: boolean;
}

export interface GameAction {
  type: 'tactical' | 'character';
  action: TacticalActionType | CharacterType;
  playerId: string;
  targetPlayerId?: string;
  targetCardIndex?: number;
  claimedCharacter?: CharacterType;
  destinyCardId?: string;  // when playing a destiny card from hand
}

export interface Challenge {
  challengerId: string;
  challengedPlayerId: string;
  claimedCharacter: CharacterType;
  isBlock: boolean;
  originalAction?: GameAction;
}

export interface Block {
  blockerId: string;
  blockerClaimedCharacter: CharacterType;
  originalAction: GameAction;
}

export type GamePhase = 
  | 'waiting'
  | 'starting'
  | 'income'
  | 'action'
  | 'action-declared'
  | 'challenge-window'
  | 'challenge-result'
  | 'block-window'
  | 'block-challenge'
  | 'swap-return'
  | 'view-destiny-pile'
  | 'view-house'
  | 'discard-selection'
  | 'action-resolution'
  | 'turn-end'
  | 'game-over';

export interface PendingResponse {
  type: 'challenge' | 'block' | 'allow' | 'discard';
  playerId: string;
  deadline: number;
}

export interface GameLogEntry {
  timestamp: number;
  type: 'action' | 'challenge' | 'block' | 'elimination' | 'system';
  message: string;
  playerId?: string;
  details?: Record<string, unknown>;
}

export interface GameSettings {
  maxPlayers: number;
  turnTimeLimit: number;
  challengeWindow: number;
  blockWindow: number;
}

export interface ClientPlayer {
  id: string;
  name: string;
  morale: number;
  defense: number;
  coins: number;
  characterCount: number;
  revealedCharacters: CharacterType[];
  destinyCardCount: number;
  isAlive: boolean;
  isConnected: boolean;
  isCurrentTurn: boolean;
}

export type ClientRequiredAction =
  | 'none'
  | 'choose-action'
  | 'respond-to-action'
  | 'respond-to-block'
  | 'return-swap-cards'
  | 'pick-destiny-card'
  | 'pick-house-card'
  | 'select-discard'
  | 'game-over';

export interface ClientLegalActions {
  tactical: TacticalActionType[];
  character: CharacterType[];
  canDrawDestiny: boolean;
  playableDestinyCardIds: string[];
}

export interface ClientUIState {
  prompt: string;
  requiredAction: ClientRequiredAction;
  isYourTurn: boolean;
  selectableTargetIds: string[];
  legalActions: ClientLegalActions;
  canChallenge: boolean;
  canAllow: boolean;
  canAcceptBlock: boolean;
  canBlockWithCharacter: CharacterType | null;
  canBlockWithDestinyCardIds: string[];
}

export interface ClientGameState {
  roomCode: string;
  phase: GamePhase;
  players: ClientPlayer[];
  currentPlayerIndex: number;
  currentPlayerId: string;
  turnNumber: number;
  
  currentAction: GameAction | null;
  currentChallenge: Challenge | null;
  currentBlock: Block | null;
  
  pendingResponses: PendingResponse[];
  playerResponses: Record<string, 'challenge' | 'block' | 'allow'>;
  
  phaseTimeRemaining: number;
  
  log: GameLogEntry[];
  settings: GameSettings;
  
  yourPlayerId: string;
  yourCards: CharacterCard[];
  yourVisibleCardCount: number;
  yourDestinyCards: { id: string; type: string }[];
  viewDestinyOptions?: string[];
  viewHouseOptions?: string[];
  viewOptionsPlayerId?: string;
  ui: ClientUIState;
}

export interface Room {
  code: string;
  hostId: string;
  createdAt: number;
  game: ClientGameState | null;
  players: {
    id: string;
    socketId: string;
    name: string;
    isHost: boolean;
    isReady: boolean;
  }[];
}

export interface ChallengeResult {
  success: boolean;
  challengerId: string;
  challengedId: string;
  claimedCharacter: CharacterType;
  actualHadCard: boolean;
  discardedCard?: CharacterType;
  discardedByPlayerId?: string;
  proofShown?: CharacterType;
  moralChange?: { playerId: string; change: number };
}

export interface ActionEffect {
  type: 'morale' | 'defense' | 'coins' | 'card-eliminated' | 'card-drawn';
  playerId: string;
  value?: number;
  cardType?: CharacterType;
}
