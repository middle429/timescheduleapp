export interface ColorPalette {
  id: string;
  primary: string;
  secondary: string;
}

export const PALETTES: ColorPalette[] = [
  { id: 'acid-lime', primary: '#e2e8f0', secondary: '#94a3b8' },   // Silver Mist
  { id: 'cyan-purple', primary: '#93c5fd', secondary: '#64748b' }, // Calm Slate Blue
  { id: 'coral-amber', primary: '#cbd5e1', secondary: '#a8a29e' }, // Warm Stone
  { id: 'neon-pink', primary: '#c4b5fd', secondary: '#71717a' },   // Muted Lavender Gray
  { id: 'aqua-mint', primary: '#99f6e4', secondary: '#52525b' },   // Soft Sage Mist
  { id: 'solar-gold', primary: '#fde68a', secondary: '#78716c' },  // Champagne Sand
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
