/**
 * Spider Solitaire - 1 or 2 decks, build descending same-suit sequences.
 */

import { GameEngine, MoveSource, MoveTarget, Move, MoveResult } from './engine';
import { Card, Rank, UserSettings } from './types';
import { isValidRun } from './deck';

export class SpiderEngine extends GameEngine {
  private completedSequences: number = 0;

  constructor(settings: Partial<UserSettings> = {}) {
    super({ ...settings, variant: settings.variant || 'spider' });
  }

  protected deal(deck: Card[]): void {
    this.state.tableau = [];
    this.state.stock = [];
    this.completedSequences = 0;

    const isSpiderette = this.state.variant === 'spiderette';
    const numColumns = isSpiderette ? 5 : 10;

    let deckIndex = 0;
    for (let col = 0; col < numColumns; col++) {
      const pile: Card[] = [];
      const count = (isSpiderette && col === 0) ? 6 : (isSpiderette ? 5 : (col < 4 ? 6 : 5));
      for (let row = 0; row < count; row++) {
        const card = { ...deck[deckIndex++] };
        card.faceUp = (row === count - 1);
        pile.push(card);
      }
      this.state.tableau.push(pile);
    }

    this.state.stock = deck.slice(deckIndex).map(c => ({ ...c, faceUp: false }));
    this.state.foundations = [];
  }

  drawFromStock(): MoveResult {
    if (this.state.stock.length === 0) {
      return { success: false, message: 'No cards left in stock' };
    }

    for (const pile of this.state.tableau) {
      if (pile.length === 0) {
        return { success: false, message: 'Fill all empty columns before dealing' };
      }
    }

    this.saveSnapshot();
    const numToDeal = Math.min(this.state.tableau.length, this.state.stock.length);

    for (let i = 0; i < numToDeal; i++) {
      const card = this.state.stock.pop()!;
      card.faceUp = true;
      this.state.tableau[i].push(card);
    }

    this.state.moves++;
    this.checkAndRemoveSequences();
    return { success: true };
  }

  move(from: MoveSource, to: MoveTarget): MoveResult {
    if (this.state.isWon) {
      return { success: false, message: 'Game already won' };
    }

    const sourceCards = this.getMoveCards(from);
    if (!sourceCards || sourceCards.length === 0) {
      return { success: false, message: 'Invalid source' };
    }

    if (!isValidRun(sourceCards, true)) {
      return { success: false, message: 'Invalid sequence (must be same suit, descending)' };
    }

    const targetPile = this.state.tableau[to.pileIndex];
    if (!targetPile) {
      return { success: false, message: 'Invalid column' };
    }

    if (from.type === 'tableau' && from.pileIndex === to.pileIndex) {
      return { success: false, message: 'Cannot move to same pile' };
    }

    if (targetPile.length > 0) {
      const topCard = targetPile[targetPile.length - 1];
      if (sourceCards[0].rank !== topCard.rank + 1) {
        return { success: false, message: 'Card must be one rank lower than target' };
      }
    }

    this.saveSnapshot();
    this.removeCardsFromSource(from, sourceCards.length);
    targetPile.push(...sourceCards.map(c => ({ ...c })));
    this.state.moves++;

    if (from.type === 'tableau') {
      const srcPile = this.state.tableau[from.pileIndex];
      if (srcPile.length > 0 && !srcPile[srcPile.length - 1].faceUp) {
        srcPile[srcPile.length - 1].faceUp = true;
        this.addScore(5);
      }
    }

    const removed = this.checkAndRemoveSequences();
    const won = this.checkWin();
    return { success: true, won, message: removed > 0 ? `Removed ${removed} sequence(s)!` : undefined };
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

  private removeCardsFromSource(from: MoveSource, count: number): void {
    if (from.type === 'tableau') {
      this.state.tableau[from.pileIndex].splice(-count, count);
    }
  }

  private checkAndRemoveSequences(): number {
    let removed = 0;
    let found = true;

    while (found) {
      found = false;
      for (let col = 0; col < this.state.tableau.length; col++) {
        const pile = this.state.tableau[col];
        if (pile.length < 13) continue;

        const start = pile.length - 13;
        let valid = true;
        const suit = pile[start].suit;

        if (pile[start].rank !== Rank.King) continue;

        for (let i = 0; i < 13; i++) {
          const card = pile[start + i];
          if (!card.faceUp || card.suit !== suit || card.rank !== Rank.King - i) {
            valid = false;
            break;
          }
        }

        if (valid) {
          pile.splice(start, 13);
          this.completedSequences++;
          removed++;
          this.addScore(100);

          if (pile.length > 0 && !pile[pile.length - 1].faceUp) {
            pile[pile.length - 1].faceUp = true;
            this.addScore(5);
          }
          found = true;
        }
      }
    }

    return removed;
  }

  checkWin(): boolean {
    const won = this.completedSequences >= 8;
    if (won) this.state.isWon = true;
    return won;
  }

  checkStuck(): boolean {
    if (this.state.stock.length > 0) return false;
    return this.getLegalMoves().length === 0;
  }

  getLegalMoves(): Move[] {
    const moves: Move[] = [];

    for (let col = 0; col < this.state.tableau.length; col++) {
      const pile = this.state.tableau[col];

      for (let idx = pile.length - 1; idx >= 0; idx--) {
        if (!pile[idx].faceUp) break;

        const run = pile.slice(idx);
        if (!isValidRun(run, true)) break;

        const card = run[0];

        for (let target = 0; target < this.state.tableau.length; target++) {
          if (target === col) continue;
          const targetPile = this.state.tableau[target];

          if (targetPile.length === 0) {
            if (idx === 0) continue;
            moves.push({
              from: { type: 'tableau', pileIndex: col, cardIndex: idx },
              to: { type: 'tableau', pileIndex: target }
            });
          } else {
            const top = targetPile[targetPile.length - 1];
            if (card.rank === top.rank + 1) {
              moves.push({
                from: { type: 'tableau', pileIndex: col, cardIndex: idx },
                to: { type: 'tableau', pileIndex: target }
              });
            }
          }
        }
        break;
      }
    }

    return moves;
  }

  autoCollect(): number {
    return 0;
  }

  undo(): MoveResult {
    if (!this.restoreSnapshot()) {
      return { success: false, message: 'Nothing to undo' };
    }
    return { success: true };
  }

  getCompletedSequences(): number {
    return this.completedSequences;
  }
}