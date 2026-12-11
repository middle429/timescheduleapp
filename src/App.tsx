import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
  ArrowLeft,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Layers,
  ListChecks,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  AppData,
  Category,
  ChecklistItem,
  DEFAULT_PALETTES,
  ScheduleItem,
  resolveCategoryColor,
} from './types';
import {
  formatDateKey,
  formatDisplayDate,
  generateId,
  loadAppData,
  saveAppData,
  shiftDateKey,
  sortScheduleItems,
  timeToMinutes,
} from './storage';
import { AmbientRipple, FluidBackground } from './components/FluidBackground';
import { TimelineCard } from './components/TimelineCard';
import { ChecklistCard } from './components/ChecklistCard';
import { ScheduleDraft } from './components/ScheduleEditorFields';
import {
  AddChecklistSheet,
  AddScheduleSheet,
  CategorySheet,
  DateSheet,
  PatternSheet,
} from './components/BottomSheets';

type ViewMode = 'schedule' | 'checklist';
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

  // Ambient touch/action ripples on background canvas
  const phoneRef = useRef<HTMLDivElement | null>(null);
  const [ripples, setRipples] = useState<AmbientRipple[]>([]);

  const emitRipple = useCallback((clientX?: number, clientY?: number) => {
    let x = 50;
    let y = 45;
    if (
      typeof clientX === 'number' &&
      typeof clientY === 'number' &&
      phoneRef.current
    ) {
      const rect = phoneRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        x = Math.min(95, Math.max(5, ((clientX - rect.left) / rect.width) * 100));
        y = Math.min(95, Math.max(5, ((clientY - rect.top) / rect.height) * 100));
      }
    }
    const id = Date.now() + Math.random();
    setRipples((prev) => [...prev.slice(-3), { id, x, y }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 1250);
  }, []);

  // When non-null, user is directly viewing/editing a My Pattern template
  const [activePatternId, setActivePatternId] = useState<string | null>(null);
  const [categoryFilterId, setCategoryFilterId] = useState<string>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // Bottom sheets state
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [addChecklistSheetOpen, setAddChecklistSheetOpen] = useState(false);
  const [patternSheetOpen, setPatternSheetOpen] = useState(false);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [dateSheetOpen, setDateSheetOpen] = useState(false);

  // Persist to localStorage automatically
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // Live clock tick every 15s
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  const activePattern = useMemo(
    () => data.patterns.find((p) => p.id === activePatternId) ?? null,
    [data.patterns, activePatternId]
  );

  useEffect(() => {
    if (activePatternId && !activePattern) {
      setActivePatternId(null);
    }
  }, [activePatternId, activePattern]);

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

  useEffect(() => {
    if (categoryFilterId !== 'all') {
      const cat = categoryMap.get(categoryFilterId);
      if (!cat || cat.hidden) {
        setCategoryFilterId('all');
      }
    }
  }, [categoryFilterId, categoryMap]);

  // Raw items for current schedule view (either selected date or active pattern)
  const currentItems = useMemo(() => {
    const list = activePattern
      ? activePattern.items
      : data.schedulesByDate[selectedDate] ?? [];
    return sortScheduleItems(list);
  }, [activePattern, data.schedulesByDate, selectedDate]);

  // Filtered schedule items by category pill
  const visibleItems = useMemo(() => {
    if (categoryFilterId === 'all') return currentItems;
    return currentItems.filter((item) => item.categoryId === categoryFilterId);
  }, [currentItems, categoryFilterId]);

  // Checklist counts & filtered lists
  const allChecklist = data.checklistItems;
  const totalTodoCount = useMemo(
    () => allChecklist.filter((i) => !i.completed).length,
    [allChecklist]
  );
  const totalDoneCount = useMemo(
    () => allChecklist.filter((i) => i.completed).length,
    [allChecklist]
  );

  const categoryFilteredChecklist = useMemo(() => {
    if (categoryFilterId === 'all') return allChecklist;
    return allChecklist.filter((i) => i.categoryId === categoryFilterId);
  }, [allChecklist, categoryFilterId]);

  const todoChecklistItems = useMemo(
    () => categoryFilteredChecklist.filter((i) => !i.completed),
    [categoryFilteredChecklist]
  );

  const doneChecklistItems = useMemo(
    () => categoryFilteredChecklist.filter((i) => i.completed),
    [categoryFilteredChecklist]
  );

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowHHMM = formatHHMM(now);
  const showLiveTimeline =
    viewMode === 'schedule' && activePattern === null && selectedDate === todayKey;

  const ongoingItem = useMemo(() => {
    if (!showLiveTimeline) return null;
    return (
      currentItems.find((item) => {
        if (item.completed) return false;
        const s = timeToMinutes(item.startTime);
        const e = timeToMinutes(item.endTime);
        return e > s && nowMinutes >= s && nowMinutes < e;
      }) ?? null
    );
  }, [showLiveTimeline, currentItems, nowMinutes]);

  // Compute where to place the Current Time Indicator line in visibleItems
  const nowIndicatorIndex = useMemo(() => {
    if (!showLiveTimeline) return -2;
    if (visibleItems.length === 0) return 0;
    for (let i = 0; i < visibleItems.length; i++) {
      const item = visibleItems[i];
      const s = timeToMinutes(item.startTime);
      const e = timeToMinutes(item.endTime);
      if ((e > s && nowMinutes >= s && nowMinutes < e) || s > nowMinutes) {
        return i;
      }
    }
    return visibleItems.length;
  }, [showLiveTimeline, visibleItems, nowMinutes]);

  // Mutators for current schedule list (Date or Pattern)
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
    const newItem: ScheduleItem = {
      id: generateId(),
      startTime: draft.startTime || '09:00',
      endTime: draft.endTime || '10:00',
      title: draft.title,
      categoryId: draft.categoryId,
      memo: draft.memo,
      completed: false,
    };
    updateCurrentItems((items) => [...items, newItem]);
    setSelectedItemId(newItem.id);
    emitRipple(undefined, undefined);
  };

  const handleToggleComplete = (id: string) => {
    updateCurrentItems((items) =>
      items.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
    emitRipple(12, 42);
  };

  const handleUpdateItem = (updated: ScheduleItem) => {
    updateCurrentItems((items) =>
      items.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleDeleteItem = (id: string) => {
    updateCurrentItems((items) => items.filter((item) => item.id !== id));
    if (selectedItemId === id) setSelectedItemId(null);
  };

  // Checklist CRUD
  const handleAddChecklist = (draft: {
    title: string;
    categoryId: string;
    memo: string;
  }) => {
    const newItem: ChecklistItem = {
      id: `chk-${generateId()}`,
      title: draft.title,
      categoryId: draft.categoryId,
      memo: draft.memo,
      completed: false,
      createdAt: Date.now(),
    };
    setData((prev) => ({
      ...prev,
      checklistItems: [newItem, ...prev.checklistItems],
    }));
    setSelectedItemId(newItem.id);
    emitRipple(undefined, undefined);
  };

  const handleToggleChecklistComplete = (id: string) => {
    setData((prev) => ({
      ...prev,
      checklistItems: prev.checklistItems.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      ),
    }));
    emitRipple(12, 42);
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
    setData((prev) => ({
      ...prev,
      checklistItems: prev.checklistItems.filter((item) => item.id !== id),
    }));
    if (selectedItemId === id) setSelectedItemId(null);
  };

  const handleClearCompletedChecklist = () => {
    setData((prev) => ({
      ...prev,
      checklistItems: prev.checklistItems.filter((item) => !item.completed),
    }));
    setSelectedItemId(null);
    emitRipple(35, 86);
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

  // Pattern CRUD & Apply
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
    emitRipple(undefined, undefined);
  };

  const handleCreateEmptyPattern = (name: string) => {
    const newPat = {
      id: `pat-${generateId()}`,
      name,
      items: [],
    };
    setData((prev) => ({
      ...prev,
      patterns: [...prev.patterns, newPat],
    }));
  };

  const handleSaveCurrentAsPattern = (name: string) => {
    const cloned: ScheduleItem[] = currentItems.map((item) => ({
      ...item,
      id: generateId(),
      completed: false,
    }));
    const newPat = {
      id: `pat-${generateId()}`,
      name,
      items: sortScheduleItems(cloned),
    };
    setData((prev) => ({
      ...prev,
      patterns: [...prev.patterns, newPat],
    }));
  };

  const handleDeletePattern = (patternId: string) => {
    setData((prev) => ({
      ...prev,
      patterns: prev.patterns.filter((p) => p.id !== patternId),
    }));
    if (activePatternId === patternId) {
      setActivePatternId(null);
    }
  };

  const handleStepDate = (delta: -1 | 1, e: React.MouseEvent) => {
    setDateDirection(delta);
    setSelectedDate((d) => shiftDateKey(d, delta));
    emitRipple(e.clientX, e.clientY);
  };

  // Smart default start/end times for Add Schedule Sheet
  const { defaultStart, defaultEnd } = useMemo(() => {
    if (currentItems.length > 0) {
      const lastEnd = currentItems[currentItems.length - 1].endTime;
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
  }, [currentItems, now]);

  const defaultCategoryId =
    categoryFilterId !== 'all'
      ? categoryFilterId
      : visibleCategories[0]?.id ?? '';

  const dispDate = formatDisplayDate(selectedDate);
  const showYear = dispDate.year !== String(now.getFullYear());

  const renderNowIndicator = () => (
    <motion.div
      key="now-indicator"
      layout
      initial={{ opacity: 0, scaleX: 0.92 }}
      animate={{ opacity: 1, scaleX: 1 }}
      transition={SPRING}
      className="now-indicator-row"
    >
      <div className="now-orb">
        <motion.span
          className="now-orb-radar"
          animate={{ scale: [1, 2.2], opacity: [0.55, 0] }}
          transition={{ duration: 2.3, repeat: Infinity, ease: 'easeOut' }}
        />
        <span className="now-orb-core" />
      </div>
      <div className="now-line">
        <motion.span
          className="now-line-comet"
          animate={{ x: ['-100%', '380%'] }}
          transition={{
            duration: 3.4,
            repeat: Infinity,
            ease: 'easeInOut',
            repeatDelay: 1.2,
          }}
        />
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

  return (
    <div className="app-stage">
      <div className="phone-frame" ref={phoneRef}>
        <FluidBackground
          ripples={ripples}
          isActiveNow={Boolean(ongoingItem)}
        />

        <div className="screen-content">
          {/* Top Read-Only Glance Header (Zero buttons at top) */}
          <header className="status-glance">
            <div className="glance-date-group">
              <AnimatePresence mode="wait" initial={false}>
                {viewMode === 'checklist' ? (
                  <motion.div
                    key="glance-checklist"
                    className="glance-checklist-counts"
                    initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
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
                ) : activePattern ? (
                  <motion.div
                    key={`pat-${activePattern.id}`}
                    className="glance-pattern-badge"
                    initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                  >
                    {activePattern.name}
                  </motion.div>
                ) : (
                  <motion.div
                    key={selectedDate}
                    className="glance-date-animated"
                    initial={{
                      opacity: 0,
                      x: dateDirection * 18,
                      filter: 'blur(4px)',
                    }}
                    animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                    exit={{
                      opacity: 0,
                      x: dateDirection * -18,
                      filter: 'blur(4px)',
                    }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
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
              </AnimatePresence>
            </div>

            <div className="glance-right-meta">
              <div className="live-clock-chip num-font">
                <motion.span
                  className="live-dot"
                  animate={{ opacity: [0.4, 1, 0.4] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                />
                <span>{nowHHMM}</span>
              </div>
            </div>
          </header>

          {/* Main Scrollable Content with Directional Spring Transitions */}
          <main
            className="timeline-scroll"
            onClick={() => setSelectedItemId(null)}
          >
            <AnimatePresence mode="wait" initial={false}>
              {viewMode === 'schedule' ? (
                <motion.div
                  key={`sched-${activePattern ? activePattern.id : selectedDate}`}
                  initial={{
                    opacity: 0,
                    x: dateDirection * 22,
                    filter: 'blur(5px)',
                  }}
                  animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                  exit={{
                    opacity: 0,
                    x: dateDirection * -22,
                    filter: 'blur(5px)',
                  }}
                  transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                >
                  <LayoutGroup id="schedule-group">
                    <div className="timeline-list">
                      {visibleItems.length > 0 && (
                        <div className="timeline-spine" />
                      )}

                      {visibleItems.length === 0 ? (
                        <>
                          {nowIndicatorIndex === 0 && renderNowIndicator()}
                          <motion.div
                            layout
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={SPRING}
                            className="empty-slot-placeholder"
                          >
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.94 }}
                              className="empty-add-trigger"
                              onClick={(e) => {
                                e.stopPropagation();
                                emitRipple(e.clientX, e.clientY);
                                setAddSheetOpen(true);
                              }}
                            >
                              <Plus size={18} />
                              追加
                            </motion.button>
                          </motion.div>
                        </>
                      ) : (
                        <AnimatePresence initial={false}>
                          {visibleItems.map((item, idx) => {
                            const rawCat = categoryMap.get(item.categoryId);
                            const cat =
                              rawCat && !rawCat.hidden ? rawCat : undefined;
                            const sMin = timeToMinutes(item.startTime);
                            const eMin = timeToMinutes(item.endTime);
                            const isActiveNow =
                              showLiveTimeline &&
                              !item.completed &&
                              eMin > sMin &&
                              nowMinutes >= sMin &&
                              nowMinutes < eMin;
                            const progress =
                              isActiveNow && eMin > sMin
                                ? (nowMinutes - sMin) / (eMin - sMin)
                                : 0;

                            return (
                              <React.Fragment key={item.id}>
                                {nowIndicatorIndex === idx &&
                                  renderNowIndicator()}
                                <TimelineCard
                                  item={item}
                                  category={cat}
                                  categories={data.categories}
                                  palettes={data.palettes}
                                  isSelected={selectedItemId === item.id}
                                  isActiveNow={isActiveNow}
                                  activeProgress={progress}
                                  onSelect={() => setSelectedItemId(item.id)}
                                  onToggleComplete={() =>
                                    handleToggleComplete(item.id)
                                  }
                                  onUpdate={handleUpdateItem}
                                  onDelete={() => handleDeleteItem(item.id)}
                                  onAddCategory={handleAddCategory}
                                  onUpdatePresetColor={handleUpdatePresetColor}
                                  onResetPresets={handleResetPresets}
                                  onOpenTagManager={() =>
                                    setCategorySheetOpen(true)
                                  }
                                />
                              </React.Fragment>
                            );
                          })}
                          {nowIndicatorIndex === visibleItems.length &&
                            renderNowIndicator()}
                        </AnimatePresence>
                      )}
                    </div>
                  </LayoutGroup>
                </motion.div>
              ) : (
                <motion.div
                  key="checklist-view"
                  initial={{ opacity: 0, x: 24, filter: 'blur(5px)' }}
                  animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, x: 24, filter: 'blur(5px)' }}
                  transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                >
                  <LayoutGroup id="checklist-group">
                    <div className="timeline-list">
                      {showChecklistEmpty ? (
                        <motion.div
                          layout
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={SPRING}
                          className="empty-slot-placeholder"
                        >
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
                        </motion.div>
                      ) : (
                        <AnimatePresence initial={false}>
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
                                  onSelect={() => setSelectedItemId(item.id)}
                                  onToggleComplete={() =>
                                    handleToggleChecklistComplete(item.id)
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
                              <motion.div
                                key="done-section-divider"
                                layout
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="checklist-section-divider"
                              >
                                <span>実施済</span>
                                <span className="num-font">
                                  {doneChecklistItems.length}
                                </span>
                              </motion.div>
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
                                  onSelect={() => setSelectedItemId(item.id)}
                                  onToggleComplete={() =>
                                    handleToggleChecklistComplete(item.id)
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
                        </AnimatePresence>
                      )}
                    </div>
                  </LayoutGroup>
                </motion.div>
              )}
            </AnimatePresence>
          </main>

          {/* Bottom Thumb Zone Controls */}
          <div className="thumb-zone-dock">
            {/* Filter Pills Strip + Always-Visible Pinned Tag Edit Button */}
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
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    className={`cat-filter-pill ${categoryFilterId === 'all' ? 'is-active-pill' : ''}`}
                    onClick={() => setCategoryFilterId('all')}
                  >
                    すべて
                  </motion.button>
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
              >
                <Tag size={13} />
                <span>編集</span>
              </motion.button>
            </div>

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

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    className={`dock-secondary-btn ${activePattern ? 'is-active-dock-btn' : ''}`}
                    onClick={() => setPatternSheetOpen(true)}
                  >
                    <Layers size={15} />
                    パターン
                  </motion.button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    className="dock-primary-add-btn"
                    onClick={(e) => {
                      emitRipple(e.clientX, e.clientY);
                      setAddSheetOpen(true);
                    }}
                  >
                    <Plus size={18} strokeWidth={2.7} />
                    追加
                  </motion.button>
                </>
              ) : (
                <>
                  {totalDoneCount > 0 && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      className="dock-secondary-btn subtle-danger"
                      onClick={handleClearCompletedChecklist}
                    >
                      <Trash2 size={14} />
                      実施済を削除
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
              )}
            </div>

            {/* Thumb-Zone Mode Switcher (Schedule <-> Checklist) */}
            <div className="mode-switcher-bar">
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
                <CalendarClock size={15} />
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
                <ListChecks size={15} />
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
          onClose={() => setAddSheetOpen(false)}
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
      </div>
    </div>
  );
};

export default App;
