import { ecs, type EntityId } from "./ecs";

export interface CombatResult {
  damage: number;
  defenderDied: boolean;
}

export function attack(attackerId: EntityId, defenderId: EntityId): CombatResult {
  const atkStats = ecs.getComponent(attackerId, "stats");
  const defStats = ecs.getComponent(defenderId, "stats");
  if (!atkStats || !defStats) throw new Error("Combat requires stats on both entities");

  const damage = Math.max(1, atkStats.attack - defStats.defense);
  defStats.hp -= damage;

  const defenderDied = defStats.hp <= 0;
  if (defenderDied) {
    const playerComp = ecs.getComponent(attackerId, "player");
    const enemyComp  = ecs.getComponent(defenderId, "enemy");
    if (playerComp && enemyComp) {
      const rewards: Record<string, number> = { drone: 5, grunt: 10, enforcer: 25 };
      playerComp.neonShards += rewards[enemyComp.type] ?? 5;
    }
    ecs.removeEntity(defenderId);
  }

  return { damage, defenderDied };
}

export function healEntity(id: EntityId, amount: number): number {
  const stats = ecs.getComponent(id, "stats");
  if (!stats) return 0;
  const healed = Math.min(stats.maxHp - stats.hp, amount);
  stats.hp += healed;
  return healed;
}