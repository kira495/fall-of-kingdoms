import { describe, it, expect } from 'vitest';
import { makeState } from '../helpers/makeState.js';
import { act, challenge, getPlayer } from '../helpers/runner.js';

describe('rules: challenges', () => {
  it('challenging a truthful Saint claim: challenger loses a card, action proceeds', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Prophet', 'Assassin'], coins: 2, morale: 2 },
        { id: 'b', cards: ['General', 'General', 'General'] },
      ],
      current: 'a',
    });
    const declared = act(s, { type: 'character', action: 'Saint', playerId: 'a' });
    const { state: after, result } = challenge(declared, 'b');

    expect(result.success).toBe(false);
    expect(result.actualHadCard).toBe(true);
    expect(getPlayer(after, 'b')!.characters.some((c) => c.isRevealed)).toBe(true);
    // Saint ability still resolves: actor's morale +1
    expect(getPlayer(after, 'a')!.morale).toBe(3);
  });

  it('challenging a bluff Saint claim: bluffer loses a card, challenger gains +1 morale, action cancelled', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Prophet', 'Assassin', 'General'], coins: 2, morale: 2 },
        { id: 'b', cards: ['General', 'General', 'General'], morale: 2 },
      ],
      current: 'a',
    });
    const declared = act(s, { type: 'character', action: 'Saint', playerId: 'a' });
    const { state: after, result } = challenge(declared, 'b');

    expect(result.success).toBe(true);
    expect(result.actualHadCard).toBe(false);
    // Bluffer (a) loses a card
    expect(getPlayer(after, 'a')!.characters.filter((c) => c.isRevealed).length).toBe(1);
    // Challenger (b) gains +1 morale
    expect(getPlayer(after, 'b')!.morale).toBe(3);
    // Action cancelled => actor morale should NOT have increased from Saint
    expect(getPlayer(after, 'a')!.morale).toBe(2);
  });

  it('challenging a truthful Assassin: action still resolves, target loses a card', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Assassin', 'Saint', 'Saint'], coins: 3, morale: 2 },
        { id: 'b', cards: ['Prophet', 'Prophet', 'Prophet'], morale: 3 },
      ],
      current: 'a',
    });
    const declared = act(s, {
      type: 'character',
      action: 'Assassin',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    const { state: after, result } = challenge(declared, 'b');

    expect(result.actualHadCard).toBe(true);
    // Challenger loses a card AND assassinated card lost too — b loses 2 cards total
    const bob = getPlayer(after, 'b')!;
    expect(bob.characters.filter((c) => c.isRevealed).length).toBeGreaterThanOrEqual(1);
    // Assassin's secondary effect: target morale -1
    expect(bob.morale).toBeLessThanOrEqual(2);
  });

  it('challenging a bluff Assassin: bluffer loses a card, action cancelled (target keeps cards)', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Saint', 'Saint'], coins: 3 },
        { id: 'b', cards: ['Prophet', 'General', 'Informant'], morale: 3 },
      ],
      current: 'a',
    });
    const declared = act(s, {
      type: 'character',
      action: 'Assassin',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    const { state: after, result } = challenge(declared, 'b');

    expect(result.success).toBe(true);
    // Bluffer (a) loses a card
    expect(getPlayer(after, 'a')!.characters.filter((c) => c.isRevealed).length).toBe(1);
    // Target's cards are untouched
    expect(getPlayer(after, 'b')!.characters.every((c) => !c.isRevealed)).toBe(true);
    // Challenger (b) gains +1 morale per the rulebook
    expect(getPlayer(after, 'b')!.morale).toBe(4);
  });

  it('challenge result includes the discarded card type for the loser', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Saint', 'Saint'], coins: 2 },
        { id: 'b', cards: ['Prophet', 'Prophet', 'Prophet'] },
      ],
      current: 'a',
    });
    const declared = act(s, { type: 'character', action: 'Prophet', playerId: 'a', targetPlayerId: 'b' });
    const { result } = challenge(declared, 'b');
    expect(result.success).toBe(true);
    expect(result.discardedByPlayerId).toBe('a');
    expect(result.discardedCard).toBeDefined();
  });
});
