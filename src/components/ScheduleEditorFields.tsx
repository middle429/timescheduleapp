import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpDown, Plus, Check } from 'lucide-react';
import {
  Category,
  ColorPalette,
  resolveCategoryColor,
} from '../types';
import { TagColorPicker } from './TagColorPicker';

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
  palettes: ColorPalette[];
  onChange: (next: ScheduleDraft) => void;
  onAddCategory: (
    name: string,
    paletteId: string,
    customColor?: string
  ) => Category;
  onUpdatePresetColor?: (paletteId: string, hex: string) => void;
  onResetPresets?: () => void;
  onOpenTagManager?: () => void;
  autoFocusTitle?: boolean;
  showTimeRange?: boolean;
  titlePlaceholder?: string;
}

export const ScheduleEditorFields: React.FC<ScheduleEditorFieldsProps> = ({
  draft,
  categories,
  palettes,
  onChange,
  onAddCategory,
  onUpdatePresetColor,
  onResetPresets,
  onOpenTagManager,
  autoFocusTitle = false,
  showTimeRange = true,
  titlePlaceholder = '予定名',
}) => {
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatPaletteId, setNewCatPaletteId] = useState(
    palettes[0]?.id ?? 'acid-lime'
  );
  const [newCatCustomColor, setNewCatCustomColor] = useState<
    string | undefined
  >(undefined);

  const handleCreateCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const created = onAddCategory(trimmed, newCatPaletteId, newCatCustomColor);
    onChange({ ...draft, categoryId: created.id });
    setNewCatName('');
    setNewCatCustomColor(undefined);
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
            const color = resolveCategoryColor(cat, palettes);
            const selected = draft.categoryId === cat.id;
            return (
              <motion.button
                key={cat.id}
                type="button"
                whileTap={{ scale: 0.94 }}
                className={`cat-filter-pill ${selected ? 'is-active-pill' : ''}`}
                onClick={() => {
                  const nextId = selected ? '' : cat.id;
                  onChange({ ...draft, categoryId: nextId });
                }}
                style={
                  selected
                    ? {
                        borderColor: `${color}99`,
                        boxShadow: `0 0 14px ${color}24`,
                      }
                    : undefined
                }
              >
                <span className="cat-dot" style={{ background: color }} />
                <span>{cat.name}</span>
              </motion.button>
            );
          })}

        <button
          type="button"
          className={`cat-filter-pill ${addingCat ? 'is-active-pill' : ''}`}
          onClick={() => setAddingCat((v) => !v)}
          aria-label="タグ追加"
        >
          <Plus size={14} />
        </button>

        {onOpenTagManager && (
          <button
            type="button"
            className="cat-filter-pill"
            onClick={onOpenTagManager}
            aria-label="タグ順序・色編集"
          >
            <ArrowUpDown size={13} />
            <span>編集</span>
          </button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {addingCat && (
          <motion.div
            className="inline-new-cat-box"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28 }}
          >
            <input
              type="text"
              className="glass-input"
              placeholder="タグ名"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
            />

            <TagColorPicker
              palettes={palettes}
              selectedPaletteId={newCatPaletteId}
              customColor={newCatCustomColor}
              onSelectPreset={(pid) => {
                setNewCatPaletteId(pid);
                setNewCatCustomColor(undefined);
              }}
              onChangeCustomColor={(hex) => setNewCatCustomColor(hex)}
              onUpdatePresetColor={(pid, hex) => {
                onUpdatePresetColor?.(pid, hex);
                setNewCatCustomColor(undefined);
              }}
              onResetPresets={onResetPresets}
            />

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
                className="mini-action-btn is-primary-subtle"
                disabled={!newCatName.trim()}
                onClick={handleCreateCategory}
                style={{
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
