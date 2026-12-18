/**
 * FreeCell Solitaire - all cards face-up, 4 free cells, 8 columns.
 */

import { GameEngine, MoveSource, MoveTarget, Move, MoveResult } from './engine';
import { Card, UserSettings } from './types';
import { canPlaceOnFoundation, canStackOnSequence, isValidRun } from './deck';

export class FreeCellEngine extends GameEngine {
  private freeCells: (Card | null)[] = [null, null, null, null];

  constructor(settings: Partial<UserSettings> = {}) {
    super({ ...settings, variant: 'freecell' });
  }

  protected deal(deck: Card[]): void {
    this.state.tableau = [];
    this.state.stock = [];
    this.freeCells = [null, null, null, null];

    let deckIndex = 0;
    for (let col = 0; col < 8; col++) {
      const pile: Card[] = [];
      const count = col < 4 ? 7 : 6;
      for (let row = 0; row < count; row++) {
        pile.push({ ...deck[deckIndex++], faceUp: true });
      }
      this.state.tableau.push(pile);
    }

    this.state.foundations = [[], [], [], []];
  }

  drawFromStock(): MoveResult {
    return { success: false, message: 'FreeCell has no stock pile' };
  }

  getFreeCells(): (Card | null)[] {
    return [...this.freeCells];
  }

  private getMoveCards(from: MoveSource): Card[] | null {
    if (from.type === 'tableau') {
      const pile = this.state.tableau[from.pileIndex];
      if (!pile) return null;
      const idx = from.cardIndex ?? pile.length - 1;
      if (idx < 0 || idx >= pile.length) return null;
      return pile.slice(idx);
    }
    return null;
  }

  private canPlaceOnPile(card: Card, pile: Card[]): boolean {
    if (pile.length === 0) return true;
    return canStackOnSequence(card, pile[pile.length - 1]);
  }

  private removeCardsFromSource(from: MoveSource, count: number): void {
    if (from.type === 'tableau') {
      this.state.tableau[from.pileIndex].splice(-count, count);
    }
  }

  move(from: MoveSource, to: MoveTarget): MoveResult {
    if (this.state.isWon) {
      return { success: false, message: 'Game already won' };
    }

    const sourceCards = this.getMoveCards(from);
    if (!sourceCards || sourceCards.length === 0) {
      return { success: false, message: 'Invalid source' };
    }

    if (!isValidRun(sourceCards, false)) {
      return { success: false, message: 'Invalid sequence' };
    }

    if (to.type === 'foundation') {
      if (sourceCards.length > 1) {
        return { success: false, message: 'Only single cards to foundations' };
      }
      const foundation = this.state.foundations[to.pileIndex];
      if (!foundation || !canPlaceOnFoundation(sourceCards[0], foundation)) {
        return { success: false, message: 'Cannot place on foundation' };
      }
      this.saveSnapshot();
      this.removeCardsFromSource(from, 1);
      foundation.push({ ...sourceCards[0], faceUp: true });
      this.state.moves++;
      this.addScore(10);
      const won = this.checkWin();
      return { success: true, won };
    }

    if (to.type === 'freecell') {
      if (sourceCards.length > 1) {
        return { success: false, message: 'Only single cards to free cells' };
      }
      const emptyIdx = this.freeCells.indexOf(null);
      if (emptyIdx === -1) {
        return { success: false, message: 'No free cells available' };
      }
      this.saveSnapshot();
      this.removeCardsFromSource(from, 1);
      this.freeCells[emptyIdx] = sourceCards[0];
      this.state.moves++;
      return { success: true };
    }

    if (to.type === 'tableau') {
      const targetPile = this.state.tableau[to.pileIndex];
      if (!targetPile) return { success: false, message: 'Invalid column' };
      if (from.type === 'tableau' && from.pileIndex === to.pileIndex) {
        return { success: false, message: 'Cannot move to same pile' };
      }
      if (!this.canPlaceOnPile(sourceCards[0], targetPile)) {
        return { success: false, message: 'Cannot place there' };
      }

      // Supermove check
      const emptyCells = this.freeCells.filter(c => c === null).length;
      const emptyColumns = this.state.tableau.filter((p, i) =>
        p.length === 0 && !(from.type === 'tableau' && i === from.pileIndex)
      ).length;
      const maxMovable = (emptyCells + 1) * Math.pow(2, emptyColumns);

      if (sourceCards.length > maxMovable) {
        return { success: false, message: `Too many cards to move (max ${maxMovable})` };
      }

      this.saveSnapshot();
      this.removeCardsFromSource(from, sourceCards.length);
      targetPile.push(...sourceCards.map(c => ({ ...c })));
      this.state.moves++;
      this.addScore(5);
      return { success: true };
    }

    return { success: false, message: 'Invalid target' };
  }

  moveFromFreeCell(freeCellIndex: number, targetPileIndex: number): MoveResult {
    const card = this.freeCells[freeCellIndex];
    if (!card) {
      return { success: false, message: 'Free cell is empty' };
    }

    const targetPile = this.state.tableau[targetPileIndex];
    if (!this.canPlaceOnPile(card, targetPile)) {
      return { success: false, message: 'Cannot place card there' };
    }

    this.saveSnapshot();
    this.freeCells[freeCellIndex] = null;
    targetPile.push(card);
    this.state.moves++;
    return { success: true };
  }

  checkWin(): boolean {
    const won = this.state.foundations.length === 4 &&
      this.state.foundations.every(f => f.length === 13);
    if (won) this.state.isWon = true;
    return won;
  }

  checkStuck(): boolean {
    return this.getLegalMoves().length === 0;
  }

  getLegalMoves(): Move[] {
    const moves: Move[] = [];

    for (let col = 0; col < this.state.tableau.length; col++) {
      const pile = this.state.tableau[col];

      for (let idx = 0; idx < pile.length; idx++) {
        const run = pile.slice(idx);
        if (!isValidRun(run, false)) continue;

        const card = run[0];

        if (idx === pile.length - 1) {
          for (let i = 0; i < this.state.foundations.length; i++) {
            if (canPlaceOnFoundation(card, this.state.foundations[i])) {
              moves.push({
                from: { type: 'tableau', pileIndex: col, cardIndex: idx },
                to: { type: 'foundation', pileIndex: i }
              });
            }
          }
        }

        for (let target = 0; target < this.state.tableau.length; target++) {
          if (target === col) continue;
          if (this.canPlaceOnPile(card, this.state.tableau[target])) {
            moves.push({
              from: { type: 'tableau', pileIndex: col, cardIndex: idx },
              to: { type: 'tableau', pileIndex: target }
            });
          }
        }

        if (idx === pile.length - 1 && this.freeCells.includes(null)) {
          moves.push({
            from: { type: 'tableau', pileIndex: col, cardIndex: idx },
            to: { type: 'freecell', pileIndex: this.freeCells.indexOf(null) }
          });
        }
      }
    }

    return moves;
  }

  autoCollect(): number {
    let moved = 0;
    let found = true;

    while (found) {
      found = false;
      for (let col = 0; col < this.state.tableau.length; col++) {
        const pile = this.state.tableau[col];
        if (pile.length === 0) continue;
        const card = pile[pile.length - 1];

        for (let i = 0; i < this.state.foundations.length; i++) {
          if (canPlaceOnFoundation(card, this.state.foundations[i])) {
            pile.pop();
            this.state.foundations[i].push({ ...card, faceUp: true });
            moved++;
            found = true;
            this.addScore(10);
            break;
          }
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
    return { success: true };
  }
}