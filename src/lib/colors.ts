import type { TagColorPalette } from '../types';

/**
 * Curated realistic colored ballpoint/gel pen inks paired with
 * matching baby-pastel sticky note (Post-it) backgrounds.
 */
export const TAG_PALETTES: TagColorPalette[] = [
  {
    id: 'mint',
    name: 'Verde Menta',
    ink: '#176b54',
    inkSoft: 'rgba(23, 107, 84, 0.08)',
    pastel: '#dff5ea',
    pastelDeep: '#cdecd9',
    pastelBorder: '#b7dfc8',
  },
  {
    id: 'peach',
    name: 'Pêssego',
    ink: '#b54d2b',
    inkSoft: 'rgba(181, 77, 43, 0.08)',
    pastel: '#fce8dc',
    pastelDeep: '#f7d8c5',
    pastelBorder: '#ebc6b0',
  },
  {
    id: 'lavender',
    name: 'Lavanda',
    ink: '#5b3c9c',
    inkSoft: 'rgba(91, 60, 156, 0.08)',
    pastel: '#ece6fa',
    pastelDeep: '#ded4f5',
    pastelBorder: '#ccbee8',
  },
  {
    id: 'blush',
    name: 'Rosa Bebê',
    ink: '#a6335e',
    inkSoft: 'rgba(166, 51, 94, 0.08)',
    pastel: '#fbe3ec',
    pastelDeep: '#f5d2df',
    pastelBorder: '#e8bdd0',
  },
  {
    id: 'aqua',
    name: 'Azul Água',
    ink: '#18647d',
    inkSoft: 'rgba(24, 100, 125, 0.08)',
    pastel: '#dff2f7',
    pastelDeep: '#cde8f0',
    pastelBorder: '#b5d8e3',
  },
  {
    id: 'butter',
    name: 'Amarelo Bebê',
    ink: '#8a5d10',
    inkSoft: 'rgba(138, 93, 16, 0.09)',
    pastel: '#fbf3d5',
    pastelDeep: '#f4e7ba',
    pastelBorder: '#e6d69d',
  },
  {
    id: 'lilac',
    name: 'Lilás Suave',
    ink: '#82347c',
    inkSoft: 'rgba(130, 52, 124, 0.08)',
    pastel: '#f4e3f3',
    pastelDeep: '#ebd2ea',
    pastelBorder: '#dcbcd9',
  },
  {
    id: 'sage',
    name: 'Sálvia',
    ink: '#44682b',
    inkSoft: 'rgba(68, 104, 43, 0.08)',
    pastel: '#e8f1dc',
    pastelDeep: '#dae8c8',
    pastelBorder: '#c6d9af',
  },
  {
    id: 'coral',
    name: 'Coral',
    ink: '#a83630',
    inkSoft: 'rgba(168, 54, 48, 0.08)',
    pastel: '#fbe2e0',
    pastelDeep: '#f5d0cc',
    pastelBorder: '#e7bab5',
  },
  {
    id: 'periwinkle',
    name: 'Azul Sereno',
    ink: '#2d4c9c',
    inkSoft: 'rgba(45, 76, 156, 0.08)',
    pastel: '#e3ebfa',
    pastelDeep: '#d2dff5',
    pastelBorder: '#bccde8',
  },
];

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
