import { describe, it, expect } from 'vitest';
import { twoPlayer, makeState } from '../helpers/makeState.js';
import { act, allow, getPlayer } from '../helpers/runner.js';
import { startIncome } from '../../src/game/gameLogic.js';

describe('rules: tactical actions', () => {
  it('Interest gives +1 coin', () => {
    const s = twoPlayer(['Saint', 'Prophet', 'Assassin'], ['General', 'Informant', 'Puppeteer'], {
      players: [
        { id: 'a', name: 'Alice', cards: ['Saint', 'Prophet', 'Assassin'], coins: 3 },
        { id: 'b', name: 'Bob', cards: ['General', 'Informant', 'Puppeteer'], coins: 3 },
      ],
      current: 'a',
    });
    const after = act(s, { type: 'tactical', action: 'Interest', playerId: 'a' });
    expect(getPlayer(after, 'a')!.coins).toBe(4);
  });

  it('Build gives +1 defense and costs 5 coins', () => {
    const s = twoPlayer(['Saint', 'Prophet', 'Assassin'], ['General', 'Informant', 'Puppeteer'], {
      players: [
        { id: 'a', name: 'Alice', cards: ['Saint', 'Prophet', 'Assassin'], coins: 5, defense: 2 },
        { id: 'b', name: 'Bob', cards: ['General', 'Informant', 'Puppeteer'] },
      ],
      current: 'a',
    });
    const after = act(s, { type: 'tactical', action: 'Build', playerId: 'a' });
    expect(getPlayer(after, 'a')!.defense).toBe(3);
    expect(getPlayer(after, 'a')!.coins).toBe(0);
  });

  it('Build is rejected when defense is already at maximum (4)', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Prophet', 'Assassin'], coins: 5, defense: 4 },
        { id: 'b', cards: ['General', 'Informant', 'Puppeteer'] },
      ],
      current: 'a',
    });
    expect(() => act(s, { type: 'tactical', action: 'Build', playerId: 'a' })).toThrow();
  });

  it('Build is rejected when actor cannot afford 5 coins', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Prophet', 'Assassin'], coins: 4, defense: 2 },
        { id: 'b', cards: ['General', 'Informant', 'Puppeteer'] },
      ],
      current: 'a',
    });
    expect(() => act(s, { type: 'tactical', action: 'Build', playerId: 'a' })).toThrow();
  });

  it('Kingdom Attack reduces target defense by 1 and costs 4 coins (after Saint block window passes)', () => {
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
    // After declaration, we're in challenge-window for Saint block; b has no Saint, allow it.
    expect(declared.phase).toBe('challenge-window');
    const resolved = allow(declared);
    expect(getPlayer(resolved, 'b')!.defense).toBe(2);
    expect(getPlayer(resolved, 'a')!.coins).toBe(0);
  });

  it('Kingdom Attack requires a target', () => {
    const s = twoPlayer(['Saint', 'Prophet', 'Assassin'], ['General', 'Informant', 'Puppeteer'], {
      players: [
        { id: 'a', cards: ['Saint', 'Prophet', 'Assassin'], coins: 4 },
        { id: 'b', cards: ['General', 'Informant', 'Puppeteer'] },
      ],
      current: 'a',
    });
    expect(() => act(s, { type: 'tactical', action: 'KingdomAttack', playerId: 'a' })).toThrow();
  });

  it('Accuse with correct guess eliminates target card and +1 morale to accuser', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Saint', 'Saint'], coins: 5, morale: 2 },
        { id: 'b', cards: ['General', 'Prophet', 'Assassin'] },
      ],
      current: 'a',
    });
    const after = act(s, {
      type: 'tactical',
      action: 'Accuse',
      playerId: 'a',
      targetPlayerId: 'b',
      claimedCharacter: 'General',
    });
    const bob = getPlayer(after, 'b')!;
    expect(bob.characters.find((c) => c.type === 'General')!.isRevealed).toBe(true);
    expect(getPlayer(after, 'a')!.morale).toBe(3);
    expect(getPlayer(after, 'a')!.coins).toBe(0);
  });

  it('Accuse with wrong guess does not eliminate any card or change morale', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Saint', 'Saint'], coins: 5, morale: 2 },
        { id: 'b', cards: ['General', 'Prophet', 'Assassin'] },
      ],
      current: 'a',
    });
    const after = act(s, {
      type: 'tactical',
      action: 'Accuse',
      playerId: 'a',
      targetPlayerId: 'b',
      claimedCharacter: 'Puppeteer',
    });
    const bob = getPlayer(after, 'b')!;
    expect(bob.characters.every((c) => !c.isRevealed)).toBe(true);
    expect(getPlayer(after, 'a')!.morale).toBe(2);
  });

  it('Income gives coins equal to morale, capped by coin limit', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Prophet', 'Assassin'], coins: 0, morale: 3 },
        { id: 'b', cards: ['General', 'Informant', 'Puppeteer'] },
      ],
      current: 'a',
      phase: 'income',
    });
    const after = startIncome(s);
    expect(getPlayer(after, 'a')!.coins).toBe(3);
    expect(after.phase).toBe('action');
  });

  it('Income does not exceed coin limit (10)', () => {
    const s = makeState({
      players: [
        { id: 'a', cards: ['Saint', 'Prophet', 'Assassin'], coins: 9, morale: 4 },
        { id: 'b', cards: ['General', 'Informant', 'Puppeteer'] },
      ],
      current: 'a',
      phase: 'income',
    });
    const after = startIncome(s);
    expect(getPlayer(after, 'a')!.coins).toBe(10);
  });
});
