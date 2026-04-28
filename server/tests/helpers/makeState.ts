import type {
  GameState,
  Player,
  CharacterType,
  CharacterCard,
  PlayerStatusEffects,
  GameSettings,
  GamePhase,
} from '../../src/types.js';

interface PlayerSpec {
  id: string;
  name?: string;
  cards: CharacterType[];
  /** Cards already revealed (eliminated). Defaults to none. */
  revealed?: boolean[];
  morale?: number;
  defense?: number;
  coins?: number;
  destinyCards?: { id: string; type: string }[];
  isAlive?: boolean;
  status?: Partial<PlayerStatusEffects>;
}

interface MakeStateOpts {
  players: PlayerSpec[];
  current?: string;
  phase?: GamePhase;
  characterDeck?: CharacterType[];
  destinyDeck?: string[];
  settings?: Partial<GameSettings>;
  roomCode?: string;
}

const defaultStatus: PlayerStatusEffects = {
  isImmune: false,
  immuneFrom: [],
  immuneFromKingdomAttacks: false,
  cannotAccessBank: false,
  cannotSwap: false,
  nextActionDoubleCost: false,
  skipNextTurn: false,
  nextAccuseFree: false,
};

const defaultSettings: GameSettings = {
  maxPlayers: 6,
  turnTimeLimit: 0,
  challengeWindow: 0,
  blockWindow: 0,
};

/**
 * Build a deterministic GameState for tests. Card IDs follow a stable scheme
 * (`<playerId>-c<i>`) so assertions can reference them without RNG dependency.
 */
export function makeState(opts: MakeStateOpts): GameState {
  const players: Player[] = opts.players.map((p) => {
    const characters: CharacterCard[] = p.cards.map((type, i) => ({
      id: `${p.id}-c${i}`,
      type,
      isRevealed: p.revealed?.[i] ?? false,
    }));

    const destinyCardIds = (p.destinyCards ?? []).map((d) => d.id);

    return {
      id: p.id,
      socketId: `socket-${p.id}`,
      name: p.name ?? p.id,
      morale: p.morale ?? 2,
      defense: p.defense ?? 3,
      coins: p.coins ?? 3,
      coinLimit: 10,
      characters,
      visibleCardCount: 2,
      destinyCards: destinyCardIds,
      destinyCardLimit: 4,
      isAlive: p.isAlive ?? true,
      isConnected: true,
      statusEffects: { ...defaultStatus, ...(p.status ?? {}) },
    };
  });

  const destinyCardIdToType: Record<string, string> = {};
  for (const p of opts.players) {
    for (const d of p.destinyCards ?? []) {
      destinyCardIdToType[d.id] = d.type;
    }
  }

  const currentIndex = opts.current
    ? players.findIndex((p) => p.id === opts.current)
    : 0;
  if (currentIndex < 0) {
    throw new Error(`current player ${opts.current} not in players list`);
  }

  const now = 0;
  return {
    roomCode: opts.roomCode ?? 'TEST1',
    phase: opts.phase ?? 'action',
    players,
    currentPlayerIndex: currentIndex,
    turnNumber: 1,
    roundNumber: 1,
    currentAction: null,
    currentChallenge: null,
    currentBlock: null,
    pendingResponses: [],
    playerResponses: {},
    characterDeck: opts.characterDeck ?? [],
    destinyDeck: opts.destinyDeck ?? [],
    destinyDiscard: [],
    destinyCardIdToType,
    lastPlayedDestinyCard: null,
    extraActionsRemaining: 0,
    swapDrawnCardIds: [],
    turnStartTime: now,
    phaseStartTime: now,
    phaseTimeLimit: 0,
    log: [],
    settings: { ...defaultSettings, ...(opts.settings ?? {}) },
  };
}

/** Two-player default setup with fixed cards, useful for many scenarios. */
export function twoPlayer(
  aCards: CharacterType[],
  bCards: CharacterType[],
  override: Partial<MakeStateOpts> = {}
): GameState {
  return makeState({
    players: [
      { id: 'a', name: 'Alice', cards: aCards, coins: 5 },
      { id: 'b', name: 'Bob', cards: bCards, coins: 5 },
    ],
    current: 'a',
    phase: 'action',
    ...override,
  });
}
