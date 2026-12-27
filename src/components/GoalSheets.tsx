import React, { useEffect, useState } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ColorPalette } from '../types';
import { formatDateKey, generateId } from '../storage';
import { SheetShell } from './BottomSheets';
import { TagColorPicker } from './TagColorPicker';

/* =========================================================
   1. Add Goal Domain Bottom Sheet (分野・目標の追加)
   ========================================================= */
interface AddGoalDomainSheetProps {
  open: boolean;
  palettes: ColorPalette[];
  onClose: () => void;
  onAdd: (payload: {
    name: string;
    goal: string;
    paletteId: string;
    customColor?: string;
  }) => void;
  onUpdatePresetColor: (paletteId: string, hex: string) => void;
  onResetPresets: () => void;
}

export const AddGoalDomainSheet: React.FC<AddGoalDomainSheetProps> = ({
  open,
  palettes,
  onClose,
  onAdd,
  onUpdatePresetColor,
  onResetPresets,
}) => {
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [paletteId, setPaletteId] = useState(
    palettes[0]?.id ?? 'acid-lime'
  );
  const [customColor, setCustomColor] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (open) {
      setName('');
      setGoal('');
      setCustomColor(undefined);
    }
  }, [open]);

  const handleSave = () => {
    if (!name.trim()) return;
    onAdd({
      name: name.trim(),
      goal: goal.trim(),
      paletteId,
      customColor,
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
            disabled={!name.trim()}
            onClick={handleSave}
          >
            <Check size={18} strokeWidth={2.6} />
            保存
          </button>
        </>
      }
    >
      <input
        type="text"
        className="glass-input"
        placeholder="項目名"
        value={name}
        autoFocus
        onChange={(e) => setName(e.target.value)}
      />

      <textarea
        className="glass-textarea"
        rows={3}
        placeholder="目標"
        value={goal}
        onChange={(e) => setGoal(e.target.value)}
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
    </SheetShell>
  );
};

/* =========================================================
   2. Log Goal Session Bottom Sheet (振り返り・メモ記録)
   ========================================================= */
interface DraftReflectionEntry {
  id: string;
  category: string;
  text: string;
}

interface LogGoalSessionSheetProps {
  open: boolean;
  subCategories: string[];
  initialSubCategory?: string;
  defaultDate?: string;
  onAddSubCategory: (cat: string) => void;
  onOpenSubCategoryManager: () => void;
  onClose: () => void;
  onSaveSession: (payload: {
    date: string;
    note: string;
    reflections: { category: string; text: string }[];
  }) => void;
}

export const LogGoalSessionSheet: React.FC<LogGoalSessionSheetProps> = ({
  open,
  subCategories,
  initialSubCategory = '',
  defaultDate,
  onAddSubCategory,
  onOpenSubCategoryManager,
  onClose,
  onSaveSession,
}) => {
  const [date, setDate] = useState(() => defaultDate || formatDateKey(new Date()));
  const [note, setNote] = useState('');
  const [items, setItems] = useState<DraftReflectionEntry[]>([]);
  const [addingCatForId, setAddingCatForId] = useState<string | null>(null);
  const [newCatName, setNewCatName] = useState('');

  useEffect(() => {
    if (open) {
      setDate(defaultDate || formatDateKey(new Date()));
      setNote('');
      setItems([
        {
          id: `draft-${generateId()}`,
          category: initialSubCategory,
          text: '',
        },
      ]);
      setAddingCatForId(null);
      setNewCatName('');
    }
  }, [open, initialSubCategory, defaultDate]);

  const addReflectionField = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `draft-${generateId()}`,
        category: initialSubCategory,
        text: '',
      },
    ]);
  };

  const updateField = (id: string, patch: Partial<DraftReflectionEntry>) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...patch } : it))
    );
  };

  const removeField = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const commitNewSubCategory = (targetId: string) => {
    const trimmed = newCatName.trim();
    if (trimmed) {
      onAddSubCategory(trimmed);
      updateField(targetId, { category: trimmed });
    }
    setNewCatName('');
    setAddingCatForId(null);
  };

  const canSave =
    note.trim().length > 0 || items.some((it) => it.text.trim().length > 0);

  const handleSave = () => {
    const validReflections = items
      .map((it) => ({ category: it.category, text: it.text.trim() }))
      .filter((it) => it.text.length > 0);
    if (validReflections.length === 0 && !note.trim()) return;
    onSaveSession({
      date: date || formatDateKey(new Date()),
      note: note.trim(),
      reflections: validReflections,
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
            disabled={!canSave}
            onClick={handleSave}
          >
            <Check size={18} strokeWidth={2.6} />
            保存
          </button>
        </>
      }
    >
      <input
        type="date"
        className="glass-input time-input num-font"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        aria-label="日付"
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {items.map((item, idx) => (
          <div key={item.id} className="inline-new-cat-box">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div className="category-choices-wrap" style={{ flex: 1 }}>
                <button
                  type="button"
                  className={`cat-filter-pill ${item.category === '' ? 'is-active-pill' : ''}`}
                  onClick={() => updateField(item.id, { category: '' })}
                >
                  未分類
                </button>

                {subCategories.map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    className={`cat-filter-pill ${item.category === sub ? 'is-active-pill' : ''}`}
                    onClick={() => updateField(item.id, { category: sub })}
                  >
                    {sub}
                  </button>
                ))}

                <button
                  type="button"
                  className={`cat-filter-pill ${addingCatForId === item.id ? 'is-active-pill' : ''}`}
                  onClick={() =>
                    setAddingCatForId(
                      addingCatForId === item.id ? null : item.id
                    )
                  }
                  aria-label="カテゴリー追加"
                >
                  <Plus size={14} />
                </button>

                {idx === 0 && (
                  <button
                    type="button"
                    className="cat-filter-pill"
                    onClick={onOpenSubCategoryManager}
                    aria-label="カテゴリー順序編集"
                    title="カテゴリー順序編集"
                  >
                    <ArrowUpDown size={13} />
                  </button>
                )}
              </div>

              {items.length > 1 && (
                <button
                  type="button"
                  className="cat-icon-btn danger"
                  onClick={() => removeField(item.id)}
                  aria-label="削除"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>

            {addingCatForId === item.id && (
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  className="glass-input"
                  style={{ padding: '9px 12px', fontSize: '0.88rem' }}
                  placeholder="カテゴリー名"
                  value={newCatName}
                  autoFocus
                  onChange={(e) => setNewCatName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitNewSubCategory(item.id);
                    }
                  }}
                />
                <button
                  type="button"
                  className="mini-action-btn is-primary-subtle"
                  onClick={() => commitNewSubCategory(item.id)}
                >
                  追加
                </button>
              </div>
            )}

            <textarea
              className="glass-textarea"
              rows={3}
              autoFocus={idx === 0}
              placeholder="振り返り"
              value={item.text}
              onChange={(e) => updateField(item.id, { text: e.target.value })}
            />
          </div>
        ))}
      </div>

      <button
        type="button"
        className="goal-add-reflection-btn"
        onClick={addReflectionField}
      >
        <Plus size={15} />
        振り返りを追加
      </button>

      <textarea
        className="glass-textarea"
        rows={2}
        placeholder="メモ"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
    </SheetShell>
  );
};

