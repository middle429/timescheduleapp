import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  ListChecks,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Tag,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppData,
  AppSettings,
  Category,
  ChecklistItem,
  DEFAULT_PALETTES,
  GoalDomain,
  GoalReflectionItem,
  GoalSessionRecord,
  ScheduleItem,
  UI_THEMES,
  resolveCategoryColor,
} from './types';
import {
  formatDateKey,
  formatDisplayDate,
  formatDurationJP,
  generateId,
  loadAppData,
  minutesToHHMM,
  normalizeTimeRange,
  saveAppData,
  shiftDateKey,
  sortScheduleItems,
  timeToMinutes,
} from './storage';
import {
  GCalCacheData,
  clearGCalCache,
  extractGCalFromLocationHash,
  fetchGoogleCalendarRange,
  loadGCalCache,
  parseGasEndpointInput,
} from './googleCalendar';
import { AmbientRipple, FluidBackground } from './components/FluidBackground';
import { TimelineCard } from './components/TimelineCard';
import { ChecklistCard } from './components/ChecklistCard';
import {
  GoalDomainDetailView,
  GoalDomainListView,
} from './components/GoalViews';
import {
  AddGoalDomainSheet,
  GoalSubCategorySheet,
  LogGoalSessionSheet,
} from './components/GoalSheets';
import {
  FocusTimerSheet,
  GoalQuickBriefingSheet,
  InsightsAndDataSheet,
  ScheduleFromChecklistSheet,
} from './components/FeatureSheets';
import { ScheduleDraft } from './components/ScheduleEditorFields';
import {
  AddChecklistSheet,
  AddScheduleSheet,
  CategorySheet,
  DateSheet,
  PatternSheet,
} from './components/BottomSheets';

type ViewMode = 'schedule' | 'checklist' | 'goals';
type ChecklistStatusFilter = 'all' | 'todo' | 'done';

