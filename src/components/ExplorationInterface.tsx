import { Context, useState, useAsync } from '@devvit/public-api';
import { ExplorationSystem } from '../managers/ExplorationSystem.js';
import { StarSystem, StarSystemType, Creature } from '../types/index.js';
import { GameController } from '../controllers/GameController.js';

interface ExplorationInterfaceProps {
  context: Context;
  onBack: () => void;
}

type ExplorationView = 'map' | 'encounter' | 'capture' | 'resources';

export const ExplorationInterface = ({ context, onBack }: ExplorationInterfaceProps) => {
  const [currentView, setCurrentView] = useState<ExplorationView>('map');
  const [selectedSystem, setSelectedSystem] = useState('');
  const [isExploring, setIsExploring] = useState(false);
  const [encounterCreatureName, setEncounterCreatureName] = useState('');
  const [encounterCreatureLevel, setEncounterCreatureLevel] = useState(0);
  const [encounterCreatureRarity, setEncounterCreatureRarity] = useState('');
  const [encounterCreatureType, setEncounterCreatureType] = useState('');
  const [encounterCreatureHealth, setEncounterCreatureHealth] = useState(0);
  const [encounterCreatureAttack, setEncounterCreatureAttack] = useState(0);
  const [encounterCreatureDefense, setEncounterCreatureDefense] = useState(0);
  const [encounterCreatureSpeed, setEncounterCreatureSpeed] = useState(0);
  const [encounterMessage, setEncounterMessage] = useState('');
  const [explorationMessage, setExplorationMessage] = useState('');
  const [explorationSuccess, setExplorationSuccess] = useState(false);
  const [playerEnergy, setPlayerEnergy] = useState(0);
  const [playerLevel, setPlayerLevel] = useState(1);
  const [currentSystemId, setCurrentSystemId] = useState('');
  const [currentSystemName, setCurrentSystemName] = useState('');
  const [currentSystemDescription, setCurrentSystemDescription] = useState('');
  const [currentSystemType, setCurrentSystemType] = useState<StarSystemType>(StarSystemType.NEBULA);
  const [hiddenSystemsCount, setHiddenSystemsCount] = useState(0);
  const [unlockableCount, setUnlockableCount] = useState(0);
  const [systemsCount, setSystemsCount] = useState(0);

  const explorationSystem = new ExplorationSystem(context);
  const gameController = new GameController(context);

  // Store systems data in a way that works with Devvit's constraints
  const [systemsData, setSystemsData] = useState('');

  // Load navigation info and player data
  const { data: initStatus, loading, error } = useAsync(async () => {
    try {
      const userId = context.userId;
      if (!userId) throw new Error('User not authenticated');

      const [navInfo, gameState] = await Promise.all([
        explorationSystem.getAvailableSystems(userId),
        gameController.getGameState(userId)
      ]);
      
      // Set state values
      setPlayerEnergy(gameState?.player.quantumEnergy || 0);
      setPlayerLevel(gameState?.player.level || 1);
      setHiddenSystemsCount(navInfo.nearbyHiddenSystems.length);
      setUnlockableCount(navInfo.unlockableSystemsCount);
      setSystemsCount(navInfo.availableSystems.length);
      
      // Store systems as JSON string to work around type constraints
      setSystemsData(JSON.stringify(navInfo.availableSystems));
      
      if (navInfo.currentSystem) {
        setCurrentSystemId(navInfo.currentSystem.id);
        setCurrentSystemName(navInfo.currentSystem.name);
        setCurrentSystemDescription(navInfo.currentSystem.description);
        setCurrentSystemType(navInfo.currentSystem.type);
      }

      return 'loaded';
    } catch (err) {
      throw err;
    }
  });

  // Parse systems data when needed
  const getAvailableSystems = (): StarSystem[] => {
    try {
      return systemsData ? JSON.parse(systemsData) : [];
    } catch {
      return [];
    }
  };

  // Handle system exploration
  const handleExploreSystem = async (system: StarSystem) => {
    if (!context.userId || isExploring) return;

    setIsExploring(true);
    setSelectedSystem(system.id);
    
    try {
      const result = await explorationSystem.exploreSystem(context.userId, system.id);
      
      setExplorationSuccess(result.success);
      setExplorationMessage(result.message);
      
      if (result.success && result.encounter) {
        setEncounterMessage(result.encounter.message);
        
        if (result.encounter.type === 'creature' && result.encounter.creature) {
          const creature = result.encounter.creature;
          setEncounterCreatureName(creature.name);
          setEncounterCreatureLevel(creature.level);
          setEncounterCreatureRarity(creature.rarity);
          setEncounterCreatureType(creature.type);
          setEncounterCreatureHealth(creature.stats.health);
          setEncounterCreatureAttack(creature.stats.attack);
          setEncounterCreatureDefense(creature.stats.defense);
          setEncounterCreatureSpeed(creature.stats.speed);
          setCurrentView('encounter');
        } else {
          // For non-creature encounters, show message and stay on map
          context.ui.showToast(result.encounter.message);
        }
      }

      // Update player energy
      setPlayerEnergy(prev => prev - result.energyConsumed);

      if (result.success) {
        context.ui.showToast(result.message);
      } else {
        context.ui.showToast(`Exploration failed: ${result.message}`);
      }
    } catch (error) {
      context.ui.showToast(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsExploring(false);
    }
  };

  // Handle creature capture attempt
  const handleCaptureAttempt = async () => {
    if (!context.userId || !encounterCreatureName) return;

    try {
      // Create a temporary creature object for the capture attempt
      const tempCreature: Creature = {
        id: 'temp-' + Date.now(),
        speciesId: 'unknown',
        name: encounterCreatureName,
        level: encounterCreatureLevel,
        experience: 0,
        experienceToNext: 100,
        stats: {
          health: encounterCreatureHealth,
          maxHealth: encounterCreatureHealth,
          attack: encounterCreatureAttack,
          defense: encounterCreatureDefense,
          speed: encounterCreatureSpeed,
          energy: 100,
          maxEnergy: 100
        },
        abilities: [],
        evolutionStage: 0,
        type: encounterCreatureType as any,
        rarity: encounterCreatureRarity as any,
        capturedAt: new Date(),
        ownerId: context.userId,
        isShiny: false
      };

      const result = await explorationSystem.initiateCaptureFromEncounter(
        context.userId, 
        tempCreature, 
        selectedSystem
      );
      
      if (result.success) {
        setCurrentView('capture');
        context.ui.showToast(result.message);
      } else {
        context.ui.showToast(`Capture failed: ${result.message}`);
      }
    } catch (error) {
      context.ui.showToast(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // Refresh exploration data
  const refreshData = async () => {
    try {
      const userId = context.userId;
      if (!userId) return;

      const gameState = await gameController.getGameState(userId);
      if (gameState) {
        setPlayerEnergy(gameState.player.quantumEnergy);
        setPlayerLevel(gameState.player.level);
      }
    } catch (error) {
      console.error('Failed to refresh data:', error);
    }
  };

  // Get system type icon
  const getSystemTypeIcon = (type: StarSystemType): string => {
    switch (type) {
      case StarSystemType.NEBULA: return '🌌';
      case StarSystemType.BINARY: return '⭐';
      case StarSystemType.PULSAR: return '💫';
      case StarSystemType.BLACKHOLE: return '🕳️';
      default: return '🌟';
    }
  };

  // Get system difficulty color
  const getSystemDifficultyColor = (difficulty: number): string => {
    if (difficulty <= 2) return 'green';
    if (difficulty <= 4) return 'orange';
    return 'red';
  };

  // Loading state
  if (loading) {
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text size="large" weight="bold">🗺️ Galactic Map</text>
        <spacer size="medium" />
        <text>Scanning star systems...</text>
      </vstack>
    );
  }

  // Error state
  if (error) {
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text size="large" weight="bold" color="red">⚠️ Navigation Error</text>
        <spacer size="medium" />
        <text alignment="center">
          {error?.message || 'Unable to access galactic navigation'}
        </text>
        <spacer size="medium" />
        <button onPress={onBack}>Return to Base</button>
      </vstack>
    );
  }

  // Encounter view
  if (currentView === 'encounter' && encounterCreatureName) {
    return (
      <vstack height="100%" padding="medium">
        {/* Header */}
        <hstack>
          <button appearance="plain" onPress={() => setCurrentView('map')}>
            ← Back to Map
          </button>
          <spacer />
          <text size="small">⚡ Energy: {playerEnergy}</text>
        </hstack>

        <spacer size="medium" />

        {/* Encounter Content */}
        <vstack alignment="center" padding="large" backgroundColor="secondary" cornerRadius="medium">
          <text size="large" weight="bold">🔍 Creature Encounter</text>
          <spacer size="medium" />
          
          <vstack alignment="center" gap="small">
            <text size="large">🧬 {encounterCreatureName}</text>
            <text size="small" color="secondary">
              Level {encounterCreatureLevel} • {encounterCreatureRarity} {encounterCreatureType}
            </text>
            <spacer size="small" />
            <text alignment="center">{encounterMessage}</text>
            <spacer size="medium" />
            
            {/* Creature Stats Preview */}
            <vstack padding="medium" backgroundColor="primary" cornerRadius="small" gap="small">
              <text size="small" weight="bold">Creature Stats</text>
              <hstack gap="medium">
                <text size="small">❤️ {encounterCreatureHealth}</text>
                <text size="small">⚔️ {encounterCreatureAttack}</text>
                <text size="small">🛡️ {encounterCreatureDefense}</text>
                <text size="small">⚡ {encounterCreatureSpeed}</text>
              </hstack>
            </vstack>
            
            <spacer size="medium" />
            
            <hstack gap="small">
              <button 
                appearance="primary"
                onPress={handleCaptureAttempt}
              >
                🔗 Attempt Neural Link
              </button>
              <button 
                appearance="secondary"
                onPress={() => setCurrentView('map')}
              >
                🚀 Continue Exploring
              </button>
            </hstack>
          </vstack>
        </vstack>
      </vstack>
    );
  }

  // Capture view
  if (currentView === 'capture' && encounterCreatureName) {
    return (
      <vstack height="100%" padding="medium">
        {/* Header */}
        <hstack>
          <button appearance="plain" onPress={() => setCurrentView('encounter')}>
            ← Back to Encounter
          </button>
          <spacer />
          <text size="small">⚡ Energy: {playerEnergy}</text>
        </hstack>

        <spacer size="medium" />

        {/* Capture Interface */}
        <vstack alignment="center" padding="large" backgroundColor="secondary" cornerRadius="medium">
          <text size="large" weight="bold">🔗 Neural Link Establishment</text>
          <spacer size="medium" />
          
          <vstack alignment="center" gap="small">
            <text size="large">🧬 {encounterCreatureName}</text>
            <text size="small" color="secondary">
              Attempting to establish neural connection...
            </text>
            <spacer size="medium" />
            
            {/* Capture Progress Simulation */}
            <vstack padding="medium" backgroundColor="primary" cornerRadius="small" gap="small">
              <text size="small" weight="bold">Neural Link Status</text>
              <text size="small">🔄 Scanning creature's neural patterns...</text>
              <text size="small">🧠 Establishing quantum entanglement...</text>
              <text size="small">⚡ Synchronizing bio-digital frequencies...</text>
            </vstack>
            
            <spacer size="medium" />
            <text size="small" color="secondary" alignment="center">
              Neural link capture system is being enhanced. 
              The creature has been logged for future capture attempts.
            </text>
            <spacer size="medium" />
            
            <hstack gap="small">
              <button 
                appearance="primary"
                onPress={() => {
                  context.ui.showToast(`${encounterCreatureName} neural pattern recorded!`);
                  setCurrentView('map');
                }}
              >
                📝 Record Pattern
              </button>
              <button 
                appearance="secondary"
                onPress={() => setCurrentView('map')}
              >
                Return to Map
              </button>
            </hstack>
          </vstack>
        </vstack>
      </vstack>
    );
  }

  // Resources view
  if (currentView === 'resources') {
    return (
      <vstack height="100%" padding="medium">
        {/* Header */}
        <hstack>
          <button appearance="plain" onPress={() => setCurrentView('map')}>
            ← Back to Map
          </button>
          <spacer />
          <text size="small">⚡ Energy: {playerEnergy}</text>
        </hstack>

        <spacer size="medium" />

        {/* Resource Management */}
        <vstack gap="medium">
          <text size="large" weight="bold">📦 Resource Management & Inventory</text>
          
          <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
            <text weight="bold">Current Resources</text>
            <spacer size="small" />
            <hstack>
              <vstack>
                <text>⚡ Quantum Energy: {playerEnergy}</text>
                <text>🎯 Explorer Level: {playerLevel}</text>
                <text>🌟 Systems Discovered: {systemsCount}</text>
              </vstack>
            </hstack>
          </vstack>

          <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
            <text weight="bold">Exploration Statistics</text>
            <spacer size="small" />
            <text>🗺️ Available Systems: {systemsCount}</text>
            <text>🔍 Hidden Systems Nearby: {hiddenSystemsCount}</text>
            <text>🔓 Unlockable Systems: {unlockableCount}</text>
          </vstack>

          <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
            <text weight="bold">Discovery Progress</text>
            <spacer size="small" />
            <text size="small" color="secondary">
              Current Location: {currentSystemName || 'Unknown System'}
            </text>
            <text size="small" color="secondary">
              System Type: {getSystemTypeIcon(currentSystemType)} {currentSystemType}
            </text>
            {currentSystemDescription && (
              <text size="small" color="secondary">
                {currentSystemDescription}
              </text>
            )}
          </vstack>

          <button 
            appearance="primary"
            onPress={() => {
              refreshData();
              setCurrentView('map');
            }}
          >
            🔄 Refresh & Return to Map
          </button>
        </vstack>
      </vstack>
    );
  }

  const availableSystems = getAvailableSystems();

  // Main map view
  return (
    <vstack height="100%" padding="medium">
      {/* Header */}
      <hstack>
        <button appearance="plain" onPress={onBack}>
          ← Return to Base
        </button>
        <spacer />
        <text size="small">⚡ Energy: {playerEnergy}</text>
      </hstack>

      <spacer size="medium" />

      {/* Title and Navigation */}
      <vstack gap="small">
        <text size="large" weight="bold">🗺️ Galactic Navigation</text>
        <hstack gap="small">
          <button 
            appearance={currentView === 'map' ? 'primary' : 'secondary'}
            size="small"
            onPress={() => setCurrentView('map')}
          >
            🌌 Star Map
          </button>
          <button 
            appearance="secondary"
            size="small"
            onPress={() => setCurrentView('resources')}
          >
            📦 Resources
          </button>
        </hstack>
      </vstack>

      <spacer size="medium" />

      {/* Current System Info */}
      {currentSystemId && (
        <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
          <text weight="bold">📍 Current Location</text>
          <text>{getSystemTypeIcon(currentSystemType)} {currentSystemName}</text>
          <text size="small" color="secondary">{currentSystemDescription}</text>
        </vstack>
      )}

      <spacer size="medium" />

      {/* Available Systems */}
      <vstack gap="small">
        <hstack>
          <text weight="bold">🌟 Available Star Systems</text>
          <spacer />
          <text size="small" color="secondary">
            {systemsCount} system{systemsCount !== 1 ? 's' : ''}
          </text>
        </hstack>
        
        {availableSystems.length === 0 ? (
          <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
            <text alignment="center">No systems available for exploration</text>
            <text size="small" color="secondary" alignment="center">
              Level up or complete prerequisites to unlock new systems
            </text>
          </vstack>
        ) : (
          availableSystems.map((system) => (
            <vstack 
              key={system.id}
              padding="medium" 
              backgroundColor="secondary" 
              cornerRadius="medium"
              gap="small"
            >
              <hstack>
                <vstack>
                  <text weight="bold">
                    {getSystemTypeIcon(system.type)} {system.name}
                  </text>
                  <text size="small" color="secondary">
                    Difficulty: <text color={getSystemDifficultyColor(system.difficulty)}>
                      {system.difficulty}/5
                    </text> • Cost: {system.explorationCost} energy
                  </text>
                </vstack>
                <spacer />
                <button
                  appearance="primary"
                  size="small"
                  disabled={isExploring || playerEnergy < system.explorationCost}
                  onPress={() => handleExploreSystem(system)}
                >
                  {isExploring && selectedSystem === system.id ? '🔄' : '🚀'} Explore
                </button>
              </hstack>
              
              <text size="small">{system.description}</text>
              
              {system.availableSpecies.length > 0 && (
                <text size="small" color="secondary">
                  🧬 Species: {system.availableSpecies.slice(0, 3).join(', ')}
                  {system.availableSpecies.length > 3 && '...'}
                </text>
              )}
              
              {/* Discovery indicators */}
              <hstack gap="small">
                {system.discoveredBy.length > 0 && (
                  <text size="small" color="secondary">
                    👥 Discovered by {system.discoveredBy.length} explorer{system.discoveredBy.length !== 1 ? 's' : ''}
                  </text>
                )}
                {system.isHidden && (
                  <text size="small" color="orange">🔒 Hidden System</text>
                )}
              </hstack>
            </vstack>
          ))
        )}
      </vstack>

      {/* Hidden Systems Hint */}
      {hiddenSystemsCount > 0 && (
        <>
          <spacer size="medium" />
          <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
            <text weight="bold">🔍 Hidden Systems Detected</text>
            <text size="small" color="secondary">
              {hiddenSystemsCount} hidden system{hiddenSystemsCount !== 1 ? 's' : ''} detected nearby. 
              Continue exploring to discover them!
            </text>
          </vstack>
        </>
      )}

      {/* Unlockable Systems Hint */}
      {unlockableCount > 0 && (
        <>
          <spacer size="medium" />
          <vstack padding="medium" backgroundColor="primary" cornerRadius="medium">
            <text weight="bold" color="white">🔓 Systems Within Reach</text>
            <text size="small" color="white">
              {unlockableCount} system{unlockableCount !== 1 ? 's' : ''} could be unlocked with more exploration. 
              Level up and discover prerequisites to access them!
            </text>
          </vstack>
        </>
      )}

      {/* Exploration Status */}
      {explorationMessage && (
        <>
          <spacer size="medium" />
          <vstack 
            padding="medium" 
            backgroundColor={explorationSuccess ? "green" : "red"} 
            cornerRadius="medium"
          >
            <text weight="bold" color="white">
              {explorationSuccess ? '✅ Exploration Complete' : '❌ Exploration Failed'}
            </text>
            <text size="small" color="white">{explorationMessage}</text>
          </vstack>
        </>
      )}
    </vstack>
  );
};