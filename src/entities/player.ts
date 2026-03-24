import { ecs, type EntityId } from "../systems/ecs";
import { loadSave, getStatBonuses } from "../systems/meta-progression";
import type { TileMap } from "../systems/map-gen";

export function spawnPlayer(tileMap: TileMap): EntityId {
  const id     = ecs.createEntity();
  const { x, y } = tileMap.startPos;
  const save   = loadSave();
  const bonus  = getStatBonuses(save);

  const baseHp  = 30 + bonus.maxHpBonus;
  const baseAtk = 5  + bonus.attackBonus;
  const baseDef = 2  + bonus.defenseBonus;

  ecs.addComponent(id, "position",   { x, y });
  ecs.addComponent(id, "renderable", { glyph: "@", color: "#00ffff", layer: 10 });
  ecs.addComponent(id, "stats",      { hp: baseHp, maxHp: baseHp, attack: baseAtk, defense: baseDef });
  ecs.addComponent(id, "player",     { neonShards: 0 });
  ecs.addComponent(id, "inventory",  { items: [] });
  ecs.addComponent(id, "blocksMove", { active: true });

  return id;
}

export function getPlayerFovRadius(base: number): number {
  const save  = loadSave();
  const bonus = getStatBonuses(save);
  return base + bonus.fovBonus;
}