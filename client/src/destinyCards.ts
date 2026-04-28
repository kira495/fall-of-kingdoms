// ============================================
// DESTINY CARDS - Client Types
// ============================================

export type DestinyCardType = 
  | 'ProtectionFee'
  | 'Mimicry'
  | 'CursedRelic'
  | 'TheBlessing'
  | 'JudgmentDay'
  | 'MeteorShower'
  | 'TheGreatSpeech'
  | 'TheMadness'
  | 'TheRedMoon'
  | 'TheBetrayal'
  | 'BankFreeze'
  | 'TheInvisibleMan'
  | 'TheGrandJudge'
  | 'CurseOfTheCoins'
  | 'EyeOfTruth'
  | 'GrandAlliance'
  | 'DarkMagicAttack'
  | 'WellOfFortune'
  | 'TheGildedCurse'
  | 'QuakeOfDespair'
  | 'InterestPayday'
  | 'OraclesVision'
  | 'ThePhony'
  | 'TheUndead'
  | 'DoubleInAction'
  | 'Mercenary'
  | 'StormyNights'
  | 'DoomsCall'
  | 'TheGrandThief'
  | 'SongOfTheBrave'
  | 'NightOfCoup'
  | 'EchoOfBetrayal'
  | 'SirensCall'
  | 'FatesBlessing'
  | 'ShadowStrike'
  | 'TheGrandSwap'
  | 'Bloodstone'
  | 'ThePeaceTreaty'
  | 'DoomsGambit'
  | 'VoidsWhisper'
  | 'HolyShield'
  | 'TheBlackMarket'
  | 'TheInsider'
  | 'TaxSeason'
  | 'KarmasWrath'
  | 'BloodOath'
  | 'ChamberOfGreed'
  | 'Architect'
  | 'GodsVerdict'
  | 'TheBlackDeath'
  | 'Hypnosis';

export type DestinyCardTag = 'DEFENSE_ONLY' | 'TAKE_ANOTHER_ACTION' | null;

export type TargetType = 
  | 'none'
  | 'one_player'
  | 'two_players'
  | 'three_consecutive'
  | 'all_others'
  | 'self'
  | 'one_kingdom'
  | 'character_card'
  | 'destiny_card';

export interface DestinyCardInfo {
  type: DestinyCardType;
  name: string;
  description: string;
  tag: DestinyCardTag;
  targetType: TargetType;
  icon: string;
  color: string;
}

// Card colors based on effect type
const CARD_COLORS = {
  attack: '#8b0000',      // Red - aggressive
  defense: '#7eb8da',     // Blue - protective
  coins: '#c9a227',       // Gold - economy
  morale: '#22c55e',      // Green - morale
  swap: '#6b21a8',        // Purple - manipulation
  vision: '#f4e7c1',      // Light - information
  control: '#ef4444',     // Red-orange - control
  utility: '#4a5568',     // Gray - utility
};

