import type { DeskMood, TagColorPalette } from '../types';

/**
 * MARAFON style configuration (TypeScript mirror of src/styles/tokens.css).
 * Everything that cannot read CSS variables — canvas, PDF export, inline
 * palette variables, JS-driven swatches — reads from this file.
 */

/** Excalidraw palette (open-color, shades 50 / 200 / 400 / 600 / 800). */
export const EXCALIDRAW_COLORS = {
  black: '#1e1e1e',
  white: '#ffffff',
  gray: ['#f8f9fa', '#e9ecef', '#ced4da', '#868e96', '#343a40'],
  red: ['#fff5f5', '#ffc9c9', '#ff8787', '#fa5252', '#e03131'],
  pink: ['#fff0f6', '#fcc2d7', '#f783ac', '#e64980', '#c2255c'],
  grape: ['#f8f0fc', '#eebefa', '#da77f2', '#be4bdb', '#9c36b5'],
  violet: ['#f3f0ff', '#d0bfff', '#9775fa', '#7950f2', '#6741d9'],
  blue: ['#e7f5ff', '#a5d8ff', '#4dabf7', '#228be6', '#1971c2'],
  cyan: ['#e3fafc', '#99e9f2', '#3bc9db', '#15aabf', '#0c8599'],
  teal: ['#e6fcf5', '#96f2d7', '#38d9a9', '#12b886', '#099268'],
  green: ['#ebfbee', '#b2f2bb', '#69db7c', '#40c057', '#2f9e44'],
  yellow: ['#fff9db', '#ffec99', '#ffd43b', '#fab005', '#f08c00'],
  orange: ['#fff4e6', '#ffd8a8', '#ffa94d', '#fd7e14', '#e8590c'],
  bronze: ['#f8f1ee', '#eaddd7', '#d2bab0', '#a18072', '#846358'],
} as const;

/** Notebook identity palette (cotton paper, rulings and blue Bic ink). */
export const NOTEBOOK_COLORS = {
  paperBase: '#fbf8f1',
  paperTop: '#fdfaf4',
  paperDeep: '#f6f1e6',
  paperWhite: '#fffdf9',
  paperCream: '#fffaf0',
  ink: '#26221e',
  inkStrong: '#1e1e1e',
  inkSoft: '#3e3730',
  inkMuted: '#7c7265',
  bicBlue: '#153b8f',
  bicBlueDeep: '#20478a',
  ruleBlue: 'rgba(74, 128, 184, 0.3)',
  ruleMargin: 'rgba(212, 86, 106, 0.44)',
  ruleTop: 'rgba(74, 128, 184, 0.48)',
  accentViolet: '#7950f2',
  accentVioletStrong: '#6741d9',
  accentVioletSoft: '#d0bfff',
  accentDanger: '#a83630',
  accentDangerDeep: '#8f2924',
  accentSuccess: '#176b54',
  accentLive: '#0f9f6e',
  accentLiveBright: '#10b981',
  accentWarning: '#8a5d10',
  accentWarningBg: '#fbf3d5',
  accentWarningBorder: '#e6d69d',
  tutorialInk: '#a05b10',
  tutorialAccent: '#ae6b16',
} as const;

/** Typography stacks shared by inline styles and generated documents. */
export const FONTS = {
  hand: "'Virgil', 'Kalam', 'Segoe Print', cursive",
  handAlt: "'Kalam', 'Virgil', 'Segoe Print', cursive",
  ui: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
} as const;

/** Radii and rough/sketch geometry. */
export const RADII = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  pill: 999,
  sketch: '10px 7px 11px 6px / 7px 10px 6px 11px',
  sketchSm: '7px 5px 8px 4px / 5px 8px 4px 7px',
  sketchLg: '16px 12px 18px 11px / 12px 16px 11px 18px',
} as const;

/** Excalidraw-style roughness settings for canvas strokes and borders. */
export const ROUGH = {
  roughness: 1,
  strokeWidth: 1.5,
  borderWidth: 1.5,
  jitter: 0.55,
  doubleStrokeOffset: 0.7,
  doubleStrokeAlpha: 0.55,
  underlineHeight: 3,
  tilt: -0.6,
  svgFilterId: 'rough-ink',
  svgFilterScale: 2.2,
} as const;

/** Dark/light side menu swatches (mirrors --menu-bg in tokens.css). */
export const DESK_MOODS: Array<{ id: DeskMood; label: string; swatch: string }> = [
  { id: 'light', label: 'Light', swatch: '#f8f3e8' },
  { id: 'dark', label: 'Dark', swatch: '#292929' },
];

/** Canvas palettes for the day-off race scene and stick figures. */
export const CANVAS_COLORS = {
  ink: '#173e85',
  inkFar: '#486ba3',
  gold: '#d59218',
  goldDeep: '#d89010',
  navy: '#254b86',
  laneRed: '#d54b45',
  confetti: ['#d59218', '#254b86', '#e15242'],
  shadow: 'rgba(49, 67, 93, 0.11)',
  shadowSoft: 'rgba(49, 67, 93, 0.13)',
  lanePaper: '#fffdf7',
  dustLight: '#b7c7db',
  dustBlue: '#809abe',
  dustWarm: '#ae9672',
  trophyOutline: '#9b5d09',
  trophyFill: '#ffc43e',
  trophyStroke: '#ad6a05',
  trophyHighlight: '#fff6bd',
  figurePaper: '#fcf9f2',
  bands: ['#20396b', '#287b99', '#4663bb', '#345677', '#0e607a'],
} as const;

