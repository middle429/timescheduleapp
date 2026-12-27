import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Pencil,
  Target,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import {
  Category,
  ColorPalette,
  GoalDomain,
  ScheduleItem,
  resolveCategoryColor,
} from '../types';
import { normalizeTimeRange } from '../storage';
import { useCardLongPress } from '../hooks/useCardLongPress';
import { ScheduleDraft, ScheduleEditorFields } from './ScheduleEditorFields';
import { CheckNodeButton, GlassSheenSweep } from './MotionEffects';

interface TimelineCardProps {
  item: ScheduleItem;
  category?: Category;
  categories: Category[];
  palettes: ColorPalette[];
  goalDomains: GoalDomain[];
  linkedGoalDomain?: GoalDomain;
  isSelected: boolean;
  isActiveNow: boolean;
  activeProgress: number;
  compactActions?: boolean;
  isPatternMode?: boolean;
  suggestedStartTime?: string;
  suggestedEndTime?: string;
  onOpenActions: () => void;
  onDismissActions: () => void;
  onToggleComplete: () => void;
  onShiftMinutes?: (mins: number) => void;
  onMoveToTomorrow?: () => void;
  onUpdate: (updated: ScheduleItem) => void;
  onDelete: () => void;
  onAddCategory: (
    name: string,
    paletteId: string,
    customColor?: string
  ) => Category;
  onUpdatePresetColor: (paletteId: string, hex: string) => void;
  onResetPresets: () => void;
  onOpenTagManager: () => void;
  onOpenGoalBriefing: (domainId: string) => void;
  onOpenFocusTimer: (item: ScheduleItem) => void;
}

const SPRING = { type: 'spring' as const, stiffness: 360, damping: 29 };

