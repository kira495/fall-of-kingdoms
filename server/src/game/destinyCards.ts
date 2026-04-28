// ============================================
// DESTINY CARDS - All 55 Cards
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
  | 'none'           // No target needed
  | 'one_player'     // Select one player
  | 'two_players'    // Select two players
  | 'three_consecutive' // Select three consecutive players
  | 'all_others'     // Affects all other players
  | 'self'           // Affects only yourself
  | 'one_kingdom'    // Select one kingdom (same as one_player)
  | 'character_card' // Select a character card
  | 'destiny_card';  // Select a destiny card

export interface DestinyCard {
  id: string;
  type: DestinyCardType;
  name: string;
  description: string;
  tag: DestinyCardTag;
  targetType: TargetType;
  quantity: number;  // How many copies in deck
  effect: DestinyCardEffect;
}

export interface DestinyCardEffect {
  // Coin effects
  gainCoins?: number;
  stealCoins?: { from: 'target' | 'all', amount: number | 'all' };
  
  // Morale effects
  gainMorale?: number;
  loseMorale?: { target: 'self' | 'target' | 'targets', amount: number };
  stealMorale?: { amount: number, fromCount?: number };
  
  // Defense effects
  gainDefense?: number;
  loseDefense?: { target: 'target' | 'targets', amount: number };
  stealDefense?: { amount: number, fromCount?: number };
  
  // Kingdom Attack effects
  launchKingdomAttacks?: { count: number, targets: 'one' | 'two' | 'all' };
  redirectKingdomAttack?: boolean;
  
  // Character card effects
  eliminateCharacter?: { 
    type: 'active' | 'inactive' | 'any',
    count: number,
    targetCount: number 
  };
  revealCharacter?: { count: number };
  swapCharacter?: { 
    type: 'self_with_house' | 'target_with_house' | 'between_players',
    blind: boolean 
  };
  gainCharacter?: { to: 'active' | 'inactive' };
  
  // Destiny card effects
  gainDestinyCards?: number;
  stealDestinyCard?: { count: number, fromCount: number };
  viewDestinyPile?: { count: number, keep: number };
  exchangeDestinyCards?: { draw: number, returnCount: number };
  revealOthersDestiny?: boolean;
  forceExchangeDestiny?: boolean;
  
  // Limit modifications
  increaseDestinyLimit?: number;
  increaseCoinLimit?: number;
  
  // Protection/Immunity
  immunity?: { 
    from: 'all' | 'kingdom_attacks' | 'specific_action',
    duration: 'one_round' | 'until_next_turn'
  };
  protectFromEverything?: boolean;
  
  // Redirect effects
  redirectAction?: { to: 'any' | 'initiator' };
  redirectAssassination?: boolean;
  
  // Control effects
  skipTurn?: boolean;
  forceAction?: { type: 'any', orElse: { loseMorale: number } };
  doubleCost?: boolean;
  
  // View effects
  viewHouse?: { count: number | 'all' };
  
  // Block effects
  blockBankAccess?: boolean;
  blockSwap?: boolean;
  
  // Copy effects
  copyLastDestinyCard?: boolean;
  
  // Accuse
  freeAccuse?: boolean;
  
  // Extra actions
  takeAnotherAction?: boolean;
}

// ============================================
// ALL DESTINY CARDS DEFINITIONS
// ============================================

