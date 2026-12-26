import type { TagColorPalette } from '../types';
import { TAG_PALETTES } from '../styles/tokens';

export { TAG_PALETTES };

export function getPaletteById(colorId: string): TagColorPalette {
  return TAG_PALETTES.find((p) => p.id === colorId) ?? TAG_PALETTES[0];
}

/**
 * Picks a random color palette, preferring colors not yet used (or least used)
 * so every new tag on the sheet naturally gets a distinct pen color.
 */
export function pickRandomColorId(usedColorIds: string[]): string {
  const counts = new Map<string, number>();
  for (const palette of TAG_PALETTES) {
    counts.set(palette.id, 0);
  }
  for (const id of usedColorIds) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const minCount = Math.min(...counts.values());
  const candidates = TAG_PALETTES.filter((p) => (counts.get(p.id) ?? 0) === minCount);
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  return chosen.id;
}