/* =========================================================
   3. Domain Sub-Category Order & Name Sheet (分野内タグ編集)
   ========================================================= */
interface SubCatRowProps {
  name: string;
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  onRename: (oldName: string, newName: string) => void;
  onDelete: (name: string) => void;
}

const SubCatRowItem: React.FC<SubCatRowProps> = ({
  name,
  index,
  total,
  onMove,
  onRename,
  onDelete,
}) => {
  const dragControls = useDragControls();
  const [draft, setDraft] = useState(name);

  useEffect(() => {
    setDraft(name);
  }, [name]);

  const commitRename = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      setDraft(name);
      return;
    }
    if (trimmed !== name) {
      onRename(name, trimmed);
    }
  };

  return (
    <Reorder.Item
      value={name}
      dragListener={false}
      dragControls={dragControls}
      className="cat-manage-card"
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

          <input
            type="text"
            className="subcat-inline-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              }
            }}
          />
        </div>

        <div className="cat-manage-actions">
          <button
            type="button"
            className="cat-icon-btn"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            aria-label="上へ"
          >
            <ChevronUp size={16} />
          </button>
          <button
            type="button"
            className="cat-icon-btn"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            aria-label="下へ"
          >
            <ChevronDown size={16} />
          </button>
          <button
            type="button"
            className="cat-icon-btn danger"
            onClick={() => onDelete(name)}
            aria-label="削除"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </Reorder.Item>
  );
};

interface GoalSubCategorySheetProps {
  open: boolean;
  subCategories: string[];
  onClose: () => void;
  onAddSubCategory: (cat: string) => void;
  onRenameSubCategory: (oldName: string, newName: string) => void;
  onReorderSubCategories: (next: string[]) => void;
  onDeleteSubCategory: (cat: string) => void;
}

export const GoalSubCategorySheet: React.FC<GoalSubCategorySheetProps> = ({
  open,
  subCategories,
  onClose,
  onAddSubCategory,
  onRenameSubCategory,
  onReorderSubCategories,
  onDeleteSubCategory,
}) => {
  const [newName, setNewName] = useState('');

  useEffect(() => {
    if (open) setNewName('');
  }, [open]);

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= subCategories.length) return;
    const next = [...subCategories];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onReorderSubCategories(next);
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
      {subCategories.length > 0 && (
        <Reorder.Group
          axis="y"
          values={subCategories}
          onReorder={onReorderSubCategories}
          className="sheet-list"
          style={{ margin: 0, padding: 0 }}
        >
          {subCategories.map((cat, idx) => (
            <SubCatRowItem
              key={cat}
              name={cat}
              index={idx}
              total={subCategories.length}
              onMove={(delta) => handleMove(idx, delta)}
              onRename={onRenameSubCategory}
              onDelete={onDeleteSubCategory}
            />
          ))}
        </Reorder.Group>
      )}

      <div className="inline-new-cat-box">
        <input
          type="text"
          className="glass-input"
          placeholder="カテゴリー名"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <button
          type="button"
          className="sheet-btn-save"
          style={{ height: 42, width: '100%', flex: 'none' }}
          disabled={!newName.trim()}
          onClick={() => {
            const trimmed = newName.trim();
            if (!trimmed) return;
            onAddSubCategory(trimmed);
            setNewName('');
          }}
        >
          <Plus size={16} strokeWidth={2.5} />
          追加
        </button>
      </div>
    </SheetShell>
  );
};
