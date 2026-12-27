import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarPlus,
  Check,
  Pencil,
  Repeat,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  Category,
  ChecklistItem,
  ColorPalette,
  resolveCategoryColor,
} from '../types';
import { useCardLongPress } from '../hooks/useCardLongPress';
import { ScheduleDraft, ScheduleEditorFields } from './ScheduleEditorFields';
import { CheckNodeButton, GlassSheenSweep } from './MotionEffects';

interface ChecklistCardProps {
  item: ChecklistItem;
  category?: Category;
  categories: Category[];
  palettes: ColorPalette[];
  isSelected: boolean;
  compactActions?: boolean;
  onOpenActions: () => void;
  onDismissActions: () => void;
  onToggleComplete: () => void;
  onTogglePin: () => void;
  onSendToSchedule: () => void;
  onUpdate: (updated: ChecklistItem) => void;
  onDelete: () => void;
  onAddCategory: (
    name: string,
    paletteId: string,
    customColor?: string
  ) => Category;
  onUpdatePresetColor: (paletteId: string, hex: string) => void;
  onResetPresets: () => void;
  onOpenTagManager: () => void;
}

const SPRING = { type: 'spring' as const, stiffness: 360, damping: 29 };

export const ChecklistCard: React.FC<ChecklistCardProps> = ({
  item,
  category,
  categories,
  palettes,
  isSelected,
  compactActions = true,
  onOpenActions,
  onDismissActions,
  onToggleComplete,
  onTogglePin,
  onSendToSchedule,
  onUpdate,
  onDelete,
  onAddCategory,
  onUpdatePresetColor,
  onResetPresets,
  onOpenTagManager,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [sheenKey, setSheenKey] = useState(0);
  const prevCompleted = useRef(item.completed);

  const [draft, setDraft] = useState<ScheduleDraft>({
    startTime: '09:00',
    endTime: '10:00',
    title: item.title,
    categoryId: item.categoryId,
    memo: item.memo,
    pinned: Boolean(item.pinned),
  });

  const tagColor = resolveCategoryColor(category, palettes);

  useEffect(() => {
    if (prevCompleted.current !== item.completed) {
      setSheenKey((k) => k + 1);
      prevCompleted.current = item.completed;
    }
  }, [item.completed]);

  const startEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDraft({
      startTime: '09:00',
      endTime: '10:00',
      title: item.title,
      categoryId: item.categoryId,
      memo: item.memo,
      pinned: Boolean(item.pinned),
    });
    setIsEditing(true);
    onOpenActions();
  };

  const handleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!draft.title.trim()) return;
    onUpdate({
      ...item,
      title: draft.title.trim(),
      categoryId: draft.categoryId,
      memo: draft.memo,
      pinned: Boolean(draft.pinned),
    });
    setIsEditing(false);
    setSheenKey((k) => k + 1);
  };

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
        ariaLabel={item.completed ? '未実施に戻す' : '実施済にする'}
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
        className={`glass-card ${!isEditing ? 'long-pressable-card' : ''} ${item.completed && !isEditing ? 'is-completed' : ''} ${isSelected ? 'is-selected' : ''}`}
      >
        <GlassSheenSweep triggerKey={sheenKey} />

        <div
          className="glass-card-accent-bar"
          style={{
            background: category ? tagColor : 'rgba(var(--accent-rgb), 0.45)',
            opacity: item.completed ? 0.28 : 0.82,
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
              onChange={setDraft}
              onAddCategory={onAddCategory}
              onUpdatePresetColor={onUpdatePresetColor}
              onResetPresets={onResetPresets}
              onOpenTagManager={onOpenTagManager}
              autoFocusTitle
              showTimeRange={false}
              showRoutineToggle
              titlePlaceholder="項目名"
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
              <div className="card-meta-left-inline">
                <span
                  className={`checklist-status-tag ${item.completed ? 'done' : 'todo'}`}
                >
                  {item.completed ? '実施済' : '未実施'}
                </span>

                {item.pinned && (
                  <span className="routine-pin-badge" title="ルーティン">
                    <Repeat size={11} />
                  </span>
                )}
              </div>

              <div className="card-badges-right">
                {category && (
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
                )}

                {!item.completed && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    className="card-inline-move-btn"
                    aria-label="予定へ移動"
                    title="予定へ移動"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSendToSchedule();
                    }}
                  >
                    <CalendarPlus size={13} />
                  </motion.button>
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

            {(!compactActions || isSelected) && (
              <div className="card-actions-row">
                {!item.completed && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    className="card-icon-action-btn"
                    aria-label="予定へ移動"
                    title="予定へ移動"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSendToSchedule();
                    }}
                  >
                    <CalendarPlus size={14} />
                  </motion.button>
                )}

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  className={`card-icon-action-btn ${item.pinned ? 'is-done' : ''}`}
                  aria-label="ルーティン切替"
                  title="ルーティン切替"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePin();
                  }}
                >
                  <Repeat size={14} />
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  className={`card-icon-action-btn ${!item.completed ? 'is-primary-subtle' : ''}`}
                  aria-label={item.completed ? '未実施に戻す' : '実施済にする'}
                  title={item.completed ? '未実施に戻す' : '実施済にする'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleComplete();
                  }}
                >
                  {item.completed ? (
                    <RotateCcw size={14} />
                  ) : (
                    <Check size={15} />
                  )}
                </motion.button>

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
              </div>
            )}
          </>
        )}
      </motion.div>
    </motion.div>
  );
};
