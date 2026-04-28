import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import {
  ClientGameState,
  Room,
  GameAction,
  CharacterType,
  ChallengeResult,
  ActionEffect,
} from '../types';

type CreateRoomResponse = { success: boolean; roomCode?: string; error?: string };
type JoinRoomResponse = { success: boolean; error?: string };

// ============================================
// STORE TYPES
// ============================================

type View = 'home' | 'lobby' | 'game';

interface GameStore {
  // Connection
  socket: Socket | null;
  isConnected: boolean;
  
  // View state
  view: View;
  
  // Player info
  playerId: string | null;
  playerName: string;
  
  // Room state
  room: Room | null;
  roomCode: string | null;
  
  // Game state
  gameState: ClientGameState | null;
  
  // UI state
  selectedAction: GameAction | null;
  selectedTarget: string | null;
  showChallengeModal: boolean;
  showBlockModal: boolean;
  challengeResult: ChallengeResult | null;
  actionEffects: ActionEffect[] | null;
  error: string | null;
  
  // Actions
  connect: () => void;
  disconnect: () => void;
  setPlayerName: (name: string) => void;
  createRoom: () => Promise<void>;
  joinRoom: (code: string) => Promise<void>;
  leaveRoom: () => void;
  setReady: (ready: boolean) => void;
  startGame: () => void;
  
  // Game actions
  performAction: (action: GameAction) => void;
  challenge: (targetPlayerId: string) => void;
  block: (character: CharacterType) => void;
  acceptBlock: () => void;
  allow: () => void;
  selectDiscard: (cardIndex: number) => void;
  returnSwapCards: (cardIds: [string, string]) => void;
  pickDestinyCard: (index: number) => void;
  pickHouseCard: (index: number) => void;
  blockWithDestinyCard: (destinyCardId: string) => void;
  
  // UI actions
  setSelectedAction: (action: GameAction | null) => void;
  setSelectedTarget: (playerId: string | null) => void;
  clearError: () => void;
  setView: (view: View) => void;
}

// ============================================
// STORE IMPLEMENTATION
// ============================================

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

