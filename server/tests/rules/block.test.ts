import { describe, it, expect } from 'vitest';
import { makeState } from '../helpers/makeState.js';
import { act, block, getPlayer } from '../helpers/runner.js';

describe('rules: blocking', () => {
  it('Saint block of Kingdom Attack (accepted): target keeps full defense', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['General', 'General', 'General'], coins: 4 },
        { id: 'b', cards: ['Saint', 'Prophet', 'Assassin'], defense: 3 },
      ],
      current: 'a',
    });
    const declared = act(s, {
      type: 'tactical',
      action: 'KingdomAttack',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    const after = block(declared, 'b', 'Saint', { accept: true });
    expect(getPlayer(after, 'b')!.defense).toBe(3);
  });

  it('Saint block challenged (truthful): challenger loses card, attack still cancelled', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['General', 'General', 'General'], coins: 4 },
        { id: 'b', cards: ['Saint', 'Prophet', 'Assassin'], defense: 3 },
      ],
      current: 'a',
    });
    const declared = act(s, {
      type: 'tactical',
      action: 'KingdomAttack',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    const after = block(declared, 'b', 'Saint', { accept: false, challengerId: 'a' });
    expect(getPlayer(after, 'b')!.defense).toBe(3);
    expect(getPlayer(after, 'a')!.characters.filter((c) => c.isRevealed).length).toBe(1);
  });

  it('Saint block challenged (bluff): bluffer loses card, attack proceeds', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['General', 'General', 'General'], coins: 4 },
        { id: 'b', cards: ['Prophet', 'Prophet', 'Prophet'], defense: 3 },
      ],
      current: 'a',
    });
    const declared = act(s, {
      type: 'tactical',
      action: 'KingdomAttack',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    const after = block(declared, 'b', 'Saint', { accept: false, challengerId: 'a' });
    expect(getPlayer(after, 'b')!.characters.filter((c) => c.isRevealed).length).toBe(1);
    expect(getPlayer(after, 'b')!.defense).toBe(2);
  });

  it('Prophet blocks Assassin (accepted): target loses no card, no morale change', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Assassin', 'Assassin', 'Assassin'], coins: 3 },
        { id: 'b', cards: ['Prophet', 'Saint', 'General'], morale: 3 },
      ],
      current: 'a',
    });
    const declared = act(s, {
      type: 'character',
      action: 'Assassin',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    const after = block(declared, 'b', 'Prophet', { accept: true });
    expect(getPlayer(after, 'b')!.characters.every((c) => !c.isRevealed)).toBe(true);
    expect(getPlayer(after, 'b')!.morale).toBe(3);
  });
});
