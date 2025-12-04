import { Context, useState, useAsync } from '@devvit/public-api';
import { AllianceManager, AllianceMessage } from '../managers/AllianceManager.js';
import { Alliance, AllianceMember } from '../types/index.js';

interface AllianceDashboardProps {
  context: Context;
  onBack: () => void;
}

export const AllianceDashboard = ({ context, onBack }: AllianceDashboardProps) => {
  const [currentView, setCurrentView] = useState<'overview' | 'members' | 'resources' | 'chat' | 'search'>('overview');
  const [chatMessage, setChatMessage] = useState('');
  const [resourceAmount, setResourceAmount] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const allianceManager = new AllianceManager(context);

  // Load player's alliance data
  const { data: allianceData, loading, error: loadError } = useAsync(async () => {
    try {
      const userId = context.userId;
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const alliance = await allianceManager.getPlayerAlliance(userId);
      const messages = alliance ? await allianceManager.getAllianceMessages(alliance.id, 20) : [];
      
      return {
        alliance,
        messages,
        isInAlliance: !!alliance
      };
    } catch (err) {
      console.error('Failed to load alliance data:', err);
      throw err;
    }
  });

  // Handle sending chat message
  const handleSendMessage = async () => {
    if (!chatMessage.trim() || !allianceData?.alliance) return;

    try {
      const userId = context.userId;
      const currentUser = await context.reddit.getCurrentUser();
      
      if (!userId || !currentUser) {
        throw new Error('User not authenticated');
      }

      await allianceManager.addAllianceMessage(allianceData.alliance.id, {
        senderId: userId,
        senderUsername: currentUser.username,
        message: chatMessage.trim(),
        type: 'general'
      });

      setChatMessage('');
      setSuccess('Message sent!');
      setTimeout(() => setSuccess(''), 2000);
      
      // Refresh messages
      context.ui.showToast('Message sent to alliance chat');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to send message';
      setError(errorMessage);
      setTimeout(() => setError(''), 3000);
    }
  };

  // Handle resource contribution
  const handleContributeResources = async () => {
    if (!resourceAmount || !allianceData?.alliance) return;

    try {
      const userId = context.userId;
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const amount = parseInt(resourceAmount);
      if (isNaN(amount) || amount <= 0) {
        throw new Error('Please enter a valid amount');
      }

      await allianceManager.contributeResources(userId, amount);
      
      setResourceAmount('');
      setSuccess(`Contributed ${amount} quantum energy to alliance!`);
      setTimeout(() => setSuccess(''), 3000);
      
      context.ui.showToast(`Contributed ${amount} quantum energy`);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to contribute resources';
      setError(errorMessage);
      setTimeout(() => setError(''), 3000);
    }
  };

  // Handle resource request
  const handleRequestResources = async () => {
    if (!resourceAmount || !allianceData?.alliance) return;

    try {
      const userId = context.userId;
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const amount = parseInt(resourceAmount);
      if (isNaN(amount) || amount <= 0) {
        throw new Error('Please enter a valid amount');
      }

      await allianceManager.requestResources(userId, amount);
      
      setResourceAmount('');
      setSuccess(`Requested ${amount} quantum energy from alliance!`);
      setTimeout(() => setSuccess(''), 3000);
      
      context.ui.showToast(`Requested ${amount} quantum energy`);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to request resources';
      setError(errorMessage);
      setTimeout(() => setError(''), 3000);
    }
  };

  // Handle leaving alliance
  const handleLeaveAlliance = async () => {
    try {
      const userId = context.userId;
      if (!userId) {
        throw new Error('User not authenticated');
      }

      await allianceManager.leaveAlliance(userId);
      context.ui.showToast('Left alliance successfully');
      onBack();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to leave alliance';
      setError(errorMessage);
      setTimeout(() => setError(''), 3000);
    }
  };

  // Loading state
  if (loading) {
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text size="large" weight="bold">🤝 Alliance Hub</text>
        <spacer size="medium" />
        <text>Loading alliance data...</text>
      </vstack>
    );
  }

  // Error state
  if (loadError) {
    return (
      <vstack alignment="center middle" height="100%" padding="large">
        <text size="large" weight="bold" color="red">⚠️ Error</text>
        <spacer size="medium" />
        <text alignment="center">{loadError.message}</text>
        <spacer size="medium" />
        <button onPress={onBack}>Back to Game</button>
      </vstack>
    );
  }

  // Not in alliance - show search/join interface
  if (!allianceData?.isInAlliance) {
    return (
      <AllianceSearch 
        context={context}
        onBack={onBack}
      />
    );
  }

  const alliance = allianceData.alliance!;
  const messages = allianceData.messages;

  return (
    <vstack height="100%" padding="medium">
      {/* Header */}
      <hstack>
        <button appearance="plain" onPress={onBack}>← Back</button>
        <spacer />
        <vstack alignment="center">
          <text size="large" weight="bold">🤝 {alliance.name}</text>
          <text size="small" color="secondary">[{alliance.tag}]</text>
        </vstack>
        <spacer />
      </hstack>

      <spacer size="medium" />

      {/* Error/Success Messages */}
      {error && (
        <vstack padding="small" backgroundColor="red" cornerRadius="small">
          <text color="white" size="small">{error}</text>
        </vstack>
      )}
      {success && (
        <vstack padding="small" backgroundColor="green" cornerRadius="small">
          <text color="white" size="small">{success}</text>
        </vstack>
      )}

      {/* Navigation Tabs */}
      <hstack gap="small">
        <button 
          appearance={currentView === 'overview' ? 'primary' : 'secondary'}
          size="small"
          onPress={() => setCurrentView('overview')}
        >
          Overview
        </button>
        <button 
          appearance={currentView === 'members' ? 'primary' : 'secondary'}
          size="small"
          onPress={() => setCurrentView('members')}
        >
          Members
        </button>
        <button 
          appearance={currentView === 'resources' ? 'primary' : 'secondary'}
          size="small"
          onPress={() => setCurrentView('resources')}
        >
          Resources
        </button>
        <button 
          appearance={currentView === 'chat' ? 'primary' : 'secondary'}
          size="small"
          onPress={() => setCurrentView('chat')}
        >
          Chat
        </button>
      </hstack>

      <spacer size="medium" />

      {/* Overview Tab */}
      {currentView === 'overview' && (
        <vstack gap="medium">
          <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
            <text weight="bold">Alliance Information</text>
            <spacer size="small" />
            <text size="small">📝 {alliance.description}</text>
            <text size="small">👥 Members: {alliance.members.length}/{alliance.maxMembers}</text>
            <text size="small">🏆 Level: {alliance.level}</text>
            <text size="small">⚡ Shared Energy: {alliance.sharedResources.quantumEnergy}</text>
            <text size="small">📅 Created: {alliance.createdAt.toLocaleDateString()}</text>
          </vstack>

          <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
            <text weight="bold">Recent Activity</text>
            <spacer size="small" />
            {messages.slice(-3).map((msg, index) => (
              <text key={index} size="small">
                {msg.type === 'system' ? '🤖' : '💬'} {msg.senderUsername}: {msg.message}
              </text>
            ))}
            {messages.length === 0 && (
              <text size="small" color="secondary">No recent activity</text>
            )}
          </vstack>

          <button 
            appearance="destructive" 
            size="small"
            onPress={handleLeaveAlliance}
          >
            Leave Alliance
          </button>
        </vstack>
      )}

      {/* Members Tab */}
      {currentView === 'members' && (
        <vstack gap="small">
          <text weight="bold">Alliance Members ({alliance.members.length})</text>
          
          {alliance.members
            .sort((a, b) => {
              const roleOrder = { leader: 0, officer: 1, member: 2 };
              return roleOrder[a.role] - roleOrder[b.role];
            })
            .map((member, index) => (
              <hstack key={index} padding="small" backgroundColor="secondary" cornerRadius="small">
                <vstack>
                  <text weight="bold">
                    {member.role === 'leader' ? '👑' : member.role === 'officer' ? '⭐' : '👤'} {member.username}
                  </text>
                  <text size="small" color="secondary">
                    {member.role.charAt(0).toUpperCase() + member.role.slice(1)} • 
                    Joined {member.joinedAt.toLocaleDateString()}
                  </text>
                </vstack>
                <spacer />
                <vstack alignment="end">
                  <text size="small">🏆 {member.contributionScore}</text>
                  <text size="small" color="secondary">contribution</text>
                </vstack>
              </hstack>
            ))}
        </vstack>
      )}

      {/* Resources Tab */}
      {currentView === 'resources' && (
        <vstack gap="medium">
          <vstack padding="medium" backgroundColor="secondary" cornerRadius="medium">
            <text weight="bold">Shared Resources</text>
            <spacer size="small" />
            <text>⚡ Quantum Energy: {alliance.sharedResources.quantumEnergy}</text>
            {Object.entries(alliance.sharedResources.materials).map(([material, amount]) => (
              <text key={material}>🔹 {material}: {amount}</text>
            ))}
          </vstack>

          <vstack gap="small">
            <text weight="bold">Resource Management</text>
            
            <hstack gap="small">
              <textInput
                placeholder="Amount"
                value={resourceAmount}
                onChangeText={setResourceAmount}
              />
              <button 
                appearance="primary" 
                size="small"
                onPress={handleContributeResources}
              >
                Contribute
              </button>
              <button 
                appearance="secondary" 
                size="small"
                onPress={handleRequestResources}
              >
                Request
              </button>
            </hstack>
            
            <text size="small" color="secondary">
              Contribute or request quantum energy from the alliance pool
            </text>
          </vstack>
        </vstack>
      )}

      {/* Chat Tab */}
      {currentView === 'chat' && (
        <vstack gap="medium">
          <vstack 
            padding="medium" 
            backgroundColor="secondary" 
            cornerRadius="medium"
            height="300px"
          >
            <text weight="bold">Alliance Chat</text>
            <spacer size="small" />
            
            <vstack gap="small">
              {messages.map((msg, index) => (
                <hstack key={index} gap="small">
                  <text size="small" weight="bold" color={msg.type === 'system' ? 'blue' : 'primary'}>
                    {msg.type === 'system' ? '🤖' : '💬'} {msg.senderUsername}:
                  </text>
                  <text size="small">{msg.message}</text>
                </hstack>
              ))}
              
              {messages.length === 0 && (
                <text size="small" color="secondary" alignment="center">
                  No messages yet. Start the conversation!
                </text>
              )}
            </vstack>
          </vstack>

          <hstack gap="small">
            <textInput
              placeholder="Type your message..."
              value={chatMessage}
              onChangeText={setChatMessage}
            />
            <button 
              appearance="primary" 
              onPress={handleSendMessage}
              disabled={!chatMessage.trim()}
            >
              Send
            </button>
          </hstack>
        </vstack>
      )}
    </vstack>
  );
};

