export type UIThemeId =
  | 'obsidian'
  | 'midnight'
  | 'emerald'
  | 'amethyst'
  | 'amber'
  | 'sakura'
  | 'cyber'
  | 'pearl';

export interface UIThemePreset {
  id: UIThemeId;
  name: string;
  bgPreview: string;
  surfacePreview: string;
  accentPreview: string;
  themeColor: string;
  isLight?: boolean;
}

export const UI_THEMES: UIThemePreset[] = [
  {
    id: 'obsidian',
    name: 'オブシディアン',
    bgPreview: '#07080b',
    surfacePreview: '#181b24',
    accentPreview: '#f4f6fb',
    themeColor: '#07080b',
  },
  {
    id: 'midnight',
    name: 'ミッドナイト',
    bgPreview: '#060d1a',
    surfacePreview: '#10223d',
    accentPreview: '#7dd3fc',
    themeColor: '#060d1a',
  },
  {
    id: 'emerald',
    name: 'フォレスト',
    bgPreview: '#05110d',
    surfacePreview: '#0f2920',
    accentPreview: '#6ee7b7',
    themeColor: '#05110d',
  },
  {
    id: 'amethyst',
    name: 'アメジスト',
    bgPreview: '#0b0716',
    surfacePreview: '#1e1336',
    accentPreview: '#d8b4fe',
    themeColor: '#0b0716',
  },
  {
    id: 'amber',
    name: 'アンバー',
    bgPreview: '#100b07',
    surfacePreview: '#281c12',
    accentPreview: '#fcd34d',
    themeColor: '#100b07',
  },
  {
    id: 'sakura',
    name: 'サクラ',
    bgPreview: '#12080d',
    surfacePreview: '#2b1420',
    accentPreview: '#f9a8d4',
    themeColor: '#12080d',
  },
  {
    id: 'cyber',
    name: 'ライム',
    bgPreview: '#070a06',
    surfacePreview: '#162013',
    accentPreview: '#bef264',
    themeColor: '#070a06',
  },
  {
    id: 'pearl',
    name: 'パール',
    bgPreview: '#edf0f6',
    surfacePreview: '#ffffff',
    accentPreview: '#111827',
    themeColor: '#edf0f6',
    isLight: true,
  },
];

export interface ColorPalette {
  id: string;
  primary: string;
  secondary: string;
}

export const DEFAULT_PALETTES: ColorPalette[] = [
  { id: 'acid-lime', primary: '#a3e635', secondary: '#4d7c0f' },
  { id: 'cyan-purple', primary: '#60a5fa', secondary: '#3b82f6' },
  { id: 'coral-amber', primary: '#fb7185', secondary: '#e11d48' },
  { id: 'neon-pink', primary: '#c084fc', secondary: '#9333ea' },
  { id: 'aqua-mint', primary: '#34d399', secondary: '#059669' },
  { id: 'solar-gold', primary: '#fbbf24', secondary: '#d97706' },
  { id: 'silver-mist', primary: '#e2e8f0', secondary: '#94a3b8' },
  { id: 'warm-stone', primary: '#a8a29e', secondary: '#78716c' },
];

export const PALETTES = DEFAULT_PALETTES;
export const DEFAULT_PALETTE: ColorPalette = DEFAULT_PALETTES[6];

export interface Category {
  id: string;
  name: string;
  paletteId: string;
  customColor?: string;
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
  sourceChecklistId?: string;
  linkedGoalDomainId?: string;
  // Read-only Google Calendar fields (runtime merged, never written back to Google)
  isGoogleCalendar?: boolean;
  isAllDay?: boolean;
  googleCalendarId?: string;
  googleCalendarName?: string;
  googleCalendarColor?: string;
}

export interface GoogleCalendarMeta {
  id: string;
  name: string;
  color: string;
}

export interface GoogleCalendarEvent {
  id: string;
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
  allDay: boolean;
  title: string;
  memo: string;
  calendarId: string;
  calendarName: string;
  color: string;
}

export interface SchedulePattern {
  id: string;
  name: string;
  items: ScheduleItem[];
  weekdays?: number[]; // 0 (Sun) .. 6 (Sat)
}

export interface ChecklistItem {
  id: string;
  title: string;
  categoryId: string;
  memo: string;
  completed: boolean;
  pinned?: boolean; // Routine item that resets instead of being bulk-deleted
  createdAt: number;
}

export interface GoalReflectionItem {
  id: string;
  sessionId: string;
  createdAt: string;
  category: string;
  text: string;
  status: 'active' | 'mastered';
}

export interface GoalSessionRecord {
  id: string;
  domainId: string;
  date: string; // "YYYY-MM-DD"
  note: string;
}

export interface GoalDomain {
  id: string;
  name: string;
  paletteId: string;
  customColor?: string;
  goal: string;
  categories: string[];
  sessions: GoalSessionRecord[];
  reflections: GoalReflectionItem[];
}

export interface AppSettings {
  uiTheme: UIThemeId;
  showFreeSlots: boolean;
  autoApplyWeekdayPatterns: boolean;
  compactCards: boolean;
  showGoogleCalendar: boolean;
  googleCalendarUrl: string;
  googleCalendarKey: string;
  hiddenGoogleCalendarIds: string[];
  googleCompletedMap: Record<string, boolean>;
}

export interface AppData {
  categories: Category[];
  palettes: ColorPalette[];
  schedulesByDate: Record<string, ScheduleItem[]>;
  patterns: SchedulePattern[];
  checklistItems: ChecklistItem[];
  goalDomains: GoalDomain[];
  settings: AppSettings;
}

export function getPaletteById(
  paletteId?: string,
  palettes: ColorPalette[] = DEFAULT_PALETTES
): ColorPalette {
  if (!paletteId) return palettes[0] ?? DEFAULT_PALETTE;
  return (
    palettes.find((p) => p.id === paletteId) ??
    DEFAULT_PALETTES.find((p) => p.id === paletteId) ??
    DEFAULT_PALETTE
  );
}

export function resolveCategoryColor(
  category?: { paletteId: string; customColor?: string },
  palettes: ColorPalette[] = DEFAULT_PALETTES
): string {
  if (!category) return '#e2e8f0';
  if (category.customColor && category.customColor.trim().length > 0) {
    return category.customColor;
  }
  return getPaletteById(category.paletteId, palettes).primary;
}
