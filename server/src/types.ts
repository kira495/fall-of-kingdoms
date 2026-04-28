// ============================================
// THE FALL OF KINGDOMS - GAME TYPES
// ============================================

// Character types
export type CharacterType = 
  | 'Saint' 
  | 'Prophet' 
  | 'Assassin' 
  | 'General' 
  | 'Informant' 
  | 'Puppeteer';

// Character definitions with abilities and costs
export const CHARACTERS: Record<CharacterType, {
  cost: number;
  ability: string;
  blocks: CharacterType | 'KingdomAttack' | null;
}> = {
  Saint: {
    cost: 2,
    ability: 'Increase your Morale by one',
    blocks: 'KingdomAttack',
  },
  Prophet: {
    cost: 0,
    ability: 'Gain 1 coin and peek at a Character or Destiny Card',
    blocks: 'Assassin',
  },
  Assassin: {
    cost: 3,
    ability: 'Eliminate a Character Card from one player, -1 Morale for opponent',
    blocks: null,
  },
  General: {
    cost: 2,
    ability: 'Launch one Kingdom Attack (NOT stackable), +1 Morale if successful',
    blocks: 'Prophet',
  },
  Informant: {
    cost: 0,
    ability: 'Steal one Morale from another Kingdom (not if at 1)',
    blocks: 'Informant',
  },
  Puppeteer: {
    cost: 3,
    ability: 'Blindly choose a player\'s Character Card and use its ability on another player',
    blocks: 'Puppeteer',
  },
};

// Tactical actions
export type TacticalActionType = 
  | 'Interest'
  | 'Accuse'
  | 'DestinyCard'
  | 'KingdomAttack'
  | 'Build'
  | 'Swap';

export const TACTICAL_ACTIONS: Record<TacticalActionType, {
  cost: number | 'variable';
  description: string;
}> = {
  Interest: {
    cost: 0,
    description: 'Take 1 coin from the Bank',
  },
  Accuse: {
    cost: 5,
    description: 'Eliminate another player\'s Character Card by guessing it correctly. If successful, +1 Morale for you',
  },
  DestinyCard: {
    cost: 'variable', // 0 to play, 5 to draw
    description: 'Use one (free) or pay 5 coins to draw another (Max 4 in hand)',
  },
  KingdomAttack: {
    cost: 4,
    description: 'Decrease one Defense for another Kingdom (Stackable)',
  },
  Build: {
    cost: 5,
    description: 'Increase one Defense for your Kingdom (Stackable)',
  },
  Swap: {
    cost: 4,
    description: 'Draw 2 Character Cards from the House. Swap any Character Cards. Return 2 cards back',
  },
};

// Card state
export interface CharacterCard {
  id: string;
  type: CharacterType;
  isRevealed: boolean; // true when eliminated/shown
}

// Player state
export interface Player {
  id: string;
  socketId: string;
  name: string;
  morale: number;      // 1-4, start at 2
  defense: number;     // 0-4, start at 3
  coins: number;       // max 10, start at 3 (can be increased to 12 with Chamber of Greed)
  coinLimit: number;   // default 10, can be 12
  characters: CharacterCard[];  // 3 cards, can see 2
  visibleCardCount: number;     // how many cards player can see (starts at 2)
  destinyCards: string[];       // IDs of destiny cards in hand (max 4, can be 5 with Well of Fortune)
  destinyCardLimit: number;     // default 4, can be 5
  isAlive: boolean;
  isConnected: boolean;
  
  // Status effects (cleared at end of round)
  statusEffects: PlayerStatusEffects;
}

// Temporary status effects on a player
export interface PlayerStatusEffects {
  isImmune: boolean;                    // Immune from all actions (The Invisible Man)
  immuneFrom: string[];                 // Specific immunities (Grand Alliance - player IDs who can't target)
  immuneFromKingdomAttacks: boolean;    // The Peace Treaty
  cannotAccessBank: boolean;            // Bank Freeze effect
  cannotSwap: boolean;                  // Stormy Nights effect
  nextActionDoubleCost: boolean;        // The Gilded Curse
  skipNextTurn: boolean;                // Hypnosis
  nextAccuseFree: boolean;              // The Grand Judge - next Accuse costs 0
}

