import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { ClientPlayer, CharacterCard, CHARACTERS } from '../types';
import { DESTINY_CARDS, type DestinyCardType } from '../destinyCards';

interface Props {
  player: ClientPlayer;
  cards: CharacterCard[];
  destinyCards: { id: string; type: string }[];
  isSwapReturnTurn?: boolean;
}

const NEEDS_ONE_TARGET: string[] = ['one_player', 'one_kingdom'];

export function YourKingdom({ player, cards, destinyCards, isSwapReturnTurn }: Props) {
  const { returnSwapCards, performAction, gameState, playerId, selectedTarget } = useGameStore();
  const [swapSelected, setSwapSelected] = useState<Set<string>>(new Set());
  const canPlayDestiny =
    gameState?.phase === 'action' &&
    gameState?.currentPlayerId === playerId;
  return (
    <div style={styles.container}>
      <h3 style={styles.sectionTitle}>YOUR KINGDOM</h3>

      <div style={styles.card}>
        {/* Header with coins */}
        <div style={styles.header}>
          <span style={styles.playerName}>You</span>
          <div style={styles.coinsBadge}>
            <span style={styles.coinIcon}>🪙</span>
            <span style={styles.coinValue}>{player.coins}</span>
          </div>
        </div>

        {/* Morale */}
        <div style={styles.statSection}>
          <div style={styles.statHeader}>
            <span style={styles.statLabel}>MORALE</span>
            <span style={styles.statValue}>{player.morale}/4</span>
          </div>
          <div style={styles.statBars}>
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                style={{
                  ...styles.statBar,
                  background: i <= player.morale
                    ? 'linear-gradient(180deg, #c9a227, #8b7019)'
                    : 'rgba(201, 162, 39, 0.1)',
                  boxShadow: i <= player.morale
                    ? '0 0 10px rgba(201, 162, 39, 0.3)'
                    : 'none',
                }}
              />
            ))}
          </div>
        </div>

        {/* Defense */}
        <div style={styles.statSection}>
          <div style={styles.statHeader}>
            <span style={styles.statLabel}>DEFENSE</span>
            <span style={{ ...styles.statValue, color: '#4a7c59' }}>{player.defense}/4</span>
          </div>
          <div style={styles.statBars}>
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                style={{
                  ...styles.statBar,
                  background: i <= player.defense
                    ? 'linear-gradient(180deg, #4a7c59, #2d5a3d)'
                    : 'rgba(74, 124, 89, 0.1)',
                  boxShadow: i <= player.defense
                    ? '0 0 10px rgba(74, 124, 89, 0.2)'
                    : 'none',
                }}
              />
            ))}
          </div>
        </div>

        {/* Your character cards */}
        <div style={styles.cardsSection}>
          <span style={styles.cardsLabel}>
            {isSwapReturnTurn ? 'SELECT 2 CARDS TO RETURN TO DECK' : 'YOUR CHARACTERS'}
          </span>
          <div style={styles.cardsGrid}>
            {cards.map((card) => {
              const charInfo = CHARACTERS[card.type];
              const selected = isSwapReturnTurn && swapSelected.has(card.id);
              const toggleSwap = () => {
                if (!isSwapReturnTurn) return;
                const next = new Set(swapSelected);
                if (next.has(card.id)) next.delete(card.id);
                else if (next.size < 2) next.add(card.id);
                setSwapSelected(next);
              };
              return (
                <div
                  key={card.id}
                  onClick={toggleSwap}
                  role={isSwapReturnTurn ? 'button' : undefined}
                  style={{
                    ...styles.characterCard,
                    background: card.isRevealed
                      ? 'rgba(0, 0, 0, 0.3)'
                      : `linear-gradient(145deg, ${charInfo.color}25, ${charInfo.color}10)`,
                    borderColor: selected ? '#c9a227' : (card.isRevealed ? 'rgba(100, 100, 100, 0.3)' : `${charInfo.color}50`),
                    opacity: card.isRevealed ? 0.5 : 1,
                    cursor: isSwapReturnTurn ? 'pointer' : undefined,
                    boxShadow: selected ? '0 0 12px rgba(201, 162, 39, 0.6)' : undefined,
                  }}
                >
                  {isSwapReturnTurn && (
                    <span style={styles.swapCheck}>{selected ? '✓' : ''}</span>
                  )}
                  <span style={styles.cardIcon}>{charInfo.icon}</span>
                  <span
                    style={{
                      ...styles.cardName,
                      color: card.isRevealed ? 'rgba(244, 231, 193, 0.4)' : charInfo.color,
                      textDecoration: card.isRevealed ? 'line-through' : 'none',
                    }}
                  >
                    {card.type}
                  </span>
                  <span style={styles.cardAbility}>{charInfo.ability}</span>
                </div>
              );
            })}
            {/* Hidden card placeholder if you have 3 cards but can only see 2 */}
            {!isSwapReturnTurn && player.characterCount > cards.length && (
              <div style={styles.hiddenCard}>
                <span style={styles.hiddenIcon}>?</span>
                <span style={styles.hiddenText}>Hidden</span>
              </div>
            )}
          </div>
          {isSwapReturnTurn && swapSelected.size === 2 && (
            <button
              type="button"
              style={styles.returnSwapButton}
              onClick={() => {
                const ids = Array.from(swapSelected) as [string, string];
                returnSwapCards(ids);
                setSwapSelected(new Set());
              }}
            >
              Return these 2 cards
            </button>
          )}
        </div>

        {/* Your destiny cards */}
        {destinyCards.length > 0 && (
          <div style={styles.cardsSection}>
            <span style={styles.cardsLabel}>YOUR DESTINY CARDS ({destinyCards.length})</span>
            <div style={styles.destinyGrid}>
              {destinyCards.map((dc) => {
                const info = DESTINY_CARDS[dc.type as DestinyCardType];
                const playable = canPlayDestiny;
                const needsTarget = info && NEEDS_ONE_TARGET.includes(info.targetType);
                const hasTarget = !!selectedTarget && selectedTarget !== playerId;
                const canPlay = playable && (!needsTarget || hasTarget);
                const handlePlay = () => {
                  if (!playable) return;
                  if (needsTarget && !hasTarget) {
                    alert('Select a target player first (click on another player).');
                    return;
                  }
                  performAction({
                    type: 'tactical',
                    action: 'DestinyCard',
                    playerId: playerId!,
                    destinyCardId: dc.id,
                    targetPlayerId: needsTarget ? selectedTarget ?? undefined : undefined,
                  });
                };
                return (
                  <div
                    key={dc.id}
                    role={playable ? 'button' : undefined}
                    onClick={playable ? handlePlay : undefined}
                    style={{
                      ...styles.destinyCard,
                      borderColor: info?.color ? `${info.color}50` : 'rgba(201, 162, 39, 0.3)',
                      background: info?.color ? `linear-gradient(145deg, ${info.color}25, ${info.color}08)` : 'rgba(40, 40, 60, 0.6)',
                      cursor: playable ? 'pointer' : undefined,
                      opacity: canPlay || playable ? 1 : 0.9,
                      boxShadow: needsTarget && !hasTarget ? '0 0 0 2px rgba(201, 162, 39, 0.5)' : undefined,
                    }}
                  >
                    {playable && (
                      <span style={styles.playHint}>
                        {needsTarget && !hasTarget ? 'Select target' : 'Play'}
                      </span>
                    )}
                    <span style={styles.destinyIcon}>{info?.icon ?? '?'}</span>
                    <span style={styles.destinyName}>{info?.name ?? dc.type}</span>
                    <span style={styles.destinyDesc}>{info?.description ?? ''}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {},
  sectionTitle: {
    fontSize: '0.65rem',
    letterSpacing: '0.2em',
    color: 'rgba(244, 231, 193, 0.4)',
    marginBottom: '0.75rem',
  },
  card: {
    background: 'linear-gradient(145deg, rgba(40, 40, 60, 0.9), rgba(20, 20, 35, 0.95))',
    border: '1px solid rgba(201, 162, 39, 0.3)',
    borderRadius: '4px',
    padding: '1.25rem',
    boxShadow: '0 0 30px rgba(201, 162, 39, 0.1)',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1rem',
  },
  playerName: {
    fontWeight: 600,
    fontSize: '1.1rem',
    color: '#c9a227',
  },
  coinsBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.35rem 0.75rem',
    background: 'rgba(201, 162, 39, 0.15)',
    borderRadius: '4px',
  },
  coinIcon: {
    fontSize: '1rem',
  },
  coinValue: {
    fontSize: '1.2rem',
    fontWeight: 700,
    color: '#c9a227',
  },
  statSection: {
    marginBottom: '1rem',
  },
  statHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '0.5rem',
  },
  statLabel: {
    fontSize: '0.65rem',
    color: 'rgba(244, 231, 193, 0.5)',
    letterSpacing: '0.1em',
  },
  statValue: {
    fontSize: '0.7rem',
    color: '#c9a227',
  },
  statBars: {
    display: 'flex',
    gap: '4px',
  },
  statBar: {
    flex: 1,
    height: '20px',
    borderRadius: '3px',
    border: '1px solid rgba(201, 162, 39, 0.2)',
    transition: 'all 0.3s ease',
  },
  cardsSection: {
    marginTop: '1.25rem',
  },
  cardsLabel: {
    display: 'block',
    fontSize: '0.65rem',
    color: 'rgba(244, 231, 193, 0.5)',
    letterSpacing: '0.1em',
    marginBottom: '0.75rem',
  },
  cardsGrid: {
    display: 'flex',
    gap: '0.5rem',
  },
  characterCard: {
    position: 'relative',
    flex: 1,
    minHeight: '80px',
    padding: '0.75rem 0.5rem',
    border: '1px solid',
    borderRadius: '4px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.25rem',
    transition: 'all 0.2s ease',
  },
  cardIcon: {
    fontSize: '1.25rem',
  },
  cardName: {
    fontSize: '0.7rem',
    fontWeight: 600,
  },
  cardAbility: {
    fontSize: '0.55rem',
    color: 'rgba(244, 231, 193, 0.4)',
    textAlign: 'center',
  },
  hiddenCard: {
    flex: 1,
    minHeight: '80px',
    padding: '0.75rem 0.5rem',
    background: 'linear-gradient(145deg, #2a2a4a, #1a1a2e)',
    border: '1px solid rgba(201, 162, 39, 0.2)',
    borderRadius: '4px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.25rem',
  },
  hiddenIcon: {
    fontSize: '1.5rem',
    color: 'rgba(201, 162, 39, 0.3)',
  },
  hiddenText: {
    fontSize: '0.6rem',
    color: 'rgba(244, 231, 193, 0.3)',
  },
  destinyGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem',
  },
  destinyCard: {
    position: 'relative' as const,
    minWidth: '100px',
    padding: '0.5rem 0.5rem',
    border: '1px solid',
    borderRadius: '4px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.2rem',
  },
  playHint: {
    position: 'absolute' as const,
    top: '2px',
    right: '4px',
    fontSize: '0.5rem',
    color: '#c9a227',
  },
  destinyIcon: {
    fontSize: '1.1rem',
  },
  destinyName: {
    fontSize: '0.6rem',
    fontWeight: 600,
    color: '#f4e7c1',
  },
  destinyDesc: {
    fontSize: '0.5rem',
    color: 'rgba(244, 231, 193, 0.5)',
    textAlign: 'center',
    lineHeight: 1.2,
  },
  swapCheck: {
    position: 'absolute',
    top: '4px',
    right: '4px',
    fontSize: '0.8rem',
    color: '#c9a227',
  },
  returnSwapButton: {
    marginTop: '0.75rem',
    padding: '0.5rem 1rem',
    background: 'linear-gradient(145deg, #c9a227, #8b7019)',
    border: '1px solid rgba(201, 162, 39, 0.5)',
    borderRadius: '4px',
    color: '#1a1a2e',
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: '"Cinzel", serif',
  },
};
