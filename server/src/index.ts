import express from 'express';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';

import {
  ClientToServerEvents,
  ServerToClientEvents,
  CharacterType,
  GameAction,
} from './types.js';
import {
  createRoom,
  getRoom,
  joinRoom,
  leaveRoom,
  setPlayerReady,
  canStartGame,
  startGame,
  getGameState,
  updateGameState,
  updatePlayerSocket,
  setPlayerDisconnected,
  cleanupOldRooms,
} from './rooms/roomManager.js';
import {
  getClientGameState,
  validateAction,
  declareAction,
  initiateChallenge,
  initiateBlock,
  challengeBlock,
  acceptBlock,
  resolveChallengeResult,
  startIncome,
  startNextTurn,
  setPhase,
  completeSwapReturn,
  completeViewDestinyPick,
  completeViewHousePick,
  getPlayer,
  getCurrentPlayer,
  getAlivePlayers,
  playerHasCharacter,
  getUnrevealedCharacters,
} from './game/gameLogic.js';
import { isDefenseCard, type DestinyCardType } from './game/destinyCards.js';

const app = express();
const httpServer = createServer(app);

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// Track socket -> player mapping
const socketToPlayer: Map<string, { playerId: string; roomCode: string }> = new Map();

// ============================================
// SOCKET CONNECTION HANDLING
// ============================================