// Action being performed
export interface GameAction {
  type: 'tactical' | 'character' | 'destiny';
  action: TacticalActionType | CharacterType | string; // string for destiny card type
  playerId: string;
  targetPlayerId?: string;
  targetPlayerIds?: string[];  // For cards that target multiple players
  targetCardIndex?: number;  // for Accuse, Puppeteer
  claimedCharacter?: CharacterType;  // for bluffing
  destinyCardId?: string;  // ID of destiny card being played
}

// Challenge state
export interface Challenge {
  challengerId: string;
  challengedPlayerId: string;
  claimedCharacter: CharacterType;
  isBlock: boolean;  // true if challenging a block claim
  originalAction?: GameAction;
}

// Block state
export interface Block {
  blockerId: string;
  blockerClaimedCharacter: CharacterType;
  originalAction: GameAction;
}

// Game phases
export type GamePhase = 
  | 'waiting'           // In lobby, waiting for players
  | 'starting'          // Game starting countdown
  | 'income'            // Current player collecting coins
  | 'action'            // Current player choosing action
  | 'action-declared'   // Action announced, waiting for challenges/blocks
  | 'challenge-window'  // Window for players to challenge
  | 'challenge-result'  // Showing challenge outcome
  | 'block-window'      // Window for target to block
  | 'block-challenge'   // Someone challenged the block
  | 'swap-return'        // Player chose Swap, must return 2 character cards
  | 'view-destiny-pile'  // Player viewing top destiny cards and picking one to keep (Oracle's Vision)
  | 'view-house'         // Player viewing House/character deck cards and picking one (Bloodstone, Eye of Truth)
  | 'discard-selection' // Player choosing card to discard
  | 'action-resolution' // Action effects being applied
  | 'turn-end'          // Cleanup before next turn
  | 'game-over';        // Game finished

// Pending response from players
export interface PendingResponse {
  type: 'challenge' | 'block' | 'allow' | 'discard';
  playerId: string;
  deadline: number;  // timestamp
}

// Full game state
export interface GameState {
  roomCode: string;
  phase: GamePhase;
  players: Player[];
  currentPlayerIndex: number;
  turnNumber: number;
  roundNumber: number;  // For tracking "one round" effects
  
  // Current action in progress
  currentAction: GameAction | null;
  currentChallenge: Challenge | null;
  currentBlock: Block | null;
  
  // Response tracking
  pendingResponses: PendingResponse[];
  playerResponses: Record<string, 'challenge' | 'block' | 'allow'>;
  
  // Card decks
  characterDeck: CharacterType[];
  destinyDeck: string[];  // Array of DestinyCardType strings
  destinyDiscard: string[];  // Discarded destiny cards
  destinyCardIdToType: Record<string, string>;  // id -> DestinyCardType for cards in hand
  
  // Destiny card tracking
  lastPlayedDestinyCard: { playerId: string; cardType: string } | null;  // For Mimicry
  extraActionsRemaining: number;  // For Double In Action, Take Another Action cards
  swapDrawnCardIds?: string[];  // When in swap-return: ids of the 2 cards just drawn (so client only shows 4 eligible)
  /** Queued kingdom attacks from a destiny card; each target can block (Saint/Holy Shield) before damage. */
  pendingDestinyKingdomAttacks?: { targetId: string; sourcePlayerId: string }[];
  /** View-destiny-pile / view-house: options shown to player so they can pick one to keep */
  viewDestinyOptions?: string[];  // DestinyCardType[]
  viewHouseOptions?: string[];   // CharacterType[]
  viewOptionsPlayerId?: string;
  
  // Timing
  turnStartTime: number;
  phaseStartTime: number;
  phaseTimeLimit: number;  // in seconds
  
  // Game log
  log: GameLogEntry[];
  
  // Settings
  settings: GameSettings;
}

export interface GameLogEntry {
  timestamp: number;
  type: 'action' | 'challenge' | 'block' | 'elimination' | 'system';
  message: string;
  playerId?: string;
  details?: Record<string, unknown>;
}

export interface GameSettings {
  maxPlayers: number;       // 2-6
  turnTimeLimit: number;    // seconds, 0 for unlimited
  challengeWindow: number;  // seconds to challenge (default 8)
  blockWindow: number;      // seconds to block (default 8)
}