export const DESTINY_CARDS: Record<DestinyCardType, Omit<DestinyCard, 'id'>> = {
  ProtectionFee: {
    type: 'ProtectionFee',
    name: 'Protection Fee',
    description: 'Take 3 coins from one player without being blocked',
    tag: null,
    targetType: 'one_player',
    quantity: 1,
    effect: {
      stealCoins: { from: 'target', amount: 3 }
    }
  },

  Mimicry: {
    type: 'Mimicry',
    name: 'Mimicry',
    description: 'Copy the effect of any Destiny Card played by another player after your last turn',
    tag: null,
    targetType: 'none',
    quantity: 1,
    effect: {
      copyLastDestinyCard: true
    }
  },

  CursedRelic: {
    type: 'CursedRelic',
    name: 'Cursed Relic',
    description: 'Choose a kingdom. You both gain one Morale',
    tag: null,
    targetType: 'one_kingdom',
    quantity: 1,
    effect: {
      gainMorale: 1,
      // Target also gains 1 morale - handled in game logic
    }
  },

  TheBlessing: {
    type: 'TheBlessing',
    name: 'The Blessing',
    description: 'Gain two Destiny Cards',
    tag: null,
    targetType: 'none',
    quantity: 1,
    effect: {
      gainDestinyCards: 2
    }
  },

  JudgmentDay: {
    type: 'JudgmentDay',
    name: 'Judgment Day',
    description: 'Reveal one active Character Card from one player to everyone',
    tag: null,
    targetType: 'one_player',
    quantity: 1,
    effect: {
      revealCharacter: { count: 1 }
    }
  },

  MeteorShower: {
    type: 'MeteorShower',
    name: 'Meteor Shower',
    description: 'Eliminate one active Character Card each from any three consecutive players, excluding yourself',
    tag: null,
    targetType: 'three_consecutive',
    quantity: 1,
    effect: {
      eliminateCharacter: { type: 'active', count: 1, targetCount: 3 }
    }
  },

  TheGreatSpeech: {
    type: 'TheGreatSpeech',
    name: 'The Great Speech',
    description: 'Increase your Morale by three',
    tag: null,
    targetType: 'self',
    quantity: 1,
    effect: {
      gainMorale: 3
    }
  },

  TheMadness: {
    type: 'TheMadness',
    name: 'The Madness',
    description: 'Launch one Kingdom Attack each on two different players',
    tag: null,
    targetType: 'two_players',
    quantity: 2, // 2 copies
    effect: {
      launchKingdomAttacks: { count: 1, targets: 'two' }
    }
  },

  TheRedMoon: {
    type: 'TheRedMoon',
    name: 'The Red Moon',
    description: 'Automatically lower the Defense of two different players by one',
    tag: null,
    targetType: 'two_players',
    quantity: 1,
    effect: {
      loseDefense: { target: 'targets', amount: 1 }
    }
  },

  TheBetrayal: {
    type: 'TheBetrayal',
    name: 'The Betrayal',
    description: 'Redirect Kingdom Attacks to any player',
    tag: 'DEFENSE_ONLY',
    targetType: 'one_player',
    quantity: 1,
    effect: {
      redirectKingdomAttack: true
    }
  },

  BankFreeze: {
    type: 'BankFreeze',
    name: 'Bank Freeze',
    description: 'No other players can take coins from the Bank for one round. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'none',
    quantity: 1,
    effect: {
      blockBankAccess: true,
      takeAnotherAction: true
    }
  },

  TheInvisibleMan: {
    type: 'TheInvisibleMan',
    name: 'The Invisible Man',
    description: 'You are immune from all actions for one round. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'self',
    quantity: 1,
    effect: {
      immunity: { from: 'all', duration: 'one_round' },
      takeAnotherAction: true
    }
  },

  TheGrandJudge: {
    type: 'TheGrandJudge',
    name: 'The Grand Judge',
    description: 'Accuse one player',
    tag: null,
    targetType: 'one_player',
    quantity: 1,
    effect: {
      freeAccuse: true
    }
  },

  CurseOfTheCoins: {
    type: 'CurseOfTheCoins',
    name: 'Curse of the Coins',
    description: 'Gain seven coins from the Bank',
    tag: null,
    targetType: 'none',
    quantity: 1,
    effect: {
      gainCoins: 7
    }
  },

  EyeOfTruth: {
    type: 'EyeOfTruth',
    name: 'Eye of Truth',
    description: 'See all cards in the House',
    tag: null,
    targetType: 'none',
    quantity: 1,
    effect: {
      viewHouse: { count: 'all' }
    }
  },

  GrandAlliance: {
    type: 'GrandAlliance',
    name: 'Grand Alliance',
    description: 'Choose two players, and they cannot target you with any action for one round. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'two_players',
    quantity: 1,
    effect: {
      immunity: { from: 'all', duration: 'one_round' },
      takeAnotherAction: true
    }
  },

  DarkMagicAttack: {
    type: 'DarkMagicAttack',
    name: 'Dark Magic Attack',
    description: 'Automatically eliminate one active Character Card from one player',
    tag: null,
    targetType: 'one_player',
    quantity: 1,
    effect: {
      eliminateCharacter: { type: 'active', count: 1, targetCount: 1 }
    }
  },

  WellOfFortune: {
    type: 'WellOfFortune',
    name: 'Well of Fortune',
    description: 'Increase your Destiny Card limit from four to five',
    tag: null,
    targetType: 'self',
    quantity: 1,
    effect: {
      increaseDestinyLimit: 1
    }
  },

  TheGildedCurse: {
    type: 'TheGildedCurse',
    name: 'The Gilded Curse',
    description: "Choose one player. Their next action will cost them double the usual number of coins",
    tag: null,
    targetType: 'one_player',
    quantity: 1,
    effect: {
      doubleCost: true
    }
  },

  QuakeOfDespair: {
    type: 'QuakeOfDespair',
    name: 'Quake of Despair',
    description: 'Reduce the Defense and Morale of two players by one each',
    tag: null,
    targetType: 'two_players',
    quantity: 1,
    effect: {
      loseDefense: { target: 'targets', amount: 1 },
      loseMorale: { target: 'targets', amount: 1 }
    }
  },

  InterestPayday: {
    type: 'InterestPayday',
    name: 'Interest Payday',
    description: 'Gain 5 coins from the Bank',
    tag: null,
    targetType: 'none',
    quantity: 2, // 2 copies
    effect: {
      gainCoins: 5
    }
  },

  OraclesVision: {
    type: 'OraclesVision',
    name: "Oracle's Vision",
    description: 'Look at the next three Destiny Cards from the Destiny Pile and keep one',
    tag: null,
    targetType: 'none',
    quantity: 1,
    effect: {
      viewDestinyPile: { count: 3, keep: 1 }
    }
  },

  ThePhony: {
    type: 'ThePhony',
    name: 'The Phony',
    description: 'Blindly steal one Destiny Card from one player',
    tag: null,
    targetType: 'one_player',
    quantity: 1,
    effect: {
      stealDestinyCard: { count: 1, fromCount: 1 }
    }
  },

  TheUndead: {
    type: 'TheUndead',
    name: 'The Undead',
    description: 'Gain one Character Card from the House into your inactive stack',
    tag: null,
    targetType: 'none',
    quantity: 1,
    effect: {
      gainCharacter: { to: 'inactive' }
    }
  },

  DoubleInAction: {
    type: 'DoubleInAction',
    name: 'Double In Action',
    description: 'Use two additional actions now',
    tag: null,
    targetType: 'none',
    quantity: 1,
    effect: {
      // Grants 2 extra actions
      takeAnotherAction: true // Will need special handling for 2 actions
    }
  },

  Mercenary: {
    type: 'Mercenary',
    name: 'Mercenary',
    description: 'Assassinate one active Character Card from one player',
    tag: null,
    targetType: 'one_player',
    quantity: 1,
    effect: {
      eliminateCharacter: { type: 'active', count: 1, targetCount: 1 }
    }
  },

  StormyNights: {
    type: 'StormyNights',
    name: 'Stormy Nights',
    description: 'No other players can swap with the House for one round. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'none',
    quantity: 1,
    effect: {
      blockSwap: true,
      takeAnotherAction: true
    }
  },

  DoomsCall: {
    type: 'DoomsCall',
    name: "Doom's Call",
    description: 'Launch one Kingdom Attack each on all other players',
    tag: null,
    targetType: 'all_others',
    quantity: 1,
    effect: {
      launchKingdomAttacks: { count: 1, targets: 'all' }
    }
  },

  TheGrandThief: {
    type: 'TheGrandThief',
    name: 'The Grand Thief',
    description: 'Steal all coins from one player',
    tag: null,
    targetType: 'one_player',
    quantity: 1,
    effect: {
      stealCoins: { from: 'target', amount: 'all' }
    }
  },

  SongOfTheBrave: {
    type: 'SongOfTheBrave',
    name: 'Song of the Brave',
    description: 'Steal one Morale from each of two different players',
    tag: null,
    targetType: 'two_players',
    quantity: 1,
    effect: {
      stealMorale: { amount: 1, fromCount: 2 }
    }
  },

  NightOfCoup: {
    type: 'NightOfCoup',
    name: 'Night of Coup',
    description: "Decrease one kingdom's Morale by two",
    tag: null,
    targetType: 'one_kingdom',
    quantity: 1,
    effect: {
      loseMorale: { target: 'target', amount: 2 }
    }
  },

  EchoOfBetrayal: {
    type: 'EchoOfBetrayal',
    name: 'Echo of Betrayal',
    description: 'Steal one Defense from each of two different players',
    tag: null,
    targetType: 'two_players',
    quantity: 1,
    effect: {
      stealDefense: { amount: 1, fromCount: 2 }
    }
  },

  SirensCall: {
    type: 'SirensCall',
    name: "Siren's Call",
    description: 'Force a player to blindly exchange one of their active Character Cards with the House. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'one_player',
    quantity: 1,
    effect: {
      swapCharacter: { type: 'target_with_house', blind: true },
      takeAnotherAction: true
    }
  },

  FatesBlessing: {
    type: 'FatesBlessing',
    name: "Fate's Blessing",
    description: 'Perform a Character swap with the House',
    tag: null,
    targetType: 'self',
    quantity: 1,
    effect: {
      swapCharacter: { type: 'self_with_house', blind: false }
    }
  },

  ShadowStrike: {
    type: 'ShadowStrike',
    name: 'Shadow Strike',
    description: 'Automatically eliminate one inactive Character Card from one player',
    tag: null,
    targetType: 'one_player',
    quantity: 1,
    effect: {
      eliminateCharacter: { type: 'inactive', count: 1, targetCount: 1 }
    }
  },

  TheGrandSwap: {
    type: 'TheGrandSwap',
    name: 'The Grand Swap',
    description: 'Force two players to blindly exchange one of their active Character Cards with each other. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'two_players',
    quantity: 1,
    effect: {
      swapCharacter: { type: 'between_players', blind: true },
      takeAnotherAction: true
    }
  },

  Bloodstone: {
    type: 'Bloodstone',
    name: 'Bloodstone',
    description: 'Look at any two Character Cards from the House. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'none',
    quantity: 1,
    effect: {
      viewHouse: { count: 2 },
      takeAnotherAction: true
    }
  },

  ThePeaceTreaty: {
    type: 'ThePeaceTreaty',
    name: 'The Peace Treaty',
    description: 'No one can launch Kingdom Attacks on you for one round. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'self',
    quantity: 1,
    effect: {
      immunity: { from: 'kingdom_attacks', duration: 'one_round' },
      takeAnotherAction: true
    }
  },

  DoomsGambit: {
    type: 'DoomsGambit',
    name: "Doom's Gambit",
    description: 'Randomly choose one Destiny Card from each player, and they must exchange it with the Destiny Pile',
    tag: null,
    targetType: 'all_others',
    quantity: 1,
    effect: {
      forceExchangeDestiny: true
    }
  },

  VoidsWhisper: {
    type: 'VoidsWhisper',
    name: "Void's Whisper",
    description: 'Blindly steal one Destiny Card from each of two different players',
    tag: null,
    targetType: 'two_players',
    quantity: 1,
    effect: {
      stealDestinyCard: { count: 1, fromCount: 2 }
    }
  },

  HolyShield: {
    type: 'HolyShield',
    name: 'Holy Shield',
    description: 'Protection against everything',
    tag: 'DEFENSE_ONLY',
    targetType: 'self',
    quantity: 3, // 3 copies
    effect: {
      protectFromEverything: true
    }
  },

  TheBlackMarket: {
    type: 'TheBlackMarket',
    name: 'The Black Market',
    description: 'Draw two Destiny Cards. You may exchange up to two of your Destiny Cards. Return two back',
    tag: null,
    targetType: 'none',
    quantity: 1,
    effect: {
      exchangeDestinyCards: { draw: 2, returnCount: 2 }
    }
  },

  TheInsider: {
    type: 'TheInsider',
    name: 'The Insider',
    description: 'Redirect assassination to any player',
    tag: 'DEFENSE_ONLY',
    targetType: 'one_player',
    quantity: 1,
    effect: {
      redirectAssassination: true
    }
  },

  TaxSeason: {
    type: 'TaxSeason',
    name: 'Tax Season',
    description: 'Everyone gives you 2 coins',
    tag: null,
    targetType: 'all_others',
    quantity: 1,
    effect: {
      stealCoins: { from: 'all', amount: 2 }
    }
  },

  KarmasWrath: {
    type: 'KarmasWrath',
    name: "Karma's Wrath",
    description: 'Redirect the action back to the player who initiated it',
    tag: 'DEFENSE_ONLY',
    targetType: 'none',
    quantity: 1,
    effect: {
      redirectAction: { to: 'initiator' }
    }
  },

  BloodOath: {
    type: 'BloodOath',
    name: 'Blood Oath',
    description: 'Force a kingdom to take an action against another kingdom of your choice now. If they refuse, their Morale is lowered by two',
    tag: null,
    targetType: 'two_players', // One to force, one as target
    quantity: 1,
    effect: {
      forceAction: { type: 'any', orElse: { loseMorale: 2 } }
    }
  },

  ChamberOfGreed: {
    type: 'ChamberOfGreed',
    name: 'Chamber of Greed',
    description: 'Increase your coin limit from ten to twelve',
    tag: null,
    targetType: 'self',
    quantity: 1,
    effect: {
      increaseCoinLimit: 2
    }
  },

  Architect: {
    type: 'Architect',
    name: 'Architect',
    description: 'Increase your Defense by two',
    tag: null,
    targetType: 'self',
    quantity: 1,
    effect: {
      gainDefense: 2
    }
  },

  GodsVerdict: {
    type: 'GodsVerdict',
    name: "Gods' Verdict",
    description: 'Everyone else must reveal one of their Destiny Cards to the group',
    tag: null,
    targetType: 'all_others',
    quantity: 1,
    effect: {
      revealOthersDestiny: true
    }
  },

  TheBlackDeath: {
    type: 'TheBlackDeath',
    name: 'The Black Death',
    description: 'Lower the Morale of any three consecutive players by one each, excluding yourself',
    tag: null,
    targetType: 'three_consecutive',
    quantity: 1,
    effect: {
      loseMorale: { target: 'targets', amount: 1 }
    }
  },

  Hypnosis: {
    type: 'Hypnosis',
    name: 'Hypnosis',
    description: 'Make a player skip their next turn. Take another action now',
    tag: 'TAKE_ANOTHER_ACTION',
    targetType: 'one_player',
    quantity: 1,
    effect: {
      skipTurn: true,
      takeAnotherAction: true
    }
  }
};

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Creates the full deck of 55 destiny cards
 */
