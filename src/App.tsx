import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Layers,
  Plus,
  Tag,
} from 'lucide-react';
import {
  AppData,
  Category,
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
import { ScheduleDraft } from './components/ScheduleEditorFields';
import {
  AddScheduleSheet,
  CategorySheet,
  DateSheet,
  PatternSheet,
} from './components/BottomSheets';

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

export const App: React.FC = () => {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [now, setNow] = useState<Date>(() => new Date());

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
    if (!addSheetOpen && !categorySheetOpen) {
      setPreviewPalette(null);
    }
  }, [addSheetOpen, categorySheetOpen]);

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

  // Raw items for current view (either selected date or active pattern)
  const currentItems = useMemo(() => {
    const list = activePattern
      ? activePattern.items
      : data.schedulesByDate[selectedDate] ?? [];
    return sortScheduleItems(list);
  }, [activePattern, data.schedulesByDate, selectedDate]);

  // Filtered items by category pill
  const visibleItems = useMemo(() => {
    if (categoryFilterId === 'all') return currentItems;
    return currentItems.filter((item) => item.categoryId === categoryFilterId);
  }, [currentItems, categoryFilterId]);

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowHHMM = formatHHMM(now);
  const showLiveTimeline = activePattern === null && selectedDate === todayKey;

  // Ongoing item detection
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
      const found = currentItems.find((i) => i.id === selectedItemId);
      if (found) {
        const cat = categoryMap.get(found.categoryId);
        if (cat) return getPaletteById(cat.paletteId);
      }
    }

    if (categoryFilterId !== 'all') {
      const cat = categoryMap.get(categoryFilterId);
      if (cat) return getPaletteById(cat.paletteId);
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
      // Place indicator right before an ongoing item or the first future item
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

  // Category CRUD
  const handleAddCategory = (name: string, paletteId: string): Category => {
    const created: Category = {
      id: `cat-${generateId()}`,
      name,
      paletteId,
    };
    setData((prev) => ({
      ...prev,
      categories: [...prev.categories, created],
    }));
    return created;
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

  // Smart default start/end times for Add Sheet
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
      : data.categories[0]?.id ?? '';

  const dispDate = formatDisplayDate(selectedDate);
  const showYear = dispDate.year !== String(now.getFullYear());

  const renderNowIndicator = () => (
    <motion.div
      key="now-indicator"
      layout
      initial={{ opacity: 0, scaleX: 0.9 }}
      animate={{ opacity: 1, scaleX: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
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

  return (
    <div className="app-stage">
      <div className="phone-frame">
        <FluidBackground
          palette={activePalette}
          pulseBoost={Boolean(ongoingItem) || addSheetOpen}
        />

        <div className="screen-content">
          {/* Top Read-Only Glance Header (Zero buttons at top) */}
          <header className="status-glance">
            <div className="glance-date-group">
              {activePattern ? (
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

          {/* Fluid Timeline */}
          <main
            className="timeline-scroll"
            onClick={() => setSelectedItemId(null)}
          >
            <LayoutGroup>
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
                      const cat = categoryMap.get(item.categoryId);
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
                            onToggleComplete={() => handleToggleComplete(item.id)}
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
          </main>

          {/* Bottom Thumb Zone Controls */}
          <div className="thumb-zone-dock">
            {/* Category Filter Pills Strip */}
            <div className="category-strip">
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

              {data.categories.map((cat) => {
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
                <Plus size={13} />
              </button>
            </div>

            {/* Main One-Handed Floating Glass Action Bar */}
            <div className="dock-bar">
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