/** Print/PDF report palette derived from the same design tokens. */
export const PDF_THEME = {
  bodyBg: '#f3f0e8',
  ink: '#1f2430',
  inkStrong: '#18223a',
  inkDeep: '#1e2a4a',
  inkSoft: '#5f6573',
  inkMid: '#5a6478',
  inkFaint: '#8c92a0',
  inkMuted: '#6b7280',
  inkRange: '#525967',
  inkSubtitle: '#555d6e',
  inkBack: '#5b6884',
  heading: NOTEBOOK_COLORS.bicBlue,
  headingDeep: NOTEBOOK_COLORS.bicBlueDeep,
  paper: NOTEBOOK_COLORS.paperWhite,
  paperTop: NOTEBOOK_COLORS.paperTop,
  paperBase: NOTEBOOK_COLORS.paperBase,
  paperCream: NOTEBOOK_COLORS.paperCream,
  border: '#e2dac9',
  borderSoft: '#e4e8f0',
  borderStrong: '#cbd5e6',
  borderCard: '#dfd8c8',
  borderDashed: '#d6cfc0',
  borderSession: '#e6dfd1',
  tableHeadBg: '#f5f7fb',
  toolbarBg: '#23201d',
  toolbarInk: NOTEBOOK_COLORS.paperCream,
  accentViolet: EXCALIDRAW_COLORS.violet[3],
  accentVioletSoft: EXCALIDRAW_COLORS.violet[1],
  danger: NOTEBOOK_COLORS.accentDanger,
  white: EXCALIDRAW_COLORS.white,
} as const;

/** Converts #rgb / #rrggbb to an rgba() string. */
export function withAlpha(hex: string, alpha: number): string {
  const raw = hex.replace('#', '');
  const full = raw.length === 3
    ? raw.split('').map((char) => char + char).join('')
    : raw.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const ex = EXCALIDRAW_COLORS;

/**
 * Tag palettes: each Marafon pen colour now maps 1:1 to an Excalidraw
 * open-color family (pastel 50 fill, 200 adhesive strip, 400 sketch border,
 * 800 ink stroke). The butter ink is the Excalidraw yellow 800 darkened for
 * legible handwriting on its pale yellow fill.
 */
export const TAG_PALETTES: TagColorPalette[] = [
  {
    id: 'mint',
    name: 'Verde Menta',
    ink: ex.teal[4],
    inkSoft: withAlpha(ex.teal[4], 0.08),
    pastel: ex.teal[0],
    pastelDeep: ex.teal[1],
    pastelBorder: ex.teal[2],
  },
  {
    id: 'peach',
    name: 'Pêssego',
    ink: ex.orange[4],
    inkSoft: withAlpha(ex.orange[4], 0.08),
    pastel: ex.orange[0],
    pastelDeep: ex.orange[1],
    pastelBorder: ex.orange[2],
  },
  {
    id: 'lavender',
    name: 'Lavanda',
    ink: ex.violet[4],
    inkSoft: withAlpha(ex.violet[4], 0.08),
    pastel: ex.violet[0],
    pastelDeep: ex.violet[1],
    pastelBorder: ex.violet[2],
  },
  {
    id: 'blush',
    name: 'Rosa Bebê',
    ink: ex.pink[4],
    inkSoft: withAlpha(ex.pink[4], 0.08),
    pastel: ex.pink[0],
    pastelDeep: ex.pink[1],
    pastelBorder: ex.pink[2],
  },
  {
    id: 'aqua',
    name: 'Azul Água',
    ink: ex.cyan[4],
    inkSoft: withAlpha(ex.cyan[4], 0.08),
    pastel: ex.cyan[0],
    pastelDeep: ex.cyan[1],
    pastelBorder: ex.cyan[2],
  },
  {
    id: 'butter',
    name: 'Amarelo Bebê',
    ink: '#9a5b00',
    inkSoft: withAlpha('#9a5b00', 0.09),
    pastel: ex.yellow[0],
    pastelDeep: ex.yellow[1],
    pastelBorder: ex.yellow[2],
  },
  {
    id: 'lilac',
    name: 'Lilás Suave',
    ink: ex.grape[4],
    inkSoft: withAlpha(ex.grape[4], 0.08),
    pastel: ex.grape[0],
    pastelDeep: ex.grape[1],
    pastelBorder: ex.grape[2],
  },
  {
    id: 'sage',
    name: 'Sálvia',
    ink: ex.green[4],
    inkSoft: withAlpha(ex.green[4], 0.08),
    pastel: ex.green[0],
    pastelDeep: ex.green[1],
    pastelBorder: ex.green[2],
  },
  {
    id: 'coral',
    name: 'Coral',
    ink: ex.red[4],
    inkSoft: withAlpha(ex.red[4], 0.08),
    pastel: ex.red[0],
    pastelDeep: ex.red[1],
    pastelBorder: ex.red[2],
  },
  {
    id: 'periwinkle',
    name: 'Azul Sereno',
    ink: ex.blue[4],
    inkSoft: withAlpha(ex.blue[4], 0.08),
    pastel: ex.blue[0],
    pastelDeep: ex.blue[1],
    pastelBorder: ex.blue[2],
  },
];
