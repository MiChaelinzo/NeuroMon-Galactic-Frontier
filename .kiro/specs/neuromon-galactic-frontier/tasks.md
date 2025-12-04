# Implementation Plan

- [x] 1. Set up Devvit project structure and core configuration
  - Initialize Devvit project with required dependencies and TypeScript configuration
  - Configure Redis storage connection and basic error handling
  - Set up project directory structure for components, types, and utilities
  - Create basic Interactive Post entry point with placeholder UI
  - _Requirements: 6.1, 6.2_

- [x] 2. Implement core data models and type definitions
  - [x] 2.1 Create TypeScript interfaces for all game entities
    - Define Player, Creature, StarSystem, and Alliance interfaces
    - Create enums for creature types, star system categories, and game states
    - Implement validation schemas for data integrity
    - _Requirements: 1.3, 2.5, 6.3_

  - [x] 2.2 Implement creature species database and generation
    - Create static creature species data with stats, abilities, and evolution trees
    - Implement creature generation algorithms with randomized stats
    - Create creature rarity and discovery mechanics
    - _Requirements: 2.2, 4.3_

  - [x] 2.3 Design star system data and procedural generation
    - Create star system templates with different biomes and difficulty levels
    - Implement procedural generation for system layouts and creature spawns
    - Define unlock requirements and progression paths between systems
    - _Requirements: 2.1, 2.5_

- [x] 3. Build game state management and persistence layer
  - [x] 3.1 Implement StorageManager with Redis integration
    - Create player data serialization and storage operations
    - Implement caching layer for frequently accessed game data
    - Add data consistency checks and corruption recovery
    - _Requirements: 6.1, 6.2, 6.5_

  - [x] 3.2 Create player initialization and character creation system
    - Implement new player onboarding flow with starter creature assignment
    - Create player profile management and progression tracking
    - Add quantum energy management and resource allocation
    - _Requirements: 1.1, 1.2, 1.3, 1.4_

  - [x] 3.3 Implement GameController with action processing
    - Create central game controller orchestrating all systems
    - Implement user input routing and action processing pipeline
    - Add session management and error recovery mechanisms
    - _Requirements: 1.5, 6.1, 6.2_

- [x] 4. Implement creature management and collection system




  - [x] 4.1 Create CreatureManager with inventory operations


    - Implement creature collection storage and retrieval
    - Create creature stat calculation and ability management
    - Add creature naming and customization features
    - _Requirements: 1.2, 4.1, 4.4_

  - [x] 4.2 Build evolution system and progression mechanics


    - Implement evolution requirement validation and processing
    - Create stat transformation algorithms for evolved creatures
    - Add evolution tree navigation and unlock mechanics
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [x] 4.3 Create unit tests for creature operations


    - Test creature creation, evolution, and stat calculations
    - Validate evolution requirement checking and progression
    - Test creature collection management operations
    - _Requirements: 4.1, 4.2, 4.3_

- [x] 5. Develop exploration and discovery systems




  - [x] 5.1 Implement ExplorationSystem with star system navigation


    - Create star system discovery and unlock mechanics
    - Implement quantum energy consumption for exploration actions
    - Add encounter generation and creature discovery algorithms
    - _Requirements: 2.1, 2.2, 2.3, 2.5_

  - [x] 5.2 Create creature capture and taming mechanics


    - Implement capture probability calculations based on creature rarity
    - Create neural link establishment process for new creatures
    - Add capture failure handling and retry mechanisms
    - _Requirements: 2.4, 1.2_

  - [x] 5.3 Write integration tests for exploration features


    - Test star system generation and creature spawn mechanics
    - Validate capture probability calculations and success rates
    - Test quantum energy consumption and resource management
    - _Requirements: 2.1, 2.2, 2.3_

