import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Check } from 'lucide-react';
import { Category, ColorPalette, PALETTES, getPaletteById } from '../types';

export interface ScheduleDraft {
  startTime: string;
  endTime: string;
  title: string;
  categoryId: string;
  memo: string;
}

interface ScheduleEditorFieldsProps {
  draft: ScheduleDraft;
  categories: Category[];
  onChange: (next: ScheduleDraft) => void;
  onAddCategory: (name: string, paletteId: string) => Category;
  onPreviewPalette?: (palette: ColorPalette) => void;
  autoFocusTitle?: boolean;
  showTimeRange?: boolean;
  titlePlaceholder?: string;
}

export const ScheduleEditorFields: React.FC<ScheduleEditorFieldsProps> = ({
  draft,
  categories,
  onChange,
  onAddCategory,
  onPreviewPalette,
  autoFocusTitle = false,
  showTimeRange = true,
  titlePlaceholder = '予定名',
}) => {
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatPaletteId, setNewCatPaletteId] = useState(PALETTES[0].id);

  const handleCreateCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const created = onAddCategory(trimmed, newCatPaletteId);
    onChange({ ...draft, categoryId: created.id });
    onPreviewPalette?.(getPaletteById(created.paletteId));
    setNewCatName('');
    setAddingCat(false);
  };

  return (
    <>
      {showTimeRange && (
        <div className="time-inputs-row">
          <input
            type="time"
            className="glass-input time-input num-font"
            value={draft.startTime}
            onChange={(e) => onChange({ ...draft, startTime: e.target.value })}
            aria-label="開始時刻"
          />
          <span className="num-font" style={{ opacity: 0.55, fontWeight: 700 }}>
            〜
          </span>
          <input
            type="time"
            className="glass-input time-input num-font"
            value={draft.endTime}
            onChange={(e) => onChange({ ...draft, endTime: e.target.value })}
            aria-label="終了時刻"
          />
        </div>
      )}

      <input
        type="text"
        className="glass-input"
        placeholder={titlePlaceholder}
        value={draft.title}
        autoFocus={autoFocusTitle}
        onChange={(e) => onChange({ ...draft, title: e.target.value })}
      />

      <div className="category-choices-wrap">
        {categories
          .filter((cat) => !cat.hidden || draft.categoryId === cat.id)
          .map((cat) => {
            const pal = getPaletteById(cat.paletteId);
            const selected = draft.categoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                className="cat-filter-pill"
                onClick={() => {
                  const nextId = selected ? '' : cat.id;
                  onChange({ ...draft, categoryId: nextId });
                  if (!selected) {
                    onPreviewPalette?.(pal);
                  }
                }}
                style={
                  selected
                    ? {
                        borderColor: pal.primary,
                        background: `linear-gradient(135deg, ${pal.primary}2b, ${pal.secondary}2b)`,
                        boxShadow: `0 0 16px ${pal.primary}33`,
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
          onClick={() => setAddingCat((v) => !v)}
          aria-label="カテゴリー追加"
          style={
            addingCat
              ? { borderColor: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.14)' }
              : undefined
          }
        >
          <Plus size={14} />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {addingCat && (
          <motion.div
            className="inline-new-cat-box"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          >
            <input
              type="text"
              className="glass-input"
              placeholder="カテゴリー名"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
            />
            <div className="palette-swatches-row">
              {PALETTES.map((pal) => (
                <button
                  key={pal.id}
                  type="button"
                  className={`palette-swatch-btn ${newCatPaletteId === pal.id ? 'selected' : ''}`}
                  style={{
                    background: `linear-gradient(135deg, ${pal.primary}, ${pal.secondary})`,
                  }}
                  onClick={() => {
                    setNewCatPaletteId(pal.id);
                    onPreviewPalette?.(pal);
                  }}
                  aria-label={pal.id}
                />
              ))}
            </div>
            <div className="inline-editor-footer">
              <button
                type="button"
                className="mini-action-btn"
                onClick={() => setAddingCat(false)}
              >
                戻る
              </button>
              <button
                type="button"
                className="mini-action-btn"
                disabled={!newCatName.trim()}
                onClick={handleCreateCategory}
                style={{
                  background: 'rgba(255,255,255,0.16)',
                  borderColor: 'rgba(255,255,255,0.28)',
                  opacity: newCatName.trim() ? 1 : 0.4,
                }}
              >
                <Check size={13} />
                追加
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <textarea
        className="glass-textarea"
        placeholder="メモ"
        rows={3}
        value={draft.memo}
        onChange={(e) => onChange({ ...draft, memo: e.target.value })}
      />
    </>
  );
};