io.on('connection', (socket: Socket<ClientToServerEvents, ServerToClientEvents>) => {
  console.log(`Client connected: ${socket.id}`);

  // ----------------------------------------
  // LOBBY EVENTS
  // ----------------------------------------

  socket.on('create-room', (playerName, callback) => {
    const playerId = uuidv4();
    const room = createRoom(playerId, socket.id, playerName);
    
    socketToPlayer.set(socket.id, { playerId, roomCode: room.code });
    socket.join(room.code);
    
    callback({ success: true, roomCode: room.code });
    socket.emit('room-joined', room);
  });

  socket.on('join-room', (roomCode, playerName, callback) => {
    const playerId = uuidv4();
    const result = joinRoom(roomCode, playerId, socket.id, playerName);
    
    if (!result.success) {
      callback({ success: false, error: result.error });
      return;
    }

    socketToPlayer.set(socket.id, { playerId, roomCode: result.room!.code });
    socket.join(result.room!.code);
    
    callback({ success: true });
    socket.emit('room-joined', result.room!);
    
    // Notify others in room
    socket.to(result.room!.code).emit('player-joined', { id: playerId, name: playerName });
  });

  socket.on('leave-room', () => {
    handleLeaveRoom(socket);
  });

  socket.on('player-ready', (isReady) => {
    const playerInfo = socketToPlayer.get(socket.id);
    if (!playerInfo) return;

    const room = setPlayerReady(playerInfo.roomCode, playerInfo.playerId, isReady);
    if (room) {
      io.to(playerInfo.roomCode).emit('player-ready-changed', playerInfo.playerId, isReady);
    }
  });

  socket.on('start-game', () => {
    const playerInfo = socketToPlayer.get(socket.id);
    if (!playerInfo) return;

    const room = getRoom(playerInfo.roomCode);
    if (!room) return;

    // Only host can start
    const player = room.players.find(p => p.id === playerInfo.playerId);
    if (!player?.isHost) {
      socket.emit('error', 'Only the host can start the game');
      return;
    }

    const { canStart, reason } = canStartGame(room);
    if (!canStart) {
      socket.emit('error', reason || 'Cannot start game');
      return;
    }

    const gameState = startGame(playerInfo.roomCode);
    if (!gameState) {
      socket.emit('error', 'Failed to start game');
      return;
    }

    // Send initial state to all players (filtered per player)
    for (const gamePlayer of gameState.players) {
      const clientState = getClientGameState(gameState, gamePlayer.id);
      io.to(gamePlayer.socketId).emit('game-started', clientState);
    }

    // Start first turn after short delay
    setTimeout(() => {
      let state = getGameState(playerInfo.roomCode);
      if (state) {
        state = startIncome(state);
        updateGameState(playerInfo.roomCode, state);
        broadcastGameState(playerInfo.roomCode);
        
        const currentPlayer = getCurrentPlayer(state);
        io.to(playerInfo.roomCode).emit('turn-started', currentPlayer.id, currentPlayer.name);
      }
    }, 2000);
  });

  // ----------------------------------------
  // GAME ACTION EVENTS
  // ----------------------------------------

  socket.on('perform-action', (action: GameAction) => {
    const playerInfo = socketToPlayer.get(socket.id);
    if (!playerInfo) return;

    let state = getGameState(playerInfo.roomCode);
    if (!state) return;

    // Validate action
    const validation = validateAction(state, action);
    if (!validation.valid) {
      socket.emit('error', validation.error || 'Invalid action');
      return;
    }

    // Declare and process action
    state = declareAction(state, action);
    updateGameState(playerInfo.roomCode, state);

    const player = getPlayer(state, action.playerId)!;
    io.to(playerInfo.roomCode).emit('action-declared', action, player.name);

    // If in challenge window, wait for all players to respond (no timer)
    if (state.phase === 'challenge-window') {
      const blockingChar = getBlockingCharacter(action);
      const canBlock = !!(action.targetPlayerId && blockingChar !== null);
      
      io.to(playerInfo.roomCode).emit(
        'challenge-window-open',
        0,
        canBlock,
        blockingChar ?? undefined
      );
    } else if (state.phase === 'turn-end') {
      // Action resolved immediately (no challenge/block possible) — advance to next turn
      handleTurnEnd(playerInfo.roomCode);
      return;
    }

    broadcastGameState(playerInfo.roomCode);
  });

  socket.on('challenge', (targetPlayerId: string) => {
    const playerInfo = socketToPlayer.get(socket.id);
    if (!playerInfo) return;

    let state = getGameState(playerInfo.roomCode);
    if (!state) return;

    // Can't challenge yourself
    if (playerInfo.playerId === targetPlayerId) {
      socket.emit('error', 'Cannot challenge yourself');
      return;
    }

    // Handle challenge based on current phase
    if (state.phase === 'challenge-window' && state.currentAction?.type === 'character') {
      state = initiateChallenge(state, playerInfo.playerId);
      updateGameState(playerInfo.roomCode, state);
      
      const challenger = getPlayer(state, playerInfo.playerId)!;
      io.to(playerInfo.roomCode).emit('challenge-initiated', playerInfo.playerId, challenger.name);
      
      // Now need to resolve the challenge
      handleChallengeResolution(playerInfo.roomCode);
    } else if (state.phase === 'block-window' && state.currentBlock) {
      state = challengeBlock(state, playerInfo.playerId);
      updateGameState(playerInfo.roomCode, state);
      
      const challenger = getPlayer(state, playerInfo.playerId)!;
      io.to(playerInfo.roomCode).emit('challenge-initiated', playerInfo.playerId, challenger.name);
      
      handleChallengeResolution(playerInfo.roomCode);
    }

    broadcastGameState(playerInfo.roomCode);
  });

  socket.on('block', (claimedCharacter: CharacterType) => {
    const playerInfo = socketToPlayer.get(socket.id);
    if (!playerInfo) return;

    let state = getGameState(playerInfo.roomCode);
    if (!state || state.phase !== 'challenge-window') return;

    // Only target can block
    if (state.currentAction?.targetPlayerId !== playerInfo.playerId) {
      socket.emit('error', 'Only the target can block');
      return;
    }

    // Verify this character can block the action
    const blockingChar = getBlockingCharacter(state.currentAction);
    if (blockingChar !== claimedCharacter) {
      socket.emit('error', `${claimedCharacter} cannot block this action`);
      return;
    }

    state = initiateBlock(state, playerInfo.playerId, claimedCharacter);
    updateGameState(playerInfo.roomCode, state);

    const blocker = getPlayer(state, playerInfo.playerId)!;
    io.to(playerInfo.roomCode).emit('block-declared', playerInfo.playerId, blocker.name, claimedCharacter);

    // No timer: action player must challenge or accept block explicitly
    broadcastGameState(playerInfo.roomCode);
  });

  socket.on('block-with-destiny-card', (destinyCardId: string) => {
    const playerInfo = socketToPlayer.get(socket.id);
    if (!playerInfo) return;

    let state = getGameState(playerInfo.roomCode);
    if (!state || state.phase !== 'challenge-window') return;

    // Only target can block
    if (state.currentAction?.targetPlayerId !== playerInfo.playerId) {
      socket.emit('error', 'Only the target can block');
      return;
    }
    // Must be blocking a Kingdom Attack (e.g. from destiny card)
    if (state.currentAction?.action !== 'KingdomAttack') {
      socket.emit('error', 'This action cannot be blocked with a destiny card');
      return;
    }
    const player = getPlayer(state, playerInfo.playerId)!;
    if (!player.destinyCards.includes(destinyCardId)) {
      socket.emit('error', 'You do not have this destiny card');
      return;
    }
    const cardType = state.destinyCardIdToType?.[destinyCardId];
    // Holy Shield (and other defense cards that block kingdom attack) can block
    if (!cardType || !isDefenseCard(cardType as DestinyCardType)) {
      socket.emit('error', 'This destiny card cannot block a Kingdom Attack (use Holy Shield or block with Saint)');
      return;
    }

    const { [destinyCardId]: _, ...restIdToType } = state.destinyCardIdToType ?? {};
    let newState: typeof state = {
      ...state,
      destinyCardIdToType: restIdToType,
      destinyDiscard: [...(state.destinyDiscard ?? []), cardType],
      players: state.players.map(p =>
        p.id === playerInfo.playerId
          ? { ...p, destinyCards: p.destinyCards.filter(id => id !== destinyCardId) }
          : p
      ),
      currentAction: null,
      currentChallenge: null,
      currentBlock: null,
      playerResponses: {},
    };
    const pending = state.pendingDestinyKingdomAttacks ?? [];
    const rest = pending.slice(1);
    newState.pendingDestinyKingdomAttacks = rest.length > 0 ? rest : undefined;
    if (rest.length > 0) {
      newState.currentAction = {
        type: 'tactical',
        action: 'KingdomAttack',
        playerId: rest[0].sourcePlayerId,
        targetPlayerId: rest[0].targetId,
      };
      newState.phase = 'challenge-window';
    } else {
      newState = setPhase(newState, 'turn-end');
    }
    updateGameState(playerInfo.roomCode, newState);
    io.to(playerInfo.roomCode).emit('player-responded', playerInfo.playerId, 'block');
    if ((newState.pendingDestinyKingdomAttacks?.length ?? 0) > 0) {
      const blockingChar = getBlockingCharacter(newState.currentAction!);
      io.to(playerInfo.roomCode).emit('challenge-window-open', 0, true, blockingChar ?? undefined);
      broadcastGameState(playerInfo.roomCode);
    } else {
      handleTurnEnd(playerInfo.roomCode);
    }
  });

  socket.on('accept-block', () => {
    const playerInfo = socketToPlayer.get(socket.id);
    if (!playerInfo) return;

    const state = getGameState(playerInfo.roomCode);
    if (!state || state.phase !== 'block-window') return;

    // Only the action player (the one who was blocked) can accept the block
    if (state.currentAction?.playerId !== playerInfo.playerId) {
      socket.emit('error', 'Only the player who performed the action can accept the block');
      return;
    }

    let newState = acceptBlock(state);
    // If this block was for a destiny-card kingdom attack, process next queued attack
    const pending = state.pendingDestinyKingdomAttacks ?? [];
    if (pending.length > 0) {
      const rest = pending.slice(1);
      newState = {
        ...newState,
        pendingDestinyKingdomAttacks: rest.length > 0 ? rest : undefined,
      };
      if (rest.length > 0) {
        newState.currentAction = {
          type: 'tactical',
          action: 'KingdomAttack',
          playerId: rest[0].sourcePlayerId,
          targetPlayerId: rest[0].targetId,
        };
        newState.phase = 'challenge-window';
        newState.playerResponses = {};
      }
    }
    updateGameState(playerInfo.roomCode, newState);
    if ((newState.pendingDestinyKingdomAttacks?.length ?? 0) > 0) {
      const blockingChar = getBlockingCharacter(newState.currentAction!);
      io.to(playerInfo.roomCode).emit(
        'challenge-window-open',
        0,
        true,
        blockingChar ?? undefined
      );
      broadcastGameState(playerInfo.roomCode);
    } else {
      handleTurnEnd(playerInfo.roomCode);
    }
  });

  socket.on('allow', () => {
    const playerInfo = socketToPlayer.get(socket.id);
    if (!playerInfo) return;

    const state = getGameState(playerInfo.roomCode);
    if (!state) return;

    // Record this player's response
    state.playerResponses[playerInfo.playerId] = 'allow';
    updateGameState(playerInfo.roomCode, state);

    io.to(playerInfo.roomCode).emit('player-responded', playerInfo.playerId, 'allow');

    // Check if all players have responded
    checkAllResponded(playerInfo.roomCode);
  });

  socket.on('return-swap-cards', (cardIds: [string, string]) => {
    const playerInfo = socketToPlayer.get(socket.id);
    if (!playerInfo) return;

    const state = getGameState(playerInfo.roomCode);
    if (!state || state.phase !== 'swap-return') return;

    const result = completeSwapReturn(state, playerInfo.playerId, cardIds);
    if (result.error) {
      socket.emit('error', result.error);
      return;
    }
    updateGameState(playerInfo.roomCode, result.state);
    handleTurnEnd(playerInfo.roomCode);
  });

  socket.on('pick-destiny-card', (index: number) => {
    const playerInfo = socketToPlayer.get(socket.id);
    if (!playerInfo) return;

    const state = getGameState(playerInfo.roomCode);
    if (!state || state.phase !== 'view-destiny-pile') return;

    const result = completeViewDestinyPick(state, playerInfo.playerId, index);
    if (result.error) {
      socket.emit('error', result.error);
      return;
    }
    updateGameState(playerInfo.roomCode, result.state);
    handleTurnEnd(playerInfo.roomCode);
  });

  socket.on('pick-house-card', (index: number) => {
    const playerInfo = socketToPlayer.get(socket.id);
    if (!playerInfo) return;

    const state = getGameState(playerInfo.roomCode);
    if (!state || state.phase !== 'view-house') return;

    const result = completeViewHousePick(state, playerInfo.playerId, index);
    if (result.error) {
      socket.emit('error', result.error);
      return;
    }
    updateGameState(playerInfo.roomCode, result.state);
    handleTurnEnd(playerInfo.roomCode);
  });

  socket.on('select-discard', (cardIndex: number) => {
    const playerInfo = socketToPlayer.get(socket.id);
    if (!playerInfo) return;

    const state = getGameState(playerInfo.roomCode);
    if (!state || state.phase !== 'discard-selection') return;

    // This is called during challenge resolution
    handleDiscardSelection(playerInfo.roomCode, playerInfo.playerId, cardIndex);
  });

  socket.on('request-state', () => {
    const playerInfo = socketToPlayer.get(socket.id);
    if (!playerInfo) return;

    const state = getGameState(playerInfo.roomCode);
    if (state) {
      const clientState = getClientGameState(state, playerInfo.playerId);
      socket.emit('game-state-update', clientState);
    }
  });

  // ----------------------------------------
  // DISCONNECT HANDLING
  // ----------------------------------------

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
    handleLeaveRoom(socket);
  });
});