- [x] 6. Build battle system and combat mechanics




  - [x] 6.1 Implement BattleSystem with turn-based combat


    - Create battle initialization and matchmaking logic
    - Implement turn-based action processing and damage calculations
    - Add battle state management and real-time updates
    - _Requirements: 3.1, 3.2, 3.3_

  - [x] 6.2 Create battle rewards and experience system


    - Implement victory/defeat reward calculations
    - Add creature experience gain and level progression
    - Create ranking system and battle history tracking
    - _Requirements: 3.4, 3.5_

  - [x] 6.3 Write unit tests for battle mechanics


    - Test damage calculations and battle outcome determination
    - Validate experience gain and reward distribution
    - Test battle state transitions and error handling
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [x] 7. Implement alliance system and social features





  - [x] 7.1 Create AllianceManager with group operations


    - Implement alliance creation, invitation, and membership management
    - Create resource sharing mechanisms between alliance members
    - Add alliance-specific communication and coordination features
    - _Requirements: 5.1, 5.2, 5.3_

  - [x] 7.2 Build collaborative exploration and bonus systems


    - Implement alliance-based exploration bonuses and shared discoveries
    - Create alliance achievement tracking and leaderboards
    - Add alliance-wide events and challenges
    - _Requirements: 5.4, 5.5_

  - [x] 7.3 Write integration tests for alliance features


    - Test alliance creation, membership, and resource sharing
    - Validate collaborative bonuses and achievement tracking
    - Test alliance communication and coordination features
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 8. Develop user interface components
  - [x] 8.1 Create main game interface and navigation
    - Build primary game view with status displays and navigation menu
    - Implement responsive design for mobile and desktop Reddit clients
    - Add loading states and error handling for all UI interactions
    - _Requirements: 1.1, 1.5_

  - [x] 8.2 Build creature collection and management UI





    - Create creature inventory display with filtering and sorting
    - Implement creature detail views with stats and evolution options
    - Add creature management tools and organization features
    - _Requirements: 4.1, 4.5_

  - [x] 8.3 Implement battle interface and real-time updates





    - Create battle visualization with creature displays and action controls
    - Implement real-time battle state updates and turn indicators
    - Add battle results screens with rewards and experience display
    - _Requirements: 3.2, 3.4, 3.5_

  - [x] 8.4 Create exploration and discovery interface













    - Build star system map with navigation and discovery indicators
    - Implement encounter screens for creature capture and exploration
    - Add resource management displays and inventory tracking
    - _Requirements: 2.1, 2.4, 2.5_

  - [x] 8.5 Build alliance dashboard and social features
    - Create alliance member displays and management interfaces
    - Implement resource sharing controls and collaboration tools
    - Add alliance chat and communication features within Interactive Post
    - _Requirements: 5.2, 5.3, 5.5_

- [x] 9. Fix failing tests and improve error handling





  - [x] 9.1 Fix AllianceManager test failures







    - Fix error message handling to provide specific error details instead of generic messages
    - Implement missing methods: calculateExplorationBonus, shareDiscovery, createAllianceEvent, updateEventProgress, getAllianceAchievements
    - Fix alliance search and message retrieval functionality
    - Fix leadership transfer and alliance disbanding logic
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_



  - [x] 9.2 Fix PlayerManager and CaptureSystem test failures




    - Fix canAfford method to properly load and check player state
    - Improve error handling to show specific error messages instead of generic ones
    - Fix energy validation in capture system
    - _Requirements: 1.3, 2.4, 6.2_



  - [x] 9.3 Fix ExplorationSystem test failures



    - Improve error messages for insufficient energy and locked systems
    - Ensure error details are properly propagated to users
    - _Requirements: 2.1, 2.3, 6.2_


  - [x] 9.4 Fix AllianceDashboard component test failure




    - Fix component rendering test for alliance member dashboard
    - Ensure proper data loading and display in alliance UI
    - _Requirements: 5.2, 5.3_