export function createDestinyDeck(): DestinyCardType[] {
  const deck: DestinyCardType[] = [];
  
  for (const [cardType, card] of Object.entries(DESTINY_CARDS)) {
    for (let i = 0; i < card.quantity; i++) {
      deck.push(cardType as DestinyCardType);
    }
  }
  
  return deck;
}

/**
 * Verifies the deck has exactly 55 cards
 */
export function verifyDeckCount(): { total: number; breakdown: Record<string, number> } {
  const breakdown: Record<string, number> = {};
  let total = 0;
  
  for (const [cardType, card] of Object.entries(DESTINY_CARDS)) {
    breakdown[cardType] = card.quantity;
    total += card.quantity;
  }
  
  return { total, breakdown };
}

/**
 * Gets all defense-only cards
 */
export function getDefenseOnlyCards(): DestinyCardType[] {
  return Object.entries(DESTINY_CARDS)
    .filter(([_, card]) => card.tag === 'DEFENSE_ONLY')
    .map(([type]) => type as DestinyCardType);
}

/**
 * Gets all cards that grant another action
 */
export function getTakeAnotherActionCards(): DestinyCardType[] {
  return Object.entries(DESTINY_CARDS)
    .filter(([_, card]) => card.effect.takeAnotherAction)
    .map(([type]) => type as DestinyCardType);
}

/**
 * Check if a card can be played as a reaction/defense
 */
export function isDefenseCard(cardType: DestinyCardType): boolean {
  return DESTINY_CARDS[cardType].tag === 'DEFENSE_ONLY';
}

/**
 * Get card info by type
 */
export function getDestinyCardInfo(cardType: DestinyCardType): Omit<DestinyCard, 'id'> {
  return DESTINY_CARDS[cardType];
}

// Verify count on module load (development check)
const deckVerification = verifyDeckCount();
console.log(`Destiny Deck Total: ${deckVerification.total} cards`);
if (deckVerification.total !== 55) {
  console.warn(`WARNING: Expected 55 cards, got ${deckVerification.total}`);
}
