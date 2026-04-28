import { useGameStore } from '../store/gameStore';
import { CharacterType } from '../types';

export function ChallengeModal() {
  const { gameState, playerId, challenge, block, allow, acceptBlock, blockWithDestinyCard } = useGameStore();

  if (!gameState || !gameState.currentAction) return null;

  const action = gameState.currentAction;
  const actorPlayer = gameState.players.find(p => p.id === action.playerId);
  const isTarget = action.targetPlayerId === playerId;
  const isActor = action.playerId === playerId;
  const isBlockWindow = gameState.phase === 'block-window';

  // In block-window only the action player sees the modal (challenge block or accept)
  if (isBlockWindow) {
    if (!isActor) return null;
    const blockerPlayer = gameState.players.find(p => p.id === gameState.currentBlock?.blockerId);
    const claimedChar = gameState.currentBlock?.blockerClaimedCharacter;
    return (
      <div style={styles.overlay}>
        <div style={styles.modal}>
          <div style={styles.actionSummary}>
            <span style={styles.targetName}>{blockerPlayer?.name}</span>
            <span style={styles.actionArrow}> claimed </span>
            <span style={styles.actionName}>{claimedChar}</span>
            <span style={styles.actionArrow}> to block your action</span>
          </div>
          <div style={styles.sectionLabel}>YOUR RESPONSE</div>
          <div style={styles.responseOptions}>
            <button onClick={() => challenge(gameState.currentBlock!.blockerId)} style={styles.challengeButton}>
              <div style={styles.buttonIcon}>⚔️</div>
              <div style={styles.buttonContent}>
                <div style={styles.buttonTitle}>CHALLENGE</div>
                <div style={styles.buttonDesc}>Call the bluff – if they don&apos;t have {claimedChar}, they lose a card</div>
              </div>
            </button>
            <button onClick={acceptBlock} style={styles.allowButton}>
              <div style={styles.buttonContent}>
                <div style={styles.buttonTitle}>ACCEPT BLOCK</div>
                <div style={styles.buttonDesc}>Let the block stand, action cancelled</div>
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // In challenge-window, only non-actor sees the modal
  if (isActor) return null;

  // Determine what character can block this action
  const getBlockingCharacter = (): CharacterType | null => {
    if (action.type === 'tactical' && action.action === 'KingdomAttack') {
      return 'Saint';
    }
    if (action.type === 'character') {
      const blockMap: Record<string, CharacterType> = {
        'Assassin': 'Prophet',
        'Prophet': 'General',
        'General': 'Saint',  // General launches Kingdom Attack, Saint blocks
        'Informant': 'Informant',
        'Puppeteer': 'Puppeteer',
      };
      return blockMap[action.action] || null;
    }
    return null;
  };

  const blockingCharacter = getBlockingCharacter();
  const canBlock = isTarget && blockingCharacter !== null;
  const canChallenge = action.type === 'character';

  const handleChallenge = () => {
    challenge(action.playerId);
  };

  const handleBlock = () => {
    if (blockingCharacter) {
      block(blockingCharacter);
    }
  };

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        {/* Action summary */}
        <div style={styles.actionSummary}>
          <span style={styles.actorName}>{actorPlayer?.name}</span>
          <span style={styles.actionArrow}> → </span>
          <span style={styles.actionName}>{action.action}</span>
          {action.targetPlayerId && (
            <>
              <span style={styles.actionArrow}> → </span>
              <span style={styles.targetName}>
                {action.targetPlayerId === playerId
                  ? 'You'
                  : gameState.players.find(p => p.id === action.targetPlayerId)?.name}
              </span>
            </>
          )}
        </div>

        {/* Response options */}
        <div style={styles.sectionLabel}>YOUR RESPONSE</div>
        <div style={styles.responseOptions}>
          {/* Challenge Button */}
          {canChallenge && (
            <button onClick={handleChallenge} style={styles.challengeButton}>
              <div style={styles.buttonIcon}>⚔️</div>
              <div style={styles.buttonContent}>
                <div style={styles.buttonTitle}>CHALLENGE</div>
                <div style={styles.buttonDesc}>Call the bluff</div>
              </div>
              <div style={styles.buttonRisk}>
                <span style={styles.riskLabel}>If wrong:</span>
                <span style={styles.riskValue}>You lose 1 card</span>
              </div>
            </button>
          )}

          {/* Block with Saint (character) */}
          {canBlock && blockingCharacter && (
            <button onClick={handleBlock} style={styles.blockButton}>
              <div style={styles.buttonIcon}>🛡️</div>
              <div style={styles.buttonContent}>
                <div style={styles.buttonTitle}>BLOCK</div>
                <div style={styles.buttonDesc}>Claim {blockingCharacter}</div>
              </div>
              <div style={styles.buttonRisk}>
                <span style={styles.riskLabel}>Can be challenged</span>
              </div>
            </button>
          )}

          {/* Block with Holy Shield (destiny card) - only for Kingdom Attack */}
          {isTarget && action.type === 'tactical' && action.action === 'KingdomAttack' && (
            <>
              {(gameState.yourDestinyCards ?? [])
                .filter((dc) => dc.type === 'HolyShield')
                .map((dc) => (
                  <button
                    key={dc.id}
                    onClick={() => blockWithDestinyCard(dc.id)}
                    style={{ ...styles.blockButton, borderColor: 'rgba(100,200,255,0.5)' }}
                  >
                    <div style={styles.buttonIcon}>🛡️</div>
                    <div style={styles.buttonContent}>
                      <div style={styles.buttonTitle}>BLOCK WITH HOLY SHIELD</div>
                      <div style={styles.buttonDesc}>Play Holy Shield (destiny card) – not challenged</div>
                    </div>
                  </button>
                ))}
            </>
          )}

          {/* Allow Button */}
          <button onClick={allow} style={styles.allowButton}>
            <div style={styles.buttonContent}>
              <div style={styles.buttonTitle}>ALLOW</div>
              <div style={styles.buttonDesc}>Let it happen</div>
            </div>
          </button>
        </div>

        {/* Other players status */}
        <div style={styles.otherPlayersSection}>
          <div style={styles.sectionLabel}>OTHER PLAYERS</div>
          <div style={styles.playerStatusList}>
            {gameState.players
              .filter(p => p.id !== playerId && p.id !== action.playerId && p.isAlive)
              .map((player) => (
                <div key={player.id} style={styles.playerStatus}>
                  <div style={styles.miniAvatar}>{player.name.charAt(0)}</div>
                  <span>{player.name}</span>
                  <span style={styles.statusText}>
                    {gameState.playerResponses[player.id]
                      ? gameState.playerResponses[player.id] === 'allow'
                        ? 'allowed ✓'
                        : gameState.playerResponses[player.id]
                      : 'deciding...'}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0, 0, 0, 0.85)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  modal: {
    background: 'linear-gradient(145deg, rgba(20, 20, 35, 0.98), rgba(10, 10, 20, 0.99))',
    border: '1px solid rgba(201, 162, 39, 0.3)',
    borderRadius: '12px',
    padding: '2rem',
    maxWidth: '480px',
    width: '90%',
    boxShadow: '0 25px 80px rgba(0, 0, 0, 0.8)',
  },
  actionSummary: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    marginBottom: '1.5rem',
    flexWrap: 'wrap',
  },
  actorName: {
    fontSize: '1rem',
    fontWeight: 600,
    color: '#c9a227',
  },
  actionArrow: {
    color: 'rgba(244, 231, 193, 0.3)',
  },
  actionName: {
    fontSize: '1rem',
    fontWeight: 600,
    color: '#8b0000',
  },
  targetName: {
    fontSize: '1rem',
    fontWeight: 600,
    color: '#f4e7c1',
  },
  sectionLabel: {
    fontSize: '0.6rem',
    letterSpacing: '0.2em',
    color: 'rgba(244, 231, 193, 0.4)',
    marginBottom: '0.75rem',
  },
  responseOptions: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    marginBottom: '1.5rem',
  },
  challengeButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    padding: '1rem',
    background: 'linear-gradient(145deg, rgba(220, 38, 38, 0.2), rgba(220, 38, 38, 0.1))',
    border: '1px solid rgba(220, 38, 38, 0.4)',
    borderRadius: '8px',
    cursor: 'pointer',
    fontFamily: '"Cinzel", serif',
    textAlign: 'left',
  },
  blockButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    padding: '1rem',
    background: 'linear-gradient(145deg, rgba(126, 184, 218, 0.2), rgba(126, 184, 218, 0.1))',
    border: '1px solid rgba(126, 184, 218, 0.4)',
    borderRadius: '8px',
    cursor: 'pointer',
    fontFamily: '"Cinzel", serif',
    textAlign: 'left',
  },
  allowButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '1rem',
    padding: '0.75rem',
    background: 'transparent',
    border: '1px solid rgba(201, 162, 39, 0.2)',
    borderRadius: '8px',
    cursor: 'pointer',
    fontFamily: '"Cinzel", serif',
  },
  buttonIcon: {
    fontSize: '1.5rem',
  },
  buttonContent: {
    flex: 1,
  },
  buttonTitle: {
    fontSize: '0.9rem',
    fontWeight: 600,
    color: '#f4e7c1',
  },
  buttonDesc: {
    fontSize: '0.7rem',
    color: 'rgba(244, 231, 193, 0.5)',
  },
  buttonRisk: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    fontSize: '0.6rem',
  },
  riskLabel: {
    color: 'rgba(244, 231, 193, 0.4)',
  },
  riskValue: {
    color: '#ef4444',
  },
  otherPlayersSection: {
    borderTop: '1px solid rgba(201, 162, 39, 0.1)',
    paddingTop: '1rem',
  },
  playerStatusList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  playerStatus: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    fontSize: '0.8rem',
  },
  miniAvatar: {
    width: '24px',
    height: '24px',
    borderRadius: '50%',
    background: 'linear-gradient(145deg, #2a2a4a, #1a1a2e)',
    border: '1px solid rgba(201, 162, 39, 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.65rem',
    color: '#c9a227',
  },
  statusText: {
    marginLeft: 'auto',
    color: 'rgba(244, 231, 193, 0.4)',
  },
};
