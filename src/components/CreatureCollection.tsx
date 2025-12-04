import { Context, useState, useAsync } from '@devvit/public-api';
import { CreatureManager, CreatureFilterOptions, CreatureSortOptions } from '../managers/CreatureManager.js';
import { EvolutionManager } from '../managers/EvolutionManager.js';
import { Creature, CreatureType, CreatureRarity } from '../types/index.js';
import { CREATURE_SPECIES } from '../data/creatureSpecies.js';

interface CreatureCollectionProps {
  context: Context;
  onBack: () => void;
}

export const CreatureCollection = ({ context, onBack }: CreatureCollectionProps) => {
  const [selectedCreatureId, setSelectedCreatureId] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [filterType, setFilterType] = useState<string>('');
  const [filterShiny, setFilterShiny] = useState(false);
  const [filterNamed, setFilterNamed] = useState(false);
  const [sortBy, setSortBy] = useState<string>('level');
  const [sortOrder, setSortOrder] = useState<string>('desc');
  const [showNicknameEdit, setShowNicknameEdit] = useState<string>('');
  const [nicknameInput, setNicknameInput] = useState('');

  const creatureManager = new CreatureManager(context);
  const evolutionManager = new EvolutionManager(context);

  // Build filters and sort options from state
  const buildFilters = (): CreatureFilterOptions => {
    const filters: CreatureFilterOptions = {};
    if (filterType) filters.type = filterType as CreatureType;
    if (filterShiny) filters.isShiny = true;
    if (filterNamed) filters.hasNickname = true;
    return filters;
  };

  const buildSortOptions = (): CreatureSortOptions => ({
    sortBy: sortBy as any,
    sortOrder: sortOrder as 'asc' | 'desc'
  });





  // Load data when component mounts or refresh trigger changes
  const { data: loadedData, loading, error } = useAsync(async () => {
    const userId = context.userId;
    if (!userId) throw new Error('User not authenticated');
    
    try {
      const creaturesData = await creatureManager.getPlayerCreatures(userId, buildFilters(), buildSortOptions());
      const stats = await creatureManager.getInventoryStats(userId);
      
      return JSON.stringify({ creatures: creaturesData, stats });
    } catch (err) {
      console.error('Failed to load creature data:', err);
      return JSON.stringify({ creatures: [], stats: null });
    }
  });

  const parsedData = loadedData ? JSON.parse(loadedData as string) : { creatures: [], stats: null };
  const creatures = parsedData.creatures;
  const inventoryStats = parsedData.stats;

  const selectedCreature = selectedCreatureId ? creatures.find((c: any) => c.id === selectedCreatureId) : null;

  // Handle creature selection for details
  const handleCreatureSelect = (creature: any) => {
    setSelectedCreatureId(creature.id);
    setShowNicknameEdit('');
  };

  // Handle nickname editing
  const handleNicknameEdit = (creatureId: string, currentNickname?: string) => {
    setShowNicknameEdit(creatureId);
    setNicknameInput(currentNickname || '');
  };

  const handleNicknameSave = async (creatureId: string) => {
    try {
      const userId = context.userId;
      if (!userId) return;

      await creatureManager.setCreatureNickname(userId, creatureId, nicknameInput);
      setShowNicknameEdit('');
      setNicknameInput('');
      // Force refresh by updating timestamp
      setSortOrder(sortOrder); 
      context.ui.showToast('Nickname updated successfully!');
    } catch (error) {
      context.ui.showToast(`Error: ${error instanceof Error ? error.message : 'Failed to update nickname'}`);
    }
  };

  // Handle creature healing
  const handleHealCreature = async (creatureId: string) => {
    try {
      const userId = context.userId;
      if (!userId) return;

      await creatureManager.healCreature(userId, creatureId);
      // Force refresh by updating timestamp
      setSortOrder(sortOrder);
      context.ui.showToast('Creature healed to full health!');
    } catch (error) {
      context.ui.showToast(`Error: ${error instanceof Error ? error.message : 'Failed to heal creature'}`);
    }
  };

  // Handle evolution
  const handleEvolveCreature = async (creatureId: string) => {
    try {
      const userId = context.userId;
      if (!userId) return;

      const result = await evolutionManager.evolveCreature(userId, creatureId);
      if (result.success) {
        // Force refresh by updating timestamp
        setSortOrder(sortOrder);
        context.ui.showToast(`Evolution successful! ${result.evolvedCreature?.name} has evolved!`);
        setSelectedCreatureId(result.evolvedCreature?.id || '');
      } else {
        context.ui.showToast(`Evolution failed: ${result.error}`);
      }
    } catch (error) {
      context.ui.showToast(`Error: ${error instanceof Error ? error.message : 'Evolution failed'}`);
    }
  };

  // Get creature display name
  const getCreatureDisplayName = (creature: any): string => {
    return creature.nickname || creature.name;
  };

  // Get rarity color
  const getRarityColor = (rarity: string): string => {
    switch (rarity) {
      case 'common': return 'secondary';
      case 'uncommon': return 'primary';
      case 'rare': return 'blue';
      case 'epic': return 'purple';
      case 'legendary': return 'orange';
      default: return 'secondary';
    }
  };

  // Get type emoji
  const getTypeEmoji = (type: string): string => {
    switch (type) {
      case 'energy': return '⚡';
      case 'matter': return '🔷';
      case 'quantum': return '🌀';
      case 'hybrid': return '✨';
      default: return '❓';
    }
  };

  // Loading state
  if (loading) {
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text size="large">🧬 Loading Creature Collection...</text>
        <spacer size="small" />
        <text size="small" color="secondary">Accessing neural links...</text>
      </vstack>
    );
  }

  // Error state
  if (error) {
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text size="large" color="red">⚠️ Connection Error</text>
        <spacer size="medium" />
        <text alignment="center">{error.message}</text>
        <spacer size="medium" />
        <hstack gap="small">
          <button onPress={() => setSortOrder(sortOrder)}>Retry</button>
          <button onPress={onBack}>Back to Game</button>
        </hstack>
      </vstack>
    );
  }

  // Creature detail view
  if (selectedCreature) {
    const species = CREATURE_SPECIES[selectedCreature.speciesId];
    const effectiveStats = creatureManager.calculateEffectiveStats(selectedCreature);
    const canEvolve = selectedCreature.evolutionRequirements && 
                     selectedCreature.level >= selectedCreature.evolutionRequirements.level;

    return (
      <vstack height="100%" padding="medium">
        {/* Header */}
        <hstack>
          <button appearance="plain" onPress={() => setSelectedCreatureId('')}>
            ← Back to Collection
          </button>
          <spacer />
          <text size="large" weight="bold">
            {selectedCreature.isShiny ? '✨ ' : ''}{getCreatureDisplayName(selectedCreature)}
          </text>
        </hstack>

        <spacer size="medium" />

        {/* Creature Info */}
        <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
          <hstack>
            <vstack>
              <text weight="bold" size="large">
                {getTypeEmoji(selectedCreature.type)} {getCreatureDisplayName(selectedCreature)}
              </text>
              <text size="small" color={getRarityColor(selectedCreature.rarity)}>
                {selectedCreature.rarity.toUpperCase()} • Level {selectedCreature.level}
              </text>
              {selectedCreature.nickname && (
                <text size="small" color="secondary">
                  Species: {selectedCreature.name}
                </text>
              )}
            </vstack>
            <spacer />
            <vstack alignment="end">
              <text size="small">EXP: {selectedCreature.experience}/{selectedCreature.experienceToNext}</text>
              <text size="small">Stage: {selectedCreature.evolutionStage}</text>
            </vstack>
          </hstack>

          <spacer size="small" />
          
          {species && (
            <text size="small" color="secondary">{species.description}</text>
          )}
        </vstack>

        <spacer size="medium" />

        {/* Stats */}
        <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
          <text weight="bold">Combat Stats</text>
          <spacer size="small" />
          
          <hstack>
            <vstack>
              <text size="small">❤️ Health: {effectiveStats.health}/{effectiveStats.maxHealth}</text>
              <text size="small">⚔️ Attack: {effectiveStats.attack}</text>
              <text size="small">🛡️ Defense: {effectiveStats.defense}</text>
            </vstack>
            <spacer />
            <vstack>
              <text size="small">💨 Speed: {effectiveStats.speed}</text>
              <text size="small">⚡ Energy: {effectiveStats.energy}/{effectiveStats.maxEnergy}</text>
              <text size="small">🎯 Total: {effectiveStats.health + effectiveStats.attack + effectiveStats.defense + effectiveStats.speed + effectiveStats.energy}</text>
            </vstack>
          </hstack>
        </vstack>

        <spacer size="medium" />

        {/* Abilities */}
        <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
          <text weight="bold">Abilities</text>
          <spacer size="small" />
          
          {selectedCreature.abilities.map((ability: any, index: number) => (
            <vstack key={ability.id}>
              <hstack>
                <text size="small" weight="bold">{ability.name}</text>
                <spacer />
                <text size="small" color="secondary">Cost: {ability.energyCost}</text>
              </hstack>
              <text size="small" color="secondary">{ability.description}</text>
              {index < selectedCreature.abilities.length - 1 && <spacer size="small" />}
            </vstack>
          ))}
        </vstack>

        <spacer size="medium" />

        {/* Management Actions */}
        <vstack gap="small">
          <text weight="bold">Management</text>
          
          <hstack gap="small">
            {showNicknameEdit === selectedCreature.id ? (
              <>
                <vstack>
                  <text size="small">New nickname:</text>
                  <text size="small" color="secondary">Current: {nicknameInput}</text>
                </vstack>
                <button 
                  size="small" 
                  onPress={() => handleNicknameSave(selectedCreature.id)}
                >
                  Save
                </button>
                <button 
                  size="small" 
                  appearance="secondary"
                  onPress={() => setShowNicknameEdit('')}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button 
                appearance="secondary"
                onPress={() => handleNicknameEdit(selectedCreature.id, selectedCreature.nickname)}
              >
                {selectedCreature.nickname ? 'Edit Nickname' : 'Add Nickname'}
              </button>
            )}
          </hstack>

          <hstack gap="small">
            <button 
              appearance="secondary"
              onPress={() => handleHealCreature(selectedCreature.id)}
              disabled={effectiveStats.health === effectiveStats.maxHealth && effectiveStats.energy === effectiveStats.maxEnergy}
            >
              🏥 Heal Creature
            </button>
            
            {canEvolve && (
              <button 
                appearance="primary"
                onPress={() => handleEvolveCreature(selectedCreature.id)}
              >
                🧬 Evolve
              </button>
            )}
          </hstack>
        </vstack>
      </vstack>
    );
  }

  // Main collection view
  return (
    <vstack height="100%" padding="medium">
      {/* Header */}
      <hstack>
        <button appearance="plain" onPress={onBack}>
          ← Back to Game
        </button>
        <spacer />
        <text size="large" weight="bold">🧬 Creature Collection</text>
      </hstack>

      <spacer size="medium" />

      {/* Collection Stats */}
      {inventoryStats && (
        <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
          <hstack>
            <vstack>
              <text weight="bold">Collection Overview</text>
              <text size="small">Total: {inventoryStats.totalCreatures} creatures</text>
              <text size="small">Unique Species: {inventoryStats.uniqueSpecies}</text>
            </vstack>
            <spacer />
            <vstack alignment="end">
              <text size="small">Avg Level: {inventoryStats.averageLevel}</text>
              <text size="small">✨ Shinies: {inventoryStats.shinyCount}</text>
            </vstack>
          </hstack>
        </vstack>
      )}

      <spacer size="medium" />

      {/* Filters and Sorting */}
      <hstack gap="small">
        <button 
          appearance={showFilters ? "primary" : "secondary"}
          size="small"
          onPress={() => setShowFilters(!showFilters)}
        >
          🔍 Filters
        </button>
        
        <button 
          appearance="secondary"
          size="small"
          onPress={() => {
            const newOrder = sortOrder === 'asc' ? 'desc' : 'asc';
            setSortOrder(newOrder);
          }}
        >
          Sort: {sortBy} {sortOrder === 'asc' ? '↑' : '↓'}
        </button>
      </hstack>

      {showFilters && (
        <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
          <text weight="bold" size="small">Filter Options</text>
          <spacer size="small" />
          
          <hstack gap="small">
            <button 
              size="small"
              appearance={filterType === 'energy' ? "primary" : "secondary"}
              onPress={() => setFilterType(filterType === 'energy' ? '' : 'energy')}
            >
              ⚡ Energy
            </button>
            <button 
              size="small"
              appearance={filterType === 'matter' ? "primary" : "secondary"}
              onPress={() => setFilterType(filterType === 'matter' ? '' : 'matter')}
            >
              🔷 Matter
            </button>
            <button 
              size="small"
              appearance={filterType === 'quantum' ? "primary" : "secondary"}
              onPress={() => setFilterType(filterType === 'quantum' ? '' : 'quantum')}
            >
              🌀 Quantum
            </button>
          </hstack>

          <hstack gap="small">
            <button 
              size="small"
              appearance={filterShiny ? "primary" : "secondary"}
              onPress={() => setFilterShiny(!filterShiny)}
            >
              ✨ Shiny Only
            </button>
            <button 
              size="small"
              appearance={filterNamed ? "primary" : "secondary"}
              onPress={() => setFilterNamed(!filterNamed)}
            >
              🏷️ Named Only
            </button>
            <button 
              size="small"
              appearance="secondary"
              onPress={() => {
                setFilterType('');
                setFilterShiny(false);
                setFilterNamed(false);
              }}
            >
              Clear All
            </button>
          </hstack>
        </vstack>
      )}

      <spacer size="medium" />

      {/* Creature List */}
      {creatures && creatures.length > 0 ? (
        <vstack gap="small">
          {creatures.map((creature: any) => {
            const effectiveStats = creatureManager.calculateEffectiveStats(creature);
            const healthPercent = Math.round((effectiveStats.health / effectiveStats.maxHealth) * 100);
            
            return (
              <hstack 
                key={creature.id}
                padding="medium"
                backgroundColor="secondary"
                cornerRadius="medium"
                onPress={() => handleCreatureSelect(creature)}
              >
                <vstack>
                  <hstack>
                    <text weight="bold">
                      {creature.isShiny ? '✨ ' : ''}{getTypeEmoji(creature.type)} {getCreatureDisplayName(creature)}
                    </text>
                    <spacer />
                    <text size="small" color={getRarityColor(creature.rarity)}>
                      Lv.{creature.level}
                    </text>
                  </hstack>
                  
                  <hstack>
                    <text size="small" color="secondary">
                      {creature.rarity} • HP: {healthPercent}%
                    </text>
                    <spacer />
                    <text size="small" color="secondary">
                      {creature.nickname ? `(${creature.name})` : ''}
                    </text>
                  </hstack>
                </vstack>
              </hstack>
            );
          })}
        </vstack>
      ) : (
        <vstack alignment="center middle" padding="large">
          <text size="large">🔍 No creatures found</text>
          <spacer size="small" />
          <text size="small" color="secondary" alignment="center">
            {(filterType || filterShiny || filterNamed)
              ? 'Try adjusting your filters or explore new systems to find creatures!'
              : 'Start exploring star systems to discover and capture creatures!'
            }
          </text>
        </vstack>
      )}
    </vstack>
  );
};