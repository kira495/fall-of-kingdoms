import { describe, it, expect } from 'vitest';
import { makeState } from '../helpers/makeState.js';
import { validateAction } from '../../src/game/gameLogic.js';

describe('rules: action validation', () => {
  it('rejects action when not the player’s turn', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Saint', 'Saint'], coins: 5 },
        { id: 'b', cards: ['Prophet', 'Prophet', 'Prophet'], coins: 5 },
      ],
      current: 'a',
    });
    const v = validateAction(s, { type: 'tactical', action: 'Interest', playerId: 'b' });
    expect(v.valid).toBe(false);
  });

  it('rejects action when player cannot afford the cost', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Saint', 'Saint'], coins: 1 },
        { id: 'b', cards: ['Prophet', 'Prophet', 'Prophet'] },
      ],
      current: 'a',
    });
    const v = validateAction(s, {
      type: 'tactical',
      action: 'KingdomAttack',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    expect(v.valid).toBe(false);
  });

  it('rejects character action when not in action phase', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Saint', 'Saint'], coins: 5 },
        { id: 'b', cards: ['Prophet', 'Prophet', 'Prophet'] },
      ],
      current: 'a',
      phase: 'income',
    });
    const v = validateAction(s, { type: 'character', action: 'Saint', playerId: 'a' });
    expect(v.valid).toBe(false);
  });

  it('rejects action targeting an eliminated player', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['General', 'General', 'General'], coins: 4 },
        { id: 'b', cards: ['Saint', 'Saint', 'Saint'], isAlive: false },
      ],
      current: 'a',
    });
    const v = validateAction(s, {
      type: 'tactical',
      action: 'KingdomAttack',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    expect(v.valid).toBe(false);
  });

  it('rejects Kingdom Attack on a target with immuneFromKingdomAttacks', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['General', 'General', 'General'], coins: 4 },
        {
          id: 'b',
          cards: ['Saint', 'Saint', 'Saint'],
          status: { immuneFromKingdomAttacks: true },
        },
      ],
      current: 'a',
    });
    const v = validateAction(s, {
      type: 'tactical',
      action: 'KingdomAttack',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    expect(v.valid).toBe(false);
  });
});
