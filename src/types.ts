export interface ColorPalette {
  id: string;
  primary: string;
  secondary: string;
}

export const PALETTES: ColorPalette[] = [
  { id: 'acid-lime', primary: '#c8ff2e', secondary: '#00f5a0' },
  { id: 'cyan-purple', primary: '#38bdf8', secondary: '#a855f7' },
  { id: 'coral-amber', primary: '#ff4d6d', secondary: '#ff9e00' },
  { id: 'neon-pink', primary: '#f472b6', secondary: '#818cf8' },
  { id: 'aqua-mint', primary: '#00f5d4', secondary: '#3b82f6' },
  { id: 'solar-gold', primary: '#fde047', secondary: '#fb7185' },
];

export const DEFAULT_PALETTE: ColorPalette = PALETTES[0];

export interface Category {
  id: string;
  name: string;
  paletteId: string;
  hidden?: boolean;
}

export interface ScheduleItem {
  id: string;
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
  title: string;
  categoryId: string;
  memo: string;
  completed: boolean;
}

export interface SchedulePattern {
  id: string;
  name: string;
  items: ScheduleItem[];
}

export interface ChecklistItem {
  id: string;
  title: string;
  categoryId: string;
  memo: string;
  completed: boolean;
  createdAt: number;
}

export interface AppData {
  categories: Category[];
  schedulesByDate: Record<string, ScheduleItem[]>;
  patterns: SchedulePattern[];
  checklistItems: ChecklistItem[];
}

export function getPaletteById(paletteId?: string): ColorPalette {
  if (!paletteId) return PALETTES[1];
  return PALETTES.find((p) => p.id === paletteId) ?? PALETTES[1];
}