export const useGameStore = create<GameStore>((set, get) => ({
  // Initial state
  socket: null,
  isConnected: false,
  view: 'home',
  playerId: null,
  playerName: '',
  room: null,
  roomCode: null,
  gameState: null,
  selectedAction: null,
  selectedTarget: null,
  showChallengeModal: false,
  showBlockModal: false,
  challengeResult: null,
  actionEffects: null,
  error: null,

  // ----------------------------------------
  // CONNECTION
  // ----------------------------------------
  
  connect: () => {
    if (get().socket?.connected) return;

    const socket = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log('Connected to server');
      set({ isConnected: true });
    });

    socket.on('disconnect', () => {
      console.log('Disconnected from server');
      set({ isConnected: false });
    });

    // Room events
    socket.on('room-joined', (room: Room) => {
      set({ room, roomCode: room.code, view: 'lobby' });
      // Find our player ID
      const player = room.players.find(p => p.socketId === socket.id);
      if (player) {
        set({ playerId: player.id });
      }
    });

    socket.on('player-joined', (player) => {
      const currentRoom = get().room;
      if (currentRoom) {
        set({
          room: {
            ...currentRoom,
            players: [...currentRoom.players, { ...player, isHost: false, isReady: false, socketId: '' }],
          },
        });
      }
    });

    socket.on('player-left', (playerId) => {
      const currentRoom = get().room;
      if (currentRoom) {
        set({
          room: {
            ...currentRoom,
            players: currentRoom.players.filter(p => p.id !== playerId),
          },
        });
      }
    });

    socket.on('player-ready-changed', (playerId, isReady) => {
      const currentRoom = get().room;
      if (currentRoom) {
        set({
          room: {
            ...currentRoom,
            players: currentRoom.players.map(p =>
              p.id === playerId ? { ...p, isReady } : p
            ),
          },
        });
      }
    });

    socket.on('room-closed', (reason) => {
      set({ room: null, roomCode: null, view: 'home', error: reason });
    });

    // Game events
    socket.on('game-started', (state: ClientGameState) => {
      set({ gameState: state, view: 'game' });
    });

    socket.on('game-state-update', (state: ClientGameState) => {
      const { playerId } = get();
      const showModal =
        state.phase === 'challenge-window' ||
        (state.phase === 'block-window' && state.currentAction?.playerId === playerId);
      set({ gameState: state, showChallengeModal: showModal });
    });

    socket.on('action-declared', (action, playerName) => {
      console.log(`${playerName} declared action:`, action);
    });

    socket.on('challenge-window-open', (_deadline, canBlock, _blockingCharacter) => {
      set({ showChallengeModal: true });
      if (canBlock) {
        set({ showBlockModal: true });
      }
    });

    socket.on('player-responded', (playerId, response) => {
      console.log(`Player ${playerId} responded: ${response}`);
    });

    socket.on('challenge-initiated', (_challengerId, challengerName) => {
      console.log(`${challengerName} initiated a challenge!`);
    });

    socket.on('challenge-result', (result: ChallengeResult) => {
      set({ challengeResult: result, showChallengeModal: false });
      // Clear after showing
      setTimeout(() => set({ challengeResult: null }), 5000);
    });

    socket.on('block-declared', (_blockerId, blockerName, character) => {
      console.log(`${blockerName} blocks with ${character}`);
    });

    socket.on('card-discarded', (_playerId, card) => {
      console.log(`Player ${_playerId} discarded ${card}`);
    });

    socket.on('action-resolved', (effects: ActionEffect[]) => {
      set({ actionEffects: effects });
      setTimeout(() => set({ actionEffects: null }), 3000);
    });

    socket.on('turn-started', (_playerId, playerName) => {
      console.log(`${playerName}'s turn`);
      set({ showChallengeModal: false, showBlockModal: false });
    });

    socket.on('game-over', (_winnerId, winnerName) => {
      console.log(`Game over! ${winnerName} wins!`);
    });

    socket.on('error', (message) => {
      set({ error: message });
      setTimeout(() => set({ error: null }), 5000);
    });

    set({ socket });
  },

  disconnect: () => {
    const { socket } = get();
    if (socket) {
      socket.disconnect();
      set({ socket: null, isConnected: false });
    }
  },

  // ----------------------------------------
  // LOBBY ACTIONS
  // ----------------------------------------

  setPlayerName: (name) => set({ playerName: name }),

  createRoom: async () => {
    const { socket, playerName } = get();
    if (!socket || !playerName.trim()) return;

    return new Promise((resolve, reject) => {
      socket.emit('create-room', playerName.trim(), (response: CreateRoomResponse) => {
        if (response.success) {
          set({ roomCode: response.roomCode });
          resolve();
        } else {
          set({ error: response.error });
          reject(response.error);
        }
      });
    });
  },

  joinRoom: async (code) => {
    const { socket, playerName } = get();
    if (!socket || !playerName.trim() || !code.trim()) return;

    return new Promise((resolve, reject) => {
      socket.emit('join-room', code.toUpperCase(), playerName.trim(), (response: JoinRoomResponse) => {
        if (response.success) {
          resolve();
        } else {
          set({ error: response.error });
          reject(response.error);
        }
      });
    });
  },

  leaveRoom: () => {
    const { socket } = get();
    if (socket) {
      socket.emit('leave-room');
    }
    set({ room: null, roomCode: null, gameState: null, view: 'home' });
  },

  setReady: (ready) => {
    const { socket } = get();
    if (socket) {
      socket.emit('player-ready', ready);
    }
  },

  startGame: () => {
    const { socket } = get();
    if (socket) {
      socket.emit('start-game');
    }
  },

  // ----------------------------------------
  // GAME ACTIONS
  // ----------------------------------------

  performAction: (action) => {
    const { socket } = get();
    if (socket) {
      socket.emit('perform-action', action);
      set({ selectedAction: null, selectedTarget: null });
    }
  },

  challenge: (targetPlayerId) => {
    const { socket } = get();
    if (socket) {
      socket.emit('challenge', targetPlayerId);
      set({ showChallengeModal: false });
    }
  },

  block: (character) => {
    const { socket } = get();
    if (socket) {
      socket.emit('block', character);
      set({ showBlockModal: false });
    }
  },

  acceptBlock: () => {
    const { socket } = get();
    if (socket) {
      socket.emit('accept-block');
      set({ showChallengeModal: false });
    }
  },

  allow: () => {
    const { socket } = get();
    if (socket) {
      socket.emit('allow');
      set({ showChallengeModal: false, showBlockModal: false });
    }
  },

  selectDiscard: (cardIndex) => {
    const { socket } = get();
    if (socket) {
      socket.emit('select-discard', cardIndex);
    }
  },

  returnSwapCards: (cardIds) => {
    const { socket } = get();
    if (socket) {
      socket.emit('return-swap-cards', cardIds);
    }
  },

  pickDestinyCard: (index) => {
    const { socket } = get();
    if (socket) socket.emit('pick-destiny-card', index);
  },

  pickHouseCard: (index) => {
    const { socket } = get();
    if (socket) socket.emit('pick-house-card', index);
  },

  blockWithDestinyCard: (destinyCardId) => {
    const { socket } = get();
    if (socket) socket.emit('block-with-destiny-card', destinyCardId);
    set({ showChallengeModal: false, showBlockModal: false });
  },

  // ----------------------------------------
  // UI ACTIONS
  // ----------------------------------------

  setSelectedAction: (action) => set({ selectedAction: action }),
  setSelectedTarget: (playerId) => set({ selectedTarget: playerId }),
  clearError: () => set({ error: null }),
  setView: (view) => set({ view }),
}));