// ============================================
// HELPER FUNCTIONS
// ============================================

function handleLeaveRoom(socket: Socket) {
  const playerInfo = socketToPlayer.get(socket.id);
  if (!playerInfo) return;

  const { room, wasHost, isEmpty } = leaveRoom(playerInfo.roomCode, playerInfo.playerId);
  socketToPlayer.delete(socket.id);
  socket.leave(playerInfo.roomCode);

  if (isEmpty) {
    return;
  }

  if (room) {
    // If game is in progress, mark player as disconnected
    if (room.game) {
      setPlayerDisconnected(playerInfo.roomCode, playerInfo.playerId);
      broadcastGameState(playerInfo.roomCode);
    }
    
    io.to(playerInfo.roomCode).emit('player-left', playerInfo.playerId);
  }
}

function broadcastGameState(roomCode: string) {
  const state = getGameState(roomCode);
  if (!state) return;

  for (const player of state.players) {
    const clientState = getClientGameState(state, player.id);
    io.to(player.socketId).emit('game-state-update', clientState);
  }
}

function getBlockingCharacter(action: GameAction): CharacterType | null {
  if (action.type === 'tactical') {
    if (action.action === 'KingdomAttack') return 'Saint';
    return null;
  }
  
  const character = action.action as CharacterType;
  const blockMap: Record<string, CharacterType> = {
    'Assassin': 'Prophet',
    'Prophet': 'General',
    'General': 'Saint',   // General launches Kingdom Attack, Saint blocks
    'Informant': 'Informant',
    'Puppeteer': 'Puppeteer',
  };
  
  return blockMap[character] || null;
}

