import {
  AppData,
  AppSettings,
  ChecklistItem,
  DEFAULT_PALETTES,
  GoalDomain,
  ScheduleItem,
  SchedulePattern,
  UI_THEMES,
  UIThemeId,
} from './types';

const STORAGE_KEY = 'fluid_schedule_app_v1';
const LEGACY_GOAL_KEYS = [
  'fluxo_goal_domains_v4',
  'fluxo_goal_domains_v3',
  'fluxo_goal_domains_v2',
];

export const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

function makeDefaultKey(): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 20; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

const DEFAULT_SETTINGS: AppSettings = {
  uiTheme: 'obsidian',
  showFreeSlots: true,
  autoApplyWeekdayPatterns: false,
  compactCards: true,
  showGoogleCalendar: true,
  googleCalendarUrl: '',
  googleCalendarKey: '',
  hiddenGoogleCalendarIds: [],
  googleCompletedMap: {},
};

function mapLegacyPaletteId(pid?: string): string {
  switch (pid) {
    case 'volt':
      return 'acid-lime';
    case 'aurora':
      return 'cyan-purple';
    case 'solar':
      return 'coral-amber';
    case 'plasma':
      return 'neon-pink';
    default:
      return pid || 'acid-lime';
  }
}

function createInitialGoalDomains(todayKey: string): GoalDomain[] {
  return [
    {
      id: 'dom-tennis',
      name: 'テニス',
      paletteId: 'acid-lime',
      goal: '最後までバテずにラリーを続ける',
      categories: ['ストローク', 'サーブ'],
      sessions: [
        {
          id: 'ses-1',
          domainId: 'dom-tennis',
          date: todayKey,
          note: '',
        },
      ],
      reflections: [
        {
          id: 'ref-1',
          sessionId: 'ses-1',
          createdAt: new Date().toISOString(),
          category: 'ストローク',
          text: 'レッスン後半になると疲れて足が止まる\nポイント間で深呼吸してグリップの力を抜く',
          status: 'active',
        },
      ],
    },
  ];
}

function normalizeGoalDomains(rawList: unknown[]): GoalDomain[] {
  return rawList.map((item) => {
    const d = item as Omit<Partial<GoalDomain>, 'reflections'> & {
      reflections?: {
        id: string;
        sessionId: string;
        createdAt: string;
        category?: string;
        text?: string;
        issue?: string;
        solution?: string;
        status?: 'active' | 'mastered';
      }[];
    };
    return {
      id: d.id || `dom-${generateId()}`,
      name: d.name || '',
      paletteId: mapLegacyPaletteId(d.paletteId),
      customColor: d.customColor,
      goal: d.goal ?? '',
      categories: Array.isArray(d.categories) ? d.categories : [],
      sessions: Array.isArray(d.sessions)
        ? d.sessions.map((s) => ({
            id: s.id,
            domainId: s.domainId || d.id || '',
            date: s.date,
            note: s.note ?? '',
          }))
        : [],
      reflections: Array.isArray(d.reflections)
        ? d.reflections.map((r) => ({
            id: r.id,
            sessionId: r.sessionId,
            createdAt: r.createdAt || new Date().toISOString(),
            category: r.category ?? '',
            text:
              typeof r.text === 'string'
                ? r.text
                : [r.issue, r.solution].filter(Boolean).join('\n'),
            status: r.status === 'mastered' ? 'mastered' : 'active',
          }))
        : [],
    };
  });
}

function loadLegacyOrDefaultGoalDomains(): GoalDomain[] {
  try {
    for (const key of LEGACY_GOAL_KEYS) {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return normalizeGoalDomains(parsed);
        }
      }
    }
  } catch {
    // ignore
  }
  return createInitialGoalDomains(formatDateKey(new Date()));
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return formatDateKey(d);
}

