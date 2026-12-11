import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, Reorder, useDragControls } from 'framer-motion';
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
  PALETTES,
  SchedulePattern,
  getPaletteById,
} from '../types';
import { formatDisplayDate, shiftDateKey } from '../storage';
import { ScheduleDraft, ScheduleEditorFields } from './ScheduleEditorFields';

const SHEET_SPRING = { type: 'spring' as const, stiffness: 320, damping: 28 };

interface SheetShellProps {
  open: boolean;
  onClose: () => void;
  footer: React.ReactNode;
  children: React.ReactNode;
}

const SheetShell: React.FC<SheetShellProps> = ({
  open,
  onClose,
  footer,
  children,
}) => {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
        >
          <motion.div
            className="bottom-sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={SHEET_SPRING}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grabber" />
            <div className="sheet-body">{children}</div>
            <div className="sheet-footer">{footer}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* 1. Add Schedule Bottom Sheet */
interface AddScheduleSheetProps {
  open: boolean;
  initialStartTime: string;
  initialEndTime: string;
  defaultCategoryId: string;
  categories: Category[];
  accentPalette: ColorPalette;
  onClose: () => void;
  onSave: (draft: ScheduleDraft) => void;
  onAddCategory: (name: string, paletteId: string) => Category;
  onPreviewPalette: (palette: ColorPalette) => void;
}

export const AddScheduleSheet: React.FC<AddScheduleSheetProps> = ({
  open,
  initialStartTime,
  initialEndTime,
  defaultCategoryId,
  categories,
  accentPalette,
  onClose,
  onSave,
  onAddCategory,
  onPreviewPalette,
}) => {
  const [draft, setDraft] = useState<ScheduleDraft>({
    startTime: initialStartTime,
    endTime: initialEndTime,
    title: '',
    categoryId: defaultCategoryId,
    memo: '',
  });

  useEffect(() => {
    if (open) {
      setDraft({
        startTime: initialStartTime,
        endTime: initialEndTime,
        title: '',
        categoryId: defaultCategoryId,
        memo: '',
      });
    }
  }, [open, initialStartTime, initialEndTime, defaultCategoryId]);

  const selectedCat = categories.find((c) => c.id === draft.categoryId);
  const btnPalette = selectedCat
    ? getPaletteById(selectedCat.paletteId)
    : accentPalette;

  const handleConfirm = () => {
    if (!draft.title.trim()) return;
    onSave({
      ...draft,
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
            style={{
              background: `linear-gradient(135deg, ${btnPalette.primary}, ${btnPalette.secondary})`,
            }}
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
        onChange={setDraft}
        onAddCategory={onAddCategory}
        onPreviewPalette={onPreviewPalette}
        autoFocusTitle
      />
    </SheetShell>
  );
};

/* 2. Pattern (My Pattern) Bottom Sheet */
interface PatternSheetProps {
  open: boolean;
  patterns: SchedulePattern[];
  activePatternId: string | null;
  accentPalette: ColorPalette;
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
  accentPalette,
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
      {patterns.length > 0 && (
        <div className="sheet-list">
          {patterns.map((pat) => {
            const isCurrentEditing = activePatternId === pat.id;
            return (
              <div
                key={pat.id}
                className="sheet-list-card"
                style={
                  isCurrentEditing
                    ? {
                        borderColor: `${accentPalette.primary}88`,
                        background: `${accentPalette.primary}14`,
                      }
                    : undefined
                }
              >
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
                      className="mini-action-btn"
                      onClick={() => {
                        onApplyPatternToDate(pat.id);
                        onClose();
                      }}
                      style={{
                        color: accentPalette.primary,
                        borderColor: `${accentPalette.primary}55`,
                        background: `${accentPalette.primary}16`,
                      }}
                    >
                      適用
                    </button>
                  )}
                  <button
                    type="button"
                    className="mini-action-btn"
                    onClick={() => {
                      onEditPattern(pat.id);
                      onClose();
                    }}
                  >
                    編集
                  </button>
                  <button
                    type="button"
                    className="mini-action-btn danger"
                    onClick={() => onDeletePattern(pat.id)}
                    aria-label="削除"
                  >
                    <Trash2 size={13} />
                  </button>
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
              background: `linear-gradient(135deg, ${accentPalette.primary}, ${accentPalette.secondary})`,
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

/* 3. Category Manage Bottom Sheet */
interface CategoryRowProps {
  cat: Category;
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  onUpdate: (updated: Category) => void;
  onDelete: () => void;
  onPreviewPalette: (palette: ColorPalette) => void;
}

const CategoryRowItem: React.FC<CategoryRowProps> = ({
  cat,
  index,
  total,
  onMove,
  onUpdate,
  onDelete,
  onPreviewPalette,
}) => {
  const dragControls = useDragControls();
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(cat.name);
  const [editPaletteId, setEditPaletteId] = useState(cat.paletteId);

  const pal = getPaletteById(editing ? editPaletteId : cat.paletteId);

  const openEdit = () => {
    setEditName(cat.name);
    setEditPaletteId(cat.paletteId);
    setEditing(true);
  };

  const saveEdit = () => {
    const trimmed = editName.trim();
    if (!trimmed) return;
    onUpdate({
      ...cat,
      name: trimmed,
      paletteId: editPaletteId,
    });
    setEditing(false);
  };

  return (
    <Reorder.Item
      value={cat}
      dragListener={false}
      dragControls={dragControls}
      transition={SHEET_SPRING}
      className={`cat-manage-card ${cat.hidden ? 'is-hidden' : ''}`}
      style={{ listStyle: 'none' }}
    >
      <div className="cat-manage-top">
        <div className="cat-manage-left">
          <button
            type="button"
            className="cat-drag-handle"
            onPointerDown={(e) => dragControls.start(e)}
            aria-label="並び替え"
          >
            <GripVertical size={16} />
          </button>

          <span
            className="cat-dot"
            style={{
              width: 11,
              height: 11,
              background: `linear-gradient(135deg, ${pal.primary}, ${pal.secondary})`,
              boxShadow: cat.hidden ? 'none' : `0 0 10px ${pal.primary}`,
              opacity: cat.hidden ? 0.45 : 1,
            }}
          />

          <span className="cat-manage-name">{cat.name}</span>

          {cat.hidden && <span className="cat-hidden-badge">非表示</span>}
        </div>

        <div className="cat-manage-actions">
          <button
            type="button"
            className="cat-icon-btn"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            aria-label="上へ"
          >
            <ChevronUp size={15} />
          </button>

          <button
            type="button"
            className="cat-icon-btn"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            aria-label="下へ"
          >
            <ChevronDown size={15} />
          </button>

          <button
            type="button"
            className={`cat-icon-btn ${cat.hidden ? 'muted' : 'active-eye'}`}
            onClick={() => onUpdate({ ...cat, hidden: !cat.hidden })}
            aria-label={cat.hidden ? '表示する' : '非表示にする'}
            style={
              !cat.hidden
                ? {
                    color: pal.primary,
                    borderColor: `${pal.primary}44`,
                    background: `${pal.primary}14`,
                  }
                : undefined
            }
          >
            {cat.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>

          <button
            type="button"
            className="cat-icon-btn"
            onClick={() => (editing ? setEditing(false) : openEdit())}
            aria-label="編集"
            style={
              editing
                ? {
                    borderColor: 'rgba(255,255,255,0.4)',
                    background: 'rgba(255,255,255,0.16)',
                  }
                : undefined
            }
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

      <AnimatePresence initial={false}>
        {editing && (
          <motion.div
            className="cat-inline-edit-panel"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={SHEET_SPRING}
          >
            <input
              type="text"
              className="glass-input"
              placeholder="カテゴリー名"
              value={editName}
              autoFocus
              onChange={(e) => setEditName(e.target.value)}
            />
            <div className="palette-swatches-row">
              {PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`palette-swatch-btn ${editPaletteId === p.id ? 'selected' : ''}`}
                  style={{
                    background: `linear-gradient(135deg, ${p.primary}, ${p.secondary})`,
                  }}
                  onClick={() => {
                    setEditPaletteId(p.id);
                    onPreviewPalette(p);
                  }}
                  aria-label={p.id}
                />
              ))}
            </div>
            <div className="inline-editor-footer">
              <button
                type="button"
                className="sheet-btn-close"
                style={{ height: 38, fontSize: '0.82rem' }}
                onClick={() => setEditing(false)}
              >
                閉じる
              </button>
              <button
                type="button"
                className="sheet-btn-save"
                style={{
                  height: 38,
                  fontSize: '0.82rem',
                  background: `linear-gradient(135deg, ${pal.primary}, ${pal.secondary})`,
                }}
                disabled={!editName.trim()}
                onClick={saveEdit}
              >
                <Check size={14} strokeWidth={2.6} />
                保存
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
};

interface CategorySheetProps {
  open: boolean;
  categories: Category[];
  accentPalette: ColorPalette;
  onClose: () => void;
  onAddCategory: (name: string, paletteId: string) => Category;
  onUpdateCategory: (updated: Category) => void;
  onReorderCategories: (nextCategories: Category[]) => void;
  onDeleteCategory: (categoryId: string) => void;
  onPreviewPalette: (palette: ColorPalette) => void;
}

export const CategorySheet: React.FC<CategorySheetProps> = ({
  open,
  categories,
  onClose,
  onAddCategory,
  onUpdateCategory,
  onReorderCategories,
  onDeleteCategory,
  onPreviewPalette,
}) => {
  const [name, setName] = useState('');
  const [paletteId, setPaletteId] = useState(PALETTES[0].id);

  useEffect(() => {
    if (open) setName('');
  }, [open]);

  const activePal = getPaletteById(paletteId);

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
              index={idx}
              total={categories.length}
              onMove={(delta) => handleMove(idx, delta)}
              onUpdate={onUpdateCategory}
              onDelete={() => onDeleteCategory(cat.id)}
              onPreviewPalette={onPreviewPalette}
            />
          ))}
        </Reorder.Group>
      )}

      <div className="inline-new-cat-box">
        <input
          type="text"
          className="glass-input"
          placeholder="カテゴリー名"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="palette-swatches-row">
          {PALETTES.map((pal) => (
            <button
              key={pal.id}
              type="button"
              className={`palette-swatch-btn ${paletteId === pal.id ? 'selected' : ''}`}
              style={{
                background: `linear-gradient(135deg, ${pal.primary}, ${pal.secondary})`,
              }}
              onClick={() => {
                setPaletteId(pal.id);
                onPreviewPalette(pal);
              }}
              aria-label={pal.id}
            />
          ))}
        </div>
        <button
          type="button"
          className="sheet-btn-save"
          style={{
            height: 44,
            width: '100%',
            flex: 'none',
            background: `linear-gradient(135deg, ${activePal.primary}, ${activePal.secondary})`,
          }}
          disabled={!name.trim()}
          onClick={() => {
            const trimmed = name.trim();
            if (!trimmed) return;
            onAddCategory(trimmed, paletteId);
            setName('');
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
  accentPalette: ColorPalette;
  onClose: () => void;
  onSelectDate: (dateKey: string) => void;
}

export const DateSheet: React.FC<DateSheetProps> = ({
  open,
  selectedDate,
  todayKey,
  accentPalette,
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
              style={{
                background: `linear-gradient(135deg, ${accentPalette.primary}, ${accentPalette.secondary})`,
              }}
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
            <button
              key={dKey}
              type="button"
              onClick={() => {
                onSelectDate(dKey);
                onClose();
              }}
              style={{
                padding: '10px 4px',
                borderRadius: 18,
                border: active
                  ? `1.5px solid ${accentPalette.primary}`
                  : isToday
                    ? '1px solid rgba(255,255,255,0.32)'
                    : '1px solid rgba(255,255,255,0.1)',
                background: active
                  ? `linear-gradient(160deg, ${accentPalette.primary}30, ${accentPalette.secondary}28)`
                  : 'rgba(255,255,255,0.05)',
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
              <span className="num-font" style={{ fontSize: '0.88rem', fontWeight: 700 }}>
                {disp.monthDay.split('.')[1]}
              </span>
            </button>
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
  accentPalette: ColorPalette;
  onClose: () => void;
  onSave: (draft: { title: string; categoryId: string; memo: string }) => void;
  onAddCategory: (name: string, paletteId: string) => Category;
  onPreviewPalette: (palette: ColorPalette) => void;
}

export const AddChecklistSheet: React.FC<AddChecklistSheetProps> = ({
  open,
  defaultCategoryId,
  categories,
  accentPalette,
  onClose,
  onSave,
  onAddCategory,
  onPreviewPalette,
}) => {
  const [draft, setDraft] = useState<ScheduleDraft>({
    startTime: '09:00',
    endTime: '10:00',
    title: '',
    categoryId: defaultCategoryId,
    memo: '',
  });

  useEffect(() => {
    if (open) {
      setDraft({
        startTime: '09:00',
        endTime: '10:00',
        title: '',
        categoryId: defaultCategoryId,
        memo: '',
      });
    }
  }, [open, defaultCategoryId]);

  const selectedCat = categories.find((c) => c.id === draft.categoryId);
  const btnPalette = selectedCat
    ? getPaletteById(selectedCat.paletteId)
    : accentPalette;

  const handleConfirm = () => {
    if (!draft.title.trim()) return;
    onSave({
      title: draft.title.trim(),
      categoryId: draft.categoryId,
      memo: draft.memo,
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
            style={{
              background: `linear-gradient(135deg, ${btnPalette.primary}, ${btnPalette.secondary})`,
            }}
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
        onChange={setDraft}
        onAddCategory={onAddCategory}
        onPreviewPalette={onPreviewPalette}
        autoFocusTitle
        showTimeRange={false}
        titlePlaceholder="項目名"
      />
    </SheetShell>
  );
};
