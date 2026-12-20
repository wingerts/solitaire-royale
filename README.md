# Solitaire Royale

A beautiful, feature-rich solitaire game built with Electron and TypeScript, featuring realistic card animations, multiple game variants, and native builds for Windows, Linux, and macOS.

## Features

- **6 Game Variants**: Klondike (Classic), Spider, Spiderette, FreeCell, Golf, and Yukon Suite
- **Realistic Card Rendering**: High-quality CSS-based card graphics with proper suits, ranks, and face cards
- **Smooth Animations**: Card dealing, moving, flipping, and celebration animations with configurable speed
- **Drag & Drop**: Intuitive mouse-based card movement with visual feedback
- **Click-to-Move**: Click a card then click a destination, or double-click to auto-move to foundation
- **Persistent Settings**: Game variant, theme, draw mode, and preferences saved between sessions
- **4 Themes**: Classic Green, Ocean Blue, Rich Wood, and Dark Slate
- **Keyboard Shortcuts**: N (new game), U/Z (undo), H (hint), A (auto-collect), D (draw), Esc (deselect)
- **Hints System**: Get suggestions for your next move
- **Auto-Collect**: Automatically move cards to foundations
- **Undo**: Full undo history for every game
- **Win Detection & Celebration**: Automatic win detection with celebration modal

## Game Variants

| Variant | Decks | Description |
|---------|-------|-------------|
| Klondike | 1 | The classic solitaire. Build foundations A→K by suit. |
| Spider | 2 | Build descending same-suit sequences. Remove K→A runs. |
| Spiderette | 1 | One-deck Spider with 5 columns. |
| FreeCell | 1 | All cards face-up. Use 4 free cells to maneuver. |
| Golf | 1 | Discard cards one rank higher or lower than the waste. |
| Yukon | 1 | Klondike-like with all cards face-up and overlapping columns. |

## Development

### Prerequisites

- Node.js 20+
- Docker (for containerized builds)

### Setup

```bash
npm install
npm run build
npm start
```

### Running Tests

```bash
# Unit tests
npm test

# E2E tests (requires display)
npm run test:e2e

# In Docker (no display needed)
docker compose -f docker/docker-compose.yml run test-unit
```

### Building Distributables

```bash
# Linux AppImage
npm run dist:linux

# Windows NSIS installer + portable
npm run dist:win

# macOS DMG (requires macOS)
npm run dist:mac

# Or build in Docker for Linux
docker compose -f docker/docker-compose.yml run build-linux
```

## Project Structure

```
solitare/
├── src/
│   ├── main/           # Electron main process
│   │   ├── main.ts     # App lifecycle, IPC handlers
│   │   ├── preload.ts  # Context bridge API
│   │   └── settings.ts # JSON file-based settings persistence
│   ├── renderer/       # Game UI (HTML/CSS/JS)
│   │   ├── index.html
│   │   ├── styles/main.css
│   │   └── js/
│   │       ├── cards.js      # Card rendering
│   │       ├── animation.js  # Animation system
│   │       ├── game-ui.js    # Board rendering & interaction
│   │       └── app.js        # App coordination
│   └── shared/         # Game engine (isomorphic)
│       ├── types.ts    # Core type definitions
│       ├── deck.ts     # Deck utilities & rules
│       ├── engine.ts   # Abstract base engine
│       ├── klondike.ts # Klondike implementation
│       ├── spider.ts   # Spider/Spiderette implementation
│       ├── freecell.ts # FreeCell implementation
│       ├── golf.ts     # Golf implementation
│       ├── yukon.ts    # Yukon implementation
│       └── index.ts    # Engine factory & exports
├── tests/
│   ├── unit/           # Jest unit tests
│   └── e2e/            # Playwright E2E tests
├── docker/             # Docker build environment
├── scripts/            # Build scripts
└── build/              # App icons
```

## Architecture

- **Game Engine**: Pure TypeScript, no DOM dependencies — runs in both Node.js (tests) and Electron (production)
- **IPC Architecture**: Renderer communicates with main process via contextBridge for security
- **State Management**: Engine holds authoritative game state; renderer is a view layer
- **Settings**: Persisted to `userData/settings.json` via simple file I/O

## Card Artwork

Card faces use the free **"Playing Cards"** set by **Lanea Zimmerman** (CC-BY 4.0, [opengameart.org/content/playing-cards](https://opengameart.org/content/playing-cards)), bundled unmodified as PNGs in `src/renderer/assets/cards/` — the J/Q/K use the set's traditional two-way court variant (the archive's `*2` files). The card back is original procedural SVG artwork. Full attribution in [CREDITS.md](CREDITS.md).

## License

MIT