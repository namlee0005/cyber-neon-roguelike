import Phaser from "phaser";
import { ecs } from "../systems/ecs";
import { generateMap, type TileMap } from "../systems/map-gen";
import { computeFOV, type VisibilityMap, type ExploredMap } from "../systems/fov";
import { spawnPlayer, getPlayerFovRadius } from "../entities/player";
import { spawnEnemy } from "../entities/enemy";
import { attack } from "../systems/combat";
import { runAITurn } from "../systems/ai";
import { spawnItem, pickupItems } from "../systems/items";
import { applyFXToCamera } from "../systems/render-fx";
import { depositShards, loadSave } from "../systems/meta-progression";
import { UIOverlay } from "../systems/ui-overlay";
import { audio } from "../systems/audio-manager";

const TILE     = 16;
const MAP_W    = 60;
const MAP_H    = 40;
const FOV_BASE =  8;

export class MainScene extends Phaser.Scene {
  private tileMap!:   TileMap;
  private playerId!:  number;
  private fovRadius   = FOV_BASE;
  private explored:   ExploredMap   = new Set();
  private visible:    VisibilityMap = new Map();
  private graphics!:  Phaser.GameObjects.Graphics;
  private cursors!:   Phaser.Types.Input.Keyboard.CursorKeys;
  private muteKey!:   Phaser.Input.Keyboard.Key;
  private hud!:       UIOverlay;
  private level       = 1;

  constructor() { super("MainScene"); }

  create(): void {
    this.tileMap   = generateMap(MAP_W, MAP_H);
    this.playerId  = spawnPlayer(this.tileMap);
    this.fovRadius = getPlayerFovRadius(FOV_BASE);

    this.populateLevel();

    this.graphics = this.add.graphics();
    applyFXToCamera(this.cameras.main);

    this.hud     = new UIOverlay("#game-container");
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.muteKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.M);

    // Unlock AudioContext and start music on first keypress
    this.input.keyboard!.once("keydown", () => {
      audio.resume();
      audio.startMusic();
    });

    const save = loadSave();
    this.hud.appendLog(`Run started — Bank: ${save.bankShards} shards`);

