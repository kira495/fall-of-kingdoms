# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Full-stack multiplayer adaptation of "The Fall of Kingdoms" board game — a social deduction/bluffing game for 2-6 players. Server-authoritative architecture where all game logic runs on the server and clients are view-only.

## Commands

```bash
# Install all dependencies (root + client + server)
npm run install:all

# Run both client and server concurrently (main dev command)
npm run dev

# Run individually
npm run dev:server    # Server only (tsx watch, port 3001)
npm run dev:client    # Client only (Vite, port 5173)

# Production
npm run build         # Build client (outputs to client/dist/)
cd server && npm run build   # Compile server TypeScript (outputs to server/dist/)
npm start             # Start production server
```

There is no test suite or linter configured. Type checking is handled by TypeScript strict mode via `tsc` during builds.

## Architecture

**Monorepo** with three package.json files: root (orchestration via `concurrently`), `client/`, and `server/`.

### Server (`server/src/`)
- **index.ts** — Express + Socket.IO entry point. All socket event handlers for lobby management, game actions, challenges, blocks, and state broadcasting. Room cleanup on 1-hour TTL.
- **rooms/roomManager.ts** — In-memory Map-based room storage. Room creation (5-char alphanumeric codes), player join/leave, host reassignment, socket ID updates for reconnection.
- **game/gameLogic.ts** — Core game engine (~1600 lines). Phase-based state machine with 14+ phases (income → action → challenge-window → block-window → resolution → turn-end). Handles action validation, challenge/bluff resolution, card elimination, destiny card effects, player elimination, and game-over detection.
- **game/destinyCards.ts** — 55 destiny card definitions with payload-based effect system (`DestinyCardEffect` interface).
- **types.ts** — Shared type definitions: `Player`, `GameState`, `Room`, `GameAction`, `GamePhase`, Socket.IO event interfaces (`ClientToServerEvents`/`ServerToClientEvents`), and `ClientGameState`/`ClientPlayer` (filtered views that hide secret information).

### Client (`client/src/`)
- **store/gameStore.ts** — Zustand store. Central state management for connection, room, game state, and UI state. All Socket.IO event listeners and action emitters live here.
- **App.tsx** — View router (home/lobby/game) based on store state.
- **components/** — Home (name input + room join/create), Lobby (ready status + game start), Game (board layout orchestrator), PlayerBoard (opponent display), YourKingdom (your hand + cards), ActionPanel (tactical/character action buttons), ChallengeModal (challenge/block flow UI), GameLog (event history).
- **types.ts** — Client-side type definitions mirroring server types with display metadata (icons, colors).
- **destinyCards.ts** — Client-side destiny card display data.

### Data Flow
```
React Components → Zustand Store → Socket.IO Client → Socket.IO Server → Room Manager → Game Logic → broadcast back to all clients
```

### Key Design Patterns
- **Server-authoritative**: Clients never compute game state; they send actions and receive filtered state updates.
- **Type filtering**: Server `Player`/`GameState` → Client `ClientPlayer`/`ClientGameState` to prevent information leakage (hidden cards).
- **Phase state machine**: Game progresses through discrete phases; each phase determines valid actions.
- **Bluffing mechanic**: Players can claim any character ability; challenges trigger proof-or-bluff resolution.

## Environment Variables

Client uses `VITE_SERVER_URL` (default `http://localhost:3001`). Server uses `PORT` (default `3001`) and `CLIENT_URL` (default `http://localhost:5173`). Vite proxies `/socket.io` to the server in development.

## Incomplete Features

Destiny card UI integration, Swap action UI flow, Puppeteer ability flow, Prophet peek UI, reconnection recovery, sound effects, and animations are partially implemented or stubbed.
