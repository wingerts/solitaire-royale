/**
 * Regression tests for draw / undo consistency.
 *
 * Reproduces the reported bug: in draw-3 mode, drawing cards, undoing,
 * and drawing again appeared to change the order of the cards.
 */

import { KlondikeEngine } from '../../src/shared/klondike';
import { Rank, Suit } from '../../src/shared/types';

describe('Draw / Undo consistency', () => {
  test('draw-3 then undo then draw-3 yields identical waste and stock', () => {
    const engine = new KlondikeEngine({ variant: 'klondike', drawMode: 3 });
    engine.newGame();

    engine.drawFromStock();
    const wasteAfterDraw = JSON.parse(JSON.stringify(engine.getState().waste));
    const stockAfterDraw = JSON.parse(JSON.stringify(engine.getState().stock));

    expect(engine.undo().success).toBe(true);
    engine.drawFromStock();

    expect(engine.getState().waste).toEqual(wasteAfterDraw);
    expect(engine.getState().stock).toEqual(stockAfterDraw);
  });

  test('multiple draws then undo all then re-draw yields identical sequence', () => {
    const engine = new KlondikeEngine({ variant: 'klondike', drawMode: 3 });
    engine.newGame();

    const wasteSnapshots: any[] = [];
    for (let i = 0; i < 3; i++) {
      engine.drawFromStock();
      wasteSnapshots.push(JSON.parse(JSON.stringify(engine.getState().waste)));
    }

    for (let i = 0; i < 3; i++) {
      expect(engine.undo().success).toBe(true);
    }

    for (let i = 0; i < 3; i++) {
      engine.drawFromStock();
      expect(engine.getState().waste).toEqual(wasteSnapshots[i]);
    }
  });

  test('recycle then undo then recycle yields identical stock', () => {
    const engine = new KlondikeEngine({ variant: 'klondike', drawMode: 3 });
    engine.newGame();

    // 24 stock cards, draw 3 at a time -> 8 draws empties the stock
    for (let i = 0; i < 8; i++) engine.drawFromStock();
    expect(engine.getState().stock.length).toBe(0);

    engine.drawFromStock(); // recycle waste back into stock
    const stockAfterRecycle = JSON.parse(JSON.stringify(engine.getState().stock));

    engine.undo(); // undo the recycle
    engine.drawFromStock(); // recycle again

    expect(engine.getState().stock).toEqual(stockAfterRecycle);
  });

  test('undo after a draw restores the exact pre-draw state', () => {
    const engine = new KlondikeEngine({ variant: 'klondike', drawMode: 3 });
    engine.newGame();

    const before = JSON.parse(JSON.stringify(engine.getState()));
    engine.drawFromStock();
    engine.undo();
    const after = JSON.parse(JSON.stringify(engine.getState()));

    // timeElapsed may differ due to the timer tick, so compare card piles only
    expect(after.stock).toEqual(before.stock);
    expect(after.waste).toEqual(before.waste);
    expect(after.tableau).toEqual(before.tableau);
    expect(after.foundations).toEqual(before.foundations);
  });

  test('autoCollect is undoable', () => {
    const engine = new KlondikeEngine({ variant: 'klondike', drawMode: 3 });
    engine.newGame();
    const state = engine.getState() as any;
    // Isolate a single ace so autoCollect has exactly one card to move
    for (let i = 1; i < 7; i++) state.tableau[i] = [];
    state.tableau[0] = [{ suit: Suit.Hearts, rank: Rank.Ace, faceUp: true, id: 'ha' }];

    expect(engine.autoCollect()).toBe(1);
    expect(engine.getState().foundations[0].length).toBe(1);

    // Undo should put the ace back on the tableau and clear the foundation
    expect(engine.undo().success).toBe(true);
    expect(engine.getState().foundations[0].length).toBe(0);
    expect(engine.getState().tableau[0].length).toBe(1);
  });

  test('autoCollect that moves nothing leaves the undo stack unchanged', () => {
    const engine = new KlondikeEngine({ variant: 'klondike', drawMode: 3 });
    engine.newGame();
    const state = engine.getState() as any;
    // All kings face-up: nothing can be collected
    state.tableau = state.tableau.map((pile: any[]) =>
      pile.map(c => ({ ...c, rank: Rank.King, faceUp: true }))
    );
    state.waste = [];

    expect(engine.autoCollect()).toBe(0);

    // No snapshot should have been added, so there is nothing to undo
    expect(engine.undo().success).toBe(false);
  });

  test('undo can step all the way back to the deal (beyond the old 200-move cap)', () => {
    const engine = new KlondikeEngine({ variant: 'klondike', drawMode: 1 });
    engine.newGame();

    // 250 draws (with recycling) — more than the old 200-snapshot cap
    for (let i = 0; i < 250; i++) {
      engine.drawFromStock();
    }

    // Every single undo must succeed, all the way back to the start
    for (let i = 0; i < 250; i++) {
      expect(engine.undo().success).toBe(true);
    }

    const state = engine.getState();
    expect(state.stock.length).toBe(24);
    expect(state.waste.length).toBe(0);
    expect(state.tableau.map(t => t.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);

    // Nothing left to undo past the deal
    expect(engine.undo().success).toBe(false);
  });

  test('starting a new game clears the undo history', () => {
    const engine = new KlondikeEngine({ variant: 'klondike', drawMode: 1 });
    engine.newGame();
    engine.drawFromStock();
    engine.drawFromStock();

    engine.newGame(); // fresh deal — undo history should be reset

    expect(engine.undo().success).toBe(false);
  });
});