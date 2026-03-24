import { ecs, type EntityId } from "./ecs";
import type { Item } from "./ecs";
import { healEntity } from "./combat";

export function spawnItem(kind: Item["kind"], x: number, y: number): EntityId {
  const values: Record<Item["kind"], number> = {
    health_pack:  20,
    neon_shard:   15,
    weapon_chip:  3,
  };
  const colors: Record<Item["kind"], string> = {
    health_pack:  "#00ff88",
    neon_shard:   "#ffff00",
    weapon_chip:  "#00ccff",
  };

  const id = ecs.createEntity();
  ecs.addComponent(id, "position",   { x, y });
  ecs.addComponent(id, "renderable", { glyph: "i", color: colors[kind], layer: 1 });
  ecs.addComponent(id, "item",       { kind, value: values[kind] });
  return id;
}

export function pickupItems(playerId: EntityId): string[] {
  const playerPos = ecs.getComponent(playerId, "position");
  const player    = ecs.getComponent(playerId, "player");
  const inventory = ecs.getComponent(playerId, "inventory");
  if (!playerPos || !player || !inventory) return [];

  const log: string[] = [];

  for (const id of ecs.query("position", "item")) {
    const pos  = ecs.getComponent(id, "position")!;
    const item = ecs.getComponent(id, "item")!;
    if (pos.x !== playerPos.x || pos.y !== playerPos.y) continue;

    switch (item.kind) {
      case "health_pack": {
        const healed = healEntity(playerId, item.value);
        log.push(`Healed ${healed} HP`);
        break;
      }
      case "neon_shard":
        player.neonShards += item.value;
        log.push(`+${item.value} Neon Shards`);
        break;
      case "weapon_chip": {
        const stats = ecs.getComponent(playerId, "stats");
        if (stats) stats.attack += item.value;
        log.push(`Attack +${item.value}`);
        break;
      }
    }

    inventory.items.push(item);
    ecs.removeEntity(id);
  }

  return log;
}