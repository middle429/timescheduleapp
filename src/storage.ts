import {
  AppData,
  ChecklistItem,
  DEFAULT_PALETTES,
  GoalDomain,
  ScheduleItem,
} from './types';

const STORAGE_KEY = 'fluid_schedule_app_v1';
const LEGACY_GOAL_KEYS = [
  'fluxo_goal_domains_v4',
  'fluxo_goal_domains_v3',
  'fluxo_goal_domains_v2',
];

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

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

export function formatDisplayDate(dateKey: string): {
  year: string;
  monthDay: string;
  weekday: string;
} {
  const d = parseDateKey(dateKey);
  const year = String(d.getFullYear());
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return {
    year,
    monthDay: `${m}.${day}`,
    weekday: WEEKDAYS[d.getDay()],
  };
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function sortScheduleItems(items: ScheduleItem[]): ScheduleItem[] {
  return [...items].sort((a, b) => {
    const diffStart = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    if (diffStart !== 0) return diffStart;
    return timeToMinutes(a.endTime) - timeToMinutes(b.endTime);
  });
}

export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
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

  const patterns = [
    {
      id: 'pat-weekday',
      name: '平日',
      items: sampleToday.map((item) => ({ ...item, id: generateId() })),
    },
    {
      id: 'pat-holiday',
      name: '休日',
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
  };
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialData();
      // Migrate existing fluxo_goal_domains if present on same origin
      initial.goalDomains = loadLegacyOrDefaultGoalDomains();
      saveAppData(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    const savedPalettes =
      Array.isArray(parsed.palettes) && parsed.palettes.length > 0
        ? DEFAULT_PALETTES.map((def) => {
            const found = parsed.palettes?.find((p) => p.id === def.id);
            return found ? { ...def, ...found } : { ...def };
          })
        : DEFAULT_PALETTES.map((p) => ({ ...p }));

    const goalDomains = Array.isArray(parsed.goalDomains)
      ? normalizeGoalDomains(parsed.goalDomains)
      : loadLegacyOrDefaultGoalDomains();

    return {
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
      palettes: savedPalettes,
      schedulesByDate:
        parsed.schedulesByDate && typeof parsed.schedulesByDate === 'object'
          ? parsed.schedulesByDate
          : {},
      patterns: Array.isArray(parsed.patterns) ? parsed.patterns : [],
      checklistItems: Array.isArray(parsed.checklistItems)
        ? parsed.checklistItems.map((c) => ({
            id: c.id || `chk-${generateId()}`,
            title: c.title || '',
            categoryId: c.categoryId || '',
            memo: c.memo ?? '',
            completed: Boolean(c.completed),
            createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
          }))
        : [],
      goalDomains,
    };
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
