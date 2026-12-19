/**
 * Abstract base game engine. Handles common state management,
 * scoring, and win detection. Subclasses implement variant-specific rules.
 */

import {
  Card, GameState, MoveResult, UserSettings,
  GAME_RULES, DEFAULT_SETTINGS
} from './types';
import { createMultiDeck, shuffleDeck, resetCardIdCounter } from './deck';

// Re-export MoveResult so engines can import it from './engine'
export { MoveResult } from './types';

export abstract class GameEngine {
  protected state: GameState;
  protected settings: UserSettings;
  protected rules = GAME_RULES;

  constructor(settings: Partial<UserSettings> = {}) {
    this.settings = { ...DEFAULT_SETTINGS, ...settings };
    this.state = {
      variant: this.settings.variant,
      stock: [],
      waste: [],
      foundations: [],
      tableau: [],
      moves: 0,
      score: 0,
      timeElapsed: 0,
      isWon: false,
      isStuck: false
    };
  }

  getState(): Readonly<GameState> {
    return this.state;
  }

  getSettings(): Readonly<UserSettings> {
    return this.settings;
  }

  updateSettings(settings: Partial<UserSettings>): void {
    this.settings = { ...this.settings, ...settings };
  }

  /**
   * Initialize a new game. Must be called before any moves.
   */
  newGame(random?: () => number): void {
    resetCardIdCounter();
    this.history = []; // a fresh game starts with a clean undo history
    this.state.moves = 0;
    this.state.score = 0;
    this.state.timeElapsed = 0;
    this.state.isWon = false;
    this.state.isStuck = false;
    this.state.waste = [];
    this.state.foundations = [];
    
    const deckCount = this.rules[this.state.variant].deckCount;
    const deck = shuffleDeck(createMultiDeck(deckCount), random);
    
    this.deal(deck);
    this.afterDeal();
  }

  /** Variant-specific dealing logic */
  protected abstract deal(deck: Card[]): void;

  /** Hook called after dealing completes */
  protected afterDeal(): void {}

  /** Variant-specific move validation and execution */
  abstract move(from: MoveSource, to: MoveTarget): MoveResult;

  /** Draw cards from stock to waste */
  abstract drawFromStock(): MoveResult;

  /** Check if the game is won */
  abstract checkWin(): boolean;

  /** Check if no more moves are possible */
  abstract checkStuck(): boolean;

  /** Get all legal moves (for hints and stuck detection) */
  abstract getLegalMoves(): Move[];

  /** Undo the last move */
  abstract undo(): MoveResult;

  /** Auto-collect cards to foundations. Returns number of cards moved. */
  abstract autoCollect(): number;

  protected history: GameSnapshot[] = [];

  protected saveSnapshot(): void {
    // Store a full deep copy so Undo can step all the way back to the deal.
    // Solitaire games are finite and each snapshot is small, so the entire
    // history is kept rather than bounding it.
    this.history.push({
      state: JSON.parse(JSON.stringify(this.state)),
    });
  }

  protected restoreSnapshot(): boolean {
    const snapshot = this.history.pop();
    if (!snapshot) return false;
    this.state = JSON.parse(JSON.stringify(snapshot.state));
    return true;
  }

  protected addScore(points: number): void {
    if (this.settings.scoringMode === 'standard') {
      this.state.score = Math.max(0, this.state.score + points);
    }
  }

  tick(): void {
    if (this.settings.timerEnabled && !this.state.isWon) {
      this.state.timeElapsed++;
    }
  }
}

export interface MoveSource {
  type: 'stock' | 'waste' | 'foundation' | 'tableau';
  pileIndex: number;
  cardIndex?: number; // for tableau: index within pile (moves entire run from here)
}

export interface MoveTarget {
  type: 'foundation' | 'tableau' | 'freecell';
  pileIndex: number;
}

export interface Move {
  from: MoveSource;
  to: MoveTarget;
}

export interface GameSnapshot {
  state: GameState;
}