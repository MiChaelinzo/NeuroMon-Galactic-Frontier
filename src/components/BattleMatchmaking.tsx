import { Context, useState, useAsync } from '@devvit/public-api';
import { BattleSystem } from '../managers/BattleSystem.js';
import { CreatureManager } from '../managers/CreatureManager.js';
import { GameController } from '../controllers/GameController.js';
import { Creature, Player } from '../types/index.js';

interface BattleMatchmakingProps {
  context: Context;
  onBattleStart: (battleId: string) => void;
  onBack: () => void;
}

export const BattleMatchmaking = ({ context, onBattleStart, onBack }: BattleMatchmakingProps) => {
  const [selectedCreatures, setSelectedCreatures] = useState<string[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState('');

  const battleSystem = new BattleSystem(context);
  const creatureManager = new CreatureManager(context);
  const gameController = new GameController(context);
  const userId = context.userId || '';

  // Load player's creatures
  const { data: gameStateData, loading } = useAsync(async () => {
    try {
      const state = await gameController.getGameState(userId);
      if (!state) {
        throw new Error('Game state not found');
      }
      // Return serializable data
      return {
        player: state.player,
        creatures: state.creatures.map(c => ({
          id: c.id,
          name: c.name,
          nickname: c.nickname,
          level: c.level,
          type: c.type,
          stats: c.stats
        }))
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load game state';
      setError(errorMessage);
      throw err;
    }
  });

  const gameState = gameStateData as any; // Type assertion for complex object

  // Load available opponents
  const { data: opponentData } = useAsync(async () => {
    try {
      const opponents = await battleSystem.findOpponents(userId, 5);
      return opponents.map(p => ({
        id: p.id,
        username: p.username,
        level: p.level
      }));
    } catch (err) {
      console.error('Failed to load opponents:', err);
      return [];
    }
  });

  const opponents = opponentData as any; // Type assertion for complex object

  // Handle creature selection
  const toggleCreatureSelection = (creatureId: string) => {
    setSelectedCreatures(prev => {
      if (prev.includes(creatureId)) {
        return prev.filter(id => id !== creatureId);
      } else if (prev.length < 3) {
        return [...prev, creatureId];
      } else {
        // Replace first selected creature if at max
        return [prev[1], prev[2], creatureId];
      }
    });
  };

  // Start battle with mock opponent (for demo)
  const handleStartBattle = async () => {
    if (selectedCreatures.length === 0) {
      setError('Please select at least one creature for battle');
      return;
    }

    setIsSearching(true);
    setError('');

    try {
      // For demo purposes, show that the battle system is ready
      // In a real implementation, this would create actual battles with real opponents
      context.ui.showToast('Battle system ready! Full multiplayer battles coming soon.');
      
      // TODO: Implement actual battle creation when opponent system is ready
      // const mockOpponentId = `mock_opponent_${Date.now()}`;
      // const battle = await battleSystem.initializeBattle(
      //   userId,
      //   mockOpponentId,
      //   selectedCreatures,
      //   selectedCreatures
      // );
      // onBattleStart(battle.id);
      
      // For now, return to main view
      onBack();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to start battle';
      setError(errorMessage);
    } finally {
      setIsSearching(false);
    }
  };

  // Handle loading state
  if (loading) {
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text size="large" weight="bold">⚔️ Battle Arena</text>
        <spacer size="medium" />
        <text>Loading your creatures...</text>
      </vstack>
    );
  }

  // Handle error state
  if (error && !gameState) {
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text size="large" weight="bold" color="red">⚠️ Error</text>
        <spacer size="medium" />
        <text alignment="center">{error}</text>
        <spacer size="medium" />
        <button onPress={onBack}>
          Return to Game
        </button>
      </vstack>
    );
  }

  const availableCreatures = gameState?.creatures.filter(c => c.stats.health > 0) || [];

  return (
    <vstack height="100%" padding="medium">
      {/* Header */}
      <hstack>
        <button size="small" onPress={onBack}>← Back</button>
        <vstack>
          <text size="large" weight="bold">⚔️ Battle Arena</text>
          <text size="small" color="secondary">Select your battle team</text>
        </vstack>
      </hstack>

      <spacer size="medium" />

      {/* Error display */}
      {error && (
        <vstack padding="small" backgroundColor="red" cornerRadius="small">
          <text color="white" size="small">{error}</text>
        </vstack>
      )}

      <spacer size="small" />

      {/* Creature Selection */}
      <vstack gap="small">
        <text weight="bold">
          Select Battle Team ({selectedCreatures.length}/3)
        </text>
        
        {availableCreatures.length === 0 ? (
          <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
            <text alignment="center">No healthy creatures available for battle!</text>
            <text size="small" alignment="center" color="secondary">
              Heal your creatures or catch new ones to participate in battles.
            </text>
          </vstack>
        ) : (
          <vstack gap="small">
            {availableCreatures.map(creature => (
              <hstack 
                key={creature.id}
                padding="small"
                backgroundColor={selectedCreatures.includes(creature.id) ? "primary" : "secondary"}
                cornerRadius="small"
                onPress={() => toggleCreatureSelection(creature.id)}
              >
                <vstack>
                  <text 
                    weight="bold" 
                    color={selectedCreatures.includes(creature.id) ? "white" : "black"}
                  >
                    {creature.name || creature.nickname}
                  </text>
                  <text 
                    size="small" 
                    color={selectedCreatures.includes(creature.id) ? "white" : "secondary"}
                  >
                    Level {creature.level} • {creature.type}
                  </text>
                </vstack>
                <vstack>
                  <text 
                    size="small" 
                    color={selectedCreatures.includes(creature.id) ? "white" : "black"}
                  >
                    ❤️ {creature.stats.health}/{creature.stats.maxHealth}
                  </text>
                  <text 
                    size="small" 
                    color={selectedCreatures.includes(creature.id) ? "white" : "black"}
                  >
                    ⚔️ {creature.stats.attack} 🛡️ {creature.stats.defense}
                  </text>
                </vstack>
              </hstack>
            ))}
          </vstack>
        )}
      </vstack>

      <spacer size="medium" />

      {/* Matchmaking Options */}
      <vstack gap="small">
        <text weight="bold">Battle Options</text>
        
        <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
          <text weight="bold">🎯 Quick Match</text>
          <text size="small" color="secondary">
            Find a random opponent of similar skill level
          </text>
          <spacer size="small" />
          <button 
            appearance="primary"
            disabled={selectedCreatures.length === 0 || isSearching || availableCreatures.length === 0}
            onPress={handleStartBattle}
          >
            {isSearching ? 'Finding Opponent...' : 'Start Battle'}
          </button>
        </vstack>

        <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
          <text weight="bold">👥 Challenge Friend</text>
          <text size="small" color="secondary">
            Challenge a specific player to battle
          </text>
          <spacer size="small" />
          <button 
            appearance="secondary"
            disabled={true}
          >
            Coming Soon
          </button>
        </vstack>

        <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
          <text weight="bold">🏆 Ranked Battle</text>
          <text size="small" color="secondary">
            Compete in ranked matches for leaderboard position
          </text>
          <spacer size="small" />
          <button 
            appearance="secondary"
            disabled={true}
          >
            Coming Soon
          </button>
        </vstack>
      </vstack>

      <spacer size="medium" />

      {/* Battle Tips */}
      <vstack padding="small" backgroundColor="secondary" cornerRadius="small">
        <text size="small" weight="bold">💡 Battle Tips</text>
        <text size="small">• Select 1-3 creatures for your battle team</text>
        <text size="small">• Higher level creatures have better stats</text>
        <text size="small">• Each creature type has unique abilities</text>
        <text size="small">• Winning battles grants experience and rewards</text>
      </vstack>
    </vstack>
  );
};