- [-] 10. Fix remaining AllianceManager test failures
  - [ ] 10.1 Fix invitation system issues
    - In sendInvitation method: Load inviter's game state first, then check if they're in an alliance before checking permissions
    - Update permission check to verify inviter.role is 'leader' or 'officer' from the alliance.members array
    - In acceptInvitation method: Check invitation.expiresAt against current Date before checking status
    - Add specific error message "Invitation has expired" when Date.now() > invitation.expiresAt
    - Ensure invitation status transitions: pending -> accepted/rejected
    - Store invitation with proper expiration timestamp (e.g., 7 days from creation)
    - _Requirements: 5.1, 5.2_

  - [ ] 10.2 Fix resource management methods
    - In contributeResources: Call loadGameState(playerId) at the start of the method
    - Check gameState.player.allianceId exists before proceeding
    - Validate gameState.player.quantumEnergy >= amount before deducting
    - Update both player quantum energy and alliance.sharedResources.quantumEnergy atomically
    - In requestResources: Call loadGameState(playerId) at the start of the method
    - Validate alliance.sharedResources.quantumEnergy >= amount before transferring
    - Add specific error messages: "Insufficient quantum energy" and "Alliance has insufficient quantum energy"
    - _Requirements: 5.2, 5.3_

  - [ ] 10.3 Fix collaborative exploration features
    - Create calculateExplorationBonus method that takes (allianceId: string, baseReward: number)
    - Load alliance data and calculate bonus: baseBonus = 10% for being in alliance
    - Add level bonus: 2% per alliance level above 1
    - Add member bonus: 1% per active member (max 5 members)
    - Return { bonusAmount: number, bonusType: string, message: string }
    - In getCollaborativeExplorationBonus: Check if multiple alliance members explored same system within time window (e.g., 1 hour)
    - If collaborative exploration detected, return bonusType: 'collaborative_exploration' with 20% bonus
    - Store recent exploration timestamps per alliance member to detect collaboration
    - _Requirements: 5.4_

  - [ ] 10.4 Fix alliance event system
    - In createAllianceEvent: Load full alliance object first
    - Find creator in alliance.members array and check member.role === 'leader' || member.role === 'officer'
    - Create event object with id, name, description, goals, progress, startDate, endDate
    - Store event in Redis with key pattern: alliance:events:{allianceId}:{eventId}
    - Create updateEventProgress method that takes (eventId: string, progressType: string, amount: number)
    - Load event from Redis, update progress[progressType] += amount
    - Check if any goal is met: progress[type] >= goals[type]
    - If all goals met, mark event as completed and distribute rewards
    - Save updated event back to Redis
    - _Requirements: 5.4, 5.5_

  - [ ] 10.5 Fix alliance search and communication
    - In searchAlliances: Use Redis SCAN to iterate through alliance:* keys
    - Load each alliance, filter by isPublic === true
    - Apply search query filter: alliance.name.includes(query) || alliance.description.includes(query)
    - Return array of matching alliances with basic info (id, name, description, memberCount)
    - In getPlayerAlliance: Load player's game state first to get allianceId
    - If no allianceId, return null immediately
    - Load alliance data using allianceId and return full alliance object
    - In getAllianceMessages: Load messages from Redis key: alliance:messages:{allianceId}
    - Parse JSON array of messages, convert timestamp strings to Date objects
    - Sort by timestamp descending and return most recent messages
    - In leaveAlliance: When last member leaves, delete alliance from Redis and all related keys (messages, events, invitations)
    - _Requirements: 5.1, 5.2, 5.3_

