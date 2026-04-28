import { ClientPlayer, CHARACTERS } from '../types';
import { useGameStore } from '../store/gameStore';

interface Props {
  player: ClientPlayer;
}

export function PlayerBoard({ player }: Props) {
  const { gameState, selectedTarget, setSelectedTarget } = useGameStore();
  const isCurrentTurn = player.isCurrentTurn;
  const isSelected = selectedTarget === player.id;
  const isSelectable = !!gameState?.ui.selectableTargetIds.includes(player.id) && gameState?.ui.requiredAction === 'choose-action';

  const handleClick = () => {
    if (player.isAlive && isSelectable) {
      setSelectedTarget(isSelected ? null : player.id);
    }
  };

  return (
    <div
      onClick={handleClick}
      style={{
        ...styles.container,
        borderColor: isSelected
          ? 'rgba(201, 162, 39, 0.8)'
          : isCurrentTurn
          ? 'rgba(201, 162, 39, 0.4)'
          : 'rgba(201, 162, 39, 0.15)',
        opacity: player.isAlive ? 1 : 0.4,
        cursor: isSelectable ? 'pointer' : 'default',
      }}
    >
      {/* Eliminated overlay */}
      {!player.isAlive && (
        <div style={styles.eliminatedOverlay}>FALLEN</div>
      )}

      {/* Header */}
      <div style={styles.header}>
        <span style={styles.playerName}>{player.name}</span>
        <span style={styles.coins}>🪙 {player.coins}</span>
      </div>

      {/* Stats */}
      <div style={styles.stats}>
        <div style={styles.statRow}>
          <span style={styles.statLabel}>MORALE</span>
          <div style={styles.statBars}>
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                style={{
                  ...styles.statBar,
                  background: i <= player.morale
                    ? 'linear-gradient(180deg, #c9a227, #8b7019)'
                    : 'rgba(201, 162, 39, 0.1)',
                }}
              />
            ))}
          </div>
        </div>
        <div style={styles.statRow}>
          <span style={styles.statLabel}>DEFENSE</span>
          <div style={styles.statBars}>
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                style={{
                  ...styles.statBar,
                  background: i <= player.defense
                    ? 'linear-gradient(180deg, #4a7c59, #2d5a3d)'
                    : 'rgba(74, 124, 89, 0.1)',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Character cards (face down + revealed) */}
      <div style={styles.cards}>
        {/* Hidden cards */}
        {Array.from({ length: player.characterCount }).map((_, i) => (
          <div key={`hidden-${i}`} style={styles.hiddenCard}>?</div>
        ))}
        {/* Revealed/eliminated cards */}
        {player.revealedCharacters.map((char, i) => (
          <div
            key={`revealed-${i}`}
            style={{
              ...styles.revealedCard,
              borderColor: CHARACTERS[char].color,
              opacity: 0.5,
            }}
          >
            <span style={{ fontSize: '0.6rem', color: CHARACTERS[char].color }}>
              {char}
            </span>
          </div>
        ))}
      </div>

      {/* Disconnected indicator */}
      {!player.isConnected && player.isAlive && (
        <div style={styles.disconnected}>Disconnected</div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    background: 'linear-gradient(145deg, rgba(26, 26, 46, 0.8), rgba(15, 15, 25, 0.9))',
    border: '1px solid rgba(201, 162, 39, 0.15)',
    borderRadius: '4px',
    padding: '1rem',
    position: 'relative',
    transition: 'border-color 0.2s ease',
  },
  eliminatedOverlay: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0, 0, 0, 0.7)',
    color: '#8b0000',
    fontWeight: 600,
    letterSpacing: '0.2em',
    fontSize: '0.8rem',
    borderRadius: '4px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '0.75rem',
  },
  playerName: {
    fontWeight: 600,
    color: '#f4e7c1',
    fontSize: '0.9rem',
  },
  coins: {
    fontSize: '0.85rem',
    color: '#c9a227',
  },
  stats: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    marginBottom: '0.75rem',
  },
  statRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  statLabel: {
    fontSize: '0.55rem',
    letterSpacing: '0.1em',
    color: 'rgba(244, 231, 193, 0.4)',
    width: '50px',
  },
  statBars: {
    display: 'flex',
    gap: '3px',
    flex: 1,
  },
  statBar: {
    width: '16px',
    height: '14px',
    borderRadius: '2px',
    border: '1px solid rgba(201, 162, 39, 0.2)',
  },
  cards: {
    display: 'flex',
    gap: '0.4rem',
  },
  hiddenCard: {
    width: '32px',
    height: '44px',
    background: 'linear-gradient(145deg, #2a2a4a, #1a1a2e)',
    border: '1px solid rgba(201, 162, 39, 0.2)',
    borderRadius: '3px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.9rem',
    color: 'rgba(201, 162, 39, 0.3)',
  },
  revealedCard: {
    width: '32px',
    height: '44px',
    background: 'rgba(0, 0, 0, 0.3)',
    border: '1px solid',
    borderRadius: '3px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    textDecoration: 'line-through',
  },
  disconnected: {
    position: 'absolute',
    top: '0.5rem',
    right: '0.5rem',
    fontSize: '0.6rem',
    color: '#ef4444',
    padding: '0.15rem 0.4rem',
    background: 'rgba(239, 68, 68, 0.1)',
    borderRadius: '2px',
  },
};
