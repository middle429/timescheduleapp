import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Plus, Trash2, X } from 'lucide-react';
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
interface CategorySheetProps {
  open: boolean;
  categories: Category[];
  accentPalette: ColorPalette;
  onClose: () => void;
  onAddCategory: (name: string, paletteId: string) => Category;
  onDeleteCategory: (categoryId: string) => void;
  onPreviewPalette: (palette: ColorPalette) => void;
}

export const CategorySheet: React.FC<CategorySheetProps> = ({
  open,
  categories,
  onClose,
  onAddCategory,
  onDeleteCategory,
  onPreviewPalette,
}) => {
  const [name, setName] = useState('');
  const [paletteId, setPaletteId] = useState(PALETTES[0].id);

  useEffect(() => {
    if (open) setName('');
  }, [open]);

  const activePal = getPaletteById(paletteId);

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
        <div className="sheet-list">
          {categories.map((cat) => {
            const pal = getPaletteById(cat.paletteId);
            return (
              <div key={cat.id} className="sheet-list-card">
                <div className="sheet-list-title">
                  <span
                    className="cat-dot"
                    style={{
                      width: 11,
                      height: 11,
                      background: `linear-gradient(135deg, ${pal.primary}, ${pal.secondary})`,
                      boxShadow: `0 0 10px ${pal.primary}`,
                    }}
                  />
                  <span>{cat.name}</span>
                </div>
                <button
                  type="button"
                  className="mini-action-btn danger"
                  onClick={() => onDeleteCategory(cat.id)}
                >
                  <Trash2 size={13} />
                  削除
                </button>
              </div>
            );
          })}
        </div>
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