function formatHHMM(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function addMinutesToHHMM(hhmm: string, addMins: number): string {
  const total = Math.min(23 * 60 + 59, Math.max(0, timeToMinutes(hhmm) + addMins));
  const h = String(Math.floor(total / 60)).padStart(2, '0');
  const m = String(total % 60).padStart(2, '0');
  return `${h}:${m}`;
}

const SPRING = { type: 'spring' as const, stiffness: 360, damping: 30 };

export const App: React.FC = () => {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [now, setNow] = useState<Date>(() => new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('schedule');
  const [checklistStatusFilter, setChecklistStatusFilter] =
    useState<ChecklistStatusFilter>('all');

  const todayKey = useMemo(() => formatDateKey(now), [now]);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    formatDateKey(new Date())
  );
  const [dateDirection, setDateDirection] = useState<number>(1);

  const mainScrollRef = useRef<HTMLElement | null>(null);
  const nowIndicatorRef = useRef<HTMLDivElement | null>(null);
  const phoneRef = useRef<HTMLDivElement | null>(null);
  const [ripples, setRipples] = useState<AmbientRipple[]>([]);

  // Undo & Post-Completion Goal Reflection Prompt Toast Banner
  const [toastBanner, setToastBanner] = useState<
    | { id: number; kind: 'undo'; label: string; snapshot: AppData }
    | {
        id: number;
        kind: 'goal-prompt';
        domainId: string;
        domainName: string;
        dateKey: string;
      }
    | null
  >(null);
  const toastTimerRef = useRef<number | null>(null);
  const [prefilledGoalLogDate, setPrefilledGoalLogDate] = useState<
    string | undefined
  >(undefined);

  const showUndoToast = useCallback((label: string, snapshot: AppData) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    const id = Date.now();
    setToastBanner({ id, kind: 'undo', label, snapshot });
    toastTimerRef.current = window.setTimeout(() => {
      setToastBanner((cur) => (cur?.id === id ? null : cur));
    }, 5200);
  }, []);

  const showGoalPromptToast = useCallback(
    (domainId: string, domainName: string, dateKey: string) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      const id = Date.now();
      setToastBanner({
        id,
        kind: 'goal-prompt',
        domainId,
        domainName,
        dateKey,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToastBanner((cur) => (cur?.id === id ? null : cur));
      }, 5800);
    },
    []
  );

  const removeRipple = useCallback((id: number) => {
    setRipples((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const pushRipplePercent = useCallback(
    (xPct: number, yPct: number) => {
      const x = Math.min(95, Math.max(5, xPct));
      const y = Math.min(95, Math.max(5, yPct));
      const id = Date.now() + Math.random();
      setRipples((prev) => [...prev.slice(-3), { id, x, y }]);
      window.setTimeout(() => {
        removeRipple(id);
      }, 1600);
    },
    [removeRipple]
  );

  const emitRipple = useCallback(
    (clientX?: number, clientY?: number) => {
      let x = 50;
      let y = 45;
      if (
        typeof clientX === 'number' &&
        typeof clientY === 'number' &&
        phoneRef.current
      ) {
        const rect = phoneRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          x = ((clientX - rect.left) / rect.width) * 100;
          y = ((clientY - rect.top) / rect.height) * 100;
        }
      }
      pushRipplePercent(x, y);
    },
    [pushRipplePercent]
  );

  // Schedule / Pattern / Tag states
  const [activePatternId, setActivePatternId] = useState<string | null>(null);
  const [categoryFilterId, setCategoryFilterId] = useState<string>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // Goal Management states
  const [selectedGoalDomainId, setSelectedGoalDomainId] = useState<
    string | null
  >(null);
  const [selectedGoalSubCat, setSelectedGoalSubCat] = useState<string>('ALL');

  // Scroll back to top on checklist/goals; on today's schedule, auto-scroll to NOW if below fold
  const autoScrolledKeyRef = useRef<string>('');
  useEffect(() => {
    if (viewMode !== 'schedule' && mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [viewMode, selectedGoalDomainId]);

  // Bottom sheets & cross-feature modals state
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [prefilledSlot, setPrefilledSlot] = useState<{
    start: string;
    end: string;
  } | null>(null);
  const [addChecklistSheetOpen, setAddChecklistSheetOpen] = useState(false);
  const [patternSheetOpen, setPatternSheetOpen] = useState(false);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [dateSheetOpen, setDateSheetOpen] = useState(false);

  const [addGoalDomainSheetOpen, setAddGoalDomainSheetOpen] = useState(false);
  const [logGoalSessionSheetOpen, setLogGoalSessionSheetOpen] = useState(false);
  const [goalSubCatSheetOpen, setGoalSubCatSheetOpen] = useState(false);

  // New Tier 1-3 modals state
  const [checklistToScheduleItem, setChecklistToScheduleItem] =
    useState<ChecklistItem | null>(null);
  const [briefingDomainId, setBriefingDomainId] = useState<string | null>(null);
  const [focusTimerItemId, setFocusTimerItemId] = useState<string | null>(null);
  const [insightsSheetOpen, setInsightsSheetOpen] = useState(false);

  // Read-only Google Calendar Auto-Fetch cache & sync state
  const [gcalCache, setGcalCache] = useState<GCalCacheData | null>(() =>
    loadGCalCache()
  );
  const gcalCacheRef = useRef<GCalCacheData | null>(gcalCache);
  useEffect(() => {
    gcalCacheRef.current = gcalCache;
  }, [gcalCache]);

  const [gcalSyncStatus, setGcalSyncStatus] = useState<
    'idle' | 'loading' | 'ok' | 'error'
  >('idle');
  const [gcalErrorText, setGcalErrorText] = useState<string>('');
  const gcalSyncInFlightRef = useRef(false);

  const runGoogleCalendarSync = useCallback(
    async (
      targetUrl: string,
      targetKey: string,
      centerDate: string
    ): Promise<boolean> => {
      if (!targetUrl || gcalSyncInFlightRef.current) return false;
      gcalSyncInFlightRef.current = true;
      setGcalSyncStatus('loading');
      setGcalErrorText('');
      try {
        const { cache } = await fetchGoogleCalendarRange({
          url: targetUrl,
          key: targetKey,
          centerDateKey: centerDate,
          existingCache: gcalCacheRef.current,
        });
        setGcalCache(cache);
        setGcalSyncStatus('ok');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        setGcalSyncStatus('error');
        if (msg === 'NOT_PUBLIC_JSON') {
          setGcalErrorText(
            'GASのデプロイ設定でアクセスできるユーザーを「全員」にしてください'
          );
        } else if (msg === 'INVALID_KEY') {
          setGcalErrorText(
            'キーが一致しません。GASコード2行目の ACCESS_KEY の文字列を上のキー欄に貼り付けてください'
          );
        } else {
          setGcalErrorText(
            '予定を取得できませんでした。ウェブアプリURL（.../exec）を確認してください'
          );
        }
        return false;
      } finally {
        gcalSyncInFlightRef.current = false;
      }
    },
    []
  );

  // Auto-fetch on launch and when stepping outside cached date window
  useEffect(() => {
    const url = data.settings.googleCalendarUrl;
    const key = data.settings.googleCalendarKey;
    if (!url || !data.settings.showGoogleCalendar) return;

    const cache = gcalCacheRef.current;
    const stale = !cache || Date.now() - cache.fetchedAt > 10 * 60 * 1000;
    const outOfWindow =
      !cache ||
      !cache.rangeStart ||
      !cache.rangeEnd ||
      selectedDate <= shiftDateKey(cache.rangeStart, 3) ||
      selectedDate >= shiftDateKey(cache.rangeEnd, -3);

    if (stale || outOfWindow) {
      void runGoogleCalendarSync(url, key, selectedDate);
    }
  }, [
    data.settings.googleCalendarUrl,
    data.settings.googleCalendarKey,
    data.settings.showGoogleCalendar,
    selectedDate,
    runGoogleCalendarSync,
  ]);

  // Silent background refresh when returning to the app after > 5 mins
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'visible') return;
      const url = data.settings.googleCalendarUrl;
      const key = data.settings.googleCalendarKey;
      if (!url || !data.settings.showGoogleCalendar) return;
      const cache = gcalCacheRef.current;
      if (!cache || Date.now() - cache.fetchedAt > 5 * 60 * 1000) {
        void runGoogleCalendarSync(url, key, selectedDate);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [
    data.settings.googleCalendarUrl,
    data.settings.googleCalendarKey,
    data.settings.showGoogleCalendar,
    selectedDate,
    runGoogleCalendarSync,
  ]);

  // Auto-connect on smartphone when opened via QR code (#gcal=...)
  useEffect(() => {
    const consumeHash = () => {
      const sharedUrl = extractGCalFromLocationHash(window.location.hash);
      if (!sharedUrl) return;
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search
      );
      const parsed = parseGasEndpointInput(
        sharedUrl,
        data.settings.googleCalendarKey
      );
      if (!parsed) return;
      setData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          googleCalendarUrl: parsed.url,
          googleCalendarKey: parsed.key,
          showGoogleCalendar: true,
        },
      }));
      void runGoogleCalendarSync(parsed.url, parsed.key, selectedDate);
    };

    consumeHash();
    window.addEventListener('hashchange', consumeHash);
    return () => window.removeEventListener('hashchange', consumeHash);
  }, [
    data.settings.googleCalendarKey,
    runGoogleCalendarSync,
    selectedDate,
  ]);

  // Persist to localStorage automatically
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // Apply UI Theme Palette to root document & mobile status-bar theme-color
  useEffect(() => {
    const themeId = data.settings.uiTheme || 'obsidian';
    document.documentElement.setAttribute('data-ui-theme', themeId);
    const found = UI_THEMES.find((t) => t.id === themeId);
    if (found) {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', found.themeColor);
      }
    }
  }, [data.settings.uiTheme]);

  // Live clock tick (only re-render when minute/date actually changes)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow((prev) => {
        const next = new Date();
        if (
          prev.getMinutes() === next.getMinutes() &&
          prev.getHours() === next.getHours() &&
          prev.getDate() === next.getDate()
        ) {
          return prev;
        }
        return next;
      });
    }, 10000);
    return () => window.clearInterval(timer);
  }, []);

  const dispDate = useMemo(
    () => formatDisplayDate(selectedDate),
    [selectedDate]
  );

  // Matching weekday pattern for selectedDate
  const matchingWeekdayPattern = useMemo(() => {
    return (
      data.patterns.find(
        (p) =>
          (p.weekdays ?? []).includes(dispDate.weekdayIndex) &&
          p.items.length > 0
      ) ?? null
    );
  }, [data.patterns, dispDate.weekdayIndex]);

  // Auto-apply weekday pattern on uninitialized future/today dates when setting is ON
  useEffect(() => {
    if (
      !data.settings.autoApplyWeekdayPatterns ||
      activePatternId !== null ||
      selectedDate < todayKey
    ) {
      return;
    }
    if (
      !(selectedDate in data.schedulesByDate) &&
      matchingWeekdayPattern
    ) {
      const cloned: ScheduleItem[] = matchingWeekdayPattern.items.map((it) => ({
        ...it,
        id: generateId(),
        completed: false,
      }));
      setData((prev) => {
        if (selectedDate in prev.schedulesByDate) return prev;
        return {
          ...prev,
          schedulesByDate: {
            ...prev.schedulesByDate,
            [selectedDate]: sortScheduleItems(cloned),
          },
        };
      });
    }
  }, [
    data.settings.autoApplyWeekdayPatterns,
    data.schedulesByDate,
    activePatternId,
    selectedDate,
    todayKey,
    matchingWeekdayPattern,
  ]);

  const activePattern = useMemo(
    () => data.patterns.find((p) => p.id === activePatternId) ?? null,
    [data.patterns, activePatternId]
  );

  useEffect(() => {
    if (activePatternId && !activePattern) {
      setActivePatternId(null);
    }
  }, [activePatternId, activePattern]);

  const activeGoalDomain = useMemo(
    () =>
      data.goalDomains.find((d) => d.id === selectedGoalDomainId) ?? null,
    [data.goalDomains, selectedGoalDomainId]
  );

  useEffect(() => {
    if (selectedGoalDomainId && !activeGoalDomain) {
      setSelectedGoalDomainId(null);
      setSelectedGoalSubCat('ALL');
    }
  }, [selectedGoalDomainId, activeGoalDomain]);

  const goalDomainMap = useMemo(() => {
    const map = new Map<string, GoalDomain>();
    for (const d of data.goalDomains) {
      map.set(d.id, d);
    }
    return map;
  }, [data.goalDomains]);

  const briefingDomain = briefingDomainId
    ? goalDomainMap.get(briefingDomainId) ?? null
    : null;

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of data.categories) {
      map.set(c.id, c);
    }
    return map;
  }, [data.categories]);

  const visibleCategories = useMemo(
    () => data.categories.filter((c) => !c.hidden),
    [data.categories]
  );

  const isGCalActive = Boolean(
    data.settings.googleCalendarUrl && data.settings.showGoogleCalendar
  );

  useEffect(() => {
    if (categoryFilterId === '__gcal__') {
      if (!isGCalActive || viewMode !== 'schedule' || activePattern !== null) {
        setCategoryFilterId('all');
      }
      return;
    }
    if (categoryFilterId !== 'all') {
      const cat = categoryMap.get(categoryFilterId);
      if (!cat || cat.hidden) {
        setCategoryFilterId('all');
      }
    }
  }, [categoryFilterId, categoryMap, isGCalActive, viewMode, activePattern]);

  // Local-only items for the current schedule/pattern (used when saving a day as a template pattern)
  const localScheduleItems = useMemo(() => {
    const list = activePattern
      ? activePattern.items
      : data.schedulesByDate[selectedDate] ?? [];
    return sortScheduleItems(list);
  }, [activePattern, data.schedulesByDate, selectedDate]);

  // Google Calendar items converted to read-only runtime ScheduleItems for selectedDate
  const googleItemsForSelectedDate = useMemo<ScheduleItem[]>(() => {
    if (
      activePattern !== null ||
      !isGCalActive ||
      !gcalCache?.eventsByDate
    ) {
      return [];
    }
    const dayEvents = gcalCache.eventsByDate[selectedDate] ?? [];
    if (dayEvents.length === 0) return [];
    const hiddenIds = new Set(data.settings.hiddenGoogleCalendarIds || []);
    const doneMap = data.settings.googleCompletedMap || {};

    return dayEvents
      .filter((ev) => !hiddenIds.has(ev.calendarId))
      .map((ev) => {
        const matchedDom = data.goalDomains.find(
          (d) => d.name.length > 0 && ev.title.includes(d.name)
        );
        return {
          id: `gcal:${ev.id}`,
          startTime: ev.allDay ? '00:00' : ev.startTime,
          endTime: ev.allDay ? '23:59' : ev.endTime,
          title: ev.title,
          categoryId: '__gcal__',
          memo: ev.memo,
          completed: Boolean(doneMap[ev.id]),
          linkedGoalDomainId: matchedDom?.id,
          isGoogleCalendar: true,
          isAllDay: ev.allDay,
          googleCalendarId: ev.calendarId,
          googleCalendarName: ev.calendarName,
          googleCalendarColor: ev.color,
        };
      });
  }, [
    activePattern,
    isGCalActive,
    gcalCache,
    selectedDate,
    data.settings.hiddenGoogleCalendarIds,
    data.settings.googleCompletedMap,
    data.goalDomains,
  ]);

  // Unified items for current schedule view (local items + read-only Google Calendar events)
  const currentItems = useMemo(() => {
    if (googleItemsForSelectedDate.length === 0) return localScheduleItems;
    return sortScheduleItems([
      ...localScheduleItems,
      ...googleItemsForSelectedDate,
    ]);
  }, [localScheduleItems, googleItemsForSelectedDate]);

  const focusTimerItem = useMemo(
    () =>
      focusTimerItemId
        ? currentItems.find((i) => i.id === focusTimerItemId) ?? null
        : null,
    [focusTimerItemId, currentItems]
  );

  const visibleItems = useMemo(() => {
    if (categoryFilterId === 'all') return currentItems;
    if (categoryFilterId === '__gcal__') {
      return currentItems.filter((item) => Boolean(item.isGoogleCalendar));
    }
    return currentItems.filter(
      (item) => !item.isGoogleCalendar && item.categoryId === categoryFilterId
    );
  }, [currentItems, categoryFilterId]);

  // Checklist counts & filtered lists (Pinned routines rise to top)
  const allChecklist = data.checklistItems;
  const totalTodoCount = useMemo(
    () => allChecklist.filter((i) => !i.completed).length,
    [allChecklist]
  );
  const totalDoneCount = useMemo(
    () => allChecklist.filter((i) => i.completed).length,
    [allChecklist]
  );
  const completedPinnedCount = useMemo(
    () => allChecklist.filter((i) => i.completed && i.pinned).length,
    [allChecklist]
  );
  const unpinnedDoneCount = useMemo(
    () => allChecklist.filter((i) => i.completed && !i.pinned).length,
    [allChecklist]
  );

  const categoryFilteredChecklist = useMemo(() => {
    const base =
      categoryFilterId === 'all' || categoryFilterId === '__gcal__'
        ? allChecklist
        : allChecklist.filter((i) => i.categoryId === categoryFilterId);
    return [...base].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [allChecklist, categoryFilterId]);

  const todoChecklistItems = useMemo(
    () => categoryFilteredChecklist.filter((i) => !i.completed),
    [categoryFilteredChecklist]
  );

  const doneChecklistItems = useMemo(
    () => categoryFilteredChecklist.filter((i) => i.completed),
    [categoryFilteredChecklist]
  );

  // Goal counts
  const totalActiveGoalReflections = useMemo(
    () =>
      data.goalDomains.reduce(
        (sum, d) =>
          sum + d.reflections.filter((r) => r.status === 'active').length,
        0
      ),
    [data.goalDomains]
  );

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowHHMM = formatHHMM(now);
  const showLiveTimeline =
    viewMode === 'schedule' && activePattern === null && selectedDate === todayKey;

  useEffect(() => {
    if (!showLiveTimeline) {
      autoScrolledKeyRef.current = '';
      return;
    }
    const visitKey = `${viewMode}:${selectedDate}`;
    if (autoScrolledKeyRef.current === visitKey) return;
    autoScrolledKeyRef.current = visitKey;

    const timer = window.setTimeout(() => {
      const container = mainScrollRef.current;
      const nowEl = nowIndicatorRef.current;
      if (!container || !nowEl) return;
      const cRect = container.getBoundingClientRect();
      const nRect = nowEl.getBoundingClientRect();
      const offsetInContainer = nRect.top - cRect.top + container.scrollTop;
      if (offsetInContainer > container.clientHeight * 0.48) {
        container.scrollTo({
          top: Math.max(0, offsetInContainer - container.clientHeight * 0.26),
          behavior: 'smooth',
        });
      }
    }, 90);
    return () => window.clearTimeout(timer);
  }, [showLiveTimeline, viewMode, selectedDate]);

  const ongoingItem = useMemo(() => {
    if (!showLiveTimeline) return null;
    return (
      currentItems.find((item) => {
        if (
          item.completed ||
          item.isAllDay ||
          !item.startTime ||
          !item.endTime
        ) {
          return false;
        }
        const s = timeToMinutes(item.startTime);
        const e = timeToMinutes(item.endTime);
        return e > s && nowMinutes >= s && nowMinutes < e;
      }) ?? null
    );
  }, [showLiveTimeline, currentItems, nowMinutes]);

  const nowIndicatorIndex = useMemo(() => {
    if (!showLiveTimeline) return -2;
    if (visibleItems.length === 0) return 0;
    for (let i = 0; i < visibleItems.length; i++) {
      const item = visibleItems[i];
      if (item.isAllDay || !item.startTime || !item.endTime) continue;
      const s = timeToMinutes(item.startTime);
      const e = timeToMinutes(item.endTime);
      if ((e > s && nowMinutes >= s && nowMinutes < e) || s > nowMinutes) {
        return i;
      }
    }
    return visibleItems.length;
  }, [showLiveTimeline, visibleItems, nowMinutes]);

  const handleConnectGoogleCalendar = async (
    rawInput: string,
    overrideKey?: string
  ): Promise<boolean> => {
    const parsed = parseGasEndpointInput(
      rawInput,
      overrideKey && overrideKey.trim().length > 0
        ? overrideKey
        : data.settings.googleCalendarKey
    );
    if (!parsed) {
      setGcalSyncStatus('error');
      setGcalErrorText(
        'GASのウェブアプリURL（https://script.google.com/macros/s/.../exec）を入力してください'
      );
      return false;
    }
    const ok = await runGoogleCalendarSync(
      parsed.url,
      parsed.key,
      selectedDate
    );
    if (ok) {
      handleUpdateSettings({
        googleCalendarUrl: parsed.url,
        googleCalendarKey: parsed.key,
        showGoogleCalendar: true,
      });
      pushRipplePercent(50, 45);
    }
    return ok;
  };

  const handleDisconnectGoogleCalendar = () => {
    clearGCalCache();
    setGcalCache(null);
    setGcalSyncStatus('idle');
    setGcalErrorText('');
    handleUpdateSettings({
      googleCalendarUrl: '',
      hiddenGoogleCalendarIds: [],
    });
  };

  // Settings updater
  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  };

  // Schedule CRUD + Checklist completion sync
  const updateCurrentItems = (updater: (prev: ScheduleItem[]) => ScheduleItem[]) => {
    setData((prev) => {
      if (activePatternId) {
        return {
          ...prev,
          patterns: prev.patterns.map((p) =>
            p.id === activePatternId
              ? { ...p, items: sortScheduleItems(updater(p.items)) }
              : p
          ),
        };
      }
      const existing = prev.schedulesByDate[selectedDate] ?? [];
      return {
        ...prev,
        schedulesByDate: {
          ...prev.schedulesByDate,
          [selectedDate]: sortScheduleItems(updater(existing)),
        },
      };
    });
  };

  const handleAddSchedule = (draft: ScheduleDraft) => {
    // Auto-link GoalDomain by exact/substring name match if user didn't pick one explicitly
    let autoGoalId = draft.linkedGoalDomainId;
    if (!autoGoalId) {
      const matched = data.goalDomains.find(
        (d) =>
          d.name.length > 0 &&
          (draft.title.includes(d.name) || d.name === draft.title)
      );
      if (matched) autoGoalId = matched.id;
    }

    const isUnscheduled = !draft.startTime && !draft.endTime;
    const newItem: ScheduleItem = {
      id: generateId(),
      startTime: isUnscheduled ? '' : draft.startTime || '09:00',
      endTime: isUnscheduled ? '' : draft.endTime || '10:00',
      title: draft.title,
      categoryId: draft.categoryId,
      memo: draft.memo,
      completed: false,
      linkedGoalDomainId: autoGoalId,
    };
    updateCurrentItems((items) => [...items, newItem]);
    setSelectedItemId(null);
    setPrefilledSlot(null);
    emitRipple();
  };

  const handleToggleComplete = (id: string, forceTrue = false) => {
    const targetVisualItem = currentItems.find((it) => it.id === id);
    const wasCompleted = Boolean(targetVisualItem?.completed);
    const willBeCompleted = forceTrue ? true : !wasCompleted;
    const promptDomain =
      !wasCompleted &&
      willBeCompleted &&
      activePatternId === null &&
      targetVisualItem?.linkedGoalDomainId
        ? goalDomainMap.get(targetVisualItem.linkedGoalDomainId)
        : undefined;

    if (id.startsWith('gcal:')) {
      const rawGcalId = id.slice(5);
      setData((prev) => {
        const prevMap = prev.settings.googleCompletedMap || {};
        const nextVal = forceTrue ? true : !prevMap[rawGcalId];
        const nextMap = { ...prevMap };
        if (nextVal) {
          nextMap[rawGcalId] = true;
        } else {
          delete nextMap[rawGcalId];
        }
        return {
          ...prev,
          settings: {
            ...prev.settings,
            googleCompletedMap: nextMap,
          },
        };
      });
      pushRipplePercent(14, 42);
      if (promptDomain) {
        showGoalPromptToast(promptDomain.id, promptDomain.name, selectedDate);
      }
      return;
    }

    setData((prev) => {
      if (activePatternId) {
        return {
          ...prev,
          patterns: prev.patterns.map((p) =>
            p.id === activePatternId
              ? {
                  ...p,
                  items: p.items.map((it) =>
                    it.id === id
                      ? { ...it, completed: forceTrue ? true : !it.completed }
                      : it
                  ),
                }
              : p
          ),
        };
      }

      const existing = prev.schedulesByDate[selectedDate] ?? [];
      let linkedChkId: string | undefined;
      let nextCompletedState = false;

      const updatedDay = existing.map((it) => {
        if (it.id !== id) return it;
        nextCompletedState = forceTrue ? true : !it.completed;
        linkedChkId = it.sourceChecklistId;
        return { ...it, completed: nextCompletedState };
      });

      const updatedChecklist = linkedChkId
        ? prev.checklistItems.map((c) =>
            c.id === linkedChkId ? { ...c, completed: nextCompletedState } : c
          )
        : prev.checklistItems;

      return {
        ...prev,
        schedulesByDate: {
          ...prev.schedulesByDate,
          [selectedDate]: updatedDay,
        },
        checklistItems: updatedChecklist,
      };
    });
    pushRipplePercent(14, 42);
    if (promptDomain) {
      showGoalPromptToast(promptDomain.id, promptDomain.name, selectedDate);
    }
  };

  const handleUpdateItem = (updated: ScheduleItem) => {
    updateCurrentItems((items) =>
      items.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleShiftScheduleMinutes = (id: string, deltaMins: number) => {
    updateCurrentItems((items) =>
      items.map((it) => {
        if (it.id !== id) return it;
        const sMin = timeToMinutes(it.startTime);
        const eMin = timeToMinutes(it.endTime);
        const dur = Math.max(15, eMin - sMin);
        const nextS = Math.min(23 * 60 + 44, Math.max(0, sMin + deltaMins));
        const nextE = Math.min(23 * 60 + 59, nextS + dur);
        const norm = normalizeTimeRange(
          minutesToHHMM(nextS),
          minutesToHHMM(nextE),
          dur
        );
        return {
          ...it,
          startTime: norm.startTime,
          endTime: norm.endTime,
        };
      })
    );
    pushRipplePercent(50, 45);
  };

  const handleMoveScheduleToTomorrow = (id: string) => {
    if (activePatternId !== null) return;
    const dayItems = data.schedulesByDate[selectedDate] ?? [];
    const target = dayItems.find((it) => it.id === id);
    if (!target) return;
    const snapshot = data;
    const nextDate = shiftDateKey(selectedDate, 1);
    setData((prev) => {
      const curList = prev.schedulesByDate[selectedDate] ?? [];
      const tomorrowList = prev.schedulesByDate[nextDate] ?? [];
      return {
        ...prev,
        schedulesByDate: {
          ...prev.schedulesByDate,
          [selectedDate]: curList.filter((it) => it.id !== id),
          [nextDate]: sortScheduleItems([
            ...tomorrowList,
            { ...target, completed: false },
          ]),
        },
      };
    });
    if (selectedItemId === id) setSelectedItemId(null);
    showUndoToast('翌日へ移動', snapshot);
  };

  const handleDeleteItem = (id: string) => {
    const snapshot = data;
    updateCurrentItems((items) => items.filter((item) => item.id !== id));
    if (selectedItemId === id) setSelectedItemId(null);
    showUndoToast('予定を削除', snapshot);
  };

  // Instant 1-tap Checklist -> Schedule move without requiring time setup upfront
  const handleMoveChecklistToScheduleInstant = (
    checklistItem: ChecklistItem
  ) => {
    const snapshot = data;
    const matchedGoal = data.goalDomains.find(
      (d) =>
        d.name.length > 0 &&
        (checklistItem.title.includes(d.name) ||
          d.name === checklistItem.title)
    );

    const newItem: ScheduleItem = {
      id: generateId(),
      startTime: '',
      endTime: '',
      title: checklistItem.title,
      categoryId: checklistItem.categoryId,
      memo: checklistItem.memo,
      completed: Boolean(checklistItem.completed),
      sourceChecklistId: checklistItem.pinned ? checklistItem.id : undefined,
      linkedGoalDomainId: matchedGoal?.id,
    };

    setData((prev) => {
      const existing = prev.schedulesByDate[selectedDate] ?? [];
      const nextChecklist = checklistItem.pinned
        ? prev.checklistItems
        : prev.checklistItems.filter((c) => c.id !== checklistItem.id);
      return {
        ...prev,
        checklistItems: nextChecklist,
        schedulesByDate: {
          ...prev.schedulesByDate,
          [selectedDate]: sortScheduleItems([...existing, newItem]),
        },
      };
    });

    autoScrolledKeyRef.current = `schedule:${selectedDate}`;
    setActivePatternId(null);
    setSelectedItemId(null);
    setViewMode('schedule');
    window.requestAnimationFrame(() => {
      if (mainScrollRef.current) {
        mainScrollRef.current.scrollTop = 0;
      }
    });
    pushRipplePercent(50, 40);
    showUndoToast('予定へ移動', snapshot);
  };

  // Checklist -> Schedule placement
  const handleConfirmChecklistToSchedule = (payload: {
    checklistItem: ChecklistItem;
    dateKey: string;
    startTime: string;
    endTime: string;
    linkedGoalDomainId?: string;
  }) => {
    const newItem: ScheduleItem = {
      id: generateId(),
      startTime: payload.startTime,
      endTime: payload.endTime,
      title: payload.checklistItem.title,
      categoryId: payload.checklistItem.categoryId,
      memo: payload.checklistItem.memo,
      completed: Boolean(payload.checklistItem.completed),
      sourceChecklistId: payload.checklistItem.id,
      linkedGoalDomainId: payload.linkedGoalDomainId,
    };

    setData((prev) => {
      const existing = prev.schedulesByDate[payload.dateKey] ?? [];
      return {
        ...prev,
        schedulesByDate: {
          ...prev.schedulesByDate,
          [payload.dateKey]: sortScheduleItems([...existing, newItem]),
        },
      };
    });

    setActivePatternId(null);
    setSelectedDate(payload.dateKey);
    setViewMode('schedule');
    setSelectedItemId(newItem.id);
    emitRipple();
  };

  // Checklist CRUD + Routine Pin & Reset
  const handleAddChecklist = (draft: {
    title: string;
    categoryId: string;
    memo: string;
    pinned?: boolean;
  }) => {
    const newItem: ChecklistItem = {
      id: `chk-${generateId()}`,
      title: draft.title,
      categoryId: draft.categoryId,
      memo: draft.memo,
      completed: false,
      pinned: Boolean(draft.pinned),
      createdAt: Date.now(),
    };
    setData((prev) => ({
      ...prev,
      checklistItems: [newItem, ...prev.checklistItems],
    }));
    setSelectedItemId(newItem.id);
    emitRipple();
  };

  const handleToggleChecklistComplete = (id: string) => {
    setData((prev) => {
      let nextCompleted = false;
      const nextChecklist = prev.checklistItems.map((item) => {
        if (item.id !== id) return item;
        nextCompleted = !item.completed;
        return { ...item, completed: nextCompleted };
      });

      // Sync any schedule item on selectedDate linked to this checklist item
      const dayList = prev.schedulesByDate[selectedDate];
      const nextSchedulesByDate = dayList
        ? {
            ...prev.schedulesByDate,
            [selectedDate]: dayList.map((s) =>
              s.sourceChecklistId === id
                ? { ...s, completed: nextCompleted }
                : s
            ),
          }
        : prev.schedulesByDate;

      return {
        ...prev,
        checklistItems: nextChecklist,
        schedulesByDate: nextSchedulesByDate,
      };
    });
    pushRipplePercent(14, 42);
  };

  const handleToggleChecklistPin = (id: string) => {
    setData((prev) => ({
      ...prev,
      checklistItems: prev.checklistItems.map((item) =>
        item.id === id ? { ...item, pinned: !item.pinned } : item
      ),
    }));
  };

  const handleResetRoutineChecklist = () => {
    setData((prev) => {
      const pinnedIds = new Set(
        prev.checklistItems.filter((i) => i.pinned && i.completed).map((i) => i.id)
      );
      const dayList = prev.schedulesByDate[selectedDate];
      return {
        ...prev,
        checklistItems: prev.checklistItems.map((item) =>
          item.pinned ? { ...item, completed: false } : item
        ),
        schedulesByDate: dayList
          ? {
              ...prev.schedulesByDate,
              [selectedDate]: dayList.map((s) =>
                s.sourceChecklistId && pinnedIds.has(s.sourceChecklistId)
                  ? { ...s, completed: false }
                  : s
              ),
            }
          : prev.schedulesByDate,
      };
    });
    pushRipplePercent(35, 86);
  };

  const handleUpdateChecklistItem = (updated: ChecklistItem) => {
    setData((prev) => ({
      ...prev,
      checklistItems: prev.checklistItems.map((item) =>
        item.id === updated.id ? updated : item
      ),
    }));
  };

  const handleDeleteChecklistItem = (id: string) => {
    const snapshot = data;
    setData((prev) => ({
      ...prev,
      checklistItems: prev.checklistItems.filter((item) => item.id !== id),
    }));
    if (selectedItemId === id) setSelectedItemId(null);
    showUndoToast('チェックを削除', snapshot);
  };

  const handleClearCompletedChecklist = () => {
    const snapshot = data;
    setData((prev) => ({
      ...prev,
      // Keep pinned routines safe when bulk-deleting completed items
      checklistItems: prev.checklistItems.filter(
        (item) => !item.completed || Boolean(item.pinned)
      ),
    }));
    setSelectedItemId(null);
    pushRipplePercent(35, 86);
    showUndoToast('実施済を削除', snapshot);
  };

  // Tag / Category CRUD, Reorder, Visibility & Custom/Preset Colors
  const handleAddCategory = (
    name: string,
    paletteId: string,
    customColor?: string
  ): Category => {
    const created: Category = {
      id: `cat-${generateId()}`,
      name,
      paletteId,
      customColor,
      hidden: false,
    };
    setData((prev) => ({
      ...prev,
      categories: [...prev.categories, created],
    }));
    return created;
  };

  const handleUpdateCategory = (updated: Category) => {
    setData((prev) => ({
      ...prev,
      categories: prev.categories.map((c) =>
        c.id === updated.id ? updated : c
      ),
    }));
    if (updated.hidden && categoryFilterId === updated.id) {
      setCategoryFilterId('all');
    }
  };

  const handleReorderCategories = (nextCategories: Category[]) => {
    setData((prev) => ({
      ...prev,
      categories: nextCategories,
    }));
  };

  const handleDeleteCategory = (categoryId: string) => {
    setData((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== categoryId),
    }));
    if (categoryFilterId === categoryId) {
      setCategoryFilterId('all');
    }
  };

  const handleUpdatePresetColor = (paletteId: string, hex: string) => {
    setData((prev) => ({
      ...prev,
      palettes: prev.palettes.map((p) =>
        p.id === paletteId ? { ...p, primary: hex, secondary: hex } : p
      ),
    }));
  };

  const handleResetPresets = () => {
    setData((prev) => ({
      ...prev,
      palettes: DEFAULT_PALETTES.map((p) => ({ ...p })),
    }));
  };

  // Pattern CRUD, Weekday Assignment & Apply
  const handleApplyPatternToDate = (patternId: string) => {
    const pat = data.patterns.find((p) => p.id === patternId);
    if (!pat) return;
    const clonedItems: ScheduleItem[] = pat.items.map((item) => ({
      ...item,
      id: generateId(),
      completed: false,
    }));
    setData((prev) => ({
      ...prev,
      schedulesByDate: {
        ...prev.schedulesByDate,
        [selectedDate]: sortScheduleItems(clonedItems),
      },
    }));
    setActivePatternId(null);
    emitRipple();
  };

  const handleTogglePatternWeekday = (patternId: string, weekdayIdx: number) => {
    setData((prev) => {
      const target = prev.patterns.find((p) => p.id === patternId);
      if (!target) return prev;
      const alreadyHas = (target.weekdays ?? []).includes(weekdayIdx);
      return {
        ...prev,
        patterns: prev.patterns.map((p) => {
          const days = p.weekdays ?? [];
          if (p.id === patternId) {
            return {
              ...p,
              weekdays: alreadyHas
                ? days.filter((d) => d !== weekdayIdx)
                : [...days, weekdayIdx].sort((a, b) => a - b),
            };
          }
          // Ensure each weekday belongs to at most one pattern when newly assigning
          if (!alreadyHas && days.includes(weekdayIdx)) {
            return {
              ...p,
              weekdays: days.filter((d) => d !== weekdayIdx),
            };
          }
          return p;
        }),
      };
    });
  };

  const handleCreateEmptyPattern = (name: string) => {
    const newPat = {
      id: `pat-${generateId()}`,
      name,
      items: [],
      weekdays: [],
    };
    setData((prev) => ({
      ...prev,
      patterns: [...prev.patterns, newPat],
    }));
  };

  const handleSaveCurrentAsPattern = (name: string) => {
    const cloned: ScheduleItem[] = localScheduleItems.map((item) => ({
      ...item,
      id: generateId(),
      completed: false,
    }));
    const newPat = {
      id: `pat-${generateId()}`,
      name,
      items: sortScheduleItems(cloned),
      weekdays: [],
    };
    setData((prev) => ({
      ...prev,
      patterns: [...prev.patterns, newPat],
    }));
  };

  const handleDeletePattern = (patternId: string) => {
    const snapshot = data;
    setData((prev) => ({
      ...prev,
      patterns: prev.patterns.filter((p) => p.id !== patternId),
    }));
    if (activePatternId === patternId) {
      setActivePatternId(null);
    }
    showUndoToast('パターンを削除', snapshot);
  };

  // Goal Management CRUD
  const updateGoalDomain = (
    domainId: string,
    updater: (d: GoalDomain) => GoalDomain
  ) => {
    setData((prev) => ({
      ...prev,
      goalDomains: prev.goalDomains.map((d) =>
        d.id === domainId ? updater(d) : d
      ),
    }));
  };

  const handleAddGoalDomain = (payload: {
    name: string;
    goal: string;
    paletteId: string;
    customColor?: string;
  }) => {
    const newDom: GoalDomain = {
      id: `dom-${generateId()}`,
      name: payload.name,
      goal: payload.goal,
      paletteId: payload.paletteId,
      customColor: payload.customColor,
      categories: [],
      sessions: [],
      reflections: [],
    };
    setData((prev) => ({
      ...prev,
      goalDomains: [newDom, ...prev.goalDomains],
    }));
    setSelectedGoalDomainId(newDom.id);
    setSelectedGoalSubCat('ALL');
    emitRipple();
  };

  const handleMoveGoalDomain = (index: number, delta: -1 | 1) => {
    setData((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.goalDomains.length) return prev;
      const next = [...prev.goalDomains];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, goalDomains: next };
    });
  };

  const handleDeleteGoalDomain = (domainId: string) => {
    const snapshot = data;
    setData((prev) => ({
      ...prev,
      goalDomains: prev.goalDomains.filter((d) => d.id !== domainId),
    }));
    if (selectedGoalDomainId === domainId) {
      setSelectedGoalDomainId(null);
      setSelectedGoalSubCat('ALL');
    }
    showUndoToast('目標を削除', snapshot);
  };

  const handleUpdateGoalDomainMeta = (patch: {
    name: string;
    goal: string;
    paletteId: string;
    customColor?: string;
  }) => {
    if (!activeGoalDomain) return;
    updateGoalDomain(activeGoalDomain.id, (d) => ({
      ...d,
      name: patch.name,
      goal: patch.goal,
      paletteId: patch.paletteId,
      customColor: patch.customColor,
    }));
  };

  const handleAddGoalSubCategory = (cat: string) => {
    if (!activeGoalDomain) return;
    const trimmed = cat.trim();
    if (!trimmed) return;
    updateGoalDomain(activeGoalDomain.id, (d) =>
      d.categories.includes(trimmed)
        ? d
        : { ...d, categories: [...d.categories, trimmed] }
    );
  };

  const handleRenameGoalSubCategory = (oldName: string, newName: string) => {
    if (!activeGoalDomain) return;
    const trimmed = newName.trim();
    if (!trimmed || trimmed === oldName) return;
    if (selectedGoalSubCat === oldName) {
      setSelectedGoalSubCat(trimmed);
    }
    updateGoalDomain(activeGoalDomain.id, (d) => {
      const nextCats = d.categories.includes(trimmed)
        ? d.categories.filter((c) => c !== oldName)
        : d.categories.map((c) => (c === oldName ? trimmed : c));
      return {
        ...d,
        categories: nextCats,
        reflections: d.reflections.map((r) =>
          r.category === oldName ? { ...r, category: trimmed } : r
        ),
      };
    });
  };

  const handleReorderGoalSubCategories = (nextCats: string[]) => {
    if (!activeGoalDomain) return;
    updateGoalDomain(activeGoalDomain.id, (d) => ({
      ...d,
      categories: nextCats,
    }));
  };

  const handleDeleteGoalSubCategory = (cat: string) => {
    if (!activeGoalDomain) return;
    if (selectedGoalSubCat === cat) {
      setSelectedGoalSubCat('ALL');
    }
    updateGoalDomain(activeGoalDomain.id, (d) => ({
      ...d,
      categories: d.categories.filter((c) => c !== cat),
      reflections: d.reflections.map((r) =>
        r.category === cat ? { ...r, category: '' } : r
      ),
    }));
  };

  const handleSaveGoalSession = (payload: {
    date: string;
    note: string;
    reflections: { category: string; text: string }[];
  }) => {
    if (!activeGoalDomain) return;
    const sessionId = `ses-${generateId()}`;
    const nowIso = new Date().toISOString();

    const newReflections: GoalReflectionItem[] = payload.reflections.map(
      (it, idx) => ({
        id: `ref-${generateId()}-${idx}`,
        sessionId,
        createdAt: nowIso,
        category: it.category,
        text: it.text,
        status: 'active',
      })
    );

    const newSession: GoalSessionRecord = {
      id: sessionId,
      domainId: activeGoalDomain.id,
      date: payload.date,
      note: payload.note,
    };

    updateGoalDomain(activeGoalDomain.id, (d) => ({
      ...d,
      sessions: [newSession, ...d.sessions],
      reflections: [...newReflections, ...d.reflections],
    }));
    emitRipple();
  };

  const handleToggleAnyDomainMastered = (domainId: string, itemId: string) => {
    updateGoalDomain(domainId, (d) => ({
      ...d,
      reflections: d.reflections.map((r) =>
        r.id === itemId
          ? {
              ...r,
              status: r.status === 'active' ? 'mastered' : 'active',
            }
          : r
      ),
    }));
    pushRipplePercent(14, 42);
  };

  const handleToggleGoalMastered = (itemId: string) => {
    if (!activeGoalDomain) return;
    handleToggleAnyDomainMastered(activeGoalDomain.id, itemId);
  };

  const handleUpdateGoalReflection = (
    itemId: string,
    text: string,
    category: string
  ) => {
    if (!activeGoalDomain) return;
    updateGoalDomain(activeGoalDomain.id, (d) => ({
      ...d,
      reflections: d.reflections.map((r) =>
        r.id === itemId ? { ...r, text, category } : r
      ),
    }));
  };

  const handleDeleteGoalReflection = (itemId: string) => {
    if (!activeGoalDomain) return;
    const snapshot = data;
    updateGoalDomain(activeGoalDomain.id, (d) => {
      const nextRefs = d.reflections.filter((r) => r.id !== itemId);
      const usedSessionIds = new Set(nextRefs.map((r) => r.sessionId));
      const nextSessions = d.sessions.filter(
        (s) => usedSessionIds.has(s.id) || s.note.trim() !== ''
      );
      return {
        ...d,
        reflections: nextRefs,
        sessions: nextSessions,
      };
    });
    showUndoToast('振り返りを削除', snapshot);
  };

  const handleDeleteGoalSession = (sessionId: string) => {
    if (!activeGoalDomain) return;
    const snapshot = data;
    updateGoalDomain(activeGoalDomain.id, (d) => ({
      ...d,
      sessions: d.sessions.filter((s) => s.id !== sessionId),
      reflections: d.reflections.filter((r) => r.sessionId !== sessionId),
    }));
    showUndoToast('履歴を削除', snapshot);
  };

  const handleStepDate = (delta: -1 | 1, e: React.MouseEvent) => {
    setDateDirection(delta);
    setSelectedDate((d) => shiftDateKey(d, delta));
    emitRipple(e.clientX, e.clientY);
  };

  // Smart default start/end times for Add Schedule Sheet
  const { defaultStart, defaultEnd } = useMemo(() => {
    if (prefilledSlot) {
      return {
        defaultStart: prefilledSlot.start,
        defaultEnd: prefilledSlot.end,
      };
    }
    const timedItems = currentItems.filter(
      (i) => !i.isAllDay && Boolean(i.startTime && i.endTime)
    );
    if (timedItems.length > 0) {
      const lastEnd = timedItems[timedItems.length - 1].endTime;
      if (timeToMinutes(lastEnd) <= 22 * 60 + 55) {
        return {
          defaultStart: lastEnd,
          defaultEnd: addMinutesToHHMM(lastEnd, 60),
        };
      }
    }
    const roundedHour = Math.min(22, now.getHours() + 1);
    const start = `${String(roundedHour).padStart(2, '0')}:00`;
    return {
      defaultStart: start,
      defaultEnd: addMinutesToHHMM(start, 60),
    };
  }, [prefilledSlot, currentItems, now]);

  const defaultCategoryId =
    categoryFilterId !== 'all' && categoryFilterId !== '__gcal__'
      ? categoryFilterId
      : visibleCategories[0]?.id ?? '';

  const showYear = dispDate.year !== String(now.getFullYear());

  const renderNowIndicator = () => (
    <motion.div
      key="now-indicator"
      ref={nowIndicatorRef}
      layout="position"
      initial={{ opacity: 0, scaleX: 0.92 }}
      animate={{ opacity: 1, scaleX: 1 }}
      transition={SPRING}
      className="now-indicator-row"
    >
      <div className="now-orb">
        <span className="now-orb-radar" />
        <span className="now-orb-core" />
      </div>
      <div className="now-line">
        <span className="now-line-comet" />
      </div>
      <span className="now-time-tag num-font">{nowHHMM}</span>
    </motion.div>
  );

  const showChecklistEmpty =
    (checklistStatusFilter === 'all' &&
      todoChecklistItems.length === 0 &&
      doneChecklistItems.length === 0) ||
    (checklistStatusFilter === 'todo' && todoChecklistItems.length === 0) ||
    (checklistStatusFilter === 'done' && doneChecklistItems.length === 0);

  const activeDomainReflectionsCount = activeGoalDomain
    ? activeGoalDomain.reflections.filter((r) => r.status === 'active').length
    : 0;
  const masteredDomainReflectionsCount = activeGoalDomain
    ? activeGoalDomain.reflections.filter((r) => r.status === 'mastered').length
    : 0;

  return (
    <div className="app-stage" data-ui-theme={data.settings.uiTheme || 'obsidian'}>
      <div className="phone-frame" ref={phoneRef}>
        <FluidBackground
          ripples={ripples}
          isActiveNow={Boolean(ongoingItem)}
          onRippleDone={removeRipple}
        />

        <div className="screen-content">
          {/* Top Read-Only Glance Header (Zero buttons at top) */}
          <header className="status-glance">
            <div className="glance-date-group">
              {viewMode === 'checklist' ? (
                <motion.div
                  key="glance-checklist"
                  className="glance-checklist-counts"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                >
                  <span className="glance-status-chip is-primary-chip">
                    <span>未実施</span>
                    <span className="num-font">{totalTodoCount}</span>
                  </span>
                  <span className="glance-status-chip">
                    <span style={{ opacity: 0.65 }}>実施済</span>
                    <span className="num-font" style={{ opacity: 0.8 }}>
                      {totalDoneCount}
                    </span>
                  </span>
                </motion.div>
              ) : viewMode === 'goals' ? (
                <motion.div
                  key={`glance-goals-${activeGoalDomain ? activeGoalDomain.id : 'all'}`}
                  className="glance-checklist-counts"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                >
                  {activeGoalDomain ? (
                    <>
                      <span className="glance-status-chip is-primary-chip">
                        <span>課題</span>
                        <span className="num-font">
                          {activeDomainReflectionsCount}
                        </span>
                      </span>
                      <span className="glance-status-chip">
                        <span style={{ opacity: 0.65 }}>完了</span>
                        <span className="num-font" style={{ opacity: 0.8 }}>
                          {masteredDomainReflectionsCount}
                        </span>
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="glance-status-chip is-primary-chip">
                        <span>目標</span>
                        <span className="num-font">
                          {data.goalDomains.length}
                        </span>
                      </span>
                      <span className="glance-status-chip">
                        <span style={{ opacity: 0.65 }}>課題</span>
                        <span className="num-font" style={{ opacity: 0.8 }}>
                          {totalActiveGoalReflections}
                        </span>
                      </span>
                    </>
                  )}
                </motion.div>
              ) : activePattern ? (
                <motion.div
                  key={`pat-${activePattern.id}`}
                  className="glance-pattern-badge"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                >
                  {activePattern.name}
                </motion.div>
              ) : (
                <motion.div
                  key={selectedDate}
                  className="glance-date-animated"
                  initial={{ opacity: 0, x: dateDirection * 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span className="glance-date-main num-font">
                    {showYear
                      ? `${dispDate.year}.${dispDate.monthDay}`
                      : dispDate.monthDay}
                  </span>
                  <span className="glance-weekday-pill">
                    {dispDate.weekday}
                  </span>
                </motion.div>
              )}
            </div>

            <div className="glance-right-meta">
              <div className="live-clock-chip num-font">
                <span className="live-dot" />
                <span>{nowHHMM}</span>
              </div>
            </div>
          </header>

          {/* Main Scrollable Content */}
          <main
            ref={mainScrollRef}
            className="timeline-scroll"
            onClick={() => setSelectedItemId(null)}
          >
            {viewMode === 'schedule' && (
              <motion.div
                key={`sched-${activePattern ? activePattern.id : selectedDate}`}
                initial={{ opacity: 0, x: dateDirection * 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <LayoutGroup id="schedule-group">
                  <div className="timeline-list">
                    {visibleItems.length > 0 && (
                      <div className="timeline-spine" />
                    )}

                    {visibleItems.length === 0 ? (
                      <>
                        {nowIndicatorIndex === 0 && renderNowIndicator()}
                        <div className="empty-slot-placeholder empty-col">
                          {activePattern === null &&
                            categoryFilterId === 'all' &&
                            matchingWeekdayPattern && (
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.94 }}
                                className="empty-pattern-apply-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleApplyPatternToDate(
                                    matchingWeekdayPattern.id
                                  );
                                }}
                              >
                                <Layers size={15} />
                                <span>
                                  「{matchingWeekdayPattern.name}」を適用
                                </span>
                              </motion.button>
                            )}

                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            className="empty-add-trigger"
                            onClick={(e) => {
                              e.stopPropagation();
                              emitRipple(e.clientX, e.clientY);
                              setPrefilledSlot(null);
                              setAddSheetOpen(true);
                            }}
                          >
                            <Plus size={18} />
                            追加
                          </motion.button>
                        </div>
                      </>
                    ) : (
                      <>
                        {(() => {
                          let runningMaxEndMin = -1;
                          let runningMaxEndTimeStr = '';
                          return visibleItems.map((item, idx) => {
                            const rawCat = categoryMap.get(item.categoryId);
                            const cat =
                              rawCat && !rawCat.hidden ? rawCat : undefined;
                            const linkedDom = item.linkedGoalDomainId
                              ? goalDomainMap.get(item.linkedGoalDomainId)
                              : undefined;

                            const hasItemTime =
                              !item.isAllDay &&
                              Boolean(item.startTime && item.endTime);
                            const sMin = hasItemTime
                              ? timeToMinutes(item.startTime)
                              : -1;
                            const eMin = hasItemTime
                              ? timeToMinutes(item.endTime)
                              : -1;
                            const isActiveNow =
                              hasItemTime &&
                              showLiveTimeline &&
                              !item.completed &&
                              eMin > sMin &&
                              nowMinutes >= sMin &&
                              nowMinutes < eMin;
                            const progress =
                              isActiveNow && eMin > sMin
                                ? (nowMinutes - sMin) / (eMin - sMin)
                                : 0;

                            // Overlap-aware free time gap detection (>= 30 mins after MAX preceding endTime)
                            const prevMaxEndMin = runningMaxEndMin;
                            const prevMaxEndStr = runningMaxEndTimeStr;
                            const gapMinutes =
                              data.settings.showFreeSlots &&
                              categoryFilterId === 'all' &&
                              hasItemTime &&
                              prevMaxEndMin >= 0 &&
                              sMin - prevMaxEndMin >= 30
                                ? sMin - prevMaxEndMin
                                : 0;

                            if (hasItemTime && eMin > runningMaxEndMin) {
                              runningMaxEndMin = eMin;
                              runningMaxEndTimeStr = item.endTime;
                            }

                            return (
                              <React.Fragment key={item.id}>
                                {gapMinutes >= 30 && prevMaxEndStr && (
                                  <motion.button
                                    type="button"
                                    layout="position"
                                    whileTap={{ scale: 0.96 }}
                                    className="free-slot-gap-btn"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      emitRipple(e.clientX, e.clientY);
                                      setPrefilledSlot({
                                        start: prevMaxEndStr,
                                        end: item.startTime,
                                      });
                                      setAddSheetOpen(true);
                                    }}
                                  >
                                    <span className="free-slot-node">
                                      <Plus size={12} />
                                    </span>
                                    <span className="num-font">
                                      {prevMaxEndStr} - {item.startTime}
                                    </span>
                                    <span className="free-slot-duration num-font">
                                      空き {formatDurationJP(gapMinutes)}
                                    </span>
                                  </motion.button>
                                )}

                                {nowIndicatorIndex === idx &&
                                  renderNowIndicator()}

                                <TimelineCard
                                  item={item}
                                  category={cat}
                                  categories={data.categories}
                                  palettes={data.palettes}
                                  goalDomains={data.goalDomains}
                                  linkedGoalDomain={linkedDom}
                                  isSelected={selectedItemId === item.id}
                                  isActiveNow={isActiveNow}
                                  activeProgress={progress}
                                  compactActions={data.settings.compactCards}
                                  isPatternMode={activePattern !== null}
                                  suggestedStartTime={defaultStart}
                                  suggestedEndTime={defaultEnd}
                                  onOpenActions={() =>
                                    setSelectedItemId(item.id)
                                  }
                                  onDismissActions={() =>
                                    setSelectedItemId(null)
                                  }
                                  onToggleComplete={() =>
                                    handleToggleComplete(item.id)
                                  }
                                  onShiftMinutes={(mins) =>
                                    handleShiftScheduleMinutes(item.id, mins)
                                  }
                                  onMoveToTomorrow={() =>
                                    handleMoveScheduleToTomorrow(item.id)
                                  }
                                  onUpdate={handleUpdateItem}
                                  onDelete={() => handleDeleteItem(item.id)}
                                  onAddCategory={handleAddCategory}
                                  onUpdatePresetColor={handleUpdatePresetColor}
                                  onResetPresets={handleResetPresets}
                                  onOpenTagManager={() =>
                                    setCategorySheetOpen(true)
                                  }
                                  onOpenGoalBriefing={(domId) =>
                                    setBriefingDomainId(domId)
                                  }
                                  onOpenFocusTimer={(sched) =>
                                    setFocusTimerItemId(sched.id)
                                  }
                                />
                              </React.Fragment>
                            );
                          });
                        })()}
                        {nowIndicatorIndex === visibleItems.length &&
                          renderNowIndicator()}
                      </>
                    )}
                  </div>
                </LayoutGroup>
              </motion.div>
            )}

            {viewMode === 'checklist' && (
              <motion.div
                key="checklist-view"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <LayoutGroup id="checklist-group">
                  <div className="timeline-list">
                    {showChecklistEmpty ? (
                      <div className="empty-slot-placeholder">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          className="empty-add-trigger"
                          onClick={(e) => {
                            e.stopPropagation();
                            emitRipple(e.clientX, e.clientY);
                            setAddChecklistSheetOpen(true);
                          }}
                        >
                          <Plus size={18} />
                          追加
                        </motion.button>
                      </div>
                    ) : (
                      <>
                        {checklistStatusFilter !== 'done' &&
                          todoChecklistItems.map((item) => {
                            const rawCat = categoryMap.get(item.categoryId);
                            return (
                              <ChecklistCard
                                key={item.id}
                                item={item}
                                category={
                                  rawCat && !rawCat.hidden
                                    ? rawCat
                                    : undefined
                                }
                                categories={data.categories}
                                palettes={data.palettes}
                                isSelected={selectedItemId === item.id}
                                compactActions={data.settings.compactCards}
                                onOpenActions={() =>
                                  setSelectedItemId(item.id)
                                }
                                onDismissActions={() =>
                                  setSelectedItemId(null)
                                }
                                onToggleComplete={() =>
                                  handleToggleChecklistComplete(item.id)
                                }
                                onTogglePin={() =>
                                  handleToggleChecklistPin(item.id)
                                }
                                onSendToSchedule={() =>
                                  handleMoveChecklistToScheduleInstant(item)
                                }
                                onUpdate={handleUpdateChecklistItem}
                                onDelete={() =>
                                  handleDeleteChecklistItem(item.id)
                                }
                                onAddCategory={handleAddCategory}
                                onUpdatePresetColor={handleUpdatePresetColor}
                                onResetPresets={handleResetPresets}
                                onOpenTagManager={() =>
                                  setCategorySheetOpen(true)
                                }
                              />
                            );
                          })}

                        {checklistStatusFilter === 'all' &&
                          doneChecklistItems.length > 0 && (
                            <div
                              key="done-section-divider"
                              className="checklist-section-divider"
                            >
                              <span>実施済</span>
                              <span className="num-font">
                                {doneChecklistItems.length}
                              </span>
                            </div>
                          )}

                        {checklistStatusFilter !== 'todo' &&
                          doneChecklistItems.map((item) => {
                            const rawCat = categoryMap.get(item.categoryId);
                            return (
                              <ChecklistCard
                                key={item.id}
                                item={item}
                                category={
                                  rawCat && !rawCat.hidden
                                    ? rawCat
                                    : undefined
                                }
                                categories={data.categories}
                                palettes={data.palettes}
                                isSelected={selectedItemId === item.id}
                                compactActions={data.settings.compactCards}
                                onOpenActions={() =>
                                  setSelectedItemId(item.id)
                                }
                                onDismissActions={() =>
                                  setSelectedItemId(null)
                                }
                                onToggleComplete={() =>
                                  handleToggleChecklistComplete(item.id)
                                }
                                onTogglePin={() =>
                                  handleToggleChecklistPin(item.id)
                                }
                                onSendToSchedule={() =>
                                  handleMoveChecklistToScheduleInstant(item)
                                }
                                onUpdate={handleUpdateChecklistItem}
                                onDelete={() =>
                                  handleDeleteChecklistItem(item.id)
                                }
                                onAddCategory={handleAddCategory}
                                onUpdatePresetColor={handleUpdatePresetColor}
                                onResetPresets={handleResetPresets}
                                onOpenTagManager={() =>
                                  setCategorySheetOpen(true)
                                }
                              />
                            );
                          })}
                      </>
                    )}
                  </div>
                </LayoutGroup>
              </motion.div>
            )}

            {viewMode === 'goals' && (
              <motion.div
                key={`goals-${activeGoalDomain ? activeGoalDomain.id : 'list'}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {activeGoalDomain ? (
                  <GoalDomainDetailView
                    domain={activeGoalDomain}
                    palettes={data.palettes}
                    selectedSubCategory={selectedGoalSubCat}
                    compactActions={data.settings.compactCards}
                    onUpdateDomainMeta={handleUpdateGoalDomainMeta}
                    onAddSubCategory={handleAddGoalSubCategory}
                    onToggleMastered={handleToggleGoalMastered}
                    onUpdateItem={handleUpdateGoalReflection}
                    onDeleteItem={handleDeleteGoalReflection}
                    onDeleteSession={handleDeleteGoalSession}
                    onOpenLogSheet={() => setLogGoalSessionSheetOpen(true)}
                    onUpdatePresetColor={handleUpdatePresetColor}
                    onResetPresets={handleResetPresets}
                  />
                ) : (
                  <GoalDomainListView
                    domains={data.goalDomains}
                    palettes={data.palettes}
                    onSelectDomain={(id) => {
                      setSelectedGoalDomainId(id);
                      setSelectedGoalSubCat('ALL');
                      emitRipple();
                    }}
                    onMoveDomain={handleMoveGoalDomain}
                    onDeleteDomain={handleDeleteGoalDomain}
                    onOpenAddDomain={() => setAddGoalDomainSheetOpen(true)}
                  />
                )}
              </motion.div>
            )}
          </main>

          {/* Bottom Thumb Zone Controls */}
          <div className="thumb-zone-dock">
            {toastBanner && (
              <motion.div
                key={toastBanner.id}
                initial={{ opacity: 0, y: 10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={SPRING}
                className="floating-toast-pill"
              >
                {toastBanner.kind === 'undo' ? (
                  <>
                    <span className="floating-toast-label">
                      {toastBanner.label}
                    </span>
                    <button
                      type="button"
                      className="floating-toast-action"
                      onClick={() => {
                        setData(toastBanner.snapshot);
                        setToastBanner(null);
                        pushRipplePercent(50, 80);
                      }}
                    >
                      <RotateCcw size={13} />
                      <span>戻す</span>
                    </button>
                  </>
                ) : (
                  <>
                    <span className="floating-toast-label">
                      <Check size={13} />
                      <span>{toastBanner.domainName}</span>
                    </span>
                    <button
                      type="button"
                      className="floating-toast-action"
                      onClick={() => {
                        const { domainId, dateKey } = toastBanner;
                        setToastBanner(null);
                        setSelectedGoalDomainId(domainId);
                        setSelectedGoalSubCat('ALL');
                        setViewMode('goals');
                        setPrefilledGoalLogDate(dateKey);
                        setLogGoalSessionSheetOpen(true);
                        pushRipplePercent(50, 80);
                      }}
                    >
                      <span>振り返りを記録</span>
                      <ArrowUpRight size={13} />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="floating-toast-dismiss"
                  aria-label="閉じる"
                  onClick={() => setToastBanner(null)}
                >
                  <X size={13} />
                </button>
              </motion.div>
            )}

            {/* Filter Pills Strip + Always-Visible Pinned Tag Edit Button */}
            {viewMode !== 'goals' ? (
              <div className="category-strip-row">
                <div className="category-strip">
                  {viewMode === 'checklist' ? (
                    <>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.93 }}
                        className={`cat-filter-pill ${checklistStatusFilter === 'all' ? 'is-active-pill' : ''}`}
                        onClick={() => setChecklistStatusFilter('all')}
                      >
                        すべて
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.93 }}
                        className={`cat-filter-pill ${checklistStatusFilter === 'todo' ? 'is-active-pill' : ''}`}
                        onClick={() => setChecklistStatusFilter('todo')}
                      >
                        <span>未実施</span>
                        <span className="num-font" style={{ opacity: 0.85 }}>
                          {totalTodoCount}
                        </span>
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.93 }}
                        className={`cat-filter-pill ${checklistStatusFilter === 'done' ? 'is-active-pill' : ''}`}
                        onClick={() => setChecklistStatusFilter('done')}
                      >
                        <span>実施済</span>
                        <span className="num-font" style={{ opacity: 0.75 }}>
                          {totalDoneCount}
                        </span>
                      </motion.button>
                      <span className="strip-divider" />
                    </>
                  ) : (
                    <>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.93 }}
                        className={`cat-filter-pill ${categoryFilterId === 'all' ? 'is-active-pill' : ''}`}
                        onClick={() => setCategoryFilterId('all')}
                      >
                        すべて
                      </motion.button>
                      {isGCalActive && activePattern === null && (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.93 }}
                          className={`cat-filter-pill ${categoryFilterId === '__gcal__' ? 'is-active-pill' : ''}`}
                          onClick={() =>
                            setCategoryFilterId((prev) =>
                              prev === '__gcal__' ? 'all' : '__gcal__'
                            )
                          }
                        >
                          <Calendar size={12} />
                          <span>Google</span>
                        </motion.button>
                      )}
                    </>
                  )}

                  {visibleCategories.map((cat) => {
                    const color = resolveCategoryColor(cat, data.palettes);
                    const active = categoryFilterId === cat.id;
                    return (
                      <motion.button
                        key={cat.id}
                        layout
                        transition={SPRING}
                        type="button"
                        whileTap={{ scale: 0.93 }}
                        className={`cat-filter-pill ${active ? 'is-active-pill' : ''}`}
                        onClick={() =>
                          setCategoryFilterId((prev) =>
                            prev === cat.id ? 'all' : cat.id
                          )
                        }
                        style={
                          active
                            ? {
                                borderColor: `${color}99`,
                                boxShadow: `0 4px 14px ${color}24`,
                              }
                            : undefined
                        }
                      >
                        <span
                          className="cat-dot"
                          style={{
                            background: color,
                            boxShadow: `0 0 6px ${color}80`,
                          }}
                        />
                        <span>{cat.name}</span>
                      </motion.button>
                    );
                  })}
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  className="pinned-tag-edit-btn"
                  onClick={() => setCategorySheetOpen(true)}
                  aria-label="タグ編集"
                  title="タグ編集"
                >
                  <Tag size={14} />
                </motion.button>
              </div>
            ) : (
              activeGoalDomain && (
                <div className="category-strip-row">
                  <div className="category-strip">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.93 }}
                      className={`cat-filter-pill ${selectedGoalSubCat === 'ALL' ? 'is-active-pill' : ''}`}
                      onClick={() => setSelectedGoalSubCat('ALL')}
                    >
                      すべて
                    </motion.button>

                    {activeGoalDomain.categories.map((sub) => {
                      const active = selectedGoalSubCat === sub;
                      const domColor = resolveCategoryColor(
                        activeGoalDomain,
                        data.palettes
                      );
                      return (
                        <motion.button
                          key={sub}
                          layout
                          transition={SPRING}
                          type="button"
                          whileTap={{ scale: 0.93 }}
                          className={`cat-filter-pill ${active ? 'is-active-pill' : ''}`}
                          onClick={() =>
                            setSelectedGoalSubCat((prev) =>
                              prev === sub ? 'ALL' : sub
                            )
                          }
                        >
                          <span
                            className="cat-dot"
                            style={{ background: domColor }}
                          />
                          <span>{sub}</span>
                        </motion.button>
                      );
                    })}
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    className="pinned-tag-edit-btn"
                    onClick={() => setGoalSubCatSheetOpen(true)}
                    aria-label="カテゴリー編集"
                    title="カテゴリー編集"
                  >
                    <Tag size={14} />
                  </motion.button>
                </div>
              )
            )}

            {/* Main One-Handed Floating Glass Action Bar */}
            <div className="dock-bar">
              {viewMode === 'schedule' ? (
                <>
                  {activePattern ? (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      className="dock-secondary-btn"
                      onClick={() => setActivePatternId(null)}
                    >
                      <ArrowLeft size={16} />
                      戻る
                    </motion.button>
                  ) : (
                    <div className="date-stepper-capsule">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        className="icon-round-btn"
                        onClick={(e) => handleStepDate(-1, e)}
                        aria-label="前日"
                      >
                        <ChevronLeft size={18} />
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        className="date-center-btn"
                        onClick={() => setDateSheetOpen(true)}
                      >
                        <span className="num-font">{dispDate.monthDay}</span>
                        <span style={{ fontSize: '0.78rem', opacity: 0.72 }}>
                          {dispDate.weekday}
                        </span>
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        className="icon-round-btn"
                        onClick={(e) => handleStepDate(1, e)}
                        aria-label="翌日"
                      >
                        <ChevronRight size={18} />
                      </motion.button>
                    </div>
                  )}

                  {!activePattern && selectedDate !== todayKey && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      className="dock-today-btn"
                      onClick={(e) => {
                        setDateDirection(todayKey >= selectedDate ? 1 : -1);
                        autoScrolledKeyRef.current = '';
                        setSelectedDate(todayKey);
                        emitRipple(e.clientX, e.clientY);
                      }}
                    >
                      今日
                    </motion.button>
                  )}

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    className={`dock-icon-btn ${activePattern ? 'is-active-dock-btn' : ''}`}
                    onClick={() => setPatternSheetOpen(true)}
                    aria-label="パターン"
                    title="パターン"
                  >
                    <Layers size={16} />
                  </motion.button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    className="dock-primary-add-btn"
                    onClick={(e) => {
                      emitRipple(e.clientX, e.clientY);
                      setPrefilledSlot(null);
                      setAddSheetOpen(true);
                    }}
                  >
                    <Plus size={18} strokeWidth={2.7} />
                    追加
                  </motion.button>
                </>
              ) : viewMode === 'checklist' ? (
                <>
                  {completedPinnedCount > 0 && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      className="dock-icon-btn is-active-dock-btn"
                      onClick={handleResetRoutineChecklist}
                      aria-label="ルーティンを未実施に戻す"
                      title="ルーティンを未実施に戻す"
                    >
                      <RotateCcw size={16} />
                    </motion.button>
                  )}

                  {unpinnedDoneCount > 0 && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      className="dock-icon-btn subtle-danger"
                      onClick={handleClearCompletedChecklist}
                      aria-label="実施済を削除"
                      title="実施済を削除"
                    >
                      <Trash2 size={16} />
                    </motion.button>
                  )}

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    className="dock-primary-add-btn"
                    onClick={(e) => {
                      emitRipple(e.clientX, e.clientY);
                      setAddChecklistSheetOpen(true);
                    }}
                  >
                    <Plus size={18} strokeWidth={2.7} />
                    追加
                  </motion.button>
                </>
              ) : activeGoalDomain ? (
                <>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    className="dock-secondary-btn"
                    onClick={() => {
                      setSelectedGoalDomainId(null);
                      setSelectedGoalSubCat('ALL');
                    }}
                  >
                    <ArrowLeft size={16} />
                    戻る
                  </motion.button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    className="dock-primary-add-btn"
                    onClick={(e) => {
                      emitRipple(e.clientX, e.clientY);
                      setPrefilledGoalLogDate(undefined);
                      setLogGoalSessionSheetOpen(true);
                    }}
                  >
                    <Plus size={18} strokeWidth={2.7} />
                    記録する
                  </motion.button>
                </>
              ) : (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  className="dock-primary-add-btn"
                  onClick={(e) => {
                    emitRipple(e.clientX, e.clientY);
                    setAddGoalDomainSheetOpen(true);
                  }}
                >
                  <Plus size={18} strokeWidth={2.7} />
                  追加
                </motion.button>
              )}
            </div>

            {/* Thumb-Zone 3-Mode Switcher + Heatmap/Backup/Settings Button */}
            <div className="mode-switcher-bar with-util">
              <button
                type="button"
                className={`mode-tab-btn ${viewMode === 'schedule' ? 'active' : ''}`}
                onClick={(e) => {
                  if (viewMode !== 'schedule') {
                    setDateDirection(-1);
                    setViewMode('schedule');
                    setSelectedItemId(null);
                    emitRipple(e.clientX, e.clientY);
                  }
                }}
              >
                {viewMode === 'schedule' && (
                  <motion.span
                    layoutId="active-mode-pill"
                    className="mode-tab-indicator"
                    transition={SPRING}
                  />
                )}
                <CalendarClock size={14} />
                <span>予定</span>
              </button>

              <button
                type="button"
                className={`mode-tab-btn ${viewMode === 'checklist' ? 'active' : ''}`}
                onClick={(e) => {
                  if (viewMode !== 'checklist') {
                    setViewMode('checklist');
                    setSelectedItemId(null);
                    emitRipple(e.clientX, e.clientY);
                  }
                }}
              >
                {viewMode === 'checklist' && (
                  <motion.span
                    layoutId="active-mode-pill"
                    className="mode-tab-indicator"
                    transition={SPRING}
                  />
                )}
                <ListChecks size={14} />
                <span>チェック</span>
                {totalTodoCount > 0 && (
                  <motion.span
                    key={totalTodoCount}
                    initial={{ scale: 0.65 }}
                    animate={{ scale: 1 }}
                    transition={SPRING}
                    className="mode-badge num-font"
                  >
                    {totalTodoCount}
                  </motion.span>
                )}
              </button>

              <button
                type="button"
                className={`mode-tab-btn ${viewMode === 'goals' ? 'active' : ''}`}
                onClick={(e) => {
                  if (viewMode !== 'goals') {
                    setViewMode('goals');
                    setSelectedItemId(null);
                    emitRipple(e.clientX, e.clientY);
                  } else if (selectedGoalDomainId !== null) {
                    setSelectedGoalDomainId(null);
                    setSelectedGoalSubCat('ALL');
                    emitRipple(e.clientX, e.clientY);
                  }
                }}
              >
                {viewMode === 'goals' && (
                  <motion.span
                    layoutId="active-mode-pill"
                    className="mode-tab-indicator"
                    transition={SPRING}
                  />
                )}
                <Target size={14} />
                <span>目標</span>
                {totalActiveGoalReflections > 0 && (
                  <motion.span
                    key={totalActiveGoalReflections}
                    initial={{ scale: 0.65 }}
                    animate={{ scale: 1 }}
                    transition={SPRING}
                    className="mode-badge num-font"
                  >
                    {totalActiveGoalReflections}
                  </motion.span>
                )}
              </button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                className="mode-util-btn"
                onClick={() => setInsightsSheetOpen(true)}
                aria-label="記録・バックアップ・設定"
              >
                <SlidersHorizontal size={15} />
              </motion.button>
            </div>
          </div>
        </div>

        {/* Bottom Sheets */}
        <AddScheduleSheet
          open={addSheetOpen}
          initialStartTime={defaultStart}
          initialEndTime={defaultEnd}
          defaultCategoryId={defaultCategoryId}
          categories={data.categories}
          palettes={data.palettes}
          goalDomains={data.goalDomains}
          onClose={() => {
            setAddSheetOpen(false);
            setPrefilledSlot(null);
          }}
          onSave={handleAddSchedule}
          onAddCategory={handleAddCategory}
          onUpdatePresetColor={handleUpdatePresetColor}
          onResetPresets={handleResetPresets}
          onOpenTagManager={() => setCategorySheetOpen(true)}
        />

        <AddChecklistSheet
          open={addChecklistSheetOpen}
          defaultCategoryId={defaultCategoryId}
          categories={data.categories}
          palettes={data.palettes}
          onClose={() => setAddChecklistSheetOpen(false)}
          onSave={handleAddChecklist}
          onAddCategory={handleAddCategory}
          onUpdatePresetColor={handleUpdatePresetColor}
          onResetPresets={handleResetPresets}
          onOpenTagManager={() => setCategorySheetOpen(true)}
        />

        <PatternSheet
          open={patternSheetOpen}
          patterns={data.patterns}
          activePatternId={activePatternId}
          autoApplyWeekdayPatterns={data.settings.autoApplyWeekdayPatterns}
          onToggleAutoApplyWeekdays={() =>
            handleUpdateSettings({
              autoApplyWeekdayPatterns:
                !data.settings.autoApplyWeekdayPatterns,
            })
          }
          onTogglePatternWeekday={handleTogglePatternWeekday}
          onClose={() => setPatternSheetOpen(false)}
          onApplyPatternToDate={handleApplyPatternToDate}
          onEditPattern={(id) => setActivePatternId(id)}
          onDeletePattern={handleDeletePattern}
          onCreateEmptyPattern={handleCreateEmptyPattern}
          onSaveCurrentAsPattern={handleSaveCurrentAsPattern}
        />

        <CategorySheet
          open={categorySheetOpen}
          categories={data.categories}
          palettes={data.palettes}
          onClose={() => setCategorySheetOpen(false)}
          onAddCategory={handleAddCategory}
          onUpdateCategory={handleUpdateCategory}
          onReorderCategories={handleReorderCategories}
          onDeleteCategory={handleDeleteCategory}
          onUpdatePresetColor={handleUpdatePresetColor}
          onResetPresets={handleResetPresets}
        />

        <DateSheet
          open={dateSheetOpen}
          selectedDate={selectedDate}
          todayKey={todayKey}
          onClose={() => setDateSheetOpen(false)}
          onSelectDate={(dKey) => {
            setDateDirection(dKey >= selectedDate ? 1 : -1);
            setSelectedDate(dKey);
          }}
        />

        {/* Goal Management Bottom Sheets */}
        <AddGoalDomainSheet
          open={addGoalDomainSheetOpen}
          palettes={data.palettes}
          onClose={() => setAddGoalDomainSheetOpen(false)}
          onAdd={handleAddGoalDomain}
          onUpdatePresetColor={handleUpdatePresetColor}
          onResetPresets={handleResetPresets}
        />

        {activeGoalDomain && (
          <>
            <LogGoalSessionSheet
              open={logGoalSessionSheetOpen}
              subCategories={activeGoalDomain.categories}
              initialSubCategory={
                selectedGoalSubCat === 'ALL' ? '' : selectedGoalSubCat
              }
              defaultDate={prefilledGoalLogDate}
              onAddSubCategory={handleAddGoalSubCategory}
              onOpenSubCategoryManager={() => setGoalSubCatSheetOpen(true)}
              onClose={() => {
                setLogGoalSessionSheetOpen(false);
                setPrefilledGoalLogDate(undefined);
              }}
              onSaveSession={handleSaveGoalSession}
            />

            <GoalSubCategorySheet
              open={goalSubCatSheetOpen}
              subCategories={activeGoalDomain.categories}
              onClose={() => setGoalSubCatSheetOpen(false)}
              onAddSubCategory={handleAddGoalSubCategory}
              onRenameSubCategory={handleRenameGoalSubCategory}
              onReorderSubCategories={handleReorderGoalSubCategories}
              onDeleteSubCategory={handleDeleteGoalSubCategory}
            />
          </>
        )}

        {/* New Tier 1-3 Feature Sheets */}
        <ScheduleFromChecklistSheet
          item={checklistToScheduleItem}
          targetDate={selectedDate}
          initialStartTime={defaultStart}
          initialEndTime={defaultEnd}
          goalDomains={data.goalDomains}
          palettes={data.palettes}
          onClose={() => setChecklistToScheduleItem(null)}
          onConfirm={handleConfirmChecklistToSchedule}
        />

        <GoalQuickBriefingSheet
          domain={briefingDomain}
          palettes={data.palettes}
          onClose={() => setBriefingDomainId(null)}
          onToggleMastered={handleToggleAnyDomainMastered}
          onJumpToGoalDomain={(domId) => {
            setSelectedGoalDomainId(domId);
            setSelectedGoalSubCat('ALL');
            setViewMode('goals');
            emitRipple();
          }}
        />

        <FocusTimerSheet
          item={focusTimerItem}
          linkedDomain={
            focusTimerItem?.linkedGoalDomainId
              ? goalDomainMap.get(focusTimerItem.linkedGoalDomainId)
              : undefined
          }
          onClose={() => setFocusTimerItemId(null)}
          onCompleteSchedule={(id) => handleToggleComplete(id, true)}
        />

        <InsightsAndDataSheet
          open={insightsSheetOpen}
          data={data}
          todayKey={todayKey}
          gcalCache={gcalCache}
          gcalSyncStatus={gcalSyncStatus}
          gcalErrorText={gcalErrorText}
          onClose={() => setInsightsSheetOpen(false)}
          onSelectDateFromHeatmap={(dKey) => {
            setActivePatternId(null);
            setDateDirection(dKey >= selectedDate ? 1 : -1);
            setSelectedDate(dKey);
            setViewMode('schedule');
          }}
          onUpdateSettings={handleUpdateSettings}
          onConnectGoogleCalendar={handleConnectGoogleCalendar}
          onRefreshGoogleCalendar={() => {
            if (data.settings.googleCalendarUrl) {
              void runGoogleCalendarSync(
                data.settings.googleCalendarUrl,
                data.settings.googleCalendarKey,
                selectedDate
              );
            }
          }}
          onDisconnectGoogleCalendar={handleDisconnectGoogleCalendar}
          onImportData={(restored) => {
            setData(restored);
            emitRipple();
          }}
        />
      </div>
    </div>
  );
};

export default App;
