import { useEffect } from 'react';
import { useGameStore } from './store/gameStore';
import { Home } from './components/Home';
import { Lobby } from './components/Lobby';
import { Game } from './components/Game';
import './styles/global.css';

function App() {
  const { view, connect, isConnected, error, clearError } = useGameStore();

  useEffect(() => {
    connect();
  }, [connect]);

  return (
    <div className="app">
      {/* Connection status */}
      {!isConnected && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          padding: '0.5rem',
          background: 'rgba(239, 68, 68, 0.9)',
          color: 'white',
          textAlign: 'center',
          fontSize: '0.8rem',
          zIndex: 1000,
        }}>
          Connecting to server...
        </div>
      )}

      {/* Error toast */}
      {error && (
        <div 
          onClick={clearError}
          style={{
            position: 'fixed',
            top: '1rem',
            right: '1rem',
            padding: '1rem 1.5rem',
            background: 'rgba(239, 68, 68, 0.95)',
            color: 'white',
            borderRadius: '8px',
            cursor: 'pointer',
            zIndex: 1000,
            animation: 'slideUp 0.3s ease',
          }}
        >
          {error}
        </div>
      )}

      {/* Main views */}
      {view === 'home' && <Home />}
      {view === 'lobby' && <Lobby />}
      {view === 'game' && <Game />}
    </div>
  );
}

export default App;
