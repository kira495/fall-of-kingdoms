import { useGameStore } from '../store/gameStore';

export function Lobby() {
  const { room, playerId, leaveRoom, setReady, startGame } = useGameStore();

  if (!room) return null;

  const currentPlayer = room.players.find(p => p.id === playerId);
  const isHost = currentPlayer?.isHost ?? false;
  const isReady = currentPlayer?.isReady ?? false;
  const allReady = room.players.every(p => p.isReady || p.isHost);
  const canStart = room.players.length >= 2 && allReady;

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <button onClick={leaveRoom} style={styles.backButton}>
          ← Leave
        </button>
        <div style={styles.roomInfo}>
          <span style={styles.roomLabel}>ROOM CODE</span>
          <span style={styles.roomCode}>{room.code}</span>
        </div>
      </div>

      {/* Title */}
      <h1 style={styles.title}>WAITING FOR PLAYERS</h1>
      <p style={styles.subtitle}>{room.players.length}/6 players joined</p>

      {/* Players list */}
      <div style={styles.playersList}>
        {room.players.map((player) => (
          <div
            key={player.id}
            style={{
              ...styles.playerCard,
              borderColor: player.isReady || player.isHost
                ? 'rgba(34, 197, 94, 0.5)'
                : 'rgba(201, 162, 39, 0.2)',
            }}
          >
            <div style={styles.playerAvatar}>
              {player.name.charAt(0).toUpperCase()}
            </div>
            <div style={styles.playerInfo}>
              <span style={styles.playerName}>
                {player.name}
                {player.id === playerId && ' (You)'}
              </span>
              <span style={styles.playerStatus}>
                {player.isHost ? '👑 Host' : player.isReady ? '✓ Ready' : 'Waiting...'}
              </span>
            </div>
          </div>
        ))}

        {/* Empty slots */}
        {Array.from({ length: 6 - room.players.length }).map((_, i) => (
          <div key={`empty-${i}`} style={styles.emptySlot}>
            <span style={styles.emptyText}>+</span>
          </div>
        ))}
      </div>

      {/* Actions */}
      <div style={styles.actions}>
        {isHost ? (
          <button
            onClick={startGame}
            disabled={!canStart}
            style={{
              ...styles.primaryButton,
              opacity: canStart ? 1 : 0.5,
            }}
          >
            {room.players.length < 2
              ? 'NEED 2+ PLAYERS'
              : !allReady
              ? 'WAITING FOR READY'
              : 'START GAME'}
          </button>
        ) : (
          <button
            onClick={() => setReady(!isReady)}
            style={isReady ? styles.readyButton : styles.primaryButton}
          >
            {isReady ? '✓ READY' : 'READY UP'}
          </button>
        )}
      </div>

      {/* Share info */}
      <div style={styles.shareInfo}>
        <p>Share the room code with your friends to join!</p>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '2rem',
  },
  header: {
    width: '100%',
    maxWidth: '600px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '2rem',
  },
  backButton: {
    padding: '0.5rem 1rem',
    background: 'transparent',
    border: '1px solid rgba(201, 162, 39, 0.3)',
    borderRadius: '4px',
    color: '#c9a227',
    fontSize: '0.85rem',
    cursor: 'pointer',
  },
  roomInfo: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
  },
  roomLabel: {
    fontSize: '0.6rem',
    letterSpacing: '0.15em',
    color: 'rgba(244, 231, 193, 0.4)',
  },
  roomCode: {
    fontSize: '1.5rem',
    fontWeight: 700,
    color: '#c9a227',
    letterSpacing: '0.2em',
  },
  title: {
    fontSize: '1.5rem',
    fontWeight: 600,
    color: '#f4e7c1',
    letterSpacing: '0.15em',
    marginBottom: '0.5rem',
  },
  subtitle: {
    color: 'rgba(244, 231, 193, 0.5)',
    fontSize: '0.9rem',
    marginBottom: '2rem',
  },
  playersList: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
    gap: '1rem',
    width: '100%',
    maxWidth: '600px',
    marginBottom: '2rem',
  },
  playerCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    padding: '1rem',
    background: 'linear-gradient(145deg, rgba(26, 26, 46, 0.9), rgba(15, 15, 25, 0.95))',
    border: '1px solid rgba(201, 162, 39, 0.2)',
    borderRadius: '8px',
  },
  playerAvatar: {
    width: '48px',
    height: '48px',
    borderRadius: '50%',
    background: 'linear-gradient(145deg, #2a2a4a, #1a1a2e)',
    border: '2px solid rgba(201, 162, 39, 0.4)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '1.2rem',
    fontWeight: 700,
    color: '#c9a227',
  },
  playerInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  playerName: {
    fontWeight: 600,
    color: '#f4e7c1',
  },
  playerStatus: {
    fontSize: '0.75rem',
    color: 'rgba(244, 231, 193, 0.5)',
  },
  emptySlot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '1.5rem',
    border: '1px dashed rgba(201, 162, 39, 0.2)',
    borderRadius: '8px',
  },
  emptyText: {
    fontSize: '1.5rem',
    color: 'rgba(201, 162, 39, 0.3)',
  },
  actions: {
    width: '100%',
    maxWidth: '300px',
  },
  primaryButton: {
    width: '100%',
    padding: '1rem 2rem',
    background: 'linear-gradient(180deg, #c9a227 0%, #8b7019 100%)',
    border: 'none',
    borderRadius: '4px',
    color: '#0a0a0f',
    fontSize: '1rem',
    fontWeight: 600,
    letterSpacing: '0.1em',
    cursor: 'pointer',
    boxShadow: '0 4px 20px rgba(201, 162, 39, 0.3)',
  },
  readyButton: {
    width: '100%',
    padding: '1rem 2rem',
    background: 'linear-gradient(180deg, #22c55e 0%, #16a34a 100%)',
    border: 'none',
    borderRadius: '4px',
    color: 'white',
    fontSize: '1rem',
    fontWeight: 600,
    letterSpacing: '0.1em',
    cursor: 'pointer',
  },
  shareInfo: {
    marginTop: '2rem',
    textAlign: 'center',
    color: 'rgba(244, 231, 193, 0.4)',
    fontSize: '0.85rem',
  },
};
