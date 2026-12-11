import React, { useEffect, useMemo, useState } from 'react';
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
  ColorPalette,
  DEFAULT_PALETTE,
  ScheduleItem,
  getPaletteById,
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
import { FluidBackground } from './components/FluidBackground';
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

const SPRING = { type: 'spring' as const, stiffness: 320, damping: 28 };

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

  // When non-null, user is directly viewing/editing a My Pattern template
  const [activePatternId, setActivePatternId] = useState<string | null>(null);
  const [categoryFilterId, setCategoryFilterId] = useState<string>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [previewPalette, setPreviewPalette] = useState<ColorPalette | null>(null);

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

  // Clear temporary palette preview when all sheets close
  useEffect(() => {
    if (!addSheetOpen && !addChecklistSheetOpen && !categorySheetOpen) {
      setPreviewPalette(null);
    }
  }, [addSheetOpen, addChecklistSheetOpen, categorySheetOpen]);

  const activePattern = useMemo(
    () => data.patterns.find((p) => p.id === activePatternId) ?? null,
    [data.patterns, activePatternId]
  );

  // If active pattern got deleted, return to date mode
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

  // Reset active filter if the selected category was hidden or removed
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

  // Ongoing schedule item detection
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

  // Dynamic Bioluminescent Space Aura Palette
  const activePalette: ColorPalette = useMemo(() => {
    if (previewPalette) return previewPalette;

    if (selectedItemId) {
      if (viewMode === 'checklist') {
        const foundChk = allChecklist.find((i) => i.id === selectedItemId);
        if (foundChk) {
          const cat = categoryMap.get(foundChk.categoryId);
          if (cat) return getPaletteById(cat.paletteId);
        }
      } else {
        const found = currentItems.find((i) => i.id === selectedItemId);
        if (found) {
          const cat = categoryMap.get(found.categoryId);
          if (cat) return getPaletteById(cat.paletteId);
        }
      }
    }

    if (categoryFilterId !== 'all') {
      const cat = categoryMap.get(categoryFilterId);
      if (cat) return getPaletteById(cat.paletteId);
    }

    if (viewMode === 'checklist') {
      const firstTodoCat = allChecklist.find(
        (i) => !i.completed && categoryMap.has(i.categoryId)
      );
      if (firstTodoCat) {
        return getPaletteById(categoryMap.get(firstTodoCat.categoryId)?.paletteId);
      }
      return DEFAULT_PALETTE;
    }

    if (ongoingItem) {
      const cat = categoryMap.get(ongoingItem.categoryId);
      if (cat) return getPaletteById(cat.paletteId);
    }

    const firstWithCat = currentItems.find((i) => categoryMap.has(i.categoryId));
    if (firstWithCat) {
      return getPaletteById(categoryMap.get(firstWithCat.categoryId)?.paletteId);
    }

    return DEFAULT_PALETTE;
  }, [
    previewPalette,
    selectedItemId,
    viewMode,
    allChecklist,
    currentItems,
    categoryMap,
    categoryFilterId,
    ongoingItem,
  ]);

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
  };

  const handleToggleComplete = (id: string) => {
    updateCurrentItems((items) =>
      items.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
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
  };

  const handleToggleChecklistComplete = (id: string) => {
    setData((prev) => ({
      ...prev,
      checklistItems: prev.checklistItems.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      ),
    }));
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
  };

  // Category CRUD, Reorder & Visibility
  const handleAddCategory = (name: string, paletteId: string): Category => {
    const created: Category = {
      id: `cat-${generateId()}`,
      name,
      paletteId,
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
      initial={{ opacity: 0, scaleX: 0.9 }}
      animate={{ opacity: 1, scaleX: 1 }}
      transition={SPRING}
      className="now-indicator-row"
    >
      <div
        className="now-orb"
        style={{
          background: `${activePalette.primary}28`,
          boxShadow: `0 0 14px ${activePalette.primary}88`,
        }}
      >
        <motion.div
          className="now-orb-core"
          animate={{ scale: [0.88, 1.22, 0.88] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            background: activePalette.primary,
            boxShadow: `0 0 10px ${activePalette.primary}`,
          }}
        />
      </div>
      <div
        className="now-line"
        style={{
          background: `linear-gradient(90deg, ${activePalette.primary}, ${activePalette.secondary}44)`,
          boxShadow: `0 0 8px ${activePalette.primary}77`,
        }}
      />
      <span
        className="now-time-tag num-font"
        style={{
          color: activePalette.primary,
          borderColor: `${activePalette.primary}66`,
        }}
      >
        {nowHHMM}
      </span>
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
      <div className="phone-frame">
        <FluidBackground
          palette={activePalette}
          pulseBoost={
            Boolean(ongoingItem) || addSheetOpen || addChecklistSheetOpen
          }
        />

        <div className="screen-content">
          {/* Top Read-Only Glance Header (Zero buttons at top) */}
          <header className="status-glance">
            <div className="glance-date-group">
              {viewMode === 'checklist' ? (
                <div className="glance-checklist-counts">
                  <span
                    className="glance-status-chip"
                    style={{
                      borderColor: `${activePalette.primary}55`,
                      color: activePalette.primary,
                    }}
                  >
                    <span>未実施</span>
                    <span className="num-font">{totalTodoCount}</span>
                  </span>
                  <span className="glance-status-chip">
                    <span style={{ opacity: 0.72 }}>実施済</span>
                    <span className="num-font" style={{ opacity: 0.85 }}>
                      {totalDoneCount}
                    </span>
                  </span>
                </div>
              ) : activePattern ? (
                <div className="glance-pattern-badge">{activePattern.name}</div>
              ) : (
                <>
                  <span className="glance-date-main num-font">
                    {showYear
                      ? `${dispDate.year}.${dispDate.monthDay}`
                      : dispDate.monthDay}
                  </span>
                  <span className="glance-weekday-pill">{dispDate.weekday}</span>
                </>
              )}
            </div>

            <div className="glance-right-meta">
              <div className="live-clock-chip num-font">
                <span
                  className="live-dot"
                  style={{
                    color: activePalette.primary,
                    background: activePalette.primary,
                  }}
                />
                <span>{nowHHMM}</span>
              </div>
            </div>
          </header>

          {/* Main Scrollable Content: Schedule Timeline OR Checklist */}
          <main
            className="timeline-scroll"
            onClick={() => setSelectedItemId(null)}
          >
            {viewMode === 'schedule' ? (
              <LayoutGroup id="schedule-group">
                <div className="timeline-list">
                  {visibleItems.length > 0 && <div className="timeline-spine" />}

                  {visibleItems.length === 0 ? (
                    <>
                      {nowIndicatorIndex === 0 && renderNowIndicator()}
                      <motion.div
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="empty-slot-placeholder"
                      >
                        <button
                          type="button"
                          className="empty-add-trigger"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAddSheetOpen(true);
                          }}
                          style={{
                            borderColor: `${activePalette.primary}55`,
                            color: activePalette.primary,
                          }}
                        >
                          <Plus size={18} />
                          追加
                        </button>
                      </motion.div>
                    </>
                  ) : (
                    <AnimatePresence initial={false}>
                      {visibleItems.map((item, idx) => {
                        const rawCat = categoryMap.get(item.categoryId);
                        const cat = rawCat && !rawCat.hidden ? rawCat : undefined;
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
                            {nowIndicatorIndex === idx && renderNowIndicator()}
                            <TimelineCard
                              item={item}
                              category={cat}
                              categories={data.categories}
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
                              onPreviewPalette={setPreviewPalette}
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
            ) : (
              <LayoutGroup id="checklist-group">
                <div className="timeline-list">
                  {showChecklistEmpty ? (
                    <motion.div
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="empty-slot-placeholder"
                    >
                      <button
                        type="button"
                        className="empty-add-trigger"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAddChecklistSheetOpen(true);
                        }}
                        style={{
                          borderColor: `${activePalette.primary}55`,
                          color: activePalette.primary,
                        }}
                      >
                        <Plus size={18} />
                        追加
                      </button>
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
                              category={rawCat && !rawCat.hidden ? rawCat : undefined}
                              categories={data.categories}
                              isSelected={selectedItemId === item.id}
                              onSelect={() => setSelectedItemId(item.id)}
                              onToggleComplete={() =>
                                handleToggleChecklistComplete(item.id)
                              }
                              onUpdate={handleUpdateChecklistItem}
                              onDelete={() => handleDeleteChecklistItem(item.id)}
                              onAddCategory={handleAddCategory}
                              onPreviewPalette={setPreviewPalette}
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
                              category={rawCat && !rawCat.hidden ? rawCat : undefined}
                              categories={data.categories}
                              isSelected={selectedItemId === item.id}
                              onSelect={() => setSelectedItemId(item.id)}
                              onToggleComplete={() =>
                                handleToggleChecklistComplete(item.id)
                              }
                              onUpdate={handleUpdateChecklistItem}
                              onDelete={() => handleDeleteChecklistItem(item.id)}
                              onAddCategory={handleAddCategory}
                              onPreviewPalette={setPreviewPalette}
                            />
                          );
                        })}
                    </AnimatePresence>
                  )}
                </div>
              </LayoutGroup>
            )}
          </main>

          {/* Bottom Thumb Zone Controls */}
          <div className="thumb-zone-dock">
            {/* Filter Pills Strip (Status + Categories in Checklist mode; Categories in Schedule mode) */}
            <div className="category-strip">
              {viewMode === 'checklist' ? (
                <>
                  <button
                    type="button"
                    className="cat-filter-pill"
                    onClick={() => setChecklistStatusFilter('all')}
                    style={
                      checklistStatusFilter === 'all'
                        ? {
                            borderColor: 'rgba(255, 255, 255, 0.48)',
                            background: 'rgba(255, 255, 255, 0.16)',
                          }
                        : undefined
                    }
                  >
                    すべて
                  </button>
                  <button
                    type="button"
                    className="cat-filter-pill"
                    onClick={() => setChecklistStatusFilter('todo')}
                    style={
                      checklistStatusFilter === 'todo'
                        ? {
                            borderColor: activePalette.primary,
                            background: `${activePalette.primary}26`,
                            color: activePalette.primary,
                          }
                        : undefined
                    }
                  >
                    <span>未実施</span>
                    <span className="num-font" style={{ opacity: 0.85 }}>
                      {totalTodoCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="cat-filter-pill"
                    onClick={() => setChecklistStatusFilter('done')}
                    style={
                      checklistStatusFilter === 'done'
                        ? {
                            borderColor: 'rgba(255, 255, 255, 0.48)',
                            background: 'rgba(255, 255, 255, 0.16)',
                          }
                        : undefined
                    }
                  >
                    <span>実施済</span>
                    <span className="num-font" style={{ opacity: 0.75 }}>
                      {totalDoneCount}
                    </span>
                  </button>
                  <span className="strip-divider" />
                </>
              ) : (
                <button
                  type="button"
                  className="cat-filter-pill"
                  onClick={() => setCategoryFilterId('all')}
                  style={
                    categoryFilterId === 'all'
                      ? {
                          borderColor: 'rgba(255, 255, 255, 0.48)',
                          background: 'rgba(255, 255, 255, 0.16)',
                        }
                      : undefined
                  }
                >
                  すべて
                </button>
              )}

              {visibleCategories.map((cat) => {
                const pal = getPaletteById(cat.paletteId);
                const active = categoryFilterId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className="cat-filter-pill"
                    onClick={() =>
                      setCategoryFilterId((prev) =>
                        prev === cat.id ? 'all' : cat.id
                      )
                    }
                    style={
                      active
                        ? {
                            borderColor: pal.primary,
                            background: `linear-gradient(135deg, ${pal.primary}2e, ${pal.secondary}2e)`,
                            boxShadow: `0 0 16px ${pal.primary}36`,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="cat-dot"
                      style={{
                        background: `linear-gradient(135deg, ${pal.primary}, ${pal.secondary})`,
                        boxShadow: `0 0 8px ${pal.primary}`,
                      }}
                    />
                    <span>{cat.name}</span>
                  </button>
                );
              })}

              <button
                type="button"
                className="cat-filter-pill"
                onClick={() => setCategorySheetOpen(true)}
                aria-label="カテゴリー編集"
              >
                <Tag size={13} />
                <span>編集</span>
              </button>
            </div>

            {/* Main One-Handed Floating Glass Action Bar */}
            <div className="dock-bar">
              {viewMode === 'schedule' ? (
                <>
                  {activePattern ? (
                    <button
                      type="button"
                      className="dock-secondary-btn"
                      onClick={() => setActivePatternId(null)}
                    >
                      <ArrowLeft size={16} />
                      戻る
                    </button>
                  ) : (
                    <div className="date-stepper-capsule">
                      <button
                        type="button"
                        className="icon-round-btn"
                        onClick={() =>
                          setSelectedDate((d) => shiftDateKey(d, -1))
                        }
                        aria-label="前日"
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        type="button"
                        className="date-center-btn"
                        onClick={() => setDateSheetOpen(true)}
                      >
                        <span className="num-font">{dispDate.monthDay}</span>
                        <span style={{ fontSize: '0.78rem', opacity: 0.78 }}>
                          {dispDate.weekday}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="icon-round-btn"
                        onClick={() =>
                          setSelectedDate((d) => shiftDateKey(d, 1))
                        }
                        aria-label="翌日"
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    className="dock-secondary-btn"
                    onClick={() => setPatternSheetOpen(true)}
                    style={
                      activePattern
                        ? {
                            borderColor: `${activePalette.primary}66`,
                            color: activePalette.primary,
                          }
                        : undefined
                    }
                  >
                    <Layers size={15} />
                    パターン
                  </button>

                  <button
                    type="button"
                    className="dock-primary-add-btn"
                    onClick={() => setAddSheetOpen(true)}
                    style={{
                      background: `linear-gradient(135deg, ${activePalette.primary}, ${activePalette.secondary})`,
                      boxShadow: `0 8px 24px ${activePalette.primary}40`,
                    }}
                  >
                    <Plus size={18} strokeWidth={2.7} />
                    追加
                  </button>
                </>
              ) : (
                <>
                  {totalDoneCount > 0 && (
                    <button
                      type="button"
                      className="dock-secondary-btn"
                      onClick={handleClearCompletedChecklist}
                      style={{
                        color: '#fda4af',
                        borderColor: 'rgba(251, 113, 133, 0.25)',
                        background: 'rgba(244, 63, 94, 0.1)',
                      }}
                    >
                      <Trash2 size={14} />
                      実施済を削除
                    </button>
                  )}

                  <button
                    type="button"
                    className="dock-primary-add-btn"
                    onClick={() => setAddChecklistSheetOpen(true)}
                    style={{
                      background: `linear-gradient(135deg, ${activePalette.primary}, ${activePalette.secondary})`,
                      boxShadow: `0 8px 24px ${activePalette.primary}40`,
                    }}
                  >
                    <Plus size={18} strokeWidth={2.7} />
                    追加
                  </button>
                </>
              )}
            </div>

            {/* Thumb-Zone Mode Switcher (Schedule <-> Checklist) */}
            <div className="mode-switcher-bar">
              <button
                type="button"
                className={`mode-tab-btn ${viewMode === 'schedule' ? 'active' : ''}`}
                onClick={() => {
                  setViewMode('schedule');
                  setSelectedItemId(null);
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
                onClick={() => {
                  setViewMode('checklist');
                  setSelectedItemId(null);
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
                  <span
                    className="mode-badge num-font"
                    style={{
                      background: `linear-gradient(135deg, ${activePalette.primary}, ${activePalette.secondary})`,
                    }}
                  >
                    {totalTodoCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Sheets (All thumb-operated inside phone frame) */}
        <AddScheduleSheet
          open={addSheetOpen}
          initialStartTime={defaultStart}
          initialEndTime={defaultEnd}
          defaultCategoryId={defaultCategoryId}
          categories={data.categories}
          accentPalette={activePalette}
          onClose={() => setAddSheetOpen(false)}
          onSave={handleAddSchedule}
          onAddCategory={handleAddCategory}
          onPreviewPalette={setPreviewPalette}
        />

        <AddChecklistSheet
          open={addChecklistSheetOpen}
          defaultCategoryId={defaultCategoryId}
          categories={data.categories}
          accentPalette={activePalette}
          onClose={() => setAddChecklistSheetOpen(false)}
          onSave={handleAddChecklist}
          onAddCategory={handleAddCategory}
          onPreviewPalette={setPreviewPalette}
        />

        <PatternSheet
          open={patternSheetOpen}
          patterns={data.patterns}
          activePatternId={activePatternId}
          accentPalette={activePalette}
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
          accentPalette={activePalette}
          onClose={() => setCategorySheetOpen(false)}
          onAddCategory={handleAddCategory}
          onUpdateCategory={handleUpdateCategory}
          onReorderCategories={handleReorderCategories}
          onDeleteCategory={handleDeleteCategory}
          onPreviewPalette={setPreviewPalette}
        />

        <DateSheet
          open={dateSheetOpen}
          selectedDate={selectedDate}
          todayKey={todayKey}
          accentPalette={activePalette}
          onClose={() => setDateSheetOpen(false)}
          onSelectDate={(dKey) => setSelectedDate(dKey)}
        />
      </div>
    </div>
  );
};

export default App;
