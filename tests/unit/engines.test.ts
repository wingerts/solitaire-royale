/**
 * Unit tests for Spider, FreeCell, Golf, and Yukon engines.
 */

import { SpiderEngine } from '../../src/shared/spider';
import { FreeCellEngine } from '../../src/shared/freecell';
import { GolfEngine } from '../../src/shared/golf';
import { YukonEngine } from '../../src/shared/yukon';
import { Rank, Suit } from '../../src/shared/types';

describe('SpiderEngine', () => {
  let engine: SpiderEngine;

  beforeEach(() => {
    engine = new SpiderEngine({ variant: 'spider' });
    engine.newGame();
  });

  test('deals 10 columns with 2 decks (104 cards)', () => {
    const state = engine.getState();
    expect(state.tableau.length).toBe(10);
    const total = state.stock.length + state.tableau.reduce((s, t) => s + t.length, 0);
    expect(total).toBe(104);
  });

  test('first 4 columns have 6 cards, rest have 5', () => {
    const state = engine.getState();
    for (let i = 0; i < 4; i++) expect(state.tableau[i].length).toBe(6);
    for (let i = 4; i < 10; i++) expect(state.tableau[i].length).toBe(5);
  });

  test('cannot deal when column is empty', () => {
    const state = engine.getState() as any;
    state.tableau[0] = [];
    expect(engine.drawFromStock().success).toBe(false);
  });

  test('dealing adds one card to each column', () => {
    const before = engine.getState().tableau.map(t => t.length);
    engine.drawFromStock();
    const after = engine.getState().tableau.map(t => t.length);
    for (let i = 0; i < 10; i++) expect(after[i]).toBe(before[i] + 1);
  });
});

describe('SpideretteEngine', () => {
  test('deals 5 columns with 1 deck', () => {
    const engine = new SpiderEngine({ variant: 'spiderette' });
    engine.newGame();
    const state = engine.getState();
    expect(state.tableau.length).toBe(5);
    const total = state.stock.length + state.tableau.reduce((s, t) => s + t.length, 0);
    expect(total).toBe(52);
  });
});

describe('FreeCellEngine', () => {
  let engine: FreeCellEngine;

  beforeEach(() => {
    engine = new FreeCellEngine();
    engine.newGame();
  });

  test('deals 8 columns (4x7 + 4x6 = 52 cards)', () => {
    const state = engine.getState();
    expect(state.tableau.length).toBe(8);
    expect(state.tableau[0].length).toBe(7);
    expect(state.tableau[4].length).toBe(6);
    const total = state.tableau.reduce((s, t) => s + t.length, 0);
    expect(total).toBe(52);
  });

  test('all cards are face-up', () => {
    for (const pile of engine.getState().tableau) {
      for (const card of pile) expect(card.faceUp).toBe(true);
    }
  });

  test('no stock pile', () => {
    expect(engine.getState().stock.length).toBe(0);
    expect(engine.drawFromStock().success).toBe(false);
  });

  test('can move card to free cell', () => {
    const state = engine.getState() as any;
    state.tableau[0] = [{ suit: Suit.Hearts, rank: Rank.Ace, faceUp: true, id: 'ha' }];
    const result = engine.move(
      { type: 'tableau', pileIndex: 0, cardIndex: 0 },
      { type: 'freecell', pileIndex: 0 }
    );
    expect(result.success).toBe(true);
    expect(engine.getFreeCells()[0]).not.toBeNull();
  });

  test('any card can go on empty column', () => {
    const state = engine.getState() as any;
    state.tableau[0] = [];
    state.tableau[1] = [{ suit: Suit.Hearts, rank: Rank.Seven, faceUp: true, id: 'h7' }];
    const result = engine.move(
      { type: 'tableau', pileIndex: 1, cardIndex: 0 },
      { type: 'tableau', pileIndex: 0 }
    );
    expect(result.success).toBe(true);
  });
});

describe('GolfEngine', () => {
  let engine: GolfEngine;

  beforeEach(() => {
    engine = new GolfEngine();
    engine.newGame();
  });

  test('deals 7 columns of 4 face-up cards', () => {
    const state = engine.getState();
    expect(state.tableau.length).toBe(7);
    for (const pile of state.tableau) {
      expect(pile.length).toBe(4);
      for (const card of pile) expect(card.faceUp).toBe(true);
    }
  });

  test('can play card same rank as waste', () => {
    const state = engine.getState() as any;
    state.foundations[0] = [{ suit: Suit.Hearts, rank: Rank.Seven, faceUp: true, id: 'w7' }];
    state.tableau[0] = [{ suit: Suit.Spades, rank: Rank.Seven, faceUp: true, id: 's7' }];
    const result = engine.move({ type: 'tableau', pileIndex: 0 }, { type: 'foundation', pileIndex: 0 });
    expect(result.success).toBe(true);
  });

  test('can play card one rank apart', () => {
    const state = engine.getState() as any;
    state.foundations[0] = [{ suit: Suit.Hearts, rank: Rank.Seven, faceUp: true, id: 'w7' }];
    state.tableau[0] = [{ suit: Suit.Spades, rank: Rank.Six, faceUp: true, id: 's6' }];
    const result = engine.move({ type: 'tableau', pileIndex: 0 }, { type: 'foundation', pileIndex: 0 });
    expect(result.success).toBe(true);
  });

  test('cannot play card too far from waste', () => {
    const state = engine.getState() as any;
    state.foundations[0] = [{ suit: Suit.Hearts, rank: Rank.Seven, faceUp: true, id: 'w7' }];
    state.tableau[0] = [{ suit: Suit.Spades, rank: Rank.King, faceUp: true, id: 'sk' }];
    const result = engine.move({ type: 'tableau', pileIndex: 0 }, { type: 'foundation', pileIndex: 0 });
    expect(result.success).toBe(false);
  });
});

describe('YukonEngine', () => {
  let engine: YukonEngine;

  beforeEach(() => {
    engine = new YukonEngine();
    engine.newGame();
  });

  test('deals 7 columns of 4 face-up cards', () => {
    const state = engine.getState();
    expect(state.tableau.length).toBe(7);
    for (const pile of state.tableau) {
      expect(pile.length).toBe(4);
      for (const card of pile) expect(card.faceUp).toBe(true);
    }
  });

  test('has 24 cards in stock', () => {
    expect(engine.getState().stock.length).toBe(24);
  });

  test('total is 52 cards', () => {
    const state = engine.getState();
    const total = state.stock.length +
      state.tableau.reduce((s, t) => s + t.length, 0) +
      state.foundations.reduce((s, f) => s + f.length, 0);
    expect(total).toBe(52);
  });
});