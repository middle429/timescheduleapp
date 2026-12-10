import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Pencil, RotateCcw, Trash2, X } from 'lucide-react';
import {
  Category,
  ChecklistItem,
  ColorPalette,
  getPaletteById,
} from '../types';
import { ScheduleDraft, ScheduleEditorFields } from './ScheduleEditorFields';

interface ChecklistCardProps {
  item: ChecklistItem;
  category?: Category;
  categories: Category[];
  isSelected: boolean;
  onSelect: () => void;
  onToggleComplete: () => void;
  onUpdate: (updated: ChecklistItem) => void;
  onDelete: () => void;
  onAddCategory: (name: string, paletteId: string) => Category;
  onPreviewPalette: (palette: ColorPalette) => void;
}

const SPRING = { type: 'spring' as const, stiffness: 320, damping: 28 };

export const ChecklistCard: React.FC<ChecklistCardProps> = ({
  item,
  category,
  categories,
  isSelected,
  onSelect,
  onToggleComplete,
  onUpdate,
  onDelete,
  onAddCategory,
  onPreviewPalette,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<ScheduleDraft>({
    startTime: '09:00',
    endTime: '10:00',
    title: item.title,
    categoryId: item.categoryId,
    memo: item.memo,
  });

  const palette = getPaletteById(category?.paletteId);

  const startEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDraft({
      startTime: '09:00',
      endTime: '10:00',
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
      title: draft.title.trim(),
      categoryId: draft.categoryId,
      memo: draft.memo,
    });
    setIsEditing(false);
  };

  const cardBorderColor = isSelected
    ? `${palette.primary}66`
    : !item.completed
      ? 'rgba(255, 255, 255, 0.15)'
      : 'rgba(255, 255, 255, 0.09)';

  const cardBoxShadow = isSelected
    ? `0 14px 34px rgba(0, 0, 0, 0.42), 0 0 18px ${palette.primary}22, inset 0 1px 0 rgba(255, 255, 255, 0.2)`
    : undefined;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, y: -8 }}
      transition={SPRING}
      className="timeline-item-row"
    >
      {/* Left Check-off Node */}
      <button
        type="button"
        className="check-node-btn"
        onClick={(e) => {
          e.stopPropagation();
          onToggleComplete();
        }}
        aria-label={item.completed ? '未実施に戻す' : '実施済にする'}
        style={
          item.completed
            ? {
                background: `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`,
                borderColor: palette.primary,
                color: '#05070e',
                boxShadow: `0 0 14px ${palette.primary}66`,
              }
            : {
                borderColor: `${palette.primary}77`,
              }
        }
      >
        {item.completed ? (
          <Check size={17} strokeWidth={3} />
        ) : (
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              border: `2px solid ${palette.primary}88`,
            }}
          />
        )}
      </button>

      {/* Glass Checklist Card */}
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
            opacity: item.completed ? 0.45 : 1,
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
              showTimeRange={false}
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
                className={`checklist-status-tag ${item.completed ? 'done' : 'todo'}`}
                style={
                  item.completed
                    ? {
                        color: palette.primary,
                        borderColor: `${palette.primary}4d`,
                        background: `${palette.primary}18`,
                      }
                    : undefined
                }
              >
                {item.completed ? '実施済' : '未実施'}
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
                  !item.completed
                    ? {
                        color: palette.primary,
                        borderColor: `${palette.primary}55`,
                        background: `${palette.primary}18`,
                      }
                    : undefined
                }
              >
                {item.completed ? (
                  <>
                    <RotateCcw size={12} />
                    未実施
                  </>
                ) : (
                  <>
                    <Check size={13} />
                    実施
                  </>
                )}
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
          </>
        )}
      </motion.div>
    </motion.div>
  );
};