export function formatDisplayDate(dateKey: string): {
  year: string;
  monthDay: string;
  weekday: string;
  weekdayIndex: number;
} {
  const d = parseDateKey(dateKey);
  const year = String(d.getFullYear());
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const weekdayIndex = d.getDay();
  return {
    year,
    monthDay: `${m}.${day}`,
    weekday: WEEKDAYS[weekdayIndex],
    weekdayIndex,
  };
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToHHMM(mins: number): string {
  const clamped = Math.min(23 * 60 + 59, Math.max(0, Math.round(mins)));
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function normalizeTimeRange(
  startTime: string,
  endTime: string,
  fallbackDurationMins = 60
): { startTime: string; endTime: string } {
  if (!startTime && !endTime) {
    return { startTime: '', endTime: '' };
  }
  const s = startTime || '09:00';
  const sMin = timeToMinutes(s);
  const rawEndMin = endTime ? timeToMinutes(endTime) : sMin + fallbackDurationMins;
  if (rawEndMin > sMin) {
    return { startTime: s, endTime: minutesToHHMM(rawEndMin) };
  }
  const fixedEndMin = Math.min(
    23 * 60 + 59,
    Math.max(sMin + 1, sMin + fallbackDurationMins)
  );
  return {
    startTime: s,
    endTime: minutesToHHMM(fixedEndMin),
  };
}

export function formatDurationJP(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export function sortScheduleItems(items: ScheduleItem[]): ScheduleItem[] {
  return [...items].sort((a, b) => {
    const aRank = a.isAllDay ? 0 : !a.startTime ? 1 : 2;
    const bRank = b.isAllDay ? 0 : !b.startTime ? 1 : 2;
    if (aRank !== bRank) return aRank - bRank;
    if (aRank < 2) return 0;
    const diffStart = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    if (diffStart !== 0) return diffStart;
    return timeToMinutes(a.endTime) - timeToMinutes(b.endTime);
  });
}

export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizePatterns(rawPatterns: unknown[]): SchedulePattern[] {
  return rawPatterns.map((raw) => {
    const p = raw as Partial<SchedulePattern>;
    let weekdays = Array.isArray(p.weekdays)
      ? p.weekdays.filter((w) => typeof w === 'number' && w >= 0 && w <= 6)
      : undefined;
    if (weekdays === undefined) {
      if (p.id === 'pat-weekday' || p.name === '平日') {
        weekdays = [1, 2, 3, 4, 5];
      } else if (p.id === 'pat-holiday' || p.name === '休日') {
        weekdays = [0, 6];
      } else {
        weekdays = [];
      }
    }
    return {
      id: p.id || `pat-${generateId()}`,
      name: p.name || '',
      items: Array.isArray(p.items) ? sortScheduleItems(p.items) : [],
      weekdays,
    };
  });
}

function createInitialData(): AppData {
  const todayKey = formatDateKey(new Date());

  const categories = [
    { id: 'cat-work', name: '仕事', paletteId: 'acid-lime' },
    { id: 'cat-study', name: '学習', paletteId: 'cyan-purple' },
    { id: 'cat-move', name: '運動', paletteId: 'coral-amber' },
    { id: 'cat-rest', name: '休憩', paletteId: 'neon-pink' },
  ];

  const sampleToday: ScheduleItem[] = [
    {
      id: 'sample-1',
      startTime: '09:00',
      endTime: '11:30',
      title: '集中ワーク',
      categoryId: 'cat-work',
      memo: '優先タスクの整理\n資料作成',
      completed: false,
    },
    {
      id: 'sample-2',
      startTime: '12:00',
      endTime: '13:00',
      title: '昼食・休憩',
      categoryId: 'cat-rest',
      memo: '',
      completed: false,
    },
  ];

  const patterns: SchedulePattern[] = [
    {
      id: 'pat-weekday',
      name: '平日',
      weekdays: [1, 2, 3, 4, 5],
      items: sampleToday.map((item) => ({ ...item, id: generateId() })),
    },
    {
      id: 'pat-holiday',
      name: '休日',
      weekdays: [0, 6],
      items: [
        {
          id: generateId(),
          startTime: '10:00',
          endTime: '11:00',
          title: 'ランニング',
          categoryId: 'cat-move',
          memo: '',
          completed: false,
        },
        {
          id: generateId(),
          startTime: '14:00',
          endTime: '16:00',
          title: '読書・学習',
          categoryId: 'cat-study',
          memo: '',
          completed: false,
        },
      ],
    },
  ];

  const checklistItems: ChecklistItem[] = [
    {
      id: 'chk-sample-1',
      title: '書類の提出確認',
      categoryId: 'cat-work',
      memo: '',
      completed: false,
      pinned: false,
      createdAt: Date.now(),
    },
  ];

  return {
    categories,
    palettes: DEFAULT_PALETTES.map((p) => ({ ...p })),
    schedulesByDate: {
      [todayKey]: sampleToday,
    },
    patterns,
    checklistItems,
    goalDomains: createInitialGoalDomains(todayKey),
    settings: {
      ...DEFAULT_SETTINGS,
      googleCalendarKey: makeDefaultKey(),
    },
  };
}

export function normalizeFullAppData(
  parsed: Partial<AppData>,
  useLegacyGoalsFallback = false
): AppData {
  const savedPalettes =
    Array.isArray(parsed.palettes) && parsed.palettes.length > 0
      ? DEFAULT_PALETTES.map((def) => {
          const found = parsed.palettes?.find((p) => p.id === def.id);
          return found ? { ...def, ...found } : { ...def };
        })
      : DEFAULT_PALETTES.map((p) => ({ ...p }));

  const goalDomains = Array.isArray(parsed.goalDomains)
    ? normalizeGoalDomains(parsed.goalDomains)
    : useLegacyGoalsFallback
      ? loadLegacyOrDefaultGoalDomains()
      : [];

  const schedulesByDate: Record<string, ScheduleItem[]> = {};
  if (parsed.schedulesByDate && typeof parsed.schedulesByDate === 'object') {
    for (const [k, list] of Object.entries(parsed.schedulesByDate)) {
      if (Array.isArray(list)) {
        schedulesByDate[k] = sortScheduleItems(
          list.map((s) => ({
            id: s.id || generateId(),
            startTime: typeof s.startTime === 'string' ? s.startTime : '09:00',
            endTime: typeof s.endTime === 'string' ? s.endTime : '10:00',
            title: s.title || '',
            categoryId: s.categoryId || '',
            memo: s.memo ?? '',
            completed: Boolean(s.completed),
            sourceChecklistId: s.sourceChecklistId,
            linkedGoalDomainId: s.linkedGoalDomainId,
          }))
        );
      }
    }
  }

  const validThemeIds = new Set<string>(UI_THEMES.map((t) => t.id));
  const rawTheme = parsed.settings?.uiTheme;
  const resolvedUiTheme: UIThemeId =
    typeof rawTheme === 'string' && validThemeIds.has(rawTheme)
      ? (rawTheme as UIThemeId)
      : DEFAULT_SETTINGS.uiTheme;

  const settings: AppSettings = {
    uiTheme: resolvedUiTheme,
    showFreeSlots:
      typeof parsed.settings?.showFreeSlots === 'boolean'
        ? parsed.settings.showFreeSlots
        : DEFAULT_SETTINGS.showFreeSlots,
    autoApplyWeekdayPatterns:
      typeof parsed.settings?.autoApplyWeekdayPatterns === 'boolean'
        ? parsed.settings.autoApplyWeekdayPatterns
        : DEFAULT_SETTINGS.autoApplyWeekdayPatterns,
    compactCards:
      typeof parsed.settings?.compactCards === 'boolean'
        ? parsed.settings.compactCards
        : DEFAULT_SETTINGS.compactCards,
    showGoogleCalendar:
      typeof parsed.settings?.showGoogleCalendar === 'boolean'
        ? parsed.settings.showGoogleCalendar
        : DEFAULT_SETTINGS.showGoogleCalendar,
    googleCalendarUrl:
      typeof parsed.settings?.googleCalendarUrl === 'string'
        ? parsed.settings.googleCalendarUrl
        : '',
    googleCalendarKey:
      typeof parsed.settings?.googleCalendarKey === 'string' &&
      parsed.settings.googleCalendarKey.length > 0
        ? parsed.settings.googleCalendarKey
        : makeDefaultKey(),
    hiddenGoogleCalendarIds: Array.isArray(
      parsed.settings?.hiddenGoogleCalendarIds
    )
      ? parsed.settings.hiddenGoogleCalendarIds.filter(
          (x): x is string => typeof x === 'string'
        )
      : [],
    googleCompletedMap:
      parsed.settings?.googleCompletedMap &&
      typeof parsed.settings.googleCompletedMap === 'object'
        ? (parsed.settings.googleCompletedMap as Record<string, boolean>)
        : {},
  };

  return {
    categories: Array.isArray(parsed.categories) ? parsed.categories : [],
    palettes: savedPalettes,
    schedulesByDate,
    patterns: Array.isArray(parsed.patterns)
      ? normalizePatterns(parsed.patterns)
      : [],
    checklistItems: Array.isArray(parsed.checklistItems)
      ? parsed.checklistItems.map((c) => ({
          id: c.id || `chk-${generateId()}`,
          title: c.title || '',
          categoryId: c.categoryId || '',
          memo: c.memo ?? '',
          completed: Boolean(c.completed),
          pinned: Boolean(c.pinned),
          createdAt:
            typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
        }))
      : [],
    goalDomains,
    settings,
  };
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialData();
      initial.goalDomains = loadLegacyOrDefaultGoalDomains();
      saveAppData(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    const normalized = normalizeFullAppData(parsed, true);
    if (!parsed.settings?.googleCalendarKey) {
      saveAppData(normalized);
    }
    return normalized;
  } catch {
    return createInitialData();
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function parseBackupJson(jsonText: string): AppData | null {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') return null;
    if (
      !('schedulesByDate' in parsed) &&
      !('categories' in parsed) &&
      !('checklistItems' in parsed) &&
      !('goalDomains' in parsed)
    ) {
      return null;
    }
    return normalizeFullAppData(parsed as Partial<AppData>, false);
  } catch {
    return null;
  }
}