    this.refreshFOV();
    this.render();
  }

  update(): void {
    if (Phaser.Input.Keyboard.JustDown(this.muteKey)) {
      const muted = audio.toggleMute();
      this.hud.appendLog(muted ? "Audio muted [M]" : "Audio on [M]");
    }

    const moved = this.handleInput();
    if (!moved) return;

    const pickupLog = pickupItems(this.playerId);
    for (const msg of pickupLog) {
      this.hud.appendLog(msg);
      if (msg.includes("health")) audio.playSFX("pickup_health");
      else if (msg.includes("Shard") || msg.includes("chip")) audio.playSFX("pickup_shard");
    }

    const playerStats = ecs.getComponent(this.playerId, "stats");
    if (!playerStats || playerStats.hp <= 0) {
      this.onPlayerDeath();
      return;
    }

    runAITurn(this.tileMap, this.playerId);

    const statsAfterAI = ecs.getComponent(this.playerId, "stats");
    if (!statsAfterAI || statsAfterAI.hp <= 0) {
      this.onPlayerDeath();
      return;
    }

    this.refreshFOV();
    this.render();
  }

  private handleInput(): boolean {
    const pos = ecs.getComponent(this.playerId, "position");
    if (!pos) return false;

    const just = Phaser.Input.Keyboard.JustDown;
    let dx = 0;
    let dy = 0;
    if (just(this.cursors.up!))    dy = -1;
    if (just(this.cursors.down!))  dy =  1;
    if (just(this.cursors.left!))  dx = -1;
    if (just(this.cursors.right!)) dx =  1;
    if (dx === 0 && dy === 0) return false;

    audio.resume(); // ensure context running after first input

    const nx = pos.x + dx;
    const ny = pos.y + dy;

    for (const id of ecs.query("position", "enemy")) {
      const epos = ecs.getComponent(id, "position")!;
      if (epos.x !== nx || epos.y !== ny) continue;

      const result = attack(this.playerId, id);
      audio.playSFX("enemy_hit");
      this.hud.appendLog(
        result.defenderDied
          ? `Enemy destroyed! (+${result.damage} dmg)`
          : `Hit for ${result.damage}`
      );
      return true;
    }

    if (this.tileMap.passable.has(`${nx},${ny}`)) {
      pos.x = nx;
      pos.y = ny;
      audio.playSFX("move");
      return true;
    }
    return false;
  }

  /** Called by ai.ts indirectly via combat — expose a hook for damage flash */
  notifyPlayerHit(damage: number): void {
    audio.playSFX("hit");
    this.hud.flashDamage();
    this.hud.appendLog(`Took ${damage} damage`);
  }

  private onPlayerDeath(): void {
    audio.playSFX("death");
    audio.stopMusic();

    const player = ecs.getComponent(this.playerId, "player");
    if (player) {
      depositShards(player.neonShards);
      this.hud.appendLog(`Deposited ${player.neonShards} shards. GAME OVER.`);
    }

    this.time.delayedCall(1800, () => {
      this.hud.destroy();
      this.scene.restart();
    });
  }

  private populateLevel(): void {
    const rooms       = this.tileMap.rooms;
    const enemyTypes  = ["drone", "grunt", "enforcer"] as const;
    const itemKinds   = ["health_pack", "neon_shard", "weapon_chip"] as const;

    for (let i = 1; i < rooms.length; i++) {
      const room = rooms[i]!;
      const cx   = Math.floor((room.getLeft() + room.getRight()) / 2);
      const cy   = Math.floor((room.getTop()  + room.getBottom()) / 2);
      spawnEnemy(enemyTypes[i % enemyTypes.length]!, cx, cy);
      if (i % 2 === 0) {
        spawnItem(itemKinds[i % itemKinds.length]!, room.getLeft() + 1, room.getTop() + 1);
      }
    }
  }

  private refreshFOV(): void {
    const pos = ecs.getComponent(this.playerId, "position");
    if (!pos) return;
    this.visible = computeFOV(pos.x, pos.y, this.fovRadius, this.tileMap, this.explored);
  }

  private render(): void {
    this.graphics.clear();

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const key        = `${x},${y}`;
        const isPassable = this.tileMap.passable.has(key);
        const isVisible  = this.visible.has(key);
        if (!this.explored.has(key)) continue;

        const alpha = isVisible ? 1.0 : 0.28;
        const color = isPassable
          ? (isVisible ? 0x1a0a2e : 0x0d0517)
          : (isVisible ? 0x2d1b4e : 0x150a28);
        this.graphics.fillStyle(color, alpha);
        this.graphics.fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    }

    const sorted = ecs.query("position", "renderable").sort((a, b) =>
      ecs.getComponent(a, "renderable")!.layer - ecs.getComponent(b, "renderable")!.layer
    );

    for (const id of sorted) {
      const pos  = ecs.getComponent(id, "position")!;
      const rend = ecs.getComponent(id, "renderable")!;
      if (!this.visible.has(`${pos.x},${pos.y}`)) continue;
      const col = parseInt(rend.color.replace("#", ""), 16);
      this.graphics.fillStyle(col, 1.0);
      this.graphics.fillRect(pos.x * TILE + 3, pos.y * TILE + 3, TILE - 6, TILE - 6);
    }

    // Update DOM HUD
    const stats  = ecs.getComponent(this.playerId, "stats");
    const player = ecs.getComponent(this.playerId, "player");
    const save   = loadSave();
    if (stats && player) {
      this.hud.update({
        hp: stats.hp, maxHp: stats.maxHp,
        attack: stats.attack, defense: stats.defense,
        shards: player.neonShards,
        bankShards: save.bankShards,
        level: this.level,
        log: [],
      });
    }
  }
}