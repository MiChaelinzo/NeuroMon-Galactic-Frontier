import { Context, useState, useAsync } from '@devvit/public-api';
import { GameController } from '../controllers/GameController.js';
import { CharacterCreation } from './CharacterCreation.js';
import { CreatureCollection } from './CreatureCollection.js';
import { BattleInterface } from './BattleInterface.js';
import { BattleMatchmaking } from './BattleMatchmaking.js';
import { ExplorationInterface } from './ExplorationInterface.js';
import { AllianceDashboard } from './AllianceDashboard.js';
import { CharacterCreationOptions } from '../managers/PlayerManager.js';
import { BattleSystem } from '../managers/BattleSystem.js';

interface GameInterfaceProps {
  context: Context;
}

export const GameInterface = ({ context }: GameInterfaceProps) => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [needsCharacterCreation, setNeedsCharacterCreation] = useState(false);
  const [error, setError] = useState('');
  const [username, setUsername] = useState('Unknown');
  const [level, setLevel] = useState(1);
  const [quantumEnergy, setQuantumEnergy] = useState(100);
  const [creatureCount, setCreatureCount] = useState(0);
  const [systemsDiscovered, setSystemsDiscovered] = useState(1);
  const [currentView, setCurrentView] = useState<'main' | 'creatures' | 'battle' | 'matchmaking' | 'exploration' | 'alliance'>('main');
  const [activeBattleId, setActiveBattleId] = useState<string>('');

  const gameController = new GameController(context);
  const battleSystem = new BattleSystem(context);

  // Initialize game when component loads
  const { data: initStatus, loading, error: loadError } = useAsync(async () => {
    try {
      const userId = context.userId;
      const currentUser = await context.reddit.getCurrentUser();
      const userUsername = currentUser?.username || 'Unknown';
      
      if (!userId) {
        throw new Error('User not authenticated');
      }

      // Try to load existing player first
      const existingState = await gameController.getGameState(userId);
      
      if (existingState) {
        // Player exists, initialize normally
        const state = await gameController.initializeGame(userId, userUsername);
        setIsInitialized(true);
        setUsername(state.player.username);
        setLevel(state.player.level);
        setQuantumEnergy(state.player.quantumEnergy);
        setCreatureCount(state.creatures.length);
        setSystemsDiscovered(state.player.discoveredSystems.length);
      } else {
        // New player needs character creation
        setNeedsCharacterCreation(true);
        setUsername(userUsername);
      }
      
      return 'initialized';
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to initialize game';
      setError(errorMessage);
      throw err;
    }
  });

  // Handle starting battle matchmaking
  const handleStartBattle = () => {
    setCurrentView('matchmaking');
  };

  // Handle character creation
  const handleCreateCharacter = async (starterType: 'energy' | 'matter' | 'quantum') => {
    try {
      const userId = context.userId;
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const options: CharacterCreationOptions = {
        starterCreatureType: starterType
      };

      const state = await gameController.createNewPlayer(userId, username, options);
      
      setIsInitialized(true);
      setNeedsCharacterCreation(false);
      setUsername(state.player.username);
      setLevel(state.player.level);
      setQuantumEnergy(state.player.quantumEnergy);
      setCreatureCount(state.creatures.length);
      setSystemsDiscovered(state.player.discoveredSystems.length);
      
      context.ui.showToast(`Welcome to the galaxy, ${username}! Neural link established with ${state.creatures[0]?.name || 'your starter creature'}.`);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create character';
      setError(errorMessage);
    }
  };

  // Handle loading state
  if (loading) {
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text size="large" weight="bold">🌌 NeuroMon: Galactic Frontier</text>
        <spacer size="medium" />
        <text>Initializing neural link...</text>
        <spacer size="small" />
        <text size="small" color="secondary">Loading your galactic adventure</text>
      </vstack>
    );
  }

  // Handle error state
  if (error || loadError) {
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text size="large" weight="bold" color="red">⚠️ Connection Error</text>
        <spacer size="medium" />
        <text alignment="center">
          {error || loadError?.message || 'Unable to establish neural link'}
        </text>
        <spacer size="medium" />
        <button 
          onPress={() => {
            setError('');
            setNeedsCharacterCreation(false);
            context.ui.showToast('Retrying connection...');
          }}
        >
          Retry Connection
        </button>
      </vstack>
    );
  }

  // Handle character creation for new players
  if (needsCharacterCreation && !loading) {
    return (
      <CharacterCreation 
        onCreateCharacter={handleCreateCharacter}
      />
    );
  }

  // Main game interface
  if (!isInitialized) {
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text>Establishing neural link...</text>
      </vstack>
    );
  }

  // Show creature collection view
  if (currentView === 'creatures') {
    return (
      <CreatureCollection 
        context={context}
        onBack={() => setCurrentView('main')}
      />
    );
  }

  // Show exploration interface
  if (currentView === 'exploration') {
    return (
      <ExplorationInterface 
        context={context}
        onBack={() => setCurrentView('main')}
      />
    );
  }

  // Show battle matchmaking
  if (currentView === 'matchmaking') {
    return (
      <BattleMatchmaking 
        context={context}
        onBattleStart={(battleId) => {
          setActiveBattleId(battleId);
          setCurrentView('battle');
        }}
        onBack={() => setCurrentView('main')}
      />
    );
  }

  // Show battle interface
  if (currentView === 'battle' && activeBattleId) {
    return (
      <BattleInterface 
        context={context}
        battleId={activeBattleId}
        onBattleEnd={() => {
          setCurrentView('main');
          setActiveBattleId('');
        }}
        onBack={() => {
          setCurrentView('main');
          setActiveBattleId('');
        }}
      />
    );
  }

  // Show alliance dashboard
  if (currentView === 'alliance') {
    return (
      <AllianceDashboard 
        context={context}
        onBack={() => setCurrentView('main')}
      />
    );
  }

  return (
    <vstack height="100%" padding="medium">
      {/* Header */}
      <hstack>
        <vstack>
          <text size="large" weight="bold">🌌 NeuroMon: Galactic Frontier</text>
          <text size="small" color="secondary">Neural Explorer: {username}</text>
        </vstack>
        <vstack>
          <text size="small">⚡ Quantum Energy: {quantumEnergy}</text>
          <text size="small">🎯 Level: {level}</text>
        </vstack>
      </hstack>

      <spacer size="medium" />

      {/* Status Panel */}
      <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
        <text weight="bold">Current Status</text>
        <spacer size="small" />
        <text size="small">📍 Location: Starter System</text>
        <text size="small">🧬 Creatures: {creatureCount}</text>
        <text size="small">🌟 Systems Discovered: {systemsDiscovered}</text>
      </vstack>

      <spacer size="medium" />

      {/* Action Buttons - Placeholder for future functionality */}
      <vstack gap="small">
        <text weight="bold">Available Actions</text>
        
        <hstack gap="small">
          <button 
            appearance="primary" 
            onPress={() => setCurrentView('exploration')}
          >
            🚀 Explore Systems
          </button>
          <button 
            appearance="secondary" 
            onPress={() => setCurrentView('creatures')}
          >
            🧬 Manage Creatures
          </button>
        </hstack>

        <hstack gap="small">
          <button 
            appearance="secondary" 
            onPress={handleStartBattle}
          >
            ⚔️ Battle Arena
          </button>
          <button 
            appearance="secondary" 
            onPress={() => setCurrentView('alliance')}
          >
            🤝 Alliance Hub
          </button>
        </hstack>
      </vstack>

      <spacer size="medium" />

      {/* Footer */}
      <vstack alignment="center">
        <text size="small" color="secondary">
          Last Active: {new Date().toLocaleString()}
        </text>
        <text size="small" color="secondary">
          Game Version: 1.0.0 | Status: Connected
        </text>
      </vstack>
    </vstack>
  );
};