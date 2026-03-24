import { FOV } from "rot-js";
import type { TileMap } from "./map-gen";

export type VisibilityMap = Map<string, boolean>;  // "x,y" → currently visible
export type ExploredMap = Set<string>;             // "x,y" → ever seen

export function computeFOV(
  originX: number,
  originY: number,
  radius: number,
  tileMap: TileMap,
  explored: ExploredMap
): VisibilityMap {
  const visible: VisibilityMap = new Map();

  const fov = new FOV.PreciseShadowcasting((x, y) =>
    tileMap.passable.has(`${x},${y}`)
  );

  fov.compute(originX, originY, radius, (x, y, _r, visibility) => {
    if (visibility > 0) {
      const key = `${x},${y}`;
      visible.set(key, true);
      explored.add(key);
    }
  });

  return visible;
}