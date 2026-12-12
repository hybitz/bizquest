import Phaser from 'phaser';

export default {
  type: Phaser.AUTO,
  parent: 'app',
  width: window.innerWidth,
  height: window.innerHeight - 4,
  pixelArt: true,
  roundPixels: true,
  input: {
    activePointers: 3
  },
  physics: {
    default: 'arcade',
    fps: {
      min: 2,
      target: 10,
      forceSetTimeOut: true
    },
    arcade: {
      debug: false,
      gravity: { y: 0 }
    }
  }
}
