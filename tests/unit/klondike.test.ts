/**
 * Unit tests for the Klondike game engine.
 */

import { KlondikeEngine } from '../../src/shared/klondike';
import { Rank, Suit } from '../../src/shared/types';

describe('KlondikeEngine', () => {
  let engine: KlondikeEngine;

  beforeEach(() => {
    engine = new KlondikeEngine({ variant: 'klondike', drawMode: 1 });
    engine.newGame();
  });

  describe('Dealing', () => {
    test('deals 7 tableau columns with correct sizes', () => {
      const state = engine.getState();
      expect(state.tableau.length).toBe(7);
      for (let i = 0; i < 7; i++) {
        expect(state.tableau[i].length).toBe(i + 1);
      }
    });

    test('only top card of each column is face-up', () => {
      const state = engine.getState();
      for (const pile of state.tableau) {
        for (let i = 0; i < pile.length - 1; i++) {
          expect(pile[i].faceUp).toBe(false);
        }
        expect(pile[pile.length - 1].faceUp).toBe(true);
      }
    });

    test('stock has remaining 24 cards', () => {
      expect(engine.getState().stock.length).toBe(24);
    });

    test('total card count is 52', () => {
      const state = engine.getState();
      const total = state.stock.length + state.waste.length +
        state.foundations.reduce((sum, f) => sum + f.length, 0) +
        state.tableau.reduce((sum, t) => sum + t.length, 0);
      expect(total).toBe(52);
    });
  });

  describe('Drawing', () => {
    test('draw moves one card to waste', () => {
      const stockCount = engine.getState().stock.length;
      const result = engine.drawFromStock();
      expect(result.success).toBe(true);
      expect(engine.getState().stock.length).toBe(stockCount - 1);
      expect(engine.getState().waste.length).toBe(1);
    });

    test('draw 3 mode draws three cards', () => {
      const e3 = new KlondikeEngine({ variant: 'klondike', drawMode: 3 });
      e3.newGame();
      e3.drawFromStock();
      expect(e3.getState().waste.length).toBe(3);
    });

    test('recycles waste when stock is empty', () => {
      for (let i = 0; i < 24; i++) engine.drawFromStock();
      const result = engine.drawFromStock();
      expect(result.success).toBe(true);
      expect(engine.getState().stock.length).toBe(24);
      expect(engine.getState().waste.length).toBe(0);
    });
  });

  describe('Moves', () => {
    test('cannot move face-down card', () => {
      const result = engine.move(
        { type: 'tableau', pileIndex: 1, cardIndex: 0 },
        { type: 'tableau', pileIndex: 2 }
      );
      expect(result.success).toBe(false);
    });

    test('cannot place non-King on empty column', () => {
      const state = engine.getState() as any;
      state.tableau[0] = [];
      state.tableau[1] = [{ suit: Suit.Spades, rank: Rank.Queen, faceUp: true, id: 'q1' }];
      const result = engine.move(
        { type: 'tableau', pileIndex: 1, cardIndex: 0 },
        { type: 'tableau', pileIndex: 0 }
      );
      expect(result.success).toBe(false);
    });

    test('King can be placed on empty column', () => {
      const state = engine.getState() as any;
      state.tableau[0] = [];
      state.tableau[1] = [{ suit: Suit.Spades, rank: Rank.King, faceUp: true, id: 'k1' }];
      const result = engine.move(
        { type: 'tableau', pileIndex: 1, cardIndex: 0 },
        { type: 'tableau', pileIndex: 0 }
      );
      expect(result.success).toBe(true);
    });

    test('Ace can be placed on empty foundation', () => {
      const state = engine.getState() as any;
      state.tableau[0] = [{ suit: Suit.Hearts, rank: Rank.Ace, faceUp: true, id: 'a1' }];
      const result = engine.move(
        { type: 'tableau', pileIndex: 0, cardIndex: 0 },
        { type: 'foundation', pileIndex: 0 }
      );
      expect(result.success).toBe(true);
      expect(engine.getState().foundations[0].length).toBe(1);
    });

    test('valid alternating-color stack works', () => {
      const state = engine.getState() as any;
      state.tableau[0] = [{ suit: Suit.Spades, rank: Rank.Seven, faceUp: true, id: 's7' }];
      state.tableau[1] = [{ suit: Suit.Hearts, rank: Rank.Six, faceUp: true, id: 'h6' }];
      const result = engine.move(
        { type: 'tableau', pileIndex: 1, cardIndex: 0 },
        { type: 'tableau', pileIndex: 0 }
      );
      expect(result.success).toBe(true);
    });

    test('same-color stack is rejected', () => {
      const state = engine.getState() as any;
      state.tableau[0] = [{ suit: Suit.Spades, rank: Rank.Seven, faceUp: true, id: 's7' }];
      state.tableau[1] = [{ suit: Suit.Clubs, rank: Rank.Six, faceUp: true, id: 'c6' }];
      const result = engine.move(
        { type: 'tableau', pileIndex: 1, cardIndex: 0 },
        { type: 'tableau', pileIndex: 0 }
      );
      expect(result.success).toBe(false);
    });

    test('exposed card is flipped after move', () => {
      const state = engine.getState() as any;
      state.tableau[0] = [
        { suit: Suit.Spades, rank: Rank.King, faceUp: false, id: 'sd' },
        { suit: Suit.Hearts, rank: Rank.Queen, faceUp: true, id: 'hq' }
      ];
      state.tableau[1] = [{ suit: Suit.Clubs, rank: Rank.King, faceUp: true, id: 'ck' }];
      const result = engine.move(
        { type: 'tableau', pileIndex: 0, cardIndex: 1 },
        { type: 'tableau', pileIndex: 1 }
      );
      expect(result.success).toBe(true);
      expect(engine.getState().tableau[0][0].faceUp).toBe(true);
    });

    test('single face-up card under face-down cards can move to a valid spot', () => {
      const state = engine.getState() as any;
      // A face-up Queen buried under face-down cards; the only legal target is
      // a King. The run check must not reject a single-card move.
      state.tableau[0] = [
        { suit: Suit.Spades, rank: Rank.King, faceUp: false, id: 'sd' },
        { suit: Suit.Hearts, rank: Rank.Queen, faceUp: true, id: 'hq' }
      ];
      state.tableau[1] = [{ suit: Suit.Clubs, rank: Rank.King, faceUp: true, id: 'ck' }];
      const result = engine.move(
        { type: 'tableau', pileIndex: 0, cardIndex: 1 },
        { type: 'tableau', pileIndex: 1 }
      );
      expect(result.success).toBe(true);
      expect(engine.getState().tableau[1].length).toBe(2);
    });

    test('multi-card run that is not a valid sequence is rejected', () => {
      const state = engine.getState() as any;
      // Two face-up cards that do NOT form a descending alternating run.
      state.tableau[0] = [
        { suit: Suit.Hearts, rank: Rank.Seven, faceUp: true, id: 'h7' },
        { suit: Suit.Spades, rank: Rank.Seven, faceUp: true, id: 's7' }
      ];
      state.tableau[1] = [{ suit: Suit.Clubs, rank: Rank.King, faceUp: true, id: 'ck' }];
      const result = engine.move(
        { type: 'tableau', pileIndex: 0, cardIndex: 0 },
        { type: 'tableau', pileIndex: 1 }
      );
      expect(result.success).toBe(false);
    });
  });

  describe('Undo', () => {
    test('undo reverses a move', () => {
      const state = engine.getState() as any;
      state.tableau[0] = [{ suit: Suit.Hearts, rank: Rank.Ace, faceUp: true, id: 'ha' }];
      engine.move({ type: 'tableau', pileIndex: 0, cardIndex: 0 }, { type: 'foundation', pileIndex: 0 });
      expect(engine.getState().foundations[0].length).toBe(1);
      
      const undoResult = engine.undo();
      expect(undoResult.success).toBe(true);
      expect(engine.getState().foundations[0].length).toBe(0);
    });

    test('undo fails when no history', () => {
      const fresh = new KlondikeEngine();
      fresh.newGame();
      expect(fresh.undo().success).toBe(false);
    });
  });

  describe('Win detection', () => {
    test('game is not won at start', () => {
      expect(engine.getState().isWon).toBe(false);
    });

    test('game is won when all foundations complete', () => {
      const state = engine.getState() as any;
      const suits = [Suit.Spades, Suit.Hearts, Suit.Diamonds, Suit.Clubs];
      for (let s = 0; s < 4; s++) {
        state.foundations[s] = [];
        for (let r = 1; r <= 13; r++) {
          state.foundations[s].push({ suit: suits[s], rank: r, faceUp: true, id: `f-${s}-${r}` });
        }
      }
      expect(engine.checkWin()).toBe(true);
      expect(engine.getState().isWon).toBe(true);
    });
  });

  describe('Legal moves and auto-collect', () => {
    test('getLegalMoves returns array', () => {
      expect(Array.isArray(engine.getLegalMoves())).toBe(true);
    });

    test('autoCollect moves available cards to foundations', () => {
      const state = engine.getState() as any;
      // Clear other columns to avoid random dealt aces interfering
      for (let i = 2; i < 7; i++) state.tableau[i] = [];
      state.tableau[0] = [{ suit: Suit.Hearts, rank: Rank.Ace, faceUp: true, id: 'ha' }];
      state.tableau[1] = [{ suit: Suit.Spades, rank: Rank.Ace, faceUp: true, id: 'sa' }];
      const moved = engine.autoCollect();
      expect(moved).toBe(2);
    });

    test('autoCollect returns 0 when nothing to collect', () => {
      const state = engine.getState() as any;
      state.tableau = state.tableau.map((pile: any[]) =>
        pile.map(c => ({ ...c, rank: Rank.King }))
      );
      state.waste = [];
      expect(engine.autoCollect()).toBe(0);
    });
  });
});