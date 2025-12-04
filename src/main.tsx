import { Devvit } from '@devvit/public-api';
import { GameController } from './controllers/GameController.js';
import { GameInterface } from './components/GameInterface.js';

// Configure Devvit
Devvit.configure({
  redis: true,
});

// Add Interactive Post
Devvit.addCustomPostType({
  name: 'NeuroMon: Galactic Frontier',
  description: 'Explore galaxies, collect creatures, and battle in this interactive game',
  height: 'tall',
  render: (context) => {
    return <GameInterface context={context} />;
  },
});

export default Devvit;