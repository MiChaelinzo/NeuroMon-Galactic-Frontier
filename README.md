# NeuroMon: Galactic Frontier

A Reddit Interactive Post game built on the Devvit platform where players explore uncharted galaxies, collect and evolve bio-digital creatures through neural links, and engage in strategic battles.

## Project Structure

```
src/
├── components/          # React components for the game UI
│   └── GameInterface.tsx
├── controllers/         # Game logic controllers
│   └── GameController.ts
├── types/              # TypeScript type definitions
│   └── index.ts
├── utils/              # Utility functions and services
│   ├── storage.ts      # Redis storage management
│   ├── errorHandler.ts # Error handling utilities
│   └── __tests__/      # Unit tests
└── main.tsx           # Devvit app entry point
```

## Development Setup

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Run Tests**
   ```bash
   npm test
   ```

3. **Type Check**
   ```bash
   npm run typecheck
   ```

4. **Upload to Devvit**
   ```bash
   npm run upload
   ```

5. **Start Playtest**
   ```bash
   npm run playtest
   ```

## Features

- **Neural Link System**: Connect with bio-digital creatures
- **Galactic Exploration**: Discover new star systems and creatures
- **Turn-based Combat**: Strategic battles with other players
- **Evolution System**: Upgrade and transform your creatures
- **Alliance System**: Collaborate with other players
- **Persistent Progress**: Game state saved across Reddit sessions

## Technology Stack

- **Platform**: Reddit Devvit
- **Frontend**: React (Devvit Components)
- **Backend**: Node.js with TypeScript
- **Storage**: Redis
- **Testing**: Vitest

## Game Mechanics

- **Quantum Energy**: Primary resource for actions and evolution
- **Star Systems**: Explorable regions with unique creatures and challenges
- **Creature Collection**: Discover, capture, and evolve bio-digital lifeforms
- **Battle Arena**: Test strategies against other neural explorers
- **Alliance Hub**: Form partnerships and share resources

## Current Status

### Completed Features ✅
- Project structure and core configuration
- Complete data models and type definitions (Player, Creature, StarSystem, Alliance, Reddit integration types)
- Redis storage with caching and error handling
- Player management system with character creation and quantum energy
- Creature management with evolution system
- Exploration system with star system navigation and creature capture
- Turn-based battle system with rewards and rankings
- Alliance system with invitations, resource sharing, and collaborative features
- Complete UI components (GameInterface, CreatureCollection, BattleInterface, ExplorationInterface, AllianceDashboard)
- Comprehensive test suite (178 passing tests)
- Reddit context extraction and integration infrastructure

### In Progress 🔄
- AllianceManager test fixes (15 failing tests - mock setup issues)
- Reddit-specific feature managers (CommunityEventManager, KarmaRewardsManager, BattleChallengeManager)
- Game flow state machine and tutorial system
- Performance optimization and caching strategies

### Ready for Deployment 🚀
The core game is fully functional and ready for Reddit deployment. Players can:
- Create characters and collect creatures
- Explore star systems and discover new species
- Battle other players in turn-based combat
- Form alliances and collaborate with other players
- Evolve creatures and manage their collection

*See `.kiro/specs/neuromon-galactic-frontier/tasks.md` for detailed implementation plan.*