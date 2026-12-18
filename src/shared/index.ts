/**
 * Engine factory - creates the appropriate game engine for a variant.
 */

import { GameEngine } from './engine';
import { KlondikeEngine } from './klondike';
import { SpiderEngine } from './spider';
import { FreeCellEngine } from './freecell';
import { GolfEngine } from './golf';
import { YukonEngine } from './yukon';
import { GameVariant, UserSettings } from './types';

export function createEngine(settings: Partial<UserSettings> = {}): GameEngine {
  const variant = settings.variant || 'klondike';
  
  switch (variant) {
    case 'klondike':
      return new KlondikeEngine(settings);
    case 'spider':
    case 'spiderette':
      return new SpiderEngine(settings);
    case 'freecell':
      return new FreeCellEngine(settings);
    case 'golf':
      return new GolfEngine(settings);
    case 'yukon':
      return new YukonEngine(settings);
    default:
      return new KlondikeEngine(settings);
  }
}

export { GameEngine } from './engine';
export { KlondikeEngine } from './klondike';
export { SpiderEngine } from './spider';
export { FreeCellEngine } from './freecell';
export { GolfEngine } from './golf';
export { YukonEngine } from './yukon';
export * from './types';
export * from './deck';