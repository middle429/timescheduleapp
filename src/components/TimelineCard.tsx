import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import {
  Category,
  ColorPalette,
  ScheduleItem,
  getPaletteById,
} from '../types';
import { ScheduleDraft, ScheduleEditorFields } from './ScheduleEditorFields';

interface TimelineCardProps {
  item: ScheduleItem;
  category?: Category;
  categories: Category[];
  isSelected: boolean;
  isActiveNow: boolean;
  activeProgress: number; // 0 to 1 when isActiveNow
  onSelect: () => void;
  onToggleComplete: () => void;
  onUpdate: (updated: ScheduleItem) => void;
  onDelete: () => void;
  onAddCategory: (name: string, paletteId: string) => Category;
  onPreviewPalette: (palette: ColorPalette) => void;
}

const SPRING = { type: 'spring' as const, stiffness: 320, damping: 28 };

export const TimelineCard: React.FC<TimelineCardProps> = ({
  item,
  category,
  categories,
  isSelected,
  isActiveNow,
  activeProgress,
  onSelect,
  onToggleComplete,
  onUpdate,
  onDelete,
  onAddCategory,
  onPreviewPalette,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<ScheduleDraft>({
    startTime: item.startTime,
    endTime: item.endTime,
    title: item.title,
    categoryId: item.categoryId,
    memo: item.memo,
  });

  const palette = getPaletteById(category?.paletteId);

  const startEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDraft({
      startTime: item.startTime,
      endTime: item.endTime,
      title: item.title,
      categoryId: item.categoryId,
      memo: item.memo,
    });
    setIsEditing(true);
    onSelect();
  };

  const handleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!draft.title.trim()) return;
    onUpdate({
      ...item,
      startTime: draft.startTime || item.startTime,
      endTime: draft.endTime || item.endTime,
      title: draft.title.trim(),
      categoryId: draft.categoryId,
      memo: draft.memo,
    });
    setIsEditing(false);
  };

  const cardBorderColor = isActiveNow
    ? `${palette.primary}aa`
    : isSelected
      ? `${palette.primary}66`
      : 'rgba(255, 255, 255, 0.13)';

  const cardBoxShadow = isActiveNow
    ? `0 14px 36px rgba(0, 0, 0, 0.45), 0 0 26px ${palette.primary}38, inset 0 1px 0 rgba(255, 255, 255, 0.25)`
    : isSelected
      ? `0 14px 34px rgba(0, 0, 0, 0.42), 0 0 18px ${palette.primary}22, inset 0 1px 0 rgba(255, 255, 255, 0.2)`
      : undefined;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, y: -8 }}
      transition={SPRING}
      className="timeline-item-row"
    >
      {/* Left Timeline Completion Check Node */}
      <button
        type="button"
        className="check-node-btn"
        onClick={(e) => {
          e.stopPropagation();
          onToggleComplete();
        }}
        aria-label="完了"
        style={
          item.completed
            ? {
                background: `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`,
                borderColor: palette.primary,
                color: '#05070e',
                boxShadow: `0 0 14px ${palette.primary}66`,
              }
            : isActiveNow
              ? {
                  borderColor: palette.primary,
                  boxShadow: `0 0 14px ${palette.primary}55`,
                }
              : undefined
        }
      >
        {item.completed ? (
          <Check size={17} strokeWidth={3} />
        ) : (
          <span
            style={{
              width: isActiveNow ? 9 : 7,
              height: isActiveNow ? 9 : 7,
              borderRadius: '50%',
              background: isActiveNow
                ? palette.primary
                : 'rgba(255, 255, 255, 0.28)',
              boxShadow: isActiveNow ? `0 0 10px ${palette.primary}` : 'none',
            }}
          />
        )}
      </button>

      {/* Glass Schedule Surface */}
      <motion.div
        layout
        transition={SPRING}
        onClick={onSelect}
        className={`glass-card ${item.completed && !isEditing ? 'is-completed' : ''}`}
        style={{
          borderColor: cardBorderColor,
          boxShadow: cardBoxShadow,
        }}
      >
        <div
          className="glass-card-accent-bar"
          style={{
            background: `linear-gradient(180deg, ${palette.primary}, ${palette.secondary})`,
            boxShadow: isActiveNow ? `0 0 12px ${palette.primary}` : 'none',
          }}
        />

        {isEditing ? (
          <motion.div
            layout
            style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            onClick={(e) => e.stopPropagation()}
          >
            <ScheduleEditorFields
              draft={draft}
              categories={categories}
              onChange={setDraft}
              onAddCategory={onAddCategory}
              onPreviewPalette={onPreviewPalette}
              autoFocusTitle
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
                style={{
                  height: 42,
                  fontSize: '0.86rem',
                  background: `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`,
                }}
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
              <span
                className="card-time-range num-font"
                style={isActiveNow ? { color: palette.primary } : undefined}
              >
                {isActiveNow && (
                  <motion.span
                    animate={{ opacity: [0.45, 1, 0.45], scale: [0.9, 1.15, 0.9] }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: palette.primary,
                      boxShadow: `0 0 10px ${palette.primary}`,
                    }}
                  />
                )}
                <span>
                  {item.startTime} - {item.endTime}
                </span>
              </span>

              {category && (
                <span
                  className="card-category-pill"
                  style={{
                    color: palette.primary,
                    borderColor: `${palette.primary}44`,
                    background: `${palette.primary}16`,
                  }}
                >
                  {category.name}
                </span>
              )}
            </div>

            <div className={`card-title ${item.completed ? 'is-completed' : ''}`}>
              {item.title}
            </div>

            {item.memo.length > 0 && <div className="card-memo">{item.memo}</div>}

            <div className="card-actions-row">
              <button
                type="button"
                className="mini-action-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleComplete();
                }}
                style={
                  item.completed
                    ? {
                        color: palette.primary,
                        borderColor: `${palette.primary}55`,
                        background: `${palette.primary}18`,
                      }
                    : undefined
                }
              >
                <Check size={13} />
                完了
              </button>

              <button
                type="button"
                className="mini-action-btn"
                onClick={startEdit}
              >
                <Pencil size={13} />
                編集
              </button>

              <button
                type="button"
                className="mini-action-btn danger"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
              >
                <Trash2 size={13} />
                削除
              </button>
            </div>

            {isActiveNow && (
              <div className="active-progress-track">
                <motion.div
                  className="active-progress-fill"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, Math.max(4, activeProgress * 100))}%` }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                  style={{
                    background: `linear-gradient(90deg, ${palette.primary}, ${palette.secondary})`,
                    boxShadow: `0 0 10px ${palette.primary}`,
                  }}
                />
              </div>
            )}
          </>
        )}
      </motion.div>
    </motion.div>
  );
};
