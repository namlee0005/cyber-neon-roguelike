export type EntityId = number;

export interface Position   { x: number; y: number; }
export interface Renderable { glyph: string; color: string; layer: number; }
export interface Stats      { hp: number; maxHp: number; attack: number; defense: number; }
export interface Player     { neonShards: number; }
export interface AIAgent    { hostile: boolean; }
export interface EnemyTag   { type: "drone" | "grunt" | "enforcer"; }
export interface Item       { kind: "health_pack" | "neon_shard" | "weapon_chip"; value: number; }
export interface Inventory  { items: Item[]; }
export interface BlocksMove { active: boolean; }

export interface ComponentMap {
  position:   Position;
  renderable: Renderable;
  stats:      Stats;
  player:     Player;
  ai:         AIAgent;
  enemy:      EnemyTag;
  item:       Item;
  inventory:  Inventory;
  blocksMove: BlocksMove;
}

export type ComponentName = keyof ComponentMap;

class ECS {
  private nextId = 0;
  private components = new Map<ComponentName, Map<EntityId, ComponentMap[ComponentName]>>();

  createEntity(): EntityId { return this.nextId++; }

  addComponent<K extends ComponentName>(id: EntityId, name: K, data: ComponentMap[K]): void {
    if (!this.components.has(name)) this.components.set(name, new Map());
    this.components.get(name)!.set(id, data);
  }

  getComponent<K extends ComponentName>(id: EntityId, name: K): ComponentMap[K] | undefined {
    return this.components.get(name)?.get(id) as ComponentMap[K] | undefined;
  }

  removeEntity(id: EntityId): void {
    for (const store of this.components.values()) store.delete(id);
  }

  query<K extends ComponentName>(...names: K[]): EntityId[] {
    const [first, ...rest] = names;
    const candidates = [...(this.components.get(first)?.keys() ?? [])];
    return candidates.filter(id => rest.every(n => this.components.get(n)?.has(id)));
  }
}

export const ecs = new ECS();