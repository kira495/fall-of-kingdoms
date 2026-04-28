import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { TACTICAL_ACTIONS, CHARACTERS, TacticalActionType, CharacterType } from '../types';

const ALL_CHARACTERS: CharacterType[] = ['Saint', 'Prophet', 'Assassin', 'General', 'Informant', 'Puppeteer'];

export function ActionPanel() {
  const { gameState, playerId, selectedTarget, performAction } = useGameStore();
  const [showAccusePicker, setShowAccusePicker] = useState(false);

  if (!gameState) return null;

  const yourPlayer = gameState.players.find(p => p.id === playerId);
  const isYourTurn = gameState.currentPlayerId === playerId;
  const canAct = isYourTurn && gameState.ui.requiredAction === 'choose-action';

  const handleTacticalAction = (actionType: TacticalActionType) => {
    if (!canAct || !yourPlayer) return;

    // Destiny Card button = draw (pay 5). Playing a card is done by clicking the card in YourKingdom.
    if (actionType === 'DestinyCard') {
      if (yourPlayer.coins < 5) return;
      performAction({
        type: 'tactical',
        action: 'DestinyCard',
        playerId: playerId!,
      });
      return;
    }

    const action = TACTICAL_ACTIONS[actionType];
    const cost = typeof action.cost === 'number' ? action.cost : 0;

    if (yourPlayer.coins < cost) return;

    // Accuse: need target then show character picker
    if (actionType === 'Accuse') {
      if (!selectedTarget) {
        alert('Select a target player first!');
        return;
      }
      setShowAccusePicker(true);
      return;
    }

    // Actions that need a target
    if (actionType === 'KingdomAttack') {
      if (!selectedTarget) {
        alert('Select a target player first!');
        return;
      }
    }

    performAction({
      type: 'tactical',
      action: actionType,
      playerId: playerId!,
      targetPlayerId: selectedTarget || undefined,
    });
  };

  const handleAccuseCharacter = (claimedCharacter: CharacterType) => {
    performAction({
      type: 'tactical',
      action: 'Accuse',
      playerId: playerId!,
      targetPlayerId: selectedTarget || undefined,
      claimedCharacter,
    });
    setShowAccusePicker(false);
  };

  const handleCharacterAction = (character: CharacterType) => {
    if (!canAct || !yourPlayer) return;

    const charInfo = CHARACTERS[character];
    if (yourPlayer.coins < charInfo.cost) return;

    // Saint is self-only (no target). Others need a target.
    const needsTarget = ['Prophet', 'Assassin', 'General', 'Informant', 'Puppeteer'].includes(character);

    if (needsTarget && !selectedTarget) {
      alert('Select a target player first!');
      return;
    }

    performAction({
      type: 'character',
      action: character,
      playerId: playerId!,
      targetPlayerId: character === 'Saint' ? undefined : selectedTarget || undefined,
    });
  };

  return (
    <div style={styles.container}>
      {/* Phase indicator */}
      <div style={styles.phaseIndicator}>
        {['INCOME', 'NEGOTIATE', 'ACTION'].map((phase, i) => {
          const isActive = (i === 0 && gameState.phase === 'income') ||
                          (i === 2 && gameState.phase === 'action');
          return (
            <div key={phase} style={styles.phaseItem}>
              <div
                style={{
                  ...styles.phaseDot,
                  background: isActive ? '#c9a227' : 'rgba(201, 162, 39, 0.2)',
                  boxShadow: isActive ? '0 0 10px rgba(201, 162, 39, 0.5)' : 'none',
                }}
              />
              <span
                style={{
                  ...styles.phaseText,
                  color: isActive ? '#c9a227' : 'rgba(244, 231, 193, 0.3)',
                }}
              >
                {phase}
              </span>
            </div>
          );
        })}
      </div>

      {/* Tactical Actions */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>TACTICAL ACTIONS</h3>
        <div style={styles.actionsGrid}>
          {(Object.entries(TACTICAL_ACTIONS) as [TacticalActionType, typeof TACTICAL_ACTIONS[TacticalActionType]][]).map(
            ([key, action]) => {
              const costNum = key === 'DestinyCard' ? 5 : (typeof action.cost === 'number' ? action.cost : 0);
              const canAfford = yourPlayer ? yourPlayer.coins >= costNum : false;
              const isDisabled = !canAct || !canAfford;

              return (
                <button
                  key={key}
                  onClick={() => handleTacticalAction(key)}
                  disabled={isDisabled}
                  style={{
                    ...styles.actionButton,
                    opacity: isDisabled ? 0.4 : 1,
                    cursor: isDisabled ? 'not-allowed' : 'pointer',
                  }}
                >
                  <div style={styles.actionHeader}>
                    <span style={styles.actionIcon}>{action.icon}</span>
                    <span style={styles.actionCost}>
                      {key === 'DestinyCard' ? '5 🪙 draw' : (action.cost === 0 ? 'FREE' : `${action.cost} 🪙`)}
                    </span>
                  </div>
                  <div style={styles.actionName}>{key}</div>
                  <div style={styles.actionDesc}>{action.description}</div>
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* Character Abilities */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>
          CHARACTER ABILITIES
          <span style={styles.bluffBadge}>CAN BLUFF</span>
        </h3>
        <div style={styles.actionsGrid}>
          {(Object.entries(CHARACTERS) as [CharacterType, typeof CHARACTERS[CharacterType]][]).map(
            ([key, char]) => {
              const canAfford = yourPlayer ? yourPlayer.coins >= char.cost : false;
              const isDisabled = !canAct || !canAfford;

              return (
                <button
                  key={key}
                  onClick={() => handleCharacterAction(key)}
                  disabled={isDisabled}
                  style={{
                    ...styles.characterButton,
                    background: `linear-gradient(145deg, ${char.color}15, ${char.color}08)`,
                    borderColor: `${char.color}40`,
                    opacity: isDisabled ? 0.4 : 1,
                    cursor: isDisabled ? 'not-allowed' : 'pointer',
                  }}
                >
                  <div
                    style={{
                      ...styles.characterAccent,
                      background: char.color,
                    }}
                  />
                  <div style={styles.actionHeader}>
                    <span style={{ color: char.color, fontWeight: 600, fontSize: '0.85rem' }}>
                      {key}
                    </span>
                    <span style={styles.actionCost}>
                      {char.cost === 0 ? 'FREE' : `${char.cost} 🪙`}
                    </span>
                  </div>
                  <div style={styles.characterAbility}>{char.ability}</div>
                  {char.blocks && (
                    <div style={styles.blocksInfo}>
                      🛡 Blocks {char.blocks}
                    </div>
                  )}
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* Selected target indicator */}
      {selectedTarget && (
        <div style={styles.targetIndicator}>
          Target: {gameState.players.find(p => p.id === selectedTarget)?.name}
        </div>
      )}

      {/* Accuse: pick which character to accuse target of having */}
      {showAccusePicker && selectedTarget && (
        <div style={styles.accuseOverlay}>
          <div style={styles.accuseBox}>
            <div style={styles.accuseTitle}>Accuse {gameState.players.find(p => p.id === selectedTarget)?.name} of having:</div>
            <div style={styles.accuseGrid}>
              {ALL_CHARACTERS.map((char) => (
                <button
                  key={char}
                  type="button"
                  style={{ ...styles.accuseCharBtn, borderColor: CHARACTERS[char].color }}
                  onClick={() => handleAccuseCharacter(char)}
                >
                  {CHARACTERS[char].icon} {char}
                </button>
              ))}
            </div>
            <button type="button" style={styles.accuseCancel} onClick={() => setShowAccusePicker(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'relative' as const,
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  phaseIndicator: {
    display: 'flex',
    justifyContent: 'center',
    gap: '2rem',
  },
  phaseItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  phaseDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    transition: 'all 0.3s ease',
  },
  phaseText: {
    fontSize: '0.7rem',
    letterSpacing: '0.15em',
    transition: 'color 0.3s ease',
  },
  section: {},
  sectionTitle: {
    fontSize: '0.65rem',
    letterSpacing: '0.2em',
    color: 'rgba(244, 231, 193, 0.4)',
    marginBottom: '1rem',
    textAlign: 'center',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
  },
  bluffBadge: {
    fontSize: '0.55rem',
    color: '#8b0000',
    background: 'rgba(139, 0, 0, 0.15)',
    padding: '0.15rem 0.5rem',
    borderRadius: '2px',
  },
  actionsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '0.75rem',
  },
  actionButton: {
    padding: '1rem',
    background: 'linear-gradient(145deg, rgba(40, 40, 60, 0.9), rgba(20, 20, 35, 0.95))',
    border: '1px solid rgba(201, 162, 39, 0.3)',
    borderRadius: '4px',
    textAlign: 'left',
    fontFamily: '"Cinzel", serif',
    transition: 'all 0.2s ease',
  },
  characterButton: {
    padding: '1rem',
    border: '1px solid',
    borderRadius: '4px',
    textAlign: 'left',
    fontFamily: '"Cinzel", serif',
    position: 'relative',
    overflow: 'hidden',
    transition: 'all 0.2s ease',
  },
  characterAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '3px',
  },
  actionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '0.5rem',
  },
  actionIcon: {
    fontSize: '1.2rem',
  },
  actionCost: {
    fontSize: '0.65rem',
    color: '#c9a227',
    padding: '0.15rem 0.4rem',
    background: 'rgba(201, 162, 39, 0.1)',
    borderRadius: '2px',
  },
  actionName: {
    color: '#f4e7c1',
    fontSize: '0.85rem',
    fontWeight: 600,
    marginBottom: '0.25rem',
  },
  actionDesc: {
    color: 'rgba(244, 231, 193, 0.5)',
    fontSize: '0.6rem',
    lineHeight: 1.4,
  },
  characterAbility: {
    color: 'rgba(244, 231, 193, 0.6)',
    fontSize: '0.6rem',
    marginBottom: '0.5rem',
  },
  blocksInfo: {
    fontSize: '0.5rem',
    color: 'rgba(244, 231, 193, 0.35)',
  },
  targetIndicator: {
    textAlign: 'center',
    padding: '0.75rem',
    background: 'rgba(201, 162, 39, 0.15)',
    borderRadius: '4px',
    color: '#c9a227',
    fontSize: '0.85rem',
  },
  accuseOverlay: {
    position: 'absolute' as const,
    inset: 0,
    background: 'rgba(0, 0, 0, 0.85)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
    borderRadius: '4px',
  },
  accuseBox: {
    background: 'linear-gradient(145deg, rgba(40, 40, 60, 0.98), rgba(20, 20, 35, 0.99))',
    border: '1px solid rgba(201, 162, 39, 0.4)',
    borderRadius: '8px',
    padding: '1.25rem',
    minWidth: '280px',
  },
  accuseTitle: {
    fontSize: '0.85rem',
    color: '#f4e7c1',
    marginBottom: '1rem',
    textAlign: 'center' as const,
  },
  accuseGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '0.5rem',
    marginBottom: '1rem',
  },
  accuseCharBtn: {
    padding: '0.5rem 0.75rem',
    border: '2px solid',
    borderRadius: '4px',
    background: 'rgba(0, 0, 0, 0.3)',
    color: '#f4e7c1',
    fontSize: '0.75rem',
    cursor: 'pointer',
    fontFamily: '"Cinzel", serif',
  },
  accuseCancel: {
    display: 'block',
    width: '100%',
    padding: '0.5rem',
    background: 'transparent',
    border: '1px solid rgba(201, 162, 39, 0.3)',
    borderRadius: '4px',
    color: 'rgba(244, 231, 193, 0.6)',
    cursor: 'pointer',
    fontSize: '0.75rem',
  },
};
