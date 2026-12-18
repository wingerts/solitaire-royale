/**
 * Deck creation, shuffling, and card utilities.
 */

import { Card, Suit, Rank, getSuitColor } from './types';

let cardIdCounter = 0;

export function resetCardIdCounter(): void {
  cardIdCounter = 0;
}

export function createCard(suit: Suit, rank: Rank, faceUp: boolean = false): Card {
  return {
    suit,
    rank,
    faceUp,
    id: `card-${cardIdCounter++}`
  };
}

export function createDeck(faceUp: boolean = false): Card[] {
  const deck: Card[] = [];
  const suits = [Suit.Hearts, Suit.Diamonds, Suit.Clubs, Suit.Spades];
  
  for (const suit of suits) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push(createCard(suit, rank as Rank, faceUp));
    }
  }
  
  return deck;
}

export function createMultiDeck(deckCount: number, faceUp: boolean = false): Card[] {
  const deck: Card[] = [];
  for (let i = 0; i < deckCount; i++) {
    deck.push(...createDeck(faceUp));
  }
  return deck;
}

/**
 * Fisher-Yates shuffle - cryptographically unbiased.
 */
export function shuffleDeck(deck: Card[], random?: () => number): Card[] {
  const shuffled = [...deck];
  const rand = random || Math.random;
  
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  
  return shuffled;
}

export function cardsEqual(a: Card, b: Card): boolean {
  return a.suit === b.suit && a.rank === b.rank;
}

export function isRed(card: Card): boolean {
  return getSuitColor(card.suit) === 'red';
}

/**
 * Check if card `lower` (the moving card) can be placed on top of card `upper`
 * (the card already in the pile) in a descending alternating-color sequence.
 * Klondike/Yukon style: moving card must be one rank lower, opposite color.
 */
export function canStackOnSequence(lower: Card, upper: Card): boolean {
  if (!lower.faceUp || !upper.faceUp) return false;
  return upper.rank === lower.rank + 1 && isRed(lower) !== isRed(upper);
}

/**
 * Check if card can be placed on foundation pile.
 * Foundation must start with Ace and build up in same suit.
 */
export function canPlaceOnFoundation(card: Card, foundation: Card[]): boolean {
  if (foundation.length === 0) {
    return card.rank === Rank.Ace;
  }
  const top = foundation[foundation.length - 1];
  return top.suit === card.suit && card.rank === top.rank + 1;
}

/**
 * Check if card `lower` (the moving card) can be placed on top of card `upper`
 * (the card already in the pile) in a same-suit descending sequence (Spider style).
 */
export function canStackOnSpiderSequence(lower: Card, upper: Card): boolean {
  if (!lower.faceUp || !upper.faceUp) return false;
  return lower.suit === upper.suit && upper.rank === lower.rank + 1;
}

/**
 * Check if a run of cards forms a valid movable sequence.
 * For Klondike: descending, alternating colors, all face-up.
 * For Spider: descending, same suit, all face-up.
 */
export function isValidRun(cards: Card[], sameSuit: boolean = false): boolean {
  if (cards.length === 0) return false;
  
  for (let i = 0; i < cards.length; i++) {
    if (!cards[i].faceUp) return false;
    if (i > 0) {
      const above = cards[i - 1];
      const below = cards[i];
      if (sameSuit) {
        if (!canStackOnSpiderSequence(below, above)) return false;
      } else {
        if (!canStackOnSequence(below, above)) return false;
      }
    }
  }
  return true;
}