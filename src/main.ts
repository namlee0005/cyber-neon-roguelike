import Phaser from "phaser";
import { MainScene } from "./scenes/MainScene";

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: 960,
  height: 640,
  backgroundColor: "#0a0010",
  parent: "game-container",
  scene: [MainScene],
};

export const game = new Phaser.Game(config);