function handleChallengeWindowTimeout(roomCode: string) {
  let state = getGameState(roomCode);
  if (!state || state.phase !== 'challenge-window') return;

  // No one challenged or blocked, resolve action
  const { resolveAction } = require('./game/gameLogic.js');
  const nextState = resolveAction(state);
  updateGameState(roomCode, nextState);
  
  handleTurnEnd(roomCode);
}

function handleChallengeResolution(roomCode: string) {
  const state = getGameState(roomCode);
  if (!state || !state.currentChallenge) return;

  const challenged = getPlayer(state, state.currentChallenge.challengedPlayerId)!;
  const hasCard = playerHasCharacter(challenged, state.currentChallenge.claimedCharacter);

  // For now, auto-resolve (in full implementation, would wait for discard selection)
  const losingPlayer = hasCard 
    ? getPlayer(state, state.currentChallenge.challengerId)!
    : challenged;
  
  const losingCards = getUnrevealedCharacters(losingPlayer);
  
  // Auto-select first card (in full implementation, would prompt player)
  const { state: newState, result } = resolveChallengeResult(state, hasCard, 0);
  updateGameState(roomCode, newState);

  io.to(roomCode).emit('challenge-result', result);
  
  if (result.discardedCard && result.discardedByPlayerId) {
    io.to(roomCode).emit('card-discarded', result.discardedByPlayerId, result.discardedCard);
  }

  broadcastGameState(roomCode);

  // If bluff was caught (challenge successful), action was cancelled
  // If bluff failed (challenged player was truthful), action proceeds
  setTimeout(() => {
    if (newState.phase === 'turn-end') {
      handleTurnEnd(roomCode);
    }
  }, 2000);
}

