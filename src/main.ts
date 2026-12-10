import './styles/main.css';
import { GameBootstrap } from './bootstrap/GameBootstrap';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error('Could not find #game-canvas element.');
}

GameBootstrap.start(canvas);