// Room state (includes game + metadata)
export interface Room {
  code: string;
  hostId: string;
  createdAt: number;
  game: GameState | null;  // null until game starts
  players: {
    id: string;
    socketId: string;
    name: string;
    isHost: boolean;
    isReady: boolean;
  }[];
}

// ============================================
// SOCKET EVENT TYPES
// ============================================

// Client -> Server events
export interface ClientToServerEvents {
  // Lobby
  'create-room': (playerName: string, callback: (response: { success: boolean; roomCode?: string; error?: string }) => void) => void;
  'join-room': (roomCode: string, playerName: string, callback: (response: { success: boolean; error?: string }) => void) => void;
  'leave-room': () => void;
  'player-ready': (isReady: boolean) => void;
  'start-game': () => void;
  
  // Game actions
  'perform-action': (action: GameAction) => void;
  'challenge': (targetPlayerId: string) => void;
  'block': (claimedCharacter: CharacterType) => void;
  'block-with-destiny-card': (destinyCardId: string) => void;
  'accept-block': () => void;
  'allow': () => void;
  'pick-destiny-card': (index: number) => void;
  'pick-house-card': (index: number) => void;
  'select-discard': (cardIndex: number) => void;
  'return-swap-cards': (cardIds: [string, string]) => void;
  'reveal-proof': (cardIndex: number) => void;
  'admit-bluff': () => void;
  
  // Utility
  'request-state': () => void;
}

// Server -> Client events
export interface ServerToClientEvents {
  // Lobby
  'room-created': (roomCode: string) => void;
  'room-joined': (room: Room) => void;
  'player-joined': (player: { id: string; name: string }) => void;
  'player-left': (playerId: string) => void;
  'player-ready-changed': (playerId: string, isReady: boolean) => void;
  'room-closed': (reason: string) => void;
  
  // Game state
  'game-started': (state: ClientGameState) => void;
  'game-state-update': (state: ClientGameState) => void;
  'phase-changed': (phase: GamePhase, data?: unknown) => void;
  
  // Action flow
  'action-declared': (action: GameAction, playerName: string) => void;
  'challenge-window-open': (deadline: number, canBlock: boolean, blockingCharacter?: CharacterType) => void;
  'player-responded': (playerId: string, response: 'challenge' | 'block' | 'allow') => void;
  'challenge-initiated': (challengerId: string, challengerName: string) => void;
  'challenge-result': (result: ChallengeResult) => void;
  'block-declared': (blockerId: string, blockerName: string, claimedCharacter: CharacterType) => void;
  'discard-required': (playerId: string, reason: string) => void;
  'card-discarded': (playerId: string, card: CharacterType) => void;
  'action-resolved': (effects: ActionEffect[]) => void;
  
  // Turn management
  'turn-started': (playerId: string, playerName: string) => void;
  'turn-ended': (playerId: string) => void;
  'timer-update': (secondsRemaining: number) => void;
  
  // Game end
  'game-over': (winnerId: string, winnerName: string) => void;
  
  // Errors
  'error': (message: string) => void;
}

// What the client sees (filtered view of game state)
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
  
  // Your private info
  yourPlayerId: string;
  yourCards: CharacterCard[];
  yourVisibleCardCount: number;
  // View-deck phases: only set when you are the one picking
  viewDestinyOptions?: string[];
  viewHouseOptions?: string[];
  viewOptionsPlayerId?: string;
  ui: ClientUIState;
}

// Filtered player view (hides opponent's cards)
export interface ClientPlayer {
  id: string;
  name: string;
  morale: number;
  defense: number;
  coins: number;
  characterCount: number;     // how many cards they have (don't show actual cards)
  revealedCharacters: CharacterType[];  // only eliminated/revealed cards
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

export interface ChallengeResult {
  success: boolean;  // true = challenger wins (bluff caught)
  challengerId: string;
  challengedId: string;
  claimedCharacter: CharacterType;
  actualHadCard: boolean;
  // Only the losing player's discarded card is revealed
  discardedCard?: CharacterType;
  discardedByPlayerId?: string;
  // If bluffer was truthful, they show proof and reshuffle
  proofShown?: CharacterType;
  moralChange?: { playerId: string; change: number };
}

export interface ActionEffect {
  type: 'morale' | 'defense' | 'coins' | 'card-eliminated' | 'card-drawn';
  playerId: string;
  value?: number;
  cardType?: CharacterType;
}
