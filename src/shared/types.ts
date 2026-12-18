/**
 * Core type definitions for the Solitaire game engine.
 */

export enum Suit {
  Hearts = 'hearts',
  Diamonds = 'diamonds',
  Clubs = 'clubs',
  Spades = 'spades'
}

export enum Rank {
  Ace = 1,
  Two = 2,
  Three = 3,
  Four = 4,
  Five = 5,
  Six = 6,
  Seven = 7,
  Eight = 8,
  Nine = 9,
  Ten = 10,
  Jack = 11,
  Queen = 12,
  King = 13
}

export enum CardColor {
  Red = 'red',
  Black = 'black'
}

export interface Card {
  suit: Suit;
  rank: Rank;
  faceUp: boolean;
  id: string; // unique identifier for animation tracking
}

export type GameVariant = 'klondike' | 'spider' | 'freecell' | 'golf' | 'yukon' | 'spiderette';

export interface GameRules {
  id: GameVariant;
  name: string;
  description: string;
  deckCount: number; // number of standard 52-card decks used
  foundationsRequired: boolean;
  maxStockPiles: number;
}

export interface MoveResult {
  success: boolean;
  message?: string;
  won?: boolean;
}

export interface GameState {
  variant: GameVariant;
  stock: Card[];           // face-down draw pile
  waste: Card[];           // face-up discard pile
  foundations: Card[][];   // one pile per suit (or per suit+deck for multi-deck)
  tableau: Card[][];       // main playing columns
  moves: number;
  score: number;
  timeElapsed: number;     // seconds
  isWon: boolean;
  isStuck: boolean;
}

export interface UserSettings {
  variant: GameVariant;
  drawMode: 1 | 3;         // draw 1 or 3 cards (Klondike/Yukon)
  scoringMode: 'standard' | 'none';
  timerEnabled: boolean;
  soundEnabled: boolean;
  animationSpeed: 'slow' | 'normal' | 'fast';
  theme: 'classic' | 'green' | 'blue' | 'wood';
  autoCollect: boolean;    // auto-move cards to foundations when possible
}

export const DEFAULT_SETTINGS: UserSettings = {
  variant: 'klondike',
  drawMode: 1,
  scoringMode: 'standard',
  timerEnabled: true,
  soundEnabled: true,
  animationSpeed: 'normal',
  theme: 'green',
  autoCollect: false
};

export const GAME_RULES: Record<GameVariant, GameRules> = {
  klondike: {
    id: 'klondike',
    name: 'Klondike',
    description: 'The classic solitaire. Build foundations from Ace to King by suit.',
    deckCount: 1,
    foundationsRequired: true,
    maxStockPiles: 1
  },
  spider: {
    id: 'spider',
    name: 'Spider Solitaire',
    description: 'Build descending sequences of the same suit. Remove complete sequences.',
    deckCount: 2,
    foundationsRequired: false,
    maxStockPiles: 5
  },
  freecell: {
    id: 'freecell',
    name: 'FreeCell',
    description: 'All cards are dealt face-up. Use the four free cells to maneuver.',
    deckCount: 1,
    foundationsRequired: true,
    maxStockPiles: 0
  },
  golf: {
    id: 'golf',
    name: 'Golf Solitaire',
    description: 'Discard cards one rank higher or lower than the waste pile.',
    deckCount: 1,
    foundationsRequired: false,
    maxStockPiles: 0
  },
  yukon: {
    id: 'yukon',
    name: 'Yukon Suite',
    description: 'Similar to Klondike but with overlapping columns and king-to-empty-column moves.',
    deckCount: 1,
    foundationsRequired: true,
    maxStockPiles: 1
  },
  spiderette: {
    id: 'spiderette',
    name: 'Spiderette',
    description: 'A one-deck version of Spider with fewer tableau columns.',
    deckCount: 1,
    foundationsRequired: false,
    maxStockPiles: 5
  }
};

export function getSuitColor(suit: Suit): CardColor {
  return (suit === Suit.Hearts || suit === Suit.Diamonds) ? CardColor.Red : CardColor.Black;
}

export function getRankDisplay(rank: Rank): string {
  const displays: Record<Rank, string> = {
    [Rank.Ace]: 'A',
    [Rank.Two]: '2',
    [Rank.Three]: '3',
    [Rank.Four]: '4',
    [Rank.Five]: '5',
    [Rank.Six]: '6',
    [Rank.Seven]: '7',
    [Rank.Eight]: '8',
    [Rank.Nine]: '9',
    [Rank.Ten]: '10',
    [Rank.Jack]: 'J',
    [Rank.Queen]: 'Q',
    [Rank.King]: 'K'
  };
  return displays[rank];
}

export function getSuitSymbol(suit: Suit): string {
  const symbols: Record<Suit, string> = {
    [Suit.Hearts]: '♥',
    [Suit.Diamonds]: '♦',
    [Suit.Clubs]: '♣',
    [Suit.Spades]: '♠'
  };
  return symbols[suit];
}