- [ ] 10.6 Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 11. Implement Reddit-specific features and community integration
  - [ ] 11.1 Add Reddit context data structures
    - In src/types/index.ts, add RedditContext interface with fields: subredditName, subredditId, postId, userId, userKarma, isModerator
    - Add CommunityEvent interface with: id, name, description, subredditId, startDate, endDate, participants[], rewards{}, goals{}, progress{}
    - Add BattleChallenge interface with: id, challengerId, challengedId, commentId, postId, subredditId, status, battleId?, createdAt, expiresAt
    - In GameController constructor, add optional redditContext parameter
    - Store redditContext as private property for use in game actions
    - Extract Reddit context from Devvit Context object in GameInterface component
    - _Requirements: 5.1, 5.5_

  - [ ] 11.2 Create subreddit-based alliance enhancements
    - Update Alliance interface in types/index.ts to add optional subredditId?: string field
    - In AllianceManager.createAlliance, accept optional subredditId parameter from Reddit context
    - Store subredditId in alliance object when creating subreddit-specific alliances
    - In searchAlliances method, add optional subredditFilter parameter
    - Filter results to only show alliances where alliance.subredditId === subredditFilter or alliance.subredditId is null (global)
    - Add isSubredditModerator check using context.reddit.getModerators() before allowing alliance management actions
    - Create getSubredditAlliances method to list all alliances for a specific subreddit
    - _Requirements: 5.1, 5.5_

  - [ ] 11.3 Implement community event system
    - Create src/managers/CommunityEventManager.ts with constructor accepting Context
    - Implement createCommunityEvent(subredditId, name, description, goals, rewards, duration) method
    - Store events in Redis with key: community:events:{subredditId}:{eventId}
    - Create joinCommunityEvent(playerId, eventId) to add player to participants array
    - Implement trackEventProgress(eventId, progressType, amount) to update event.progress
    - Create checkEventCompletion(eventId) to detect when goals are met
    - Implement distributeEventRewards(eventId) to give rewards to all participants
    - Add getActiveEvents(subredditId) to list ongoing events for a subreddit
    - Create getPlayerEventProgress(playerId, eventId) to show individual contribution
    - _Requirements: 2.2, 5.4, 5.5_

  - [ ] 11.4 Build Reddit voting and karma integration
    - Create src/managers/KarmaRewardsManager.ts with constructor accepting Context
    - Implement calculateKarmaBonus(userKarma) method: return bonus percentage based on karma tiers (1k=5%, 10k=10%, 100k=20%)
    - Create createCreatureShowcase(playerId, creatureId) method to generate Reddit post content
    - Use context.reddit.submitPost() to create showcase post with creature stats and image
    - Implement trackShowcaseVotes(postId) using context.reddit.getPostById() to get upvote count
    - Create convertVotesToEnergy(upvotes) method: 1 upvote = 5 quantum energy
    - Add applyKarmaRewards(playerId) to give bonus energy based on user's karma
    - Implement getKarmaUnlocks(userKarma) to return array of special creatures/features unlocked at karma thresholds
    - Create checkKarmaUnlock(playerId) to automatically grant unlocks when karma increases
    - _Requirements: 1.5, 4.5_

  - [ ] 11.5 Create comment-based battle challenge system
    - Create src/managers/BattleChallengeManager.ts with constructor accepting Context
    - Implement parseChallengeFromComment(commentText) using regex to extract: /challenge @username with [creature1, creature2]/
    - Create createBattleChallenge(challengerId, challengedUsername, commentId, postId, subredditId) method
    - Store challenge in Redis with key: battle:challenges:{challengeId}, set expiration to 24 hours
    - Implement getChallengesForPlayer(playerId) to list pending challenges
    - Create acceptChallenge(playerId, challengeId) to validate and accept challenge
    - Call BattleSystem.initializeBattle() when challenge is accepted, store battleId in challenge
    - Implement rejectChallenge(playerId, challengeId) to decline challenge
    - Add getChallenge(challengeId) to retrieve challenge details
    - Create spectatorMode: getBattleForSpectating(battleId) returns read-only battle state
    - Implement postBattleReplay(battleId) to create Reddit comment with battle summary and outcome
    - _Requirements: 3.2, 3.5_

- [ ] 12. Integrate all systems and implement game flow
  - [ ] 12.1 Enhance GameController with complete game flow
    - Add gameMode property to track current mode: 'exploration' | 'battle' | 'management' | 'alliance' | 'evolution'
    - Create setGameMode(mode) method to handle state transitions and validate allowed transitions
    - Implement getMilestones() method to return array of achievement milestones (first capture, first evolution, first battle win, etc.)
    - Add checkMilestones(playerId) to detect when player reaches new milestones and award rewards
    - Create tutorial state tracking: tutorialStep, tutorialCompleted boolean
    - Implement getTutorialStep(playerId) to return current tutorial progress
    - Add completeTutorialStep(playerId, step) to advance tutorial and unlock features
    - Instantiate all managers in constructor: PlayerManager, CreatureManager, BattleSystem, ExplorationSystem, AllianceManager, EvolutionManager
    - Create unified action handler: processAction(playerId, actionType, actionData) that routes to appropriate manager
    - Add getAvailableActions(playerId) to return list of actions player can currently perform based on game state
    - _Requirements: 1.4, 1.5_

  - [ ] 12.2 Update main.tsx with complete Devvit integration
    - In Devvit.configure(), add permissions: ['redis', 'modlog'] for full functionality
    - Update Devvit.addCustomPostType() to include proper metadata: height: 'tall', width: 'full'
    - In render function, extract Reddit context: subredditName, postId, userId from context object
    - Get user karma using: await context.reddit.getCurrentUser() then user.linkKarma + user.commentKarma
    - Check moderator status: await context.reddit.getModerators() and check if userId is in list
    - Create RedditContext object and pass to GameInterface component
    - In GameInterface, pass redditContext to GameController constructor
    - Add error boundary using try-catch in render function to handle initialization failures
    - Implement loading state with spinner while checking user authentication and loading game state
    - Add refresh mechanism: button to reload game state if data becomes stale
    - _Requirements: 1.1, 6.1_

  - [ ]* 12.3 Write end-to-end integration tests
    - Create src/__tests__/integration/gameFlow.test.ts for complete game flow testing
    - Test flow: new player creation -> starter creature assignment -> first exploration -> first capture -> first evolution
    - Test battle flow: matchmaking -> battle initialization -> turn processing -> battle completion -> rewards
    - Test alliance flow: create alliance -> invite member -> accept invitation -> contribute resources -> collaborative exploration
    - Create src/__tests__/integration/redditIntegration.test.ts for Reddit-specific features
    - Mock Reddit context with test subreddit, user, and karma data
    - Test community event participation and progress tracking
    - Test battle challenge creation and acceptance flow
    - Test karma rewards and unlocks
    - Validate data consistency: ensure all state changes are properly persisted to Redis
    - Test error recovery: simulate Redis failures and verify graceful degradation
    - _Requirements: 6.1, 6.2, 6.5_