function handleDiscardSelection(roomCode: string, playerId: string, cardIndex: number) {
  // This would be called when a player needs to choose which card to discard
  // Implementation depends on context (challenge loss, assassination target, etc.)
  console.log(`Player ${playerId} selected card ${cardIndex} to discard`);
}

function checkAllResponded(roomCode: string) {
  const state = getGameState(roomCode);
  if (!state) return;

  const alivePlayers = getAlivePlayers(state);
  const currentPlayer = getCurrentPlayer(state);
  
  // Check if all other alive players have responded
  const allResponded = alivePlayers
    .filter(p => p.id !== currentPlayer.id)
    .every(p => state.playerResponses[p.id]);

  if (allResponded) {
    // Check if anyone challenged or blocked
    const hasChallenge = Object.values(state.playerResponses).includes('challenge');
    const hasBlock = Object.values(state.playerResponses).includes('block');

    if (!hasChallenge && !hasBlock) {
      handleChallengeWindowTimeout(roomCode);
    }
  }
}

function handleTurnEnd(roomCode: string) {
  let state = getGameState(roomCode);
  if (!state) return;

  // Check for winner
  const alivePlayers = getAlivePlayers(state);
  if (alivePlayers.length === 1) {
    io.to(roomCode).emit('game-over', alivePlayers[0].id, alivePlayers[0].name);
    return;
  }

  // Destiny card "take another action" - same player gets another action instead of advancing
  if ((state.extraActionsRemaining ?? 0) > 0) {
    const nextState = {
      ...state,
      extraActionsRemaining: state.extraActionsRemaining! - 1,
      currentAction: null,
      currentChallenge: null,
      currentBlock: null,
    };
    state = setPhase(nextState, 'action');
    updateGameState(roomCode, state);
    broadcastGameState(roomCode);
    return;
  }

  // Start next turn
  state = startNextTurn(state);
  state = startIncome(state);
  updateGameState(roomCode, state);

  const currentPlayer = getCurrentPlayer(state);
  io.to(roomCode).emit('turn-started', currentPlayer.id, currentPlayer.name);
  
  broadcastGameState(roomCode);
}

// ============================================
// SERVER STARTUP
// ============================================

const PORT = process.env.PORT || 3001;

// Cleanup old rooms every hour
setInterval(() => cleanupOldRooms(), 3600000);

httpServer.listen(PORT, () => {
  console.log(`🏰 Fall of Kingdoms server running on port ${PORT}`);
});
