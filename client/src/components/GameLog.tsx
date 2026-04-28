import { GameLogEntry } from '../types';

interface Props {
  entries: GameLogEntry[];
}

export function GameLog({ entries }: Props) {
  return (
    <div style={styles.container}>
      <h4 style={styles.title}>CHRONICLES</h4>
      <div style={styles.logList}>
        {entries.slice().reverse().map((entry, i) => (
          <div key={i} style={styles.logEntry}>
            <span style={getEntryStyle(entry.type)}>{entry.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function getEntryStyle(type: string): React.CSSProperties {
  const baseStyle: React.CSSProperties = {
    fontSize: '0.7rem',
    lineHeight: 1.6,
  };

  switch (type) {
    case 'challenge':
      return { ...baseStyle, color: '#ef4444' };
    case 'block':
      return { ...baseStyle, color: '#7eb8da' };
    case 'elimination':
      return { ...baseStyle, color: '#8b0000', fontWeight: 600 };
    case 'system':
      return { ...baseStyle, color: '#c9a227' };
    default:
      return { ...baseStyle, color: 'rgba(244, 231, 193, 0.6)' };
  }
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    flex: 1,
    background: 'rgba(15, 15, 25, 0.8)',
    border: '1px solid rgba(201, 162, 39, 0.1)',
    borderRadius: '4px',
    padding: '1rem',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    minHeight: '150px',
  },
  title: {
    fontSize: '0.6rem',
    letterSpacing: '0.15em',
    color: 'rgba(244, 231, 193, 0.3)',
    marginBottom: '0.75rem',
  },
  logList: {
    flex: 1,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  logEntry: {},
};
