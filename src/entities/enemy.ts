import { ecs, type EntityId } from "../systems/ecs";
import type { EnemyTag } from "../systems/ecs";

interface EnemyDef {
  glyph: string;
  color: string;
  hp: number;
  attack: number;
  defense: number;
}

const ENEMY_DEFS: Record<EnemyTag["type"], EnemyDef> = {
  drone:    { glyph: "d", color: "#ff00ff", hp: 8,  attack: 3,  defense: 0 },
  grunt:    { glyph: "g", color: "#ff6600", hp: 15, attack: 5,  defense: 2 },
  enforcer: { glyph: "E", color: "#ff0044", hp: 30, attack: 8,  defense: 4 },
};

export function spawnEnemy(type: EnemyTag["type"], x: number, y: number): EntityId {
  const def = ENEMY_DEFS[type];
  const id  = ecs.createEntity();

  ecs.addComponent(id, "position",   { x, y });
  ecs.addComponent(id, "renderable", { glyph: def.glyph, color: def.color, layer: 5 });
  ecs.addComponent(id, "stats",      { hp: def.hp, maxHp: def.hp, attack: def.attack, defense: def.defense });
  ecs.addComponent(id, "ai",         { hostile: true });
  ecs.addComponent(id, "enemy",      { type });
  ecs.addComponent(id, "blocksMove", { active: true });

  return id;
}