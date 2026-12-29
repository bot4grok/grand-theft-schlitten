export const BLOCK_SIZE = 30;
export const GRID_SIZE = 4;
export const STREET_WIDTH = 8;

export function townExtent(): number {
  return GRID_SIZE * BLOCK_SIZE + (GRID_SIZE + 1) * STREET_WIDTH;
}

export function blockCenter(col: number, row: number): { x: number; z: number } {
  const origin = -townExtent() / 2 + STREET_WIDTH + BLOCK_SIZE / 2;
  return {
    x: origin + col * (BLOCK_SIZE + STREET_WIDTH),
    z: origin + row * (BLOCK_SIZE + STREET_WIDTH),
  };
}
