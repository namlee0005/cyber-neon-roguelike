import { Path } from "rot-js";
import { ecs, type EntityId } from "./ecs";
import { attack } from "./combat";
import type { TileMap } from "./map-gen";

function isTileBlocked(x: number, y: number, tileMap: TileMap, movingId: EntityId): boolean {
  if (!tileMap.passable.has(`${x},${y}`)) return true;
  for (const id of ecs.query("position", "blocksMove")) {
    if (id === movingId) continue;
    const pos = ecs.getComponent(id, "position")!;
    if (pos.x === x && pos.y === y) return true;
  }
  return false;
}

export function runAITurn(tileMap: TileMap, playerId: EntityId): void {
  const playerPos = ecs.getComponent(playerId, "position");
  const playerStats = ecs.getComponent(playerId, "stats");
  if (!playerPos || !playerStats) return;

  for (const id of ecs.query("position", "ai", "stats")) {
    const pos   = ecs.getComponent(id, "position")!;
    const agent = ecs.getComponent(id, "ai")!;
    if (!agent.hostile) continue;

    const dist = Math.abs(pos.x - playerPos.x) + Math.abs(pos.y - playerPos.y);
    if (dist > 20) continue; // outside activation range

    if (dist === 1) {
      attack(id, playerId);
      if (playerStats.hp <= 0) return; // player died
      continue;
    }

    const steps: Array<[number, number]> = [];
    const astar = new Path.AStar(
      playerPos.x, playerPos.y,
      (x, y) => !isTileBlocked(x, y, tileMap, id),
      { topology: 4 }
    );
    astar.compute(pos.x, pos.y, (x, y) => steps.push([x, y]));

    const next = steps[1];
    if (next !== undefined) {
      const [nx, ny] = next;
      if (!isTileBlocked(nx, ny, tileMap, id)) {
        pos.x = nx;
        pos.y = ny;
      }
    }
  }
}