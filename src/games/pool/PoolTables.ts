import { TABLE } from './PoolTypes';

/** Pocket + cushion geometry. Physics only: every visual table theme shares exactly this geometry. */
export interface Pocket { x: number; y: number; r: number; corner: boolean }
export interface Segment { ax: number; ay: number; bx: number; by: number; nx: number; ny: number }
export interface Jaw { x: number; y: number; r: number }

const { L, W } = TABLE;
const CORNER_GAP = 84;     // distance from the table corner to the jaw tip along a rail
const SIDE_GAP = 66;       // half-width of the side pocket mouth
const JAW_R = 13;
const CORNER_CAPTURE = 74;
const SIDE_CAPTURE = 68;

export const POCKETS: readonly Pocket[] = [
  { x: -14, y: -14, r: CORNER_CAPTURE, corner: true },
  { x: L / 2, y: -30, r: SIDE_CAPTURE, corner: false },
  { x: L + 14, y: -14, r: CORNER_CAPTURE, corner: true },
  { x: -14, y: W + 14, r: CORNER_CAPTURE, corner: true },
  { x: L / 2, y: W + 30, r: SIDE_CAPTURE, corner: false },
  { x: L + 14, y: W + 14, r: CORNER_CAPTURE, corner: true },
];

const seg = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number): Segment => ({ ax, ay, bx, by, nx, ny });

/** Cushion noses: the lines the ball surface touches. Normals point into the playfield. */
export const SEGMENTS: readonly Segment[] = [
  seg(CORNER_GAP, 0, L / 2 - SIDE_GAP, 0, 0, 1),
  seg(L / 2 + SIDE_GAP, 0, L - CORNER_GAP, 0, 0, 1),
  seg(CORNER_GAP, W, L / 2 - SIDE_GAP, W, 0, -1),
  seg(L / 2 + SIDE_GAP, W, L - CORNER_GAP, W, 0, -1),
  seg(0, CORNER_GAP, 0, W - CORNER_GAP, 1, 0),
  seg(L, CORNER_GAP, L, W - CORNER_GAP, -1, 0),
];

export const JAWS: readonly Jaw[] = [
  { x: CORNER_GAP, y: 0, r: JAW_R }, { x: 0, y: CORNER_GAP, r: JAW_R },
  { x: L / 2 - SIDE_GAP, y: 0, r: JAW_R }, { x: L / 2 + SIDE_GAP, y: 0, r: JAW_R },
  { x: L - CORNER_GAP, y: 0, r: JAW_R }, { x: L, y: CORNER_GAP, r: JAW_R },
  { x: CORNER_GAP, y: W, r: JAW_R }, { x: 0, y: W - CORNER_GAP, r: JAW_R },
  { x: L / 2 - SIDE_GAP, y: W, r: JAW_R }, { x: L / 2 + SIDE_GAP, y: W, r: JAW_R },
  { x: L - CORNER_GAP, y: W, r: JAW_R }, { x: L, y: W - CORNER_GAP, r: JAW_R },
];

/** Cosmetic table themes. They never touch the geometry above. */
export interface TableTheme {
  id: string; name: string; felt: [string, string]; feltLine: string; frame: [string, string]; frameEdge: string;
  rail: [string, string]; accent: string; diamond: string; floor: [string, string]; light: string; pocket: string;
}

export const TABLE_THEMES: readonly TableTheme[] = [
  { id: 'classic', name: 'Classic Billiards Club', felt: ['#1F8A55', '#146B40'], feltLine: '#0F5A35', frame: ['#6B4226', '#3F2412'], frameEdge: '#2A170B', rail: ['#18784A', '#0F5A35'], accent: '#C8A04A', diamond: '#F1E4BD', floor: ['#3C2A1C', '#1D140C'], light: '#FFE3A8', pocket: '#0A0A0A' },
  { id: 'royal', name: 'Royal Lounge', felt: ['#8E2438', '#651626'], feltLine: '#520F1E', frame: ['#2E1A16', '#170C0A'], frameEdge: '#0C0504', rail: ['#7A1D30', '#541120'], accent: '#E7BE5A', diamond: '#F6DD94', floor: ['#241518', '#10090B'], light: '#FFD9A0', pocket: '#080505' },
  { id: 'championship', name: 'Professional Championship', felt: ['#2D6FC4', '#1D4E98'], feltLine: '#173F7B', frame: ['#2A2F3A', '#14171E'], frameEdge: '#0A0C10', rail: ['#2766B8', '#183F7E'], accent: '#CFD6E2', diamond: '#EEF2F8', floor: ['#E3E6EC', '#B9BEC8'], light: '#FFFFFF', pocket: '#0A0B0D' },
  { id: 'midnight', name: 'Midnight Arena', felt: ['#17306E', '#0C1C47'], feltLine: '#09153A', frame: ['#17171E', '#08080C'], frameEdge: '#000000', rail: ['#142B63', '#0A1941'], accent: '#5EC8FF', diamond: '#BFE8FF', floor: ['#0A0C16', '#030409'], light: '#9AD0FF', pocket: '#000000' },
  { id: 'vintage', name: 'Vintage Club', felt: ['#3C7C4A', '#2A5D36'], feltLine: '#21492B', frame: ['#8A5A32', '#5A3519'], frameEdge: '#3A2010', rail: ['#32703F', '#234F2E'], accent: '#D9B26A', diamond: '#F4E3B5', floor: ['#6C4A2E', '#3E2917'], light: '#FFD79A', pocket: '#0B0806' },
  { id: 'luxury', name: 'Modern Luxury', felt: ['#2A3844', '#1B2630'], feltLine: '#131B22', frame: ['#D5D9DE', '#9AA1AB'], frameEdge: '#6E7580', rail: ['#26323D', '#18212A'], accent: '#E9C46A', diamond: '#FFFFFF', floor: ['#EDEDEF', '#C9CBD1'], light: '#FFFFFF', pocket: '#101215' },
];

export const findTable = (id: unknown): TableTheme => TABLE_THEMES.find(t => t.id === id) ?? TABLE_THEMES[0];