export const TimelineCard: React.FC<TimelineCardProps> = ({
  item,
  category,
  categories,
  palettes,
  goalDomains,
  linkedGoalDomain,
  isSelected,
  isActiveNow,
  activeProgress,
  compactActions = true,
  isPatternMode = false,
  suggestedStartTime = '09:00',
  suggestedEndTime = '10:00',
  onOpenActions,
  onDismissActions,
  onToggleComplete,
  onShiftMinutes,
  onMoveToTomorrow,
  onUpdate,
  onDelete,
  onAddCategory,
  onUpdatePresetColor,
  onResetPresets,
  onOpenTagManager,
  onOpenGoalBriefing,
  onOpenFocusTimer,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [focusTitleOnEdit, setFocusTitleOnEdit] = useState(false);
  const [sheenKey, setSheenKey] = useState(0);
  const prevCompleted = useRef(item.completed);

  const [draft, setDraft] = useState<ScheduleDraft>({
    startTime: item.startTime,
    endTime: item.endTime,
    title: item.title,
    categoryId: item.categoryId,
    memo: item.memo,
    linkedGoalDomainId: item.linkedGoalDomainId,
  });

  const isGCal = Boolean(item.isGoogleCalendar);
  const hasTime = Boolean(item.startTime && item.endTime);
  const gcalColor = item.googleCalendarColor || '#e2e8f0';
  const tagColor = isGCal ? gcalColor : resolveCategoryColor(category, palettes);
  const linkedGoalColor = linkedGoalDomain
    ? resolveCategoryColor(linkedGoalDomain, palettes)
    : '#e2e8f0';

  useEffect(() => {
    if (prevCompleted.current !== item.completed) {
      setSheenKey((k) => k + 1);
      prevCompleted.current = item.completed;
    }
  }, [item.completed]);

  const startEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDraft({
      startTime: item.startTime,
      endTime: item.endTime,
      title: item.title,
      categoryId: item.categoryId,
      memo: item.memo,
      linkedGoalDomainId: item.linkedGoalDomainId,
    });
    setFocusTitleOnEdit(true);
    setIsEditing(true);
    onOpenActions();
  };

  const startTimeEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isGCal) return;
    setDraft({
      startTime: item.startTime || suggestedStartTime,
      endTime: item.endTime || suggestedEndTime,
      title: item.title,
      categoryId: item.categoryId,
      memo: item.memo,
      linkedGoalDomainId: item.linkedGoalDomainId,
    });
    setFocusTitleOnEdit(false);
    setIsEditing(true);
    onOpenActions();
  };

  const handleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!draft.title.trim()) return;
    const isUnscheduled = !draft.startTime && !draft.endTime;
    const norm = isUnscheduled
      ? { startTime: '', endTime: '' }
      : normalizeTimeRange(
          draft.startTime || suggestedStartTime,
          draft.endTime || suggestedEndTime
        );
    onUpdate({
      ...item,
      startTime: norm.startTime,
      endTime: norm.endTime,
      title: draft.title.trim(),
      categoryId: draft.categoryId,
      memo: draft.memo,
      linkedGoalDomainId: draft.linkedGoalDomainId,
    });
    setIsEditing(false);
    setSheenKey((k) => k + 1);
  };

  const showActions = !compactActions || isSelected || isActiveNow;

  const longPressHandlers = useCardLongPress({
    enabled: compactActions && !isEditing,
    onLongPress: () => {
      setSheenKey((k) => k + 1);
      onOpenActions();
    },
    onShortTap: () => {
      setSheenKey((k) => k + 1);
      if (compactActions && isSelected) {
        onDismissActions();
      } else if (!compactActions) {
        onOpenActions();
      }
    },
  });

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING}
      className="timeline-item-row"
    >
      <CheckNodeButton
        completed={item.completed}
        isActiveNow={isActiveNow}
        ariaLabel="完了"
        onToggle={(e) => {
          e.stopPropagation();
          onToggleComplete();
        }}
      />

      <motion.div
        layout
        transition={SPRING}
        whileTap={!isEditing ? { scale: 0.985 } : undefined}
        {...longPressHandlers}
        className={`glass-card ${!isEditing ? 'long-pressable-card' : ''} ${item.completed && !isEditing ? 'is-completed' : ''} ${isActiveNow ? 'is-active-now' : ''} ${isSelected ? 'is-selected' : ''}`}
      >
        <GlassSheenSweep triggerKey={sheenKey} />

        {isActiveNow && <div className="active-border-beam" />}

        <div
          className="glass-card-accent-bar"
          style={{
            background:
              isGCal || category ? tagColor : 'rgba(var(--accent-rgb), 0.45)',
            opacity: item.completed ? 0.32 : isActiveNow ? 0.98 : 0.82,
          }}
        />

        {isEditing ? (
          <motion.div
            layout
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            onClick={(e) => e.stopPropagation()}
          >
            <ScheduleEditorFields
              draft={draft}
              categories={categories}
              palettes={palettes}
              goalDomains={goalDomains}
              onChange={setDraft}
              onAddCategory={onAddCategory}
              onUpdatePresetColor={onUpdatePresetColor}
              onResetPresets={onResetPresets}
              onOpenTagManager={onOpenTagManager}
              autoFocusTitle={focusTitleOnEdit}
              suggestedStartTime={suggestedStartTime}
            />

            <div className="inline-editor-footer" style={{ marginTop: 4 }}>
              <button
                type="button"
                className="sheet-btn-close"
                style={{ height: 42, fontSize: '0.86rem' }}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsEditing(false);
                }}
              >
                <X size={15} />
                閉じる
              </button>
              <button
                type="button"
                className="sheet-btn-save"
                style={{ height: 42, fontSize: '0.86rem' }}
                disabled={!draft.title.trim()}
                onClick={handleSave}
              >
                <Check size={15} strokeWidth={2.6} />
                保存
              </button>
            </div>
          </motion.div>
        ) : (
          <>
            <div className="card-top-meta">
              {item.isAllDay ? (
                <span className="card-time-range">
                  <span>終日</span>
                </span>
              ) : !hasTime ? (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.93 }}
                  className="card-set-time-btn"
                  onClick={startTimeEdit}
                >
                  <Clock size={12} />
                  <span>時刻を設定</span>
                </motion.button>
              ) : !isGCal ? (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  className={`card-time-range card-time-tap-btn num-font ${isActiveNow ? 'is-active-now' : ''}`}
                  onClick={startTimeEdit}
                  title="タップして時刻を変更"
                >
                  {isActiveNow && <span className="active-live-indicator" />}
                  <span>
                    {item.startTime} - {item.endTime}
                  </span>
                </motion.button>
              ) : (
                <span
                  className={`card-time-range num-font ${isActiveNow ? 'is-active-now' : ''}`}
                >
                  {isActiveNow && <span className="active-live-indicator" />}
                  <span>
                    {item.startTime} - {item.endTime}
                  </span>
                </span>
              )}

              <div className="card-badges-right">
                {linkedGoalDomain && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    className="card-goal-link-pill"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenGoalBriefing(linkedGoalDomain.id);
                    }}
                    style={{
                      borderColor: `${linkedGoalColor}55`,
                      background: `${linkedGoalColor}16`,
                    }}
                  >
                    <Target size={11} style={{ color: linkedGoalColor }} />
                    <span>{linkedGoalDomain.name}</span>
                  </motion.button>
                )}

                {isGCal ? (
                  <span
                    className="card-category-pill gcal-source-pill"
                    style={{
                      borderColor: `${gcalColor}45`,
                      background: `${gcalColor}14`,
                    }}
                    title={item.googleCalendarName || 'Googleカレンダー'}
                  >
                    <Calendar size={11} style={{ color: gcalColor, flexShrink: 0 }} />
                    <span>{item.googleCalendarName || 'Google'}</span>
                  </span>
                ) : (
                  category && (
                    <span
                      className="card-category-pill"
                      style={{
                        borderColor: `${tagColor}40`,
                        background: `${tagColor}12`,
                      }}
                    >
                      <span
                        className="cat-mini-dot"
                        style={{
                          background: tagColor,
                          boxShadow: `0 0 6px ${tagColor}88`,
                        }}
                      />
                      <span>{category.name}</span>
                    </span>
                  )
                )}
              </div>
            </div>

            <div className="card-title-wrap">
              <span className={`card-title ${item.completed ? 'is-completed' : ''}`}>
                {item.title}
                <motion.span
                  className="animated-strike-line"
                  initial={false}
                  animate={{
                    scaleX: item.completed ? 1 : 0,
                    opacity: item.completed ? 1 : 0,
                  }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                />
              </span>
            </div>

            {(item.memo || '').length > 0 && (
              <div className="card-memo">{item.memo}</div>
            )}

            {showActions && (
              <div className="card-actions-row">
                {!item.completed && !item.isAllDay && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    className={`card-icon-action-btn ${isActiveNow ? 'is-primary-subtle' : ''}`}
                    aria-label="集中タイマー"
                    title="集中タイマー"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenFocusTimer(item);
                    }}
                  >
                    <Timer size={14} />
                  </motion.button>
                )}

                {!isGCal && !isPatternMode && !item.completed && (
                  <>
                    {hasTime && onShiftMinutes ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        className="card-quick-pill-btn num-font"
                        aria-label="30分後ろにずらす"
                        title="30分後ろにずらす"
                        onClick={(e) => {
                          e.stopPropagation();
                          onShiftMinutes(30);
                        }}
                      >
                        +30m
                      </motion.button>
                    ) : (
                      !hasTime && (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          className="card-icon-action-btn"
                          aria-label="時刻を設定"
                          title="時刻を設定"
                          onClick={startTimeEdit}
                        >
                          <Clock size={14} />
                        </motion.button>
                      )
                    )}

                    {onMoveToTomorrow && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        className="card-icon-action-btn"
                        aria-label="翌日へ送る"
                        title="翌日へ送る"
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveToTomorrow();
                        }}
                      >
                        <ArrowRight size={14} />
                      </motion.button>
                    )}
                  </>
                )}

                {linkedGoalDomain && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    className="card-icon-action-btn"
                    aria-label="復習・課題"
                    title="復習・課題"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenGoalBriefing(linkedGoalDomain.id);
                    }}
                  >
                    <Target size={14} />
                  </motion.button>
                )}

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  className={`card-icon-action-btn ${item.completed ? 'is-done' : ''}`}
                  aria-label="完了"
                  title="完了"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleComplete();
                  }}
                >
                  <Check size={15} />
                </motion.button>

                {!isGCal && (
                  <>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      className="card-icon-action-btn"
                      aria-label="編集"
                      title="編集"
                      onClick={startEdit}
                    >
                      <Pencil size={14} />
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      className="card-icon-action-btn danger"
                      aria-label="削除"
                      title="削除"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete();
                      }}
                    >
                      <Trash2 size={14} />
                    </motion.button>
                  </>
                )}
              </div>
            )}

            {isActiveNow && (
              <div className="active-progress-track">
                <motion.div
                  className="active-progress-fill"
                  initial={{ width: 0 }}
                  animate={{
                    width: `${Math.min(100, Math.max(4, activeProgress * 100))}%`,
                  }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                />
              </div>
            )}
          </>
        )}
      </motion.div>
    </motion.div>
  );
};
