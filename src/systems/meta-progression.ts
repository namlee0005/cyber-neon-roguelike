const STORAGE_KEY = "cyber_neon_save_v1";

export interface UpgradeLevel {
  maxHpBonus:    number;  // +10 HP per level
  attackBonus:   number;  // +2 ATK per level
  defenseBonus:  number;  // +1 DEF per level
  fovBonus:      number;  // +1 FOV radius per level
}

export interface SaveData {
  bankShards: number;
  upgrades:   UpgradeLevel;
}

const DEFAULT_SAVE: SaveData = {
  bankShards: 0,
  upgrades: { maxHpBonus: 0, attackBonus: 0, defenseBonus: 0, fovBonus: 0 },
};

const UPGRADE_COSTS: Record<keyof UpgradeLevel, number> = {
  maxHpBonus:   30,
  attackBonus:  50,
  defenseBonus: 40,
  fovBonus:     35,
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    return JSON.parse(raw) as SaveData;
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSave(data: SaveData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function depositShards(earned: number): SaveData {
  const save = loadSave();
  save.bankShards += earned;
  persistSave(save);
  return save;
}

export function purchaseUpgrade(
  key: keyof UpgradeLevel,
  save: SaveData
): { success: boolean; save: SaveData; message: string } {
  const cost = UPGRADE_COSTS[key];
  if (save.bankShards < cost) {
    return { success: false, save, message: `Need ${cost} shards (have ${save.bankShards})` };
  }
  save.bankShards      -= cost;
  save.upgrades[key]   += 1;
  persistSave(save);
  return { success: true, save, message: `${key} upgraded to level ${save.upgrades[key]}` };
}

/** Returns stat bonuses to apply when spawning the player. */
export function getStatBonuses(save: SaveData) {
  const u = save.upgrades;
  return {
    maxHpBonus:   u.maxHpBonus   * 10,
    attackBonus:  u.attackBonus  * 2,
    defenseBonus: u.defenseBonus * 1,
    fovBonus:     u.fovBonus     * 1,
  };
}