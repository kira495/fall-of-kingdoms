import { describe, it, expect } from 'vitest';
import { makeState } from '../helpers/makeState.js';
import { act, allow, getPlayer } from '../helpers/runner.js';
import { startNextTurn } from '../../src/game/gameLogic.js';

describe('rules: elimination & win conditions', () => {
  it('Player is eliminated when defense reaches 0', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['General', 'General', 'General'], coins: 4 },
        { id: 'b', cards: ['Saint', 'Prophet', 'Assassin'], defense: 1 },
      ],
      current: 'a',
    });
    const declared = act(s, {
      type: 'tactical',
      action: 'KingdomAttack',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    const after = allow(declared);
    expect(getPlayer(after, 'b')!.defense).toBe(0);
    expect(getPlayer(after, 'b')!.isAlive).toBe(false);
  });

  it('Player is eliminated when all character cards are revealed', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Saint', 'Saint'], coins: 5, morale: 2 },
        {
          id: 'b',
          cards: ['Prophet', 'Prophet', 'Prophet'],
          revealed: [true, true, false],
        },
      ],
      current: 'a',
    });
    const after = act(s, {
      type: 'tactical',
      action: 'Accuse',
      playerId: 'a',
      targetPlayerId: 'b',
      claimedCharacter: 'Prophet',
    });
    expect(getPlayer(after, 'b')!.isAlive).toBe(false);
  });

  it('Game reaches game-over when only one player remains alive', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['General', 'General', 'General'], coins: 4 },
        { id: 'b', cards: ['Saint', 'Prophet', 'Assassin'], defense: 1 },
      ],
      current: 'a',
    });
    const declared = act(s, {
      type: 'tactical',
      action: 'KingdomAttack',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    // After resolution we go to turn-end; advance with startNextTurn to detect game-over.
    const after = allow(declared);
    const final = startNextTurn(after);
    expect(final.phase).toBe('game-over');
  });
});
