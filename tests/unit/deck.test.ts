/**
 * Unit tests for the core deck utilities and card rules.
 */

import { createDeck, createMultiDeck, shuffleDeck, canPlaceOnFoundation, canStackOnSequence, canStackOnSpiderSequence, isValidRun, isRed } from '../../src/shared/deck';
import { Card, Suit, Rank } from '../../src/shared/types';

function makeCard(suit: Suit, rank: Rank, faceUp = true): Card {
  return { suit, rank, faceUp, id: `test-${suit}-${rank}-${Math.random()}` };
}

describe('Deck utilities', () => {
  test('createDeck produces 52 unique cards', () => {
    const deck = createDeck();
    expect(deck.length).toBe(52);
    
    const unique = new Set(deck.map(c => `${c.suit}-${c.rank}`));
    expect(unique.size).toBe(52);
  });

  test('createMultiDeck produces correct number of cards', () => {
    const deck = createMultiDeck(2);
    expect(deck.length).toBe(104);
  });

  test('shuffleDeck returns same cards in different order', () => {
    const deck = createDeck();
    const shuffled = shuffleDeck(deck);
    
    expect(shuffled.length).toBe(52);
    
    // Same multiset of cards
    const sorted1 = deck.map(c => `${c.suit}-${c.rank}`).sort();
    const sorted2 = shuffled.map(c => `${c.suit}-${c.rank}`).sort();
    expect(sorted1).toEqual(sorted2);
  });

  test('shuffleDeck with deterministic random produces consistent results', () => {
    const deck = createDeck();
    const random = () => 0.5; // deterministic
    const shuffled1 = shuffleDeck(deck, random);
    const shuffled2 = shuffleDeck(deck, random);
    expect(shuffled1.map(c => c.id)).toEqual(shuffled2.map(c => c.id));
  });

  test('isRed correctly identifies red suits', () => {
    expect(isRed(makeCard(Suit.Hearts, Rank.Ace))).toBe(true);
    expect(isRed(makeCard(Suit.Diamonds, Rank.King))).toBe(true);
    expect(isRed(makeCard(Suit.Clubs, Rank.Queen))).toBe(false);
    expect(isRed(makeCard(Suit.Spades, Rank.Jack))).toBe(false);
  });
});

describe('Foundation rules', () => {
  test('Ace can be placed on empty foundation', () => {
    const ace = makeCard(Suit.Hearts, Rank.Ace);
    expect(canPlaceOnFoundation(ace, [])).toBe(true);
  });

  test('Non-Ace cannot be placed on empty foundation', () => {
    const king = makeCard(Suit.Hearts, Rank.King);
    expect(canPlaceOnFoundation(king, [])).toBe(false);
  });

  test('Sequential cards can build up foundation', () => {
    const foundation = [makeCard(Suit.Hearts, Rank.Ace), makeCard(Suit.Hearts, Rank.Two)];
    const three = makeCard(Suit.Hearts, Rank.Three);
    expect(canPlaceOnFoundation(three, foundation)).toBe(true);
  });

  test('Wrong suit cannot be placed on foundation', () => {
    const foundation = [makeCard(Suit.Hearts, Rank.Ace)];
    const twoSpades = makeCard(Suit.Spades, Rank.Two);
    expect(canPlaceOnFoundation(twoSpades, foundation)).toBe(false);
  });

  test('Wrong rank cannot be placed on foundation', () => {
    const foundation = [makeCard(Suit.Hearts, Rank.Ace)];
    const threeHearts = makeCard(Suit.Hearts, Rank.Three);
    expect(canPlaceOnFoundation(threeHearts, foundation)).toBe(false);
  });
});

describe('Sequence stacking rules (Klondike)', () => {
  test('Red 6 can stack on Black 7', () => {
    const red6 = makeCard(Suit.Hearts, Rank.Six);
    const black7 = makeCard(Suit.Spades, Rank.Seven);
    expect(canStackOnSequence(red6, black7)).toBe(true);
  });

  test('Black 6 can stack on Red 7', () => {
    const black6 = makeCard(Suit.Clubs, Rank.Six);
    const red7 = makeCard(Suit.Diamonds, Rank.Seven);
    expect(canStackOnSequence(black6, red7)).toBe(true);
  });

  test('Same color cannot stack', () => {
    const red6 = makeCard(Suit.Hearts, Rank.Six);
    const red7 = makeCard(Suit.Diamonds, Rank.Seven);
    expect(canStackOnSequence(red6, red7)).toBe(false);
  });

  test('Wrong rank cannot stack', () => {
    const red5 = makeCard(Suit.Hearts, Rank.Five);
    const black7 = makeCard(Suit.Spades, Rank.Seven);
    expect(canStackOnSequence(red5, black7)).toBe(false);
  });

  test('Face-down cards cannot stack', () => {
    const red6 = makeCard(Suit.Hearts, Rank.Six, false);
    const black7 = makeCard(Suit.Spades, Rank.Seven);
    expect(canStackOnSequence(red6, black7)).toBe(false);
  });
});

describe('Spider sequence rules', () => {
  test('Same suit descending can stack', () => {
    const h6 = makeCard(Suit.Hearts, Rank.Six);
    const h7 = makeCard(Suit.Hearts, Rank.Seven);
    expect(canStackOnSpiderSequence(h6, h7)).toBe(true);
  });

  test('Different suit cannot stack in Spider', () => {
    const h6 = makeCard(Suit.Hearts, Rank.Six);
    const s7 = makeCard(Suit.Spades, Rank.Seven);
    expect(canStackOnSpiderSequence(h6, s7)).toBe(false);
  });
});

describe('Run validation', () => {
  test('Valid alternating-color run', () => {
    const run = [
      makeCard(Suit.Spades, Rank.King),
      makeCard(Suit.Hearts, Rank.Queen),
      makeCard(Suit.Clubs, Rank.Jack),
      makeCard(Suit.Diamonds, Rank.Ten)
    ];
    expect(isValidRun(run, false)).toBe(true);
  });

  test('Invalid run (same color)', () => {
    const run = [
      makeCard(Suit.Spades, Rank.King),
      makeCard(Suit.Clubs, Rank.Queen),
      makeCard(Suit.Spades, Rank.Jack)
    ];
    expect(isValidRun(run, false)).toBe(false);
  });

  test('Valid same-suit run (Spider)', () => {
    const run = [
      makeCard(Suit.Hearts, Rank.King),
      makeCard(Suit.Hearts, Rank.Queen),
      makeCard(Suit.Hearts, Rank.Jack)
    ];
    expect(isValidRun(run, true)).toBe(true);
  });

  test('Empty run is invalid', () => {
    expect(isValidRun([], false)).toBe(false);
  });

  test('Single face-up card is valid run', () => {
    const run = [makeCard(Suit.Hearts, Rank.Seven)];
    expect(isValidRun(run, false)).toBe(true);
  });

  test('Face-down card invalidates run', () => {
    const run = [
      makeCard(Suit.Spades, Rank.King),
      makeCard(Suit.Hearts, Rank.Queen, false)
    ];
    expect(isValidRun(run, false)).toBe(false);
  });
});