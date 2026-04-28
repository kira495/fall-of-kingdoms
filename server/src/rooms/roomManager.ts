import { Room, GameState } from '../types.js';
import { createInitialGameState } from '../game/gameLogic.js';

// In-memory storage for rooms
const rooms: Map<string, Room> = new Map();

// Generate a random 5-character room code
function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Exclude confusing chars
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  // Make sure it's unique
  if (rooms.has(code)) {
    return generateRoomCode();
  }
  return code;
}

export function createRoom(hostId: string, hostSocketId: string, hostName: string): Room {
  const code = generateRoomCode();
  
  const room: Room = {
    code,
    hostId,
    createdAt: Date.now(),
    game: null,
    players: [{
      id: hostId,
      socketId: hostSocketId,
      name: hostName,
      isHost: true,
      isReady: false,
    }],
  };

  rooms.set(code, room);
  console.log(`Room ${code} created by ${hostName}`);
  return room;
}

export function getRoom(code: string): Room | undefined {
  return rooms.get(code.toUpperCase());
}

export function joinRoom(
  code: string,
  playerId: string,
  socketId: string,
  playerName: string
): { success: boolean; room?: Room; error?: string } {
  const room = rooms.get(code.toUpperCase());
  
  if (!room) {
    return { success: false, error: 'Room not found' };
  }
  
  if (room.game) {
    return { success: false, error: 'Game already in progress' };
  }
  
  if (room.players.length >= 6) {
    return { success: false, error: 'Room is full' };
  }

  // Check if player name is taken
  if (room.players.some(p => p.name.toLowerCase() === playerName.toLowerCase())) {
    return { success: false, error: 'Name already taken in this room' };
  }

  room.players.push({
    id: playerId,
    socketId,
    name: playerName,
    isHost: false,
    isReady: false,
  });

  console.log(`${playerName} joined room ${code}`);
  return { success: true, room };
}

export function leaveRoom(code: string, playerId: string): { room?: Room; wasHost: boolean; isEmpty: boolean } {
  const room = rooms.get(code);
  if (!room) return { wasHost: false, isEmpty: true };

  const playerIndex = room.players.findIndex(p => p.id === playerId);
  if (playerIndex === -1) return { room, wasHost: false, isEmpty: false };

  const wasHost = room.players[playerIndex].isHost;
  room.players.splice(playerIndex, 1);

  // If room is empty, delete it
  if (room.players.length === 0) {
    rooms.delete(code);
    console.log(`Room ${code} deleted (empty)`);
    return { wasHost, isEmpty: true };
  }

  // If host left, assign new host
  if (wasHost && room.players.length > 0) {
    room.players[0].isHost = true;
    console.log(`New host in room ${code}: ${room.players[0].name}`);
  }

  return { room, wasHost, isEmpty: false };
}

export function setPlayerReady(code: string, playerId: string, isReady: boolean): Room | undefined {
  const room = rooms.get(code);
  if (!room) return undefined;

  const player = room.players.find(p => p.id === playerId);
  if (player) {
    player.isReady = isReady;
  }

  return room;
}

export function canStartGame(room: Room): { canStart: boolean; reason?: string } {
  if (room.players.length < 2) {
    return { canStart: false, reason: 'Need at least 2 players' };
  }
  
  const allReady = room.players.every(p => p.isReady || p.isHost);
  if (!allReady) {
    return { canStart: false, reason: 'Not all players are ready' };
  }

  return { canStart: true };
}

export function startGame(code: string): GameState | null {
  const room = rooms.get(code);
  if (!room) return null;

  const { canStart, reason } = canStartGame(room);
  if (!canStart) {
    console.log(`Cannot start game in room ${code}: ${reason}`);
    return null;
  }

  const gameState = createInitialGameState(
    code,
    room.players.map(p => ({
      id: p.id,
      socketId: p.socketId,
      name: p.name,
    }))
  );

  room.game = gameState;
  console.log(`Game started in room ${code} with ${room.players.length} players`);
  return gameState;
}

export function updateGameState(code: string, newState: GameState): void {
  const room = rooms.get(code);
  if (room) {
    room.game = newState;
  }
}

export function getGameState(code: string): GameState | null {
  return rooms.get(code)?.game ?? null;
}

export function updatePlayerSocket(code: string, playerId: string, newSocketId: string): void {
  const room = rooms.get(code);
  if (!room) return;

  const player = room.players.find(p => p.id === playerId);
  if (player) {
    player.socketId = newSocketId;
  }

  // Also update in game state if game is running
  if (room.game) {
    const gamePlayer = room.game.players.find(p => p.id === playerId);
    if (gamePlayer) {
      gamePlayer.socketId = newSocketId;
      gamePlayer.isConnected = true;
    }
  }
}

export function setPlayerDisconnected(code: string, playerId: string): void {
  const room = rooms.get(code);
  if (!room?.game) return;

  const player = room.game.players.find(p => p.id === playerId);
  if (player) {
    player.isConnected = false;
  }
}

export function deleteRoom(code: string): void {
  rooms.delete(code);
  console.log(`Room ${code} deleted`);
}

// Cleanup old rooms (run periodically)
export function cleanupOldRooms(maxAgeMs: number = 3600000): void {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (now - room.createdAt > maxAgeMs && !room.game) {
      rooms.delete(code);
      console.log(`Cleaned up stale room ${code}`);
    }
  }
}

// Get all active rooms (for debugging)
export function getAllRooms(): Room[] {
  return Array.from(rooms.values());
}
