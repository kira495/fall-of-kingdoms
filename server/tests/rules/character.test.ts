import { describe, it, expect } from 'vitest';
import { makeState } from '../helpers/makeState.js';
import { act, allow, getPlayer } from '../helpers/runner.js';

describe('rules: character abilities (resolved without challenge or block)', () => {
  it('Saint gives +1 morale to actor and costs 2 coins', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Saint', 'Saint'], coins: 2, morale: 2 },
        { id: 'b', cards: ['General', 'General', 'General'] },
      ],
      current: 'a',
    });
    const declared = act(s, { type: 'character', action: 'Saint', playerId: 'a' });
    const resolved = allow(declared);
    expect(getPlayer(resolved, 'a')!.morale).toBe(3);
    expect(getPlayer(resolved, 'a')!.coins).toBe(0);
  });

  it('Saint claim is rejected when actor’s morale is already at maximum (4)', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Saint', 'Saint'], coins: 2, morale: 4 },
        { id: 'b', cards: ['General', 'General', 'General'] },
      ],
      current: 'a',
    });
    expect(() => act(s, { type: 'character', action: 'Saint', playerId: 'a' })).toThrow();
  });

  it('Prophet gives +1 coin and is free', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Prophet', 'Prophet', 'Prophet'], coins: 0 },
        { id: 'b', cards: ['Saint', 'Saint', 'Saint'] },
      ],
      current: 'a',
    });
    const declared = act(s, { type: 'character', action: 'Prophet', playerId: 'a', targetPlayerId: 'b' });
    const resolved = allow(declared);
    expect(getPlayer(resolved, 'a')!.coins).toBe(1);
  });

  it('Assassin eliminates a target card and reduces target morale by 1, costs 3 coins', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Assassin', 'Assassin', 'Assassin'], coins: 3 },
        { id: 'b', cards: ['Saint', 'Prophet', 'General'], morale: 3 },
      ],
      current: 'a',
    });
    const declared = act(s, {
      type: 'character',
      action: 'Assassin',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    const resolved = allow(declared);
    const bob = getPlayer(resolved, 'b')!;
    expect(bob.characters.filter((c) => c.isRevealed).length).toBe(1);
    expect(bob.morale).toBe(2);
    expect(getPlayer(resolved, 'a')!.coins).toBe(0);
  });

  it('General reduces target defense by 1 and gives actor +1 morale, costs 2 coins', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['General', 'General', 'General'], coins: 2, morale: 2 },
        { id: 'b', cards: ['Saint', 'Saint', 'Saint'], defense: 3 },
      ],
      current: 'a',
    });
    const declared = act(s, {
      type: 'character',
      action: 'General',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    const resolved = allow(declared);
    expect(getPlayer(resolved, 'b')!.defense).toBe(2);
    expect(getPlayer(resolved, 'a')!.morale).toBe(3);
    expect(getPlayer(resolved, 'a')!.coins).toBe(0);
  });

  it('Informant steals 1 morale from target (target morale > 1)', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Informant', 'Informant', 'Informant'], coins: 0, morale: 2 },
        { id: 'b', cards: ['Saint', 'Saint', 'Saint'], morale: 3 },
      ],
      current: 'a',
    });
    const declared = act(s, {
      type: 'character',
      action: 'Informant',
      playerId: 'a',
      targetPlayerId: 'b',
    });
    const resolved = allow(declared);
    expect(getPlayer(resolved, 'a')!.morale).toBe(3);
    expect(getPlayer(resolved, 'b')!.morale).toBe(2);
  });

  it('Informant action is rejected when target morale is 1 (cannot steal below floor)', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Informant', 'Informant', 'Informant'], coins: 0, morale: 2 },
        { id: 'b', cards: ['Saint', 'Saint', 'Saint'], morale: 1 },
      ],
      current: 'a',
    });
    expect(() =>
      act(s, { type: 'character', action: 'Informant', playerId: 'a', targetPlayerId: 'b' })
    ).toThrow();
  });
});
