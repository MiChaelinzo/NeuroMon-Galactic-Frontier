import { Devvit } from '@devvit/public-api';

interface CharacterCreationProps {
  onCreateCharacter: (starterType: 'energy' | 'matter' | 'quantum') => void;
  onCancel?: () => void;
}

export const CharacterCreation = ({ 
  onCreateCharacter, 
  onCancel 
}: CharacterCreationProps) => {
  const starterOptions = [
    {
      type: 'energy' as const,
      name: 'Voltaic Spark',
      description: 'A crackling energy creature with high speed and electrical attacks',
      stats: 'High Speed • Electrical Damage • Energy Type',
      color: '#FFD700'
    },
    {
      type: 'matter' as const,
      name: 'Crystal Mite',
      description: 'A sturdy crystalline creature with strong defensive capabilities',
      stats: 'High Defense • Crystal Attacks • Matter Type',
      color: '#87CEEB'
    },
    {
      type: 'quantum' as const,
      name: 'Void Wisp',
      description: 'A mysterious quantum entity that phases between dimensions',
      stats: 'Phase Abilities • Quantum Damage • Rare Type',
      color: '#9370DB'
    }
  ];

  return (
    <vstack gap="large" padding="large" alignment="center middle">
      <text size="xxlarge" weight="bold" color="white">
        Choose Your Neural Link
      </text>
      
      <text size="medium" color="#CCCCCC" alignment="center">
        Select your first bio-digital creature to begin your galactic journey
      </text>

      <vstack gap="medium" width="100%">
        {starterOptions.map((option) => (
          <hstack
            key={option.type}
            gap="medium"
            padding="medium"
            backgroundColor="#2A2A2A"
            cornerRadius="medium"
            border="thin"
            borderColor="#444444"
            onPress={() => onCreateCharacter(option.type)}
            alignment="start middle"
          >
            <vstack
              width="60px"
              height="60px"
              backgroundColor={option.color}
              cornerRadius="medium"
              alignment="center middle"
            >
              <text size="large" weight="bold" color="white">
                {option.name.charAt(0)}
              </text>
            </vstack>

            <vstack gap="small" grow>
              <text size="large" weight="bold" color="white">
                {option.name}
              </text>
              
              <text size="small" color="#CCCCCC">
                {option.description}
              </text>
              
              <text size="xsmall" color={option.color} weight="bold">
                {option.stats}
              </text>
            </vstack>

            <vstack alignment="center middle" padding="small">
              <text size="small" color="#888888">
                SELECT
              </text>
            </vstack>
          </hstack>
        ))}
      </vstack>

      <vstack gap="small" alignment="center">
        <text size="small" color="#888888" alignment="center">
          You'll start with 150 Quantum Energy and access to the Starter System
        </text>
        
        {onCancel ? (
          <button onPress={onCancel} appearance="secondary" size="small">
            Cancel
          </button>
        ) : null}
      </vstack>
    </vstack>
  );
};