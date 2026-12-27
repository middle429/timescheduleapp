import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpDown, Check, Plus, Repeat, Target } from 'lucide-react';
import {
  Category,
  ColorPalette,
  GoalDomain,
  resolveCategoryColor,
} from '../types';
import { minutesToHHMM, timeToMinutes } from '../storage';
import { TagColorPicker } from './TagColorPicker';

const QUICK_DURATIONS = [
  { label: '30m', mins: 30 },
  { label: '1h', mins: 60 },
  { label: '1.5h', mins: 90 },
  { label: '2h', mins: 120 },
];

export interface ScheduleDraft {
  startTime: string;
  endTime: string;
  title: string;
  categoryId: string;
  memo: string;
  linkedGoalDomainId?: string;
  pinned?: boolean;
}

interface ScheduleEditorFieldsProps {
  draft: ScheduleDraft;
  categories: Category[];
  palettes: ColorPalette[];
  goalDomains?: GoalDomain[];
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
  showRoutineToggle?: boolean;
  suggestedStartTime?: string;
  titlePlaceholder?: string;
}

export const ScheduleEditorFields: React.FC<ScheduleEditorFieldsProps> = ({
  draft,
  categories,
  palettes,
  goalDomains = [],
  onChange,
  onAddCategory,
  onUpdatePresetColor,
  onResetPresets,
  onOpenTagManager,
  autoFocusTitle = false,
  showTimeRange = true,
  showRoutineToggle = false,
  suggestedStartTime = '09:00',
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
        <div className="time-range-block">
          {Boolean(draft.startTime || draft.endTime) && (
            <div className="time-inputs-row">
              <input
                type="time"
                className="glass-input time-input num-font"
                value={draft.startTime}
                onChange={(e) => {
                  const nextStart = e.target.value;
                  if (!nextStart) {
                    onChange({ ...draft, startTime: '', endTime: '' });
                    return;
                  }
                  const prevDur =
                    draft.startTime && draft.endTime
                      ? timeToMinutes(draft.endTime) -
                        timeToMinutes(draft.startTime)
                      : 60;
                  const keepDur = prevDur > 0 ? prevDur : 60;
                  const nextEnd = minutesToHHMM(
                    Math.min(23 * 60 + 59, timeToMinutes(nextStart) + keepDur)
                  );
                  onChange({
                    ...draft,
                    startTime: nextStart,
                    endTime: nextEnd,
                  });
                }}
                aria-label="開始時刻"
              />
              <span
                className="num-font"
                style={{ opacity: 0.55, fontWeight: 700 }}
              >
                〜
              </span>
              <input
                type="time"
                className="glass-input time-input num-font"
                value={draft.endTime}
                onChange={(e) =>
                  onChange({ ...draft, endTime: e.target.value })
                }
                aria-label="終了時刻"
              />
            </div>
          )}

          <div className="quick-duration-row five-cols">
            <button
              type="button"
              className={`cat-filter-pill quick-dur-pill ${!draft.startTime && !draft.endTime ? 'is-active-pill' : ''}`}
              onClick={() =>
                onChange({
                  ...draft,
                  startTime: '',
                  endTime: '',
                })
              }
            >
              未定
            </button>
            {QUICK_DURATIONS.map((qd) => {
              const hasTime = Boolean(draft.startTime && draft.endTime);
              const curDur = hasTime
                ? timeToMinutes(draft.endTime) - timeToMinutes(draft.startTime)
                : -1;
              const active = hasTime && curDur === qd.mins;
              return (
                <button
                  key={qd.mins}
                  type="button"
                  className={`cat-filter-pill quick-dur-pill num-font ${active ? 'is-active-pill' : ''}`}
                  onClick={() => {
                    const baseStart =
                      draft.startTime || suggestedStartTime || '09:00';
                    const sMin = timeToMinutes(baseStart);
                    onChange({
                      ...draft,
                      startTime: baseStart,
                      endTime: minutesToHHMM(
                        Math.min(23 * 60 + 59, sMin + qd.mins)
                      ),
                    });
                  }}
                >
                  {qd.label}
                </button>
              );
            })}
          </div>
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
            title="タグ順序・色編集"
          >
            <ArrowUpDown size={13} />
          </button>
        )}
      </div>

      {addingCat && (
        <motion.div
          className="inline-new-cat-box"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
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

      {/* Goal Domain Link Pills (for Schedule items) */}
      {showTimeRange && goalDomains.length > 0 && (
        <div className="category-choices-wrap">
          {goalDomains.map((dom) => {
            const domColor = resolveCategoryColor(dom, palettes);
            const linked = draft.linkedGoalDomainId === dom.id;
            return (
              <motion.button
                key={dom.id}
                type="button"
                whileTap={{ scale: 0.94 }}
                className={`cat-filter-pill ${linked ? 'is-active-pill' : ''}`}
                onClick={() =>
                  onChange({
                    ...draft,
                    linkedGoalDomainId: linked ? undefined : dom.id,
                  })
                }
                style={
                  linked
                    ? {
                        borderColor: `${domColor}99`,
                        boxShadow: `0 0 12px ${domColor}24`,
                      }
                    : undefined
                }
              >
                <Target size={12} style={{ color: domColor }} />
                <span>{dom.name}</span>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Routine Pin Toggle (for Checklist items) */}
      {showRoutineToggle && (
        <div className="category-choices-wrap">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            className={`cat-filter-pill ${draft.pinned ? 'is-active-pill' : ''}`}
            onClick={() => onChange({ ...draft, pinned: !draft.pinned })}
          >
            <Repeat size={13} />
            <span>ルーティン</span>
          </motion.button>
        </div>
      )}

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