// Alliance Search Component for players not in an alliance
interface AllianceSearchProps {
  context: Context;
  onBack: () => void;
}

const AllianceSearch = ({ context, onBack }: AllianceSearchProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    description: '',
    tag: '',
    isPublic: true
  });
  const [error, setError] = useState('');

  const allianceManager = new AllianceManager(context);

  // Search for alliances
  const { data: searchResults, loading: searchLoading } = useAsync(async () => {
    if (!searchQuery.trim()) return [];
    
    try {
      return await allianceManager.searchAlliances(searchQuery);
    } catch (err) {
      console.error('Failed to search alliances:', err);
      return [];
    }
  }, [searchQuery]);

  // Handle creating new alliance
  const handleCreateAlliance = async () => {
    try {
      const userId = context.userId;
      if (!userId) {
        throw new Error('User not authenticated');
      }

      if (!createForm.name.trim() || !createForm.tag.trim()) {
        throw new Error('Name and tag are required');
      }

      await allianceManager.createAlliance(userId, {
        name: createForm.name.trim(),
        description: createForm.description.trim(),
        tag: createForm.tag.trim().toUpperCase(),
        isPublic: createForm.isPublic
      });

      context.ui.showToast(`Alliance "${createForm.name}" created successfully!`);
      onBack();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create alliance';
      setError(errorMessage);
      setTimeout(() => setError(''), 3000);
    }
  };

  return (
    <vstack height="100%" padding="medium">
      {/* Header */}
      <hstack>
        <button appearance="plain" onPress={onBack}>← Back</button>
        <spacer />
        <text size="large" weight="bold">🤝 Alliance Hub</text>
        <spacer />
      </hstack>

      <spacer size="medium" />

      {/* Error Messages */}
      {error && (
        <vstack padding="small" backgroundColor="red" cornerRadius="small">
          <text color="white" size="small">{error}</text>
        </vstack>
      )}

      {/* Create Alliance Form */}
      {showCreateForm ? (
        <vstack gap="medium">
          <text weight="bold">Create New Alliance</text>
          
          <vstack gap="small">
            <textInput
              placeholder="Alliance Name"
              value={createForm.name}
              onChangeText={(text) => setCreateForm({...createForm, name: text})}
            />
            
            <textInput
              placeholder="Tag (3-5 characters)"
              value={createForm.tag}
              onChangeText={(text) => setCreateForm({...createForm, tag: text.slice(0, 5)})}
            />
            
            <textInput
              placeholder="Description"
              value={createForm.description}
              onChangeText={(text) => setCreateForm({...createForm, description: text})}
            />
          </vstack>

          <hstack gap="small">
            <button 
              appearance="primary" 
              onPress={handleCreateAlliance}
              disabled={!createForm.name.trim() || !createForm.tag.trim()}
            >
              Create Alliance
            </button>
            <button 
              appearance="secondary" 
              onPress={() => setShowCreateForm(false)}
            >
              Cancel
            </button>
          </hstack>
        </vstack>
      ) : (
        <vstack gap="medium">
          {/* Search Section */}
          <vstack gap="small">
            <text weight="bold">Find Alliance</text>
            <textInput
              placeholder="Search by name or tag..."
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </vstack>

          {/* Search Results */}
          {searchLoading && <text>Searching...</text>}
          
          {searchResults && searchResults.length > 0 && (
            <vstack gap="small">
              <text weight="bold">Search Results</text>
              {searchResults.map((alliance, index) => (
                <hstack key={index} padding="medium" backgroundColor="secondary" cornerRadius="medium">
                  <vstack>
                    <text weight="bold">{alliance.name} [{alliance.tag}]</text>
                    <text size="small">{alliance.description}</text>
                    <text size="small" color="secondary">
                      {alliance.members.length}/{alliance.maxMembers} members • Level {alliance.level}
                    </text>
                  </vstack>
                  <spacer />
                  <button appearance="primary" size="small">
                    Request Join
                  </button>
                </hstack>
              ))}
            </vstack>
          )}

          {searchQuery && searchResults && searchResults.length === 0 && !searchLoading && (
            <text color="secondary" alignment="center">No alliances found</text>
          )}

          {/* Create Alliance Button */}
          <button 
            appearance="secondary" 
            onPress={() => setShowCreateForm(true)}
          >
            Create New Alliance
          </button>
        </vstack>
      )}
    </vstack>
  );
};