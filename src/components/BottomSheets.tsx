import React, { useState, useEffect } from 'react';
import {
  motion,
  Reorder,
  useDragControls,
} from 'framer-motion';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  Category,
  ColorPalette,
  GoalDomain,
  SchedulePattern,
  resolveCategoryColor,
} from '../types';
import {
  formatDisplayDate,
  normalizeTimeRange,
  shiftDateKey,
  WEEKDAYS,
} from '../storage';
import { ScheduleDraft, ScheduleEditorFields } from './ScheduleEditorFields';
import { TagColorPicker } from './TagColorPicker';

const SHEET_SPRING = { type: 'spring' as const, stiffness: 340, damping: 29 };

interface SheetShellProps {
  open: boolean;
  onClose: () => void;
  footer: React.ReactNode;
  children: React.ReactNode;
  elevated?: boolean;
}

export const SheetShell: React.FC<SheetShellProps> = ({
  open,
  onClose,
  footer,
  children,
  elevated = false,
}) => {
  if (!open) return null;
  return (
    <motion.div
      className="sheet-backdrop"
      style={{ zIndex: elevated ? 42 : 30 }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
    >
      <motion.div
        className="bottom-sheet"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        transition={SHEET_SPRING}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grabber" />
        <motion.div layoutScroll className="sheet-body">
          {children}
        </motion.div>
        <div className="sheet-footer">{footer}</div>
      </motion.div>
    </motion.div>
  );
};

/* 1. Add Schedule Bottom Sheet */
interface AddScheduleSheetProps {
  open: boolean;
  initialStartTime: string;
  initialEndTime: string;
  defaultCategoryId: string;
  categories: Category[];
  palettes: ColorPalette[];
  goalDomains: GoalDomain[];
  onClose: () => void;
  onSave: (draft: ScheduleDraft) => void;
  onAddCategory: (
    name: string,
    paletteId: string,
    customColor?: string
  ) => Category;
  onUpdatePresetColor: (paletteId: string, hex: string) => void;
  onResetPresets: () => void;
  onOpenTagManager: () => void;
}

export const AddScheduleSheet: React.FC<AddScheduleSheetProps> = ({
  open,
  initialStartTime,
  initialEndTime,
  defaultCategoryId,
  categories,
  palettes,
  goalDomains,
  onClose,
  onSave,
  onAddCategory,
  onUpdatePresetColor,
  onResetPresets,
  onOpenTagManager,
}) => {
  const [draft, setDraft] = useState<ScheduleDraft>({
    startTime: initialStartTime,
    endTime: initialEndTime,
    title: '',
    categoryId: defaultCategoryId,
    memo: '',
    linkedGoalDomainId: undefined,
  });

  useEffect(() => {
    if (open) {
      setDraft({
        startTime: initialStartTime,
        endTime: initialEndTime,
        title: '',
        categoryId: defaultCategoryId,
        memo: '',
        linkedGoalDomainId: undefined,
      });
    }
  }, [open, initialStartTime, initialEndTime, defaultCategoryId]);

  const handleConfirm = () => {
    if (!draft.title.trim()) return;
    const norm = normalizeTimeRange(draft.startTime, draft.endTime);
    onSave({
      ...draft,
      startTime: norm.startTime,
      endTime: norm.endTime,
      title: draft.title.trim(),
    });
    onClose();
  };

  return (
    <SheetShell
      open={open}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="sheet-btn-close" onClick={onClose}>
            <X size={17} />
            閉じる
          </button>
          <button
            type="button"
            className="sheet-btn-save"
            disabled={!draft.title.trim()}
            onClick={handleConfirm}
          >
            <Check size={18} strokeWidth={2.6} />
            保存
          </button>
        </>
      }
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
        autoFocusTitle
        suggestedStartTime={initialStartTime}
      />
    </SheetShell>
  );
};

/* 2. Pattern (My Pattern) Bottom Sheet */
interface PatternSheetProps {
  open: boolean;
  patterns: SchedulePattern[];
  activePatternId: string | null;
  autoApplyWeekdayPatterns: boolean;
  onToggleAutoApplyWeekdays: () => void;
  onTogglePatternWeekday: (patternId: string, weekdayIdx: number) => void;
  onClose: () => void;
  onApplyPatternToDate: (patternId: string) => void;
  onEditPattern: (patternId: string) => void;
  onDeletePattern: (patternId: string) => void;
  onCreateEmptyPattern: (name: string) => void;
  onSaveCurrentAsPattern: (name: string) => void;
}

