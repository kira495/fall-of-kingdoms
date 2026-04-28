# The Fall of Kingdoms - Online Multiplayer

A web-based multiplayer adaptation of The Fall of Kingdoms board game.

## 🎮 Game Overview

The Fall of Kingdoms is a social deduction/bluffing game where players manage their kingdom's Morale and Defense while trying to eliminate other players. Use Character Abilities, Tactical Actions, and the art of bluffing to be the last kingdom standing!

### Win Conditions
- Be the last player with their kingdom intact
- Eliminate opponents by:
  - Reducing their Defense to 0
  - Eliminating all their Character Cards

## 🛠 Tech Stack

- **Frontend**: React + Vite + TypeScript
- **Backend**: Node.js + Express + Socket.IO
- **State Management**: Zustand
- **Styling**: CSS-in-JS

## 📦 Prerequisites

- Node.js 18+ 
- npm or yarn

## 🚀 Quick Start

### 1. Install dependencies

From the project root:

```bash
npm run install:all
```

Or manually:

```bash
# Root dependencies
npm install

# Server dependencies
cd server && npm install

# Client dependencies  
cd ../client && npm install
```

### 2. Start development servers

From the project root:

```bash
npm run dev
```

This runs both the server (port 3001) and client (port 5173) concurrently.

Or run them separately:

```bash
# Terminal 1 - Server
cd server && npm run dev

# Terminal 2 - Client
cd client && npm run dev
```

### 3. Open the game

Navigate to `http://localhost:5173` in your browser.

## 🎯 How to Play

### Setup
1. Enter your name and create a room
2. Share the room code with friends (2-6 players)
3. Wait for everyone to join and ready up
4. Host starts the game

### Turn Structure
Each turn has 3 phases:

1. **Income**: Collect coins equal to your Morale level (max 10 coins)
2. **Negotiate**: (Optional) Make deals, threaten, bluff
3. **Action**: Perform ONE action

### Tactical Actions
| Action | Cost | Effect |
|--------|------|--------|
| Interest | Free | +1 coin |
| Accuse | 5 | Guess opponent's card - if correct, eliminate it |
| Kingdom Attack | 4 | -1 Defense to target |
| Build | 5 | +1 Defense to yourself |
| Swap | 4 | Exchange cards with the deck |
| Destiny Card | 0/5 | Play or draw destiny cards |

### Character Abilities (Can Bluff!)
| Character | Cost | Ability | Blocks |
|-----------|------|---------|--------|
| Saint | 2 | +1 Morale | Kingdom Attacks |
| Prophet | 0 | +1 coin & peek | Assassin |
| Assassin | 3 | Eliminate card, -1 Morale | - |
| General | 2 | Attack + Morale | Prophet |
| Informant | 0 | Steal 1 Morale | Informant |
| Puppeteer | 3 | Use enemy's ability | Puppeteer |

### Challenge Mechanic
When someone claims a Character Ability, anyone can challenge!

- **If bluffer is caught**: They lose a card, challenger gains +1 Morale, action cancelled
- **If bluffer was truthful**: Challenger loses a card, bluffer reshuffles & draws new, action proceeds

### Blocking
Certain characters can block actions. Blocks can also be challenged!

## 📁 Project Structure

```
fall-of-kingdoms/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # UI components
│   │   ├── store/          # Zustand state management
│   │   ├── styles/         # Global styles
│   │   └── types.ts        # TypeScript types
│   └── package.json
├── server/                 # Node.js backend
│   ├── src/
│   │   ├── game/           # Game logic
│   │   ├── rooms/          # Room management
│   │   ├── types.ts        # Shared types
│   │   └── index.ts        # Server entry point
│   └── package.json
└── package.json            # Root package.json
```

## 🔧 Environment Variables

### Client (.env)
```
VITE_SERVER_URL=http://localhost:3001
```

### Server (.env)
```
PORT=3001
CLIENT_URL=http://localhost:5173
```

## 🚧 TODO / Known Issues

- [ ] Destiny Cards not yet implemented
- [ ] Swap action UI flow incomplete
- [ ] Puppeteer ability flow incomplete
- [ ] Prophet peek mechanic needs UI
- [ ] Add sound effects
- [ ] Add animations with Framer Motion
- [ ] Reconnection handling improvements
- [ ] Spectator mode
- [ ] Game replays

## 📜 License

This is a fan-made digital adaptation. The Fall of Kingdoms board game is created by GameHatch.