export const DESTINY_CARDS: Record<DestinyCardType, DestinyCardInfo> = {
  ProtectionFee: {
    type: 'ProtectionFee',
    name: 'Protection Fee',
    description: 'Take 3 coins from one player without being blocked',
    tag: null,
    targetType: 'one_player',
    icon: '💰',
    color: CARD_COLORS.coins,
  },
  Mimicry: {
    type: 'Mimicry',
    name: 'Mimicry',
    description: 'Copy the effect of any Destiny Card played by another player after your last turn',
    tag: null,
    targetType: 'none',
    icon: '🎭',
    color: CARD_COLORS.utility,
  },
  CursedRelic: {
    type: 'CursedRelic',
    name: 'Cursed Relic',
    description: 'Choose a kingdom. You both gain one Morale',
    tag: null,
    targetType: 'one_kingdom',
    icon: '🏺',
    color: CARD_COLORS.morale,
  },
  TheBlessing: {
    type: 'TheBlessing',
    name: 'The Blessing',
    description: 'Gain two Destiny Cards',
    tag: null,
    targetType: 'none',
    icon: '🙏',
    color: CARD_COLORS.utility,
  },
  JudgmentDay: {
    type: 'JudgmentDay',
    name: 'Judgment Day',
    description: 'Reveal one active Character Card from one player to everyone',
    tag: null,
    targetType: 'one_player',
    icon: '⚖️',
    color: CARD_COLORS.vision,
  },
  MeteorShower: {
    type: 'MeteorShower',
    name: 'Meteor Shower',
    description: 'Eliminate one active Character Card each from any three consecutive players, excluding yourself',
    tag: null,
    targetType: 'three_consecutive',
    icon: '☄️',
    color: CARD_COLORS.attack,
  },
  TheGreatSpeech: {
    type: 'TheGreatSpeech',
    name: 'The Great Speech',
    description: 'Increase your Morale by three',
    tag: null,
    targetType: 'self',
    icon: '📢',
    color: CARD_COLORS.morale,
  },
  TheMadness: {
    type: 'TheMadness',
    name: 'The Madness',
    description: 'Launch one Kingdom Attack each on two different players',
    tag: null,
    targetType: 'two_players',
    icon: '🔥',
    color: CARD_COLORS.attack,
  },
  TheRedMoon: {
    type: 'TheRedMoon',
    name: 'The Red Moon',
    description: 'Automatically lower the Defense of two different players by one',
    tag: null,
    targetType: 'two_players',
    icon: '🌙',
    color: CARD_COLORS.attack,
  },
  TheBetrayal: {
    type: 'TheBetrayal',
    name: 'The Betrayal',
    description: 'Redirect Kingdom Attacks to any player',
    tag: 'DEFENSE_ONLY',
    targetType: 'one_player',
    icon: '🗡️',
    color: CARD_COLORS.defense,
  },
  BankFreeze: {
    type: 'BankFreeze',
    name: 'Bank Freeze',
    description: 'No other players can take coins from the Bank for one round. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'none',
    icon: '🏦',
    color: CARD_COLORS.control,
  },
  TheInvisibleMan: {
    type: 'TheInvisibleMan',
    name: 'The Invisible Man',
    description: 'You are immune from all actions for one round. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'self',
    icon: '👻',
    color: CARD_COLORS.defense,
  },
  TheGrandJudge: {
    type: 'TheGrandJudge',
    name: 'The Grand Judge',
    description: 'Accuse one player (free)',
    tag: null,
    targetType: 'one_player',
    icon: '👨‍⚖️',
    color: CARD_COLORS.attack,
  },
  CurseOfTheCoins: {
    type: 'CurseOfTheCoins',
    name: 'Curse of the Coins',
    description: 'Gain seven coins from the Bank',
    tag: null,
    targetType: 'none',
    icon: '🪙',
    color: CARD_COLORS.coins,
  },
  EyeOfTruth: {
    type: 'EyeOfTruth',
    name: 'Eye of Truth',
    description: 'See all cards in the House',
    tag: null,
    targetType: 'none',
    icon: '👁️',
    color: CARD_COLORS.vision,
  },
  GrandAlliance: {
    type: 'GrandAlliance',
    name: 'Grand Alliance',
    description: 'Choose two players, and they cannot target you with any action for one round. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'two_players',
    icon: '🤝',
    color: CARD_COLORS.defense,
  },
  DarkMagicAttack: {
    type: 'DarkMagicAttack',
    name: 'Dark Magic Attack',
    description: 'Automatically eliminate one active Character Card from one player',
    tag: null,
    targetType: 'one_player',
    icon: '🔮',
    color: CARD_COLORS.attack,
  },
  WellOfFortune: {
    type: 'WellOfFortune',
    name: 'Well of Fortune',
    description: 'Increase your Destiny Card limit from four to five',
    tag: null,
    targetType: 'self',
    icon: '⛲',
    color: CARD_COLORS.utility,
  },
  TheGildedCurse: {
    type: 'TheGildedCurse',
    name: 'The Gilded Curse',
    description: "Choose one player. Their next action will cost them double the usual number of coins",
    tag: null,
    targetType: 'one_player',
    icon: '✋',
    color: CARD_COLORS.control,
  },
  QuakeOfDespair: {
    type: 'QuakeOfDespair',
    name: 'Quake of Despair',
    description: 'Reduce the Defense and Morale of two players by one each',
    tag: null,
    targetType: 'two_players',
    icon: '🌋',
    color: CARD_COLORS.attack,
  },
  InterestPayday: {
    type: 'InterestPayday',
    name: 'Interest Payday',
    description: 'Gain 5 coins from the Bank',
    tag: null,
    targetType: 'none',
    icon: '💵',
    color: CARD_COLORS.coins,
  },
  OraclesVision: {
    type: 'OraclesVision',
    name: "Oracle's Vision",
    description: 'Look at the next three Destiny Cards from the Destiny Pile and keep one',
    tag: null,
    targetType: 'none',
    icon: '🔮',
    color: CARD_COLORS.vision,
  },
  ThePhony: {
    type: 'ThePhony',
    name: 'The Phony',
    description: 'Blindly steal one Destiny Card from one player',
    tag: null,
    targetType: 'one_player',
    icon: '🎪',
    color: CARD_COLORS.swap,
  },
  TheUndead: {
    type: 'TheUndead',
    name: 'The Undead',
    description: 'Gain one Character Card from the House into your inactive stack',
    tag: null,
    targetType: 'none',
    icon: '💀',
    color: CARD_COLORS.utility,
  },
  DoubleInAction: {
    type: 'DoubleInAction',
    name: 'Double In Action',
    description: 'Use two additional actions now',
    tag: null,
    targetType: 'none',
    icon: '⚡',
    color: CARD_COLORS.utility,
  },
  Mercenary: {
    type: 'Mercenary',
    name: 'Mercenary',
    description: 'Assassinate one active Character Card from one player',
    tag: null,
    targetType: 'one_player',
    icon: '⚔️',
    color: CARD_COLORS.attack,
  },
  StormyNights: {
    type: 'StormyNights',
    name: 'Stormy Nights',
    description: 'No other players can swap with the House for one round. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'none',
    icon: '🌩️',
    color: CARD_COLORS.control,
  },
  DoomsCall: {
    type: 'DoomsCall',
    name: "Doom's Call",
    description: 'Launch one Kingdom Attack each on all other players',
    tag: null,
    targetType: 'all_others',
    icon: '📯',
    color: CARD_COLORS.attack,
  },
  TheGrandThief: {
    type: 'TheGrandThief',
    name: 'The Grand Thief',
    description: 'Steal all coins from one player',
    tag: null,
    targetType: 'one_player',
    icon: '🦹',
    color: CARD_COLORS.coins,
  },
  SongOfTheBrave: {
    type: 'SongOfTheBrave',
    name: 'Song of the Brave',
    description: 'Steal one Morale from each of two different players',
    tag: null,
    targetType: 'two_players',
    icon: '🎵',
    color: CARD_COLORS.morale,
  },
  NightOfCoup: {
    type: 'NightOfCoup',
    name: 'Night of Coup',
    description: "Decrease one kingdom's Morale by two",
    tag: null,
    targetType: 'one_kingdom',
    icon: '🌑',
    color: CARD_COLORS.attack,
  },
  EchoOfBetrayal: {
    type: 'EchoOfBetrayal',
    name: 'Echo of Betrayal',
    description: 'Steal one Defense from each of two different players',
    tag: null,
    targetType: 'two_players',
    icon: '🔊',
    color: CARD_COLORS.attack,
  },
  SirensCall: {
    type: 'SirensCall',
    name: "Siren's Call",
    description: 'Force a player to blindly exchange one of their active Character Cards with the House. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'one_player',
    icon: '🧜',
    color: CARD_COLORS.swap,
  },
  FatesBlessing: {
    type: 'FatesBlessing',
    name: "Fate's Blessing",
    description: 'Perform a Character swap with the House',
    tag: null,
    targetType: 'self',
    icon: '🎲',
    color: CARD_COLORS.swap,
  },
  ShadowStrike: {
    type: 'ShadowStrike',
    name: 'Shadow Strike',
    description: 'Automatically eliminate one inactive Character Card from one player',
    tag: null,
    targetType: 'one_player',
    icon: '🌑',
    color: CARD_COLORS.attack,
  },
  TheGrandSwap: {
    type: 'TheGrandSwap',
    name: 'The Grand Swap',
    description: 'Force two players to blindly exchange one of their active Character Cards with each other. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'two_players',
    icon: '🔄',
    color: CARD_COLORS.swap,
  },
  Bloodstone: {
    type: 'Bloodstone',
    name: 'Bloodstone',
    description: 'Look at any two Character Cards from the House. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'none',
    icon: '💎',
    color: CARD_COLORS.vision,
  },
  ThePeaceTreaty: {
    type: 'ThePeaceTreaty',
    name: 'The Peace Treaty',
    description: 'No one can launch Kingdom Attacks on you for one round. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'self',
    icon: '📜',
    color: CARD_COLORS.defense,
  },
  DoomsGambit: {
    type: 'DoomsGambit',
    name: "Doom's Gambit",
    description: 'Randomly choose one Destiny Card from each player, and they must exchange it with the Destiny Pile',
    tag: null,
    targetType: 'all_others',
    icon: '🎰',
    color: CARD_COLORS.control,
  },
  VoidsWhisper: {
    type: 'VoidsWhisper',
    name: "Void's Whisper",
    description: 'Blindly steal one Destiny Card from each of two different players',
    tag: null,
    targetType: 'two_players',
    icon: '🕳️',
    color: CARD_COLORS.swap,
  },
  HolyShield: {
    type: 'HolyShield',
    name: 'Holy Shield',
    description: 'Protection against everything',
    tag: 'DEFENSE_ONLY',
    targetType: 'self',
    icon: '🛡️',
    color: CARD_COLORS.defense,
  },
  TheBlackMarket: {
    type: 'TheBlackMarket',
    name: 'The Black Market',
    description: 'Draw two Destiny Cards. You may exchange up to two of your Destiny Cards. Return two back',
    tag: null,
    targetType: 'none',
    icon: '🏴',
    color: CARD_COLORS.utility,
  },
  TheInsider: {
    type: 'TheInsider',
    name: 'The Insider',
    description: 'Redirect assassination to any player',
    tag: 'DEFENSE_ONLY',
    targetType: 'one_player',
    icon: '🕵️',
    color: CARD_COLORS.defense,
  },
  TaxSeason: {
    type: 'TaxSeason',
    name: 'Tax Season',
    description: 'Everyone gives you 2 coins',
    tag: null,
    targetType: 'all_others',
    icon: '📋',
    color: CARD_COLORS.coins,
  },
  KarmasWrath: {
    type: 'KarmasWrath',
    name: "Karma's Wrath",
    description: 'Redirect the action back to the player who initiated it',
    tag: 'DEFENSE_ONLY',
    targetType: 'none',
    icon: '☯️',
    color: CARD_COLORS.defense,
  },
  BloodOath: {
    type: 'BloodOath',
    name: 'Blood Oath',
    description: 'Force a kingdom to take an action against another kingdom of your choice now. If they refuse, their Morale is lowered by two',
    tag: null,
    targetType: 'two_players',
    icon: '🩸',
    color: CARD_COLORS.control,
  },
  ChamberOfGreed: {
    type: 'ChamberOfGreed',
    name: 'Chamber of Greed',
    description: 'Increase your coin limit from ten to twelve',
    tag: null,
    targetType: 'self',
    icon: '🏛️',
    color: CARD_COLORS.coins,
  },
  Architect: {
    type: 'Architect',
    name: 'Architect',
    description: 'Increase your Defense by two',
    tag: null,
    targetType: 'self',
    icon: '🏗️',
    color: CARD_COLORS.defense,
  },
  GodsVerdict: {
    type: 'GodsVerdict',
    name: "Gods' Verdict",
    description: 'Everyone else must reveal one of their Destiny Cards to the group',
    tag: null,
    targetType: 'all_others',
    icon: '⚡',
    color: CARD_COLORS.vision,
  },
  TheBlackDeath: {
    type: 'TheBlackDeath',
    name: 'The Black Death',
    description: 'Lower the Morale of any three consecutive players by one each, excluding yourself',
    tag: null,
    targetType: 'three_consecutive',
    icon: '☠️',
    color: CARD_COLORS.attack,
  },
  Hypnosis: {
    type: 'Hypnosis',
    name: 'Hypnosis',
    description: 'Make a player skip their next turn. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'one_player',
    icon: '🌀',
    color: CARD_COLORS.control,
  },
};

/**
 * Check if a card can only be played as a defense reaction
 */
export function isDefenseOnlyCard(cardType: DestinyCardType): boolean {
  return DESTINY_CARDS[cardType].tag === 'DEFENSE_ONLY';
}

/**
 * Check if a card grants another action
 */
export function grantsAnotherAction(cardType: DestinyCardType): boolean {
  return DESTINY_CARDS[cardType].tag === 'TAKE_ANOTHER_ACTION' || cardType === 'DoubleInAction';
}

/**
 * Get all defense-only card types
 */
export function getDefenseOnlyCards(): DestinyCardType[] {
  return (Object.keys(DESTINY_CARDS) as DestinyCardType[]).filter(
    type => DESTINY_CARDS[type].tag === 'DEFENSE_ONLY'
  );
}
