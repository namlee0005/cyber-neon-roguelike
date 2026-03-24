import { Map as RotMap } from "rot-js";
import type { Room } from "rot-js/lib/map/features";

export interface TileMap {
  width:    number;
  height:   number;
  passable: Set<string>;
  rooms:    Room[];
  startPos: { x: number; y: number };
}

export function generateMap(width: number, height: number): TileMap {
  const passable = new Set<string>();
  const digger   = new RotMap.Digger(width, height, {
    roomWidth:       [4, 10],
    roomHeight:      [4, 8],
    corridorLength:  [2, 6],
    dugPercentage:   0.3,
  });

  digger.create((x, y, value) => {
    if (value === 0) passable.add(`${x},${y}`);
  });

  const rooms = digger.getRooms();
  if (rooms.length === 0) throw new Error("Map generation produced no rooms");

  const first = rooms[0]!;
  const startPos = {
    x: Math.floor((first.getLeft() + first.getRight()) / 2),
    y: Math.floor((first.getTop()  + first.getBottom()) / 2),
  };

  return { width, height, passable, rooms, startPos };
}