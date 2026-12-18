/**
 * Golf Solitaire - discard cards one rank higher or lower than waste.
 */

import { GameEngine, MoveSource, MoveTarget, Move, MoveResult } from './engine';
import { Card, Rank, UserSettings } from './types';

export class GolfEngine extends GameEngine {
  private score = 0; // Golf uses strokes as score (lower is better)

  constructor(settings: Partial<UserSettings> = {}) {
    super({ ...settings, variant: 'golf' });
  }

  protected deal(deck: Card[]): void {
    this.state.tableau = [];
    this.state.stock = [];
    this.state.foundations = [];
    this.score = 0;

    // Golf: 28 cards in 7 columns of 4, rest in stock
    // Actually classic Golf: 7x4=28 face-up tableau + 1 foundation pile + 24 stock... 
    // Standard: 5 columns x 4 rows = 20 face-up, 1 waste, 31 stock. Let's use:
    // 7 columns of 4 cards (28), all face-up. Remaining 24 to stock.
    let deckIndex = 0;
    for (let col = 0; col < 7; col++) {
      const pile: Card[] = [];
      for (let row = 0; row < 4; row++) {
        pile.push({ ...deck[deckIndex++], faceUp: true });
      }
      this.state.tableau.push(pile);
    }

    this.state.stock = deck.slice(deckIndex).map(c => ({ ...c, faceUp: false }));
    this.state.foundations = [[]]; // single waste/foundation pile
  }

  drawFromStock(): MoveResult {
    if (this.state.stock.length === 0) {
      return { success: false, message: 'No cards left in stock' };
    }

    this.saveSnapshot();
    const card = this.state.stock.pop()!;
    card.faceUp = true;
    this.state.foundations[0].push(card);
    this.state.moves++;
    return { success: true };
  }

  move(from: MoveSource, to: MoveTarget): MoveResult {
    if (this.state.isWon) {
      return { success: false, message: 'Game already won' };
    }

    if (from.type !== 'tableau') {
      return { success: false, message: 'Can only move from tableau' };
    }

    const pile = this.state.tableau[from.pileIndex];
    if (!pile || pile.length === 0) {
      return { success: false, message: 'Empty column' };
    }

    const card = pile[pile.length - 1];
    const wasteTop = this.state.foundations[0];
    
    if (wasteTop.length === 0) {
      return { success: false, message: 'No waste card to match' };
    }

    const wasteCard = wasteTop[wasteTop.length - 1];
    
    // Can play if same rank or adjacent rank
    const rankDiff = Math.abs(card.rank - wasteCard.rank);
    if (rankDiff !== 0 && rankDiff !== 1) {
      return { success: false, message: 'Card must be same rank or one apart' };
    }

    this.saveSnapshot();
    pile.pop();
    this.state.foundations[0].push({ ...card, faceUp: true });
    this.state.moves++;
    this.score++;
    this.state.score = this.score;

    // Flip exposed card
    if (pile.length > 0 && !pile[pile.length - 1].faceUp) {
      pile[pile.length - 1].faceUp = true;
    }

    const won = this.checkWin();
    return { success: true, won };
  }

  checkWin(): boolean {
    // Win when all tableau cards are cleared
    const won = this.state.tableau.every(pile => pile.length === 0);
    if (won) this.state.isWon = true;
    return won;
  }

  checkStuck(): boolean {
    if (this.state.stock.length > 0) return false;
    return this.getLegalMoves().length === 0;
  }

  getLegalMoves(): Move[] {
    const moves: Move[] = [];
    const wasteTop = this.state.foundations[0];
    if (wasteTop.length === 0) return moves;

    const wasteCard = wasteTop[wasteTop.length - 1];

    for (let col = 0; col < this.state.tableau.length; col++) {
      const pile = this.state.tableau[col];
      if (pile.length === 0) continue;

      const card = pile[pile.length - 1];
      const rankDiff = Math.abs(card.rank - wasteCard.rank);

      if (rankDiff === 0 || rankDiff === 1) {
        moves.push({
          from: { type: 'tableau', pileIndex: col },
          to: { type: 'foundation', pileIndex: 0 }
        });
      }
    }

    return moves;
  }

  autoCollect(): number {
    let moved = 0;
    let found = true;

    while (found) {
      found = false;
      const wasteTop = this.state.foundations[0];
      if (wasteTop.length === 0) break;
      const wasteCard = wasteTop[wasteTop.length - 1];

      for (let col = 0; col < this.state.tableau.length; col++) {
        const pile = this.state.tableau[col];
        if (pile.length === 0) continue;
        const card = pile[pile.length - 1];
        const rankDiff = Math.abs(card.rank - wasteCard.rank);

        if (rankDiff === 0 || rankDiff === 1) {
          pile.pop();
          this.state.foundations[0].push({ ...card, faceUp: true });
          moved++;
          found = true;
          this.score++;
          this.state.score = this.score;
          if (pile.length > 0 && !pile[pile.length - 1].faceUp) {
            pile[pile.length - 1].faceUp = true;
          }
          break;
        }
      }
    }

    if (moved > 0) this.checkWin();
    return moved;
  }

  undo(): MoveResult {
    if (!this.restoreSnapshot()) {
      return { success: false, message: 'Nothing to undo' };
    }
    this.score = this.state.score;
    return { success: true };
  }

  getStrokeCount(): number {
    return this.score;
  }
}