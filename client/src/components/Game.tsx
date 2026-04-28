import { useGameStore } from '../store/gameStore';
import { PlayerBoard } from './PlayerBoard';
import { YourKingdom } from './YourKingdom';
import { ActionPanel } from './ActionPanel';
import { GameLog } from './GameLog';
import { ChallengeModal } from './ChallengeModal';
import { DESTINY_CARDS } from '../destinyCards';
import { CHARACTERS } from '../types';

export function Game() {
  const { gameState, playerId, roomCode, showChallengeModal } = useGameStore();

  if (!gameState) return null;

  const yourPlayer = gameState.players.find(p => p.id === playerId);
  const otherPlayers = gameState.players.filter(p => p.id !== playerId);
  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const isYourTurn = currentPlayer.id === playerId;

  return (
    <div style={styles.container}>
      {/* Top Bar */}
      <div style={styles.topBar}>
        <div style={styles.gameInfo}>
          <span style={styles.gameName}>FALL OF KINGDOMS</span>
          <span style={styles.roomBadge}>ROOM: {roomCode}</span>
        </div>
        <div style={styles.turnInfo}>
          <div style={styles.turnLabel}>
            {isYourTurn ? 'YOUR TURN' : `${currentPlayer.name}'s turn`}
          </div>
          <div style={styles.phaseLabel}>{formatPhase(gameState.phase)}</div>
        </div>
      </div>

      <div style={styles.promptBar}>
        <span style={styles.promptLabel}>NOW</span>
        <span style={styles.promptText}>{gameState.ui.prompt}</span>
      </div>

      {/* Main Game Area */}
      <div style={styles.mainArea}>
        {/* Left - Other Players */}
        <div style={styles.otherPlayers}>
          <h3 style={styles.sectionTitle}>OTHER KINGDOMS</h3>
          {otherPlayers.map((player) => (
            <PlayerBoard key={player.id} player={player} />
          ))}
        </div>

        {/* Center - Actions */}
        <div style={styles.centerArea}>
          <ActionPanel />
        </div>

        {/* Right - Your Kingdom + Log */}
        <div style={styles.rightPanel}>
          <YourKingdom
            player={yourPlayer!}
            cards={gameState.yourCards}
            destinyCards={gameState.yourDestinyCards ?? []}
            isSwapReturnTurn={gameState.phase === 'swap-return' && gameState.currentPlayerId === playerId}
          />
          <GameLog entries={gameState.log} />
        </div>
      </div>

      {/* Challenge Modal */}
      {showChallengeModal && <ChallengeModal />}

      {/* View deck and pick one (Oracle's Vision, Bloodstone, Eye of Truth) */}
      {gameState.phase === 'view-destiny-pile' && gameState.viewDestinyOptions?.length && gameState.viewOptionsPlayerId === playerId && (
        <ViewDeckPick
          title="Pick one Destiny Card to keep (Oracle's Vision)"
          cardTypes={gameState.viewDestinyOptions}
          kind="destiny"
          onPick={(index) => useGameStore.getState().pickDestinyCard(index)}
        />
      )}
      {gameState.phase === 'view-house' && gameState.viewHouseOptions?.length && gameState.viewOptionsPlayerId === playerId && (
        <ViewDeckPick
          title="Pick one Character Card to add to your hand"
          cardTypes={gameState.viewHouseOptions}
          kind="character"
          onPick={(index) => useGameStore.getState().pickHouseCard(index)}
        />
      )}
    </div>
  );
}

function ViewDeckPick({
  title,
  cardTypes,
  kind,
  onPick,
}: {
  title: string;
  cardTypes: string[];
  kind: 'destiny' | 'character';
  onPick: (index: number) => void;
}) {
  const getDisplay = (type: string) => {
    if (kind === 'destiny') {
      const info = (DESTINY_CARDS as Record<string, { name?: string; icon?: string; color?: string }>)[type];
      return { name: info?.name ?? type, icon: info?.icon ?? '?', color: info?.color };
    }
    const info = (CHARACTERS as Record<string, { icon: string; color: string }>)[type];
    return { name: type, icon: info?.icon ?? '?', color: info?.color };
  };
  return (
    <div style={viewDeckOverlay}>
      <div style={viewDeckModal}>
        <h3 style={viewDeckTitle}>{title}</h3>
        <div style={viewDeckGrid}>
          {cardTypes.map((type, i) => {
            const { name, icon, color } = getDisplay(type);
            return (
              <button
                key={i}
                type="button"
                style={{
                  ...viewDeckCard,
                  background: color ? `linear-gradient(145deg, ${color}30, ${color}10)` : 'rgba(40,40,60,0.9)',
                  borderColor: color ? `${color}50` : 'rgba(201,162,39,0.3)',
                }}
                onClick={() => onPick(i)}
              >
                <span style={viewDeckCardIcon}>{icon}</span>
                <span style={viewDeckCardName}>{name}</span>
                <span style={viewDeckCardAction}>Keep this one</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const viewDeckOverlay: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.7)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
};
const viewDeckModal: React.CSSProperties = {
  background: 'linear-gradient(145deg, rgba(40,40,60,0.98), rgba(20,20,35,0.98))',
  border: '1px solid rgba(201,162,39,0.4)',
  borderRadius: '8px',
  padding: '1.5rem',
  maxWidth: '90%',
  maxHeight: '90%',
  overflow: 'auto',
};
const viewDeckTitle: React.CSSProperties = { color: '#c9a227', marginBottom: '1rem', fontSize: '1rem' };
const viewDeckGrid: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: '1rem', justifyContent: 'center' };
const viewDeckCard: React.CSSProperties = {
  border: '1px solid',
  borderRadius: '6px',
  padding: '1rem',
  minWidth: '140px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '0.5rem',
  cursor: 'pointer',
  color: '#f4e7c1',
};
const viewDeckCardIcon: React.CSSProperties = { fontSize: '1.5rem' };
const viewDeckCardName: React.CSSProperties = { fontWeight: 600 };
const viewDeckCardAction: React.CSSProperties = { fontSize: '0.7rem', opacity: 0.8 };

function formatPhase(phase: string): string {
  const phaseMap: Record<string, string> = {
    'waiting': 'Waiting',
    'starting': 'Starting',
    'income': 'Income Phase',
    'action': 'Action Phase',
    'action-declared': 'Action Declared',
    'challenge-window': 'Challenge Window',
    'challenge-result': 'Challenge Result',
    'block-window': 'Block Window',
    'block-challenge': 'Block Challenged',
    'swap-return': 'Return 2 Cards (Swap)',
    'view-destiny-pile': 'Pick a Destiny Card',
    'view-house': 'Pick a Character Card',
    'discard-selection': 'Select Discard',
    'action-resolution': 'Resolving',
    'turn-end': 'Turn Ending',
    'game-over': 'Game Over',
  };
  return phaseMap[phase] || phase;
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
  },
  topBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '1rem 2rem',
    borderBottom: '1px solid rgba(201, 162, 39, 0.15)',
    background: 'rgba(0, 0, 0, 0.3)',
  },
  gameInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  gameName: {
    color: '#c9a227',
    fontSize: '1.1rem',
    fontWeight: 600,
    letterSpacing: '0.1em',
  },
  roomBadge: {
    fontSize: '0.7rem',
    color: 'rgba(244, 231, 193, 0.4)',
    padding: '0.25rem 0.75rem',
    background: 'rgba(201, 162, 39, 0.1)',
    borderRadius: '2px',
    letterSpacing: '0.1em',
  },
  turnInfo: {
    textAlign: 'center',
  },
  turnLabel: {
    fontSize: '1rem',
    fontWeight: 600,
    color: '#c9a227',
  },
  phaseLabel: {
    fontSize: '0.7rem',
    color: 'rgba(244, 231, 193, 0.5)',
    letterSpacing: '0.1em',
  },
  timer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
  },
  timerLabel: {
    fontSize: '0.6rem',
    color: 'rgba(244, 231, 193, 0.4)',
    letterSpacing: '0.1em',
  },
  timerValue: {
    fontSize: '1.5rem',
    fontWeight: 700,
    color: '#c9a227',
  },
  mainArea: {
    display: 'grid',
    gridTemplateColumns: '280px 1fr 300px',
    gap: '1.5rem',
    padding: '1.5rem',
    flex: 1,
    minHeight: 0,
  },
  promptBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.65rem 2rem',
    background: 'rgba(201, 162, 39, 0.08)',
    borderBottom: '1px solid rgba(201, 162, 39, 0.12)',
  },
  promptLabel: {
    fontSize: '0.6rem',
    letterSpacing: '0.18em',
    color: 'rgba(244, 231, 193, 0.45)',
  },
  promptText: {
    fontSize: '0.85rem',
    color: '#f4e7c1',
  },
  otherPlayers: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    overflowY: 'auto',
  },
  sectionTitle: {
    fontSize: '0.65rem',
    letterSpacing: '0.2em',
    color: 'rgba(244, 231, 193, 0.4)',
    marginBottom: '0.5rem',
  },
  centerArea: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
    overflowY: 'auto',
  },
  rightPanel: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    overflowY: 'auto',
  },
};