- [ ] 13. Optimize performance and finalize deployment
  - [ ] 13.1 Optimize Redis operations and caching strategies
    - In StorageManager, add in-memory cache using Map<string, {data: any, timestamp: number}>
    - Implement getCached(key, maxAge) method to return cached data if not expired
    - Cache static data: creature species (cache for 1 hour), star systems (cache for 1 hour)
    - Add setCached(key, data) to store data in cache with current timestamp
    - Implement batchLoadGameStates(playerIds[]) to load multiple players in single Redis pipeline
    - Create batchSaveGameStates(gameStates[]) to save multiple states using Redis MSET
    - Optimize serialization: use JSON.stringify with replacer function to exclude unnecessary fields
    - Add compression for large objects: use gzip compression for game states > 10KB
    - Implement lazy loading: only load creature details when needed, not entire collection
    - Add Redis connection pooling to handle concurrent requests efficiently
    - _Requirements: 6.1, 6.2_

  - [ ] 13.2 Create Devvit deployment configuration
    - Update devvit.yaml name field to match Reddit app name requirements (lowercase, hyphens only)
    - Set version to semantic version format: 1.0.0
    - Add complete description: "Explore galaxies, collect bio-digital creatures, battle other players, and form alliances in this immersive Reddit game"
    - Configure permissions array: ['redis', 'modlog'] for full functionality
    - Add app settings in devvit.yaml:
      - quantumEnergyRegenRate: number (default: 10 per hour)
      - captureBaseCost: number (default: 35)
      - evolutionBaseCost: number (default: 100)
      - battleRewardMultiplier: number (default: 1.0)
      - maxCreaturesPerPlayer: number (default: 100)
    - Configure Redis settings: useRedis: true, redisKeyPrefix: 'neuromon:'
    - Add environment detection: use different settings for development vs production
    - _Requirements: 6.1_

  - [ ] 13.3 Update documentation for deployment
    - Update README.md with complete setup instructions:
      - Prerequisites: Node.js 18+, Devvit CLI installation
      - Installation: npm install, devvit login
      - Development: npm test, npm run typecheck
      - Deployment: devvit upload, devvit playtest
    - Add GAME_MECHANICS.md documenting:
      - Quantum energy system and regeneration
      - Creature capture mechanics and probabilities
      - Evolution requirements and stat calculations
      - Battle system rules and damage formulas
      - Alliance bonuses and collaborative features
    - Create ARCHITECTURE.md with:
      - System component diagram
      - Data flow between managers
      - Redis key structure and patterns
      - State management approach
    - Add REDDIT_INTEGRATION.md documenting:
      - Subreddit-specific features
      - Community event system
      - Karma rewards and unlocks
      - Comment-based battle challenges
      - Moderator tools and permissions
    - Create TROUBLESHOOTING.md with common issues:
      - Redis connection failures
      - Game state corruption recovery
      - Performance optimization tips
      - Debugging tools and logs
    - _Requirements: All requirements_

  - [ ]* 13.4 Perform load testing and performance validation
    - Create load test script: src/__tests__/load/battleLoad.test.ts
    - Simulate 100 concurrent users creating battles simultaneously
    - Measure response times for battle initialization, action processing, and completion
    - Test Redis performance: measure GET/SET latency under load
    - Profile memory usage: track heap size during extended gameplay sessions
    - Identify memory leaks: run game for 1 hour and check for growing memory usage
    - Optimize critical paths: profile GameController.processAction() and identify bottlenecks
    - Test battle system performance: 50 concurrent battles with turn processing
    - Validate data consistency: ensure no race conditions in concurrent resource updates
    - Measure serialization performance: benchmark JSON.stringify/parse for large game states
    - Set performance targets: <100ms for action processing, <50ms for state loading
    - _Requirements: 3.3, 6.1, 6.2_