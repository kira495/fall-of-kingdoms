import { useState } from 'react';
import { useGameStore } from '../store/gameStore';

export function Home() {
  const { playerName, setPlayerName, createRoom, joinRoom, isConnected } = useGameStore();
  const [joinCode, setJoinCode] = useState('');

  const handleCreateRoom = async () => {
    if (!playerName.trim()) return;
    try {
      await createRoom();
    } catch (e) {
      console.error(e);
    }
  };

  const handleJoinRoom = async () => {
    if (!playerName.trim() || !joinCode.trim()) return;
    try {
      await joinRoom(joinCode);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div style={styles.container}>
      {/* Decorative border */}
      <div style={styles.border}>
        <div style={styles.borderGlow} />
      </div>

      {/* Title */}
      <h1 style={styles.title}>THE FALL OF KINGDOMS</h1>
      <p style={styles.subtitle}>STRATEGY • DECEPTION • BETRAYAL</p>

      {/* Main card */}
      <div style={styles.card}>
        {/* Name input */}
        <div style={styles.inputGroup}>
          <label style={styles.label}>YOUR NAME</label>
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Enter your name"
            maxLength={20}
            style={styles.input}
          />
        </div>

        {/* Create Room Button */}
        <button
          onClick={handleCreateRoom}
          disabled={!playerName.trim() || !isConnected}
          style={styles.primaryButton}
        >
          CREATE ROOM
        </button>

        {/* Divider */}
        <div style={styles.divider}>
          <div style={styles.dividerLine} />
          <span style={styles.dividerText}>OR JOIN</span>
          <div style={styles.dividerLine} />
        </div>

        {/* Join Room Section */}
        <div style={styles.inputGroup}>
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="ENTER ROOM CODE"
            maxLength={5}
            style={{ ...styles.input, textAlign: 'center', letterSpacing: '0.3em' }}
          />
        </div>

        <button
          onClick={handleJoinRoom}
          disabled={!playerName.trim() || !joinCode.trim() || !isConnected}
          style={styles.secondaryButton}
        >
          JOIN ROOM
        </button>
      </div>

      {/* Footer info */}
      <p style={styles.footer}>
        2-6 Players • 20-40 min • Bluffing & Strategy
      </p>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2rem',
    position: 'relative',
  },
  border: {
    position: 'absolute',
    inset: '20px',
    border: '1px solid rgba(201, 162, 39, 0.3)',
    pointerEvents: 'none',
  },
  borderGlow: {
    position: 'absolute',
    top: '-5px',
    left: '50%',
    transform: 'translateX(-50%)',
    width: '200px',
    height: '10px',
    background: 'linear-gradient(90deg, transparent, rgba(201, 162, 39, 0.5), transparent)',
  },
  title: {
    fontSize: 'clamp(2rem, 5vw, 3.5rem)',
    fontWeight: 700,
    color: '#c9a227',
    textShadow: '0 0 40px rgba(201, 162, 39, 0.4), 0 4px 8px rgba(0,0,0,0.8)',
    letterSpacing: '0.2em',
    marginBottom: '0.5rem',
    textAlign: 'center',
  },
  subtitle: {
    color: 'rgba(244, 231, 193, 0.6)',
    fontSize: '0.85rem',
    letterSpacing: '0.4em',
    marginBottom: '3rem',
  },
  card: {
    background: 'linear-gradient(145deg, rgba(26, 26, 46, 0.9), rgba(10, 10, 15, 0.95))',
    border: '1px solid rgba(201, 162, 39, 0.2)',
    borderRadius: '4px',
    padding: '2.5rem',
    width: '100%',
    maxWidth: '400px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)',
  },
  inputGroup: {
    marginBottom: '1rem',
  },
  label: {
    display: 'block',
    fontSize: '0.65rem',
    letterSpacing: '0.2em',
    color: 'rgba(244, 231, 193, 0.4)',
    marginBottom: '0.5rem',
  },
  input: {
    width: '100%',
    padding: '1rem',
    background: 'rgba(0, 0, 0, 0.4)',
    border: '1px solid rgba(201, 162, 39, 0.2)',
    borderRadius: '2px',
    color: '#f4e7c1',
    fontSize: '1rem',
    fontFamily: '"Cinzel", serif',
    boxSizing: 'border-box',
  },
  primaryButton: {
    width: '100%',
    padding: '1rem 2rem',
    background: 'linear-gradient(180deg, #c9a227 0%, #8b7019 100%)',
    border: 'none',
    borderRadius: '2px',
    color: '#0a0a0f',
    fontSize: '1rem',
    fontWeight: 600,
    letterSpacing: '0.15em',
    cursor: 'pointer',
    marginBottom: '1rem',
    boxShadow: '0 4px 20px rgba(201, 162, 39, 0.3)',
  },
  divider: {
    display: 'flex',
    alignItems: 'center',
    margin: '1.5rem 0',
    color: 'rgba(244, 231, 193, 0.3)',
    fontSize: '0.75rem',
    letterSpacing: '0.2em',
  },
  dividerLine: {
    flex: 1,
    height: '1px',
    background: 'rgba(201, 162, 39, 0.2)',
  },
  dividerText: {
    padding: '0 1rem',
  },
  secondaryButton: {
    width: '100%',
    padding: '1rem 2rem',
    background: 'transparent',
    border: '1px solid rgba(201, 162, 39, 0.4)',
    borderRadius: '2px',
    color: '#c9a227',
    fontSize: '1rem',
    fontWeight: 600,
    letterSpacing: '0.15em',
    cursor: 'pointer',
  },
  footer: {
    marginTop: '2rem',
    color: 'rgba(244, 231, 193, 0.3)',
    fontSize: '0.8rem',
    letterSpacing: '0.1em',
  },
};
