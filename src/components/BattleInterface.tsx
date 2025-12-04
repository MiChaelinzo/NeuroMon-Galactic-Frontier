import { Context, useState, useAsync } from '@devvit/public-api';
import { BattleSystem, BattleAction, ActiveBattle } from '../managers/BattleSystem.js';
import { CreatureManager } from '../managers/CreatureManager.js';
import { Creature, CreatureStats } from '../types/index.js';

interface BattleInterfaceProps {
  context: Context;
  battleId: string;
  onBattleEnd: () => void;
  onBack: () => void;
}

export const BattleInterface = ({ context, battleId, onBattleEnd, onBack }: BattleInterfaceProps) => {
  const [selectedAction, setSelectedAction] = useState<'attack' | 'ability' | 'defend' | 'flee'>('attack');
  const [selectedAbility, setSelectedAbility] = useState<string>('');
  const [isProcessingAction, setIsProcessingAction] = useState(false);
  const [error, setError] = useState('');
  const [battleLog, setBattleLog] = useState<string[]>([]);

  const battleSystem = new BattleSystem(context);
  const creatureManager = new CreatureManager(context);
  const userId = context.userId || '';

  // Load battle data
  const { data: battleData, loading, error: loadError } = useAsync(async () => {
    try {
      const battleResult = await battleSystem.getBattle(battleId);
      if (!battleResult) {
        throw new Error('Battle not found');
      }
      
      // Update battle log
      setBattleLog(battleResult.battleLog.map(turn => turn.message));
      
      // Return serializable data
      return {
        id: battleResult.id,
        player1Id: battleResult.player1Id,
        player2Id: battleResult.player2Id,
        player1Creatures: battleResult.player1Creatures,
        player2Creatures: battleResult.player2Creatures,
        currentTurn: battleResult.currentTurn,
        turnNumber: battleResult.turnNumber,
        state: battleResult.state,
        winner: battleResult.winner,
        rewards: battleResult.rewards,
        startedAt: battleResult.startedAt.toISOString(),
        completedAt: battleResult.completedAt?.toISOString(),
        battleLog: battleResult.battleLog,
        player1CreatureStats: battleResult.player1CreatureStats,
        player2CreatureStats: battleResult.player2CreatureStats,
        activeCreature1: battleResult.activeCreature1,
        activeCreature2: battleResult.activeCreature2,
        turnTimeLimit: battleResult.turnTimeLimit,
        turnStartTime: battleResult.turnStartTime.toISOString()
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load battle';
      setError(errorMessage);
      throw err;
    }
  });

  const battle = battleData as any; // Type assertion for complex object

  // Note: Real-time updates would be implemented using Devvit's real-time features
  // For now, battle state updates happen when actions are processed

  // Load player creatures for ability selection
  const { data: creatureData } = useAsync(async () => {
    if (!battle) return [];
    
    try {
      const isPlayer1 = battle.player1Id === userId;
      const creatureIds = isPlayer1 ? battle.player1Creatures : battle.player2Creatures;
      
      const creatures = [];
      for (const creatureId of creatureIds) {
        const creature = await creatureManager.getCreature(userId, creatureId);
        if (creature) {
          // Return serializable creature data
          creatures.push({
            id: creature.id,
            name: creature.name,
            nickname: creature.nickname,
            abilities: creature.abilities
          });
        }
      }
      return creatures;
    } catch (err) {
      console.error('Failed to load player creatures:', err);
      return [];
    }
  }, [battle]);

  const playerCreatures = creatureData as any; // Type assertion for complex object

  // Handle battle action
  const handleAction = async () => {
    if (!battle || isProcessingAction) return;
    
    setIsProcessingAction(true);
    setError('');
    
    try {
      const action: BattleAction = {
        type: selectedAction,
        creatureId: battle.player1Id === userId ? battle.activeCreature1 : battle.activeCreature2,
        abilityId: selectedAction === 'ability' ? selectedAbility : undefined
      };

      const updatedBattle = await battleSystem.processBattleAction(battleId, userId, action);
      setBattleLog(updatedBattle.battleLog.map(turn => turn.message));
      
      // Check if battle ended
      if (updatedBattle.state === 'completed') {
        context.ui.showToast(
          updatedBattle.winner === userId 
            ? '🎉 Victory! You won the battle!' 
            : '💔 Defeat! Better luck next time!'
        );
        onBattleEnd();
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to process action';
      setError(errorMessage);
      context.ui.showToast(`Error: ${errorMessage}`);
    } finally {
      setIsProcessingAction(false);
    }
  };

  // Handle forfeit
  const handleForfeit = async () => {
    try {
      await battleSystem.cancelBattle(battleId, userId);
      context.ui.showToast('Battle forfeited');
      onBattleEnd();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to forfeit battle';
      setError(errorMessage);
    }
  };

  // Get creature stats for display
  const getCreatureStats = (creatureId: string, isPlayer1: boolean): CreatureStats | null => {
    if (!battle) return null;
    
    const statsMap = isPlayer1 ? battle.player1CreatureStats : battle.player2CreatureStats;
    return statsMap[creatureId] || null;
  };

  // Get creature name
  const getCreatureName = (creatureId: string): string => {
    if (!playerCreatures) return 'Unknown';
    
    const creature = playerCreatures.find(c => c.id === creatureId);
    return creature?.name || creature?.nickname || 'Unknown';
  };

  // Calculate time remaining for turn
  const getTurnTimeRemaining = (): number => {
    if (!battle || battle.state !== 'active') return 0;
    
    const elapsed = Date.now() - new Date(battle.turnStartTime).getTime();
    const remaining = Math.max(0, battle.turnTimeLimit - elapsed);
    return Math.ceil(remaining / 1000);
  };

  // Handle loading state
  if (loading) {
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text size="large" weight="bold">⚔️ Battle Arena</text>
        <spacer size="medium" />
        <text>Loading battle data...</text>
      </vstack>
    );
  }

  // Handle error state
  if (error || loadError || !battle) {
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text size="large" weight="bold" color="red">⚠️ Battle Error</text>
        <spacer size="medium" />
        <text alignment="center">
          {error || loadError?.message || 'Battle not found'}
        </text>
        <spacer size="medium" />
        <button onPress={onBack}>
          Return to Game
        </button>
      </vstack>
    );
  }

  // Battle completed - show results
  if (battle.state === 'completed') {
    const isWinner = battle.winner === userId;
    const rewards = battle.rewards;
    
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text size="large" weight="bold" color={isWinner ? "green" : "red"}>
          {isWinner ? '🎉 VICTORY!' : '💔 DEFEAT'}
        </text>
        <spacer size="medium" />
        
        {isWinner && rewards && (
          <vstack alignment="center" padding="medium" backgroundColor="secondary" cornerRadius="medium">
            <text weight="bold">Battle Rewards</text>
            <spacer size="small" />
            <text>⚡ Quantum Energy: +{rewards.quantumEnergy}</text>
            <text>✨ Experience: +{rewards.experience}</text>
            {Object.entries(rewards.materials).map(([material, amount]) => (
              <text key={material}>🔮 {material}: +{amount}</text>
            ))}
          </vstack>
        )}
        
        <spacer size="medium" />
        
        <vstack alignment="center">
          <text weight="bold">Battle Summary</text>
          <spacer size="small" />
          <text size="small">Duration: {battle.turnNumber} turns</text>
          <text size="small">
            Completed: {battle.completedAt ? new Date(battle.completedAt).toLocaleTimeString() : 'Unknown'}
          </text>
        </vstack>
        
        <spacer size="large" />
        
        <button appearance="primary" onPress={onBattleEnd}>
          Continue Adventure
        </button>
      </vstack>
    );
  }

  const isPlayer1 = battle.player1Id === userId;
  const isMyTurn = battle.currentTurn === userId;
  const myCreatureId = isPlayer1 ? battle.activeCreature1 : battle.activeCreature2;
  const opponentCreatureId = isPlayer1 ? battle.activeCreature2 : battle.activeCreature1;
  const myStats = getCreatureStats(myCreatureId, isPlayer1);
  const opponentStats = getCreatureStats(opponentCreatureId, !isPlayer1);
  const timeRemaining = getTurnTimeRemaining();

  return (
    <vstack height="100%" padding="medium">
      {/* Header */}
      <hstack>
        <button size="small" onPress={onBack}>← Back</button>
        <vstack>
          <text size="large" weight="bold">⚔️ Battle Arena</text>
          <text size="small" color="secondary">Turn {battle.turnNumber}</text>
        </vstack>
        <button size="small" appearance="destructive" onPress={handleForfeit}>
          Forfeit
        </button>
      </hstack>

      <spacer size="medium" />

      {/* Turn Indicator */}
      <vstack alignment="center" padding="small" backgroundColor={isMyTurn ? "primary" : "secondary"} cornerRadius="medium">
        <text weight="bold" color={isMyTurn ? "white" : "black"}>
          {isMyTurn ? "🎯 YOUR TURN" : "⏳ OPPONENT'S TURN"}
        </text>
        {isMyTurn && (
          <text size="small" color="white">
            Time remaining: {timeRemaining}s
          </text>
        )}
      </vstack>

      <spacer size="medium" />

      {/* Battle Field */}
      <vstack gap="medium">
        {/* Opponent Creature */}
        <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
          <text weight="bold" color="red">🔴 Opponent</text>
          <spacer size="small" />
          <text>{getCreatureName(opponentCreatureId)}</text>
          {opponentStats && (
            <hstack gap="medium">
              <text size="small">❤️ {opponentStats.health}/{opponentStats.maxHealth}</text>
              <text size="small">⚡ {opponentStats.energy}/{opponentStats.maxEnergy}</text>
              <text size="small">⚔️ {opponentStats.attack}</text>
              <text size="small">🛡️ {opponentStats.defense}</text>
              <text size="small">💨 {opponentStats.speed}</text>
            </hstack>
          )}
          {/* Health bar */}
          {opponentStats && (
            <vstack>
              <text size="small">Health</text>
              <hstack backgroundColor="red" height="8px" cornerRadius="small" width="100%">
                <hstack 
                  backgroundColor="green" 
                  height="8px" 
                  cornerRadius="small"
                  width={`${Math.max(0, (opponentStats.health / opponentStats.maxHealth) * 100)}%`}
                />
              </hstack>
            </vstack>
          )}
        </vstack>

        {/* VS Indicator */}
        <text alignment="center" size="large" weight="bold">⚔️ VS ⚔️</text>

        {/* My Creature */}
        <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
          <text weight="bold" color="blue">🔵 Your Creature</text>
          <spacer size="small" />
          <text>{getCreatureName(myCreatureId)}</text>
          {myStats && (
            <hstack gap="medium">
              <text size="small">❤️ {myStats.health}/{myStats.maxHealth}</text>
              <text size="small">⚡ {myStats.energy}/{myStats.maxEnergy}</text>
              <text size="small">⚔️ {myStats.attack}</text>
              <text size="small">🛡️ {myStats.defense}</text>
              <text size="small">💨 {myStats.speed}</text>
            </hstack>
          )}
          {/* Health bar */}
          {myStats && (
            <vstack>
              <text size="small">Health</text>
              <hstack backgroundColor="red" height="8px" cornerRadius="small" width="100%">
                <hstack 
                  backgroundColor="green" 
                  height="8px" 
                  cornerRadius="small"
                  width={`${Math.max(0, (myStats.health / myStats.maxHealth) * 100)}%`}
                />
              </hstack>
            </vstack>
          )}
        </vstack>
      </vstack>

      <spacer size="medium" />

      {/* Action Selection (only show if it's player's turn) */}
      {isMyTurn && (
        <vstack gap="small">
          <text weight="bold">Choose Action</text>
          
          {/* Action buttons */}
          <hstack gap="small">
            <button 
              appearance={selectedAction === 'attack' ? 'primary' : 'secondary'}
              onPress={() => setSelectedAction('attack')}
            >
              ⚔️ Attack
            </button>
            <button 
              appearance={selectedAction === 'ability' ? 'primary' : 'secondary'}
              onPress={() => setSelectedAction('ability')}
            >
              ✨ Ability
            </button>
            <button 
              appearance={selectedAction === 'defend' ? 'primary' : 'secondary'}
              onPress={() => setSelectedAction('defend')}
            >
              🛡️ Defend
            </button>
            <button 
              appearance={selectedAction === 'flee' ? 'primary' : 'secondary'}
              onPress={() => setSelectedAction('flee')}
            >
              🏃 Flee
            </button>
          </hstack>

          {/* Ability selection */}
          {selectedAction === 'ability' && playerCreatures && playerCreatures.length > 0 && (
            <vstack gap="small">
              <text size="small" weight="bold">Select Ability:</text>
              {playerCreatures.find(c => c.id === myCreatureId)?.abilities.map(ability => (
                <button
                  key={ability.id}
                  size="small"
                  appearance={selectedAbility === ability.id ? 'primary' : 'secondary'}
                  onPress={() => setSelectedAbility(ability.id)}
                >
                  {ability.name} (⚡{ability.energyCost})
                </button>
              ))}
            </vstack>
          )}

          {/* Execute action button */}
          <button 
            appearance="primary" 
            disabled={isProcessingAction || (selectedAction === 'ability' && !selectedAbility)}
            onPress={handleAction}
          >
            {isProcessingAction ? 'Processing...' : 'Execute Action'}
          </button>
        </vstack>
      )}

      <spacer size="medium" />

      {/* Battle Log */}
      <vstack gap="small">
        <text weight="bold">Battle Log</text>
        <vstack 
          padding="small" 
          backgroundColor="secondary" 
          cornerRadius="small" 
          maxHeight="120px"
        >
          {battleLog.length === 0 ? (
            <text size="small" color="secondary">Battle starting...</text>
          ) : (
            battleLog.slice(-5).map((message, index) => (
              <text key={`log-${index}`} size="small">
                • {message}
              </text>
            ))
          )}
        </vstack>
      </vstack>
    </vstack>
  );
};