export const PatternSheet: React.FC<PatternSheetProps> = ({
  open,
  patterns,
  activePatternId,
  autoApplyWeekdayPatterns,
  onToggleAutoApplyWeekdays,
  onTogglePatternWeekday,
  onClose,
  onApplyPatternToDate,
  onEditPattern,
  onDeletePattern,
  onCreateEmptyPattern,
  onSaveCurrentAsPattern,
}) => {
  const [newName, setNewName] = useState('');

  useEffect(() => {
    if (open) setNewName('');
  }, [open]);

  return (
    <SheetShell
      open={open}
      onClose={onClose}
      footer={
        <button type="button" className="sheet-btn-close" onClick={onClose}>
          <X size={17} />
          閉じる
        </button>
      }
    >
      <div className="toggle-setting-row" onClick={onToggleAutoApplyWeekdays}>
        <span>曜日に合わせて自動適用</span>
        <button
          type="button"
          className={`glass-switch-btn ${autoApplyWeekdayPatterns ? 'on' : ''}`}
          aria-label="曜日自動適用"
        >
          <span className="glass-switch-knob" />
        </button>
      </div>

      {patterns.length > 0 && (
        <div className="sheet-list">
          {patterns.map((pat) => {
            const isCurrentEditing = activePatternId === pat.id;
            const days = pat.weekdays ?? [];
            return (
              <div
                key={pat.id}
                className={`sheet-list-card pattern-card-col ${isCurrentEditing ? 'is-selected-row' : ''}`}
              >
                <div className="pattern-card-top">
                  <div className="sheet-list-title">
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {pat.name}
                    </span>
                    <span className="sheet-count-badge num-font">
                      {pat.items.length}
                    </span>
                  </div>

                  <div className="sheet-row-actions">
                    {activePatternId === null && (
                      <button
                        type="button"
                        className="card-icon-action-btn is-primary-subtle"
                        aria-label="適用"
                        title="適用"
                        onClick={() => {
                          onApplyPatternToDate(pat.id);
                          onClose();
                        }}
                      >
                        <Check size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="card-icon-action-btn"
                      aria-label="編集"
                      title="編集"
                      onClick={() => {
                        onEditPattern(pat.id);
                        onClose();
                      }}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="card-icon-action-btn danger"
                      onClick={() => onDeletePattern(pat.id)}
                      aria-label="削除"
                      title="削除"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Weekday assignment pills */}
                <div className="weekday-assign-row">
                  {WEEKDAYS.map((wLabel, wIdx) => {
                    const assigned = days.includes(wIdx);
                    return (
                      <button
                        key={wLabel}
                        type="button"
                        className={`weekday-mini-btn ${assigned ? 'assigned' : ''}`}
                        onClick={() => onTogglePatternWeekday(pat.id, wIdx)}
                      >
                        {wLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="inline-new-cat-box">
        <input
          type="text"
          className="glass-input"
          placeholder="パターン名"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <div className="inline-editor-footer">
          <button
            type="button"
            className="sheet-btn-close"
            style={{
              height: 42,
              fontSize: '0.84rem',
              opacity: newName.trim() ? 1 : 0.4,
            }}
            disabled={!newName.trim()}
            onClick={() => {
              const trimmed = newName.trim();
              if (!trimmed) return;
              onCreateEmptyPattern(trimmed);
              setNewName('');
            }}
          >
            <Plus size={15} />
            追加
          </button>
          <button
            type="button"
            className="sheet-btn-save"
            style={{
              height: 42,
              fontSize: '0.84rem',
            }}
            disabled={!newName.trim()}
            onClick={() => {
              const trimmed = newName.trim();
              if (!trimmed) return;
              onSaveCurrentAsPattern(trimmed);
              setNewName('');
            }}
          >
            <Check size={15} strokeWidth={2.5} />
            現在を保存
          </button>
        </div>
      </div>
    </SheetShell>
  );
};

/* 3. Tag / Category Order & Color Manage Bottom Sheet */
interface CategoryRowProps {
  cat: Category;
  palettes: ColorPalette[];
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  onUpdate: (updated: Category) => void;
  onDelete: () => void;
  onUpdatePresetColor: (paletteId: string, hex: string) => void;
  onResetPresets: () => void;
}

const CategoryRowItem: React.FC<CategoryRowProps> = ({
  cat,
  palettes,
  index,
  total,
  onMove,
  onUpdate,
  onDelete,
  onUpdatePresetColor,
  onResetPresets,
}) => {
  const dragControls = useDragControls();
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(cat.name);

  useEffect(() => {
    setEditName(cat.name);
  }, [cat.name]);

  const tagColor = resolveCategoryColor(cat, palettes);

  const toggleEdit = () => {
    if (editing && editName.trim() && editName.trim() !== cat.name) {
      onUpdate({ ...cat, name: editName.trim() });
    }
    setEditing((v) => !v);
  };

  return (
    <Reorder.Item
      value={cat}
      dragListener={false}
      dragControls={dragControls}
      whileDrag={{
        scale: 1.025,
        boxShadow: '0 16px 38px rgba(0, 0, 0, 0.72)',
        zIndex: 25,
      }}
      transition={SHEET_SPRING}
      className={`cat-manage-card ${cat.hidden ? 'is-hidden' : ''} ${editing ? 'is-editing-card' : ''}`}
      style={{ listStyle: 'none' }}
    >
      <div className="cat-manage-top">
        <div className="cat-manage-left">
          <button
            type="button"
            className="cat-drag-handle"
            onPointerDown={(e) => dragControls.start(e)}
            aria-label="ドラッグで並び替え"
          >
            <GripVertical size={16} />
          </button>

          <span className="cat-order-num num-font">{index + 1}</span>

          <button
            type="button"
            className="cat-color-dot-btn"
            onClick={toggleEdit}
            aria-label="色を変更"
            style={{
              background: tagColor,
              boxShadow: cat.hidden ? 'none' : `0 0 10px ${tagColor}66`,
              opacity: cat.hidden ? 0.42 : 1,
            }}
          />

          <button
            type="button"
            className="cat-name-tap-btn"
            onClick={toggleEdit}
          >
            <span className="cat-manage-name">{cat.name}</span>
          </button>

          {cat.hidden && <span className="cat-hidden-badge">非表示</span>}
        </div>

        <div className="cat-manage-actions">
          <button
            type="button"
            className="cat-icon-btn"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            aria-label="上へ移動"
          >
            <ChevronUp size={16} />
          </button>

          <button
            type="button"
            className="cat-icon-btn"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            aria-label="下へ移動"
          >
            <ChevronDown size={16} />
          </button>

          <button
            type="button"
            className={`cat-icon-btn ${cat.hidden ? 'muted' : 'active-eye'}`}
            onClick={() => onUpdate({ ...cat, hidden: !cat.hidden })}
            aria-label={cat.hidden ? '表示する' : '非表示にする'}
          >
            {cat.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>

          <button
            type="button"
            className={`cat-icon-btn ${editing ? 'is-editing-btn' : ''}`}
            onClick={toggleEdit}
            aria-label="編集"
          >
            <Pencil size={13} />
          </button>

          <button
            type="button"
            className="cat-icon-btn danger"
            onClick={onDelete}
            aria-label="削除"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {editing && (
        <motion.div
          className="cat-inline-edit-panel"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
        >
          <input
            type="text"
            className="glass-input"
            placeholder="タグ名"
            value={editName}
            onChange={(e) => {
              const val = e.target.value;
              setEditName(val);
              if (val.trim()) {
                onUpdate({ ...cat, name: val.trim() });
              }
            }}
            onBlur={() => {
              if (!editName.trim()) {
                setEditName(cat.name);
              }
            }}
          />

          <TagColorPicker
            palettes={palettes}
            selectedPaletteId={cat.paletteId}
            customColor={cat.customColor}
            onSelectPreset={(pid) => {
              onUpdate({
                ...cat,
                paletteId: pid,
                customColor: undefined,
              });
            }}
            onChangeCustomColor={(hex) => {
              onUpdate({
                ...cat,
                customColor: hex,
              });
            }}
            onUpdatePresetColor={(pid, hex) => {
              onUpdatePresetColor(pid, hex);
              onUpdate({
                ...cat,
                paletteId: pid,
                customColor: undefined,
              });
            }}
            onResetPresets={onResetPresets}
          />

          <div className="inline-editor-footer">
            <button
              type="button"
              className="sheet-btn-save"
              style={{ height: 38, fontSize: '0.82rem', width: '100%' }}
              onClick={toggleEdit}
            >
              <Check size={14} strokeWidth={2.6} />
              完了
            </button>
          </div>
        </motion.div>
      )}
    </Reorder.Item>
  );
};

interface CategorySheetProps {
  open: boolean;
  categories: Category[];
  palettes: ColorPalette[];
  onClose: () => void;
  onAddCategory: (
    name: string,
    paletteId: string,
    customColor?: string
  ) => Category;
  onUpdateCategory: (updated: Category) => void;
  onReorderCategories: (nextCategories: Category[]) => void;
  onDeleteCategory: (categoryId: string) => void;
  onUpdatePresetColor: (paletteId: string, hex: string) => void;
  onResetPresets: () => void;
}

export const CategorySheet: React.FC<CategorySheetProps> = ({
  open,
  categories,
  palettes,
  onClose,
  onAddCategory,
  onUpdateCategory,
  onReorderCategories,
  onDeleteCategory,
  onUpdatePresetColor,
  onResetPresets,
}) => {
  const [name, setName] = useState('');
  const [paletteId, setPaletteId] = useState(
    palettes[0]?.id ?? 'acid-lime'
  );
  const [customColor, setCustomColor] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (open) {
      setName('');
      setCustomColor(undefined);
    }
  }, [open]);

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onReorderCategories(next);
  };

  return (
    <SheetShell
      open={open}
      onClose={onClose}
      elevated
      footer={
        <button type="button" className="sheet-btn-close" onClick={onClose}>
          <X size={17} />
          閉じる
        </button>
      }
    >
      {categories.length > 0 && (
        <Reorder.Group
          axis="y"
          values={categories}
          onReorder={onReorderCategories}
          className="sheet-list"
          style={{ margin: 0, padding: 0 }}
        >
          {categories.map((cat, idx) => (
            <CategoryRowItem
              key={cat.id}
              cat={cat}
              palettes={palettes}
              index={idx}
              total={categories.length}
              onMove={(delta) => handleMove(idx, delta)}
              onUpdate={onUpdateCategory}
              onDelete={() => onDeleteCategory(cat.id)}
              onUpdatePresetColor={onUpdatePresetColor}
              onResetPresets={onResetPresets}
            />
          ))}
        </Reorder.Group>
      )}

      <div className="inline-new-cat-box">
        <input
          type="text"
          className="glass-input"
          placeholder="タグ名"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <TagColorPicker
          palettes={palettes}
          selectedPaletteId={paletteId}
          customColor={customColor}
          onSelectPreset={(pid) => {
            setPaletteId(pid);
            setCustomColor(undefined);
          }}
          onChangeCustomColor={(hex) => setCustomColor(hex)}
          onUpdatePresetColor={(pid, hex) => {
            onUpdatePresetColor(pid, hex);
            setCustomColor(undefined);
          }}
          onResetPresets={onResetPresets}
        />

        <button
          type="button"
          className="sheet-btn-save"
          style={{
            height: 44,
            width: '100%',
            flex: 'none',
          }}
          disabled={!name.trim()}
          onClick={() => {
            const trimmed = name.trim();
            if (!trimmed) return;
            onAddCategory(trimmed, paletteId, customColor);
            setName('');
            setCustomColor(undefined);
          }}
        >
          <Plus size={16} strokeWidth={2.5} />
          追加
        </button>
      </div>
    </SheetShell>
  );
};

/* 4. Date Selector Bottom Sheet */
interface DateSheetProps {
  open: boolean;
  selectedDate: string;
  todayKey: string;
  onClose: () => void;
  onSelectDate: (dateKey: string) => void;
}

export const DateSheet: React.FC<DateSheetProps> = ({
  open,
  selectedDate,
  todayKey,
  onClose,
  onSelectDate,
}) => {
  const nearbyDates = [-3, -2, -1, 0, 1, 2, 3].map((offset) =>
    shiftDateKey(selectedDate, offset)
  );

  return (
    <SheetShell
      open={open}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="sheet-btn-close" onClick={onClose}>
            <X size={17} />
            閉じる
          </button>
          {selectedDate !== todayKey && (
            <button
              type="button"
              className="sheet-btn-save"
              onClick={() => {
                onSelectDate(todayKey);
                onClose();
              }}
            >
              今日
            </button>
          )}
        </>
      }
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          gap: 6,
        }}
      >
        {nearbyDates.map((dKey) => {
          const disp = formatDisplayDate(dKey);
          const active = dKey === selectedDate;
          const isToday = dKey === todayKey;
          return (
            <motion.button
              key={dKey}
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                onSelectDate(dKey);
                onClose();
              }}
              style={{
                padding: '10px 4px',
                borderRadius: 18,
                border: active
                  ? '1.5px solid rgba(255, 255, 255, 0.85)'
                  : isToday
                    ? '1px solid rgba(255, 255, 255, 0.32)'
                    : '1px solid rgba(255, 255, 255, 0.09)',
                background: active
                  ? 'rgba(255, 255, 255, 0.16)'
                  : 'rgba(255, 255, 255, 0.04)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
                cursor: 'pointer',
              }}
            >
              <span
                style={{
                  fontSize: '0.72rem',
                  opacity: 0.72,
                  fontWeight: 700,
                }}
              >
                {disp.weekday}
              </span>
              <span
                className="num-font"
                style={{ fontSize: '0.88rem', fontWeight: 700 }}
              >
                {disp.monthDay.split('.')[1]}
              </span>
            </motion.button>
          );
        })}
      </div>

      <input
        type="date"
        className="glass-input time-input num-font"
        value={selectedDate}
        onChange={(e) => {
          if (e.target.value) {
            onSelectDate(e.target.value);
            onClose();
          }
        }}
      />
    </SheetShell>
  );
};

/* 5. Add Checklist Item Bottom Sheet */
interface AddChecklistSheetProps {
  open: boolean;
  defaultCategoryId: string;
  categories: Category[];
  palettes: ColorPalette[];
  onClose: () => void;
  onSave: (draft: {
    title: string;
    categoryId: string;
    memo: string;
    pinned?: boolean;
  }) => void;
  onAddCategory: (
    name: string,
    paletteId: string,
    customColor?: string
  ) => Category;
  onUpdatePresetColor: (paletteId: string, hex: string) => void;
  onResetPresets: () => void;
  onOpenTagManager: () => void;
}

export const AddChecklistSheet: React.FC<AddChecklistSheetProps> = ({
  open,
  defaultCategoryId,
  categories,
  palettes,
  onClose,
  onSave,
  onAddCategory,
  onUpdatePresetColor,
  onResetPresets,
  onOpenTagManager,
}) => {
  const [draft, setDraft] = useState<ScheduleDraft>({
    startTime: '09:00',
    endTime: '10:00',
    title: '',
    categoryId: defaultCategoryId,
    memo: '',
    pinned: false,
  });

  useEffect(() => {
    if (open) {
      setDraft({
        startTime: '09:00',
        endTime: '10:00',
        title: '',
        categoryId: defaultCategoryId,
        memo: '',
        pinned: false,
      });
    }
  }, [open, defaultCategoryId]);

  const handleConfirm = () => {
    if (!draft.title.trim()) return;
    onSave({
      title: draft.title.trim(),
      categoryId: draft.categoryId,
      memo: draft.memo,
      pinned: Boolean(draft.pinned),
    });
    onClose();
  };

  return (
    <SheetShell
      open={open}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="sheet-btn-close" onClick={onClose}>
            <X size={17} />
            閉じる
          </button>
          <button
            type="button"
            className="sheet-btn-save"
            disabled={!draft.title.trim()}
            onClick={handleConfirm}
          >
            <Check size={18} strokeWidth={2.6} />
            保存
          </button>
        </>
      }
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
    </SheetShell>
  );
};
