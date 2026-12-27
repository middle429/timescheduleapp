import React, { useState } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  ColorPalette,
  GoalDomain,
  GoalReflectionItem,
  resolveCategoryColor,
} from '../types';
import { useCardLongPress } from '../hooks/useCardLongPress';
import { CheckNodeButton, GlassSheenSweep } from './MotionEffects';
import { TagColorPicker } from './TagColorPicker';

const SPRING = { type: 'spring' as const, stiffness: 360, damping: 29 };

/* =========================================================
   1. Goal Domain List View (分野・目標一覧)
   ========================================================= */
interface GoalDomainListViewProps {
  domains: GoalDomain[];
  palettes: ColorPalette[];
  onSelectDomain: (domainId: string) => void;
  onMoveDomain: (index: number, delta: -1 | 1) => void;
  onDeleteDomain: (domainId: string) => void;
  onOpenAddDomain: () => void;
}

export const GoalDomainListView: React.FC<GoalDomainListViewProps> = ({
  domains,
  palettes,
  onSelectDomain,
  onMoveDomain,
  onDeleteDomain,
  onOpenAddDomain,
}) => {
  const [sheenMap, setSheenMap] = useState<Record<string, number>>({});
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);

  if (domains.length === 0) {
    return (
      <motion.div
        layout
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={SPRING}
        className="empty-slot-placeholder"
      >
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          className="empty-add-trigger"
          onClick={onOpenAddDomain}
        >
          <Plus size={18} />
          追加
        </motion.button>
      </motion.div>
    );
  }

  return (
    <LayoutGroup id="goal-domains-list">
      <div className="timeline-list">
        {domains.map((domain, idx) => {
          const domainColor = resolveCategoryColor(domain, palettes);
          const activeItems = domain.reflections.filter(
            (r) => r.status === 'active'
          );
          const latestItem = activeItems[0];

          return (
            <motion.div
              key={domain.id}
              layout="position"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={SPRING}
              whileTap={{ scale: 0.985 }}
              onClick={() => {
                setSheenMap((m) => ({
                  ...m,
                  [domain.id]: (m[domain.id] ?? 0) + 1,
                }));
                onSelectDomain(domain.id);
              }}
              className="glass-card goal-domain-card"
            >
                <GlassSheenSweep triggerKey={sheenMap[domain.id] ?? 0} />

                <div
                  className="glass-card-accent-bar"
                  style={{ background: domainColor, opacity: 0.85 }}
                />

                <div className="goal-domain-header">
                  <div className="goal-domain-title-row">
                    <span
                      className="cat-dot"
                      style={{
                        width: 10,
                        height: 10,
                        background: domainColor,
                        boxShadow: `0 0 10px ${domainColor}80`,
                      }}
                    />
                    <span className="goal-domain-name">{domain.name}</span>
                  </div>

                  <div className="goal-domain-meta-right">
                    {activeItems.length > 0 && (
                      <span
                        className="sheet-count-badge num-font"
                        style={{
                          border: `1px solid ${domainColor}55`,
                          background: `${domainColor}16`,
                          color: 'var(--text-primary)',
                        }}
                      >
                        {activeItems.length}
                      </span>
                    )}

                    {domains.length > 1 && (
                      <>
                        <button
                          type="button"
                          className="cat-icon-btn"
                          style={{ width: 27, height: 27 }}
                          disabled={idx === 0}
                          aria-label="上へ"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveDomain(idx, -1);
                          }}
                        >
                          <ChevronUp size={14} />
                        </button>
                        <button
                          type="button"
                          className="cat-icon-btn"
                          style={{ width: 27, height: 27 }}
                          disabled={idx === domains.length - 1}
                          aria-label="下へ"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveDomain(idx, 1);
                          }}
                        >
                          <ChevronDown size={14} />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      className={`cat-icon-btn danger ${armedDeleteId === domain.id ? 'is-armed-danger' : ''}`}
                      style={
                        armedDeleteId === domain.id
                          ? { width: 'auto', height: 28, padding: '0 9px', borderRadius: 999 }
                          : { width: 28, height: 28 }
                      }
                      aria-label="削除"
                      title={
                        armedDeleteId === domain.id
                          ? 'もう一度押して削除'
                          : '削除'
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        if (armedDeleteId === domain.id) {
                          setArmedDeleteId(null);
                          onDeleteDomain(domain.id);
                        } else {
                          setArmedDeleteId(domain.id);
                          window.setTimeout(() => {
                            setArmedDeleteId((cur) =>
                              cur === domain.id ? null : cur
                            );
                          }, 3200);
                        }
                      }}
                    >
                      <Trash2 size={13} />
                      {armedDeleteId === domain.id && (
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, marginLeft: 4 }}>
                          削除
                        </span>
                      )}
                    </button>

                    <ChevronRight
                      size={17}
                      style={{ opacity: 0.45, flexShrink: 0 }}
                    />
                  </div>
                </div>

                {(domain.goal || '').length > 0 && (
                  <div className="goal-domain-statement">{domain.goal}</div>
                )}

                {latestItem && (
                  <div
                    className="goal-latest-preview"
                    style={{ borderLeftColor: domainColor }}
                  >
                    {latestItem.category && (
                      <span className="goal-subcat-mini">
                        {latestItem.category}
                      </span>
                    )}
                    <div className="goal-latest-text">{latestItem.text}</div>
                  </div>
                )}
              </motion.div>
            );
          })}
      </div>
    </LayoutGroup>
  );
};

/* =========================================================
   2. Individual Reflection Card (振り返りカード)
   ========================================================= */
interface ReflectionCardProps {
  item: GoalReflectionItem;
  sessionDate?: string;
  domainColor: string;
  subCategories: string[];
  compactActions?: boolean;
  onToggleMastered: () => void;
  onUpdate: (text: string, category: string) => void;
  onDelete: () => void;
  onAddSubCategory: (cat: string) => void;
}

const ReflectionCard: React.FC<ReflectionCardProps> = ({
  item,
  sessionDate,
  domainColor,
  subCategories,
  compactActions = true,
  onToggleMastered,
  onUpdate,
  onDelete,
  onAddSubCategory,
}) => {
  const isMastered = item.status === 'mastered';
  const [isEditing, setIsEditing] = useState(false);
  const [isSelected, setIsSelected] = useState(false);
  const [textDraft, setTextDraft] = useState(item.text);
  const [catDraft, setCatDraft] = useState(item.category || '');
  const [addingCat, setAddingCat] = useState(false);
  const [newCatInput, setNewCatInput] = useState('');
  const [sheenKey, setSheenKey] = useState(0);

  const openEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setTextDraft(item.text);
    setCatDraft(item.category || '');
    setAddingCat(false);
    setNewCatInput('');
    setIsEditing(true);
  };

  const saveEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!textDraft.trim()) return;
    onUpdate(textDraft.trim(), catDraft);
    setIsEditing(false);
    setSheenKey((k) => k + 1);
  };

  const commitNewSubCat = () => {
    const trimmed = newCatInput.trim();
    if (!trimmed) return;
    onAddSubCategory(trimmed);
    setCatDraft(trimmed);
    setNewCatInput('');
    setAddingCat(false);
  };

  const longPressHandlers = useCardLongPress({
    enabled: compactActions && !isEditing,
    onLongPress: () => {
      setSheenKey((k) => k + 1);
      setIsSelected(true);
    },
    onShortTap: () => {
      setSheenKey((k) => k + 1);
      if (compactActions && isSelected) {
        setIsSelected(false);
      }
    },
  });

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING}
      className="timeline-item-row"
    >
      <CheckNodeButton
        completed={isMastered}
        ariaLabel={isMastered ? '課題に戻す' : '完了にする'}
        onToggle={(e) => {
          e.stopPropagation();
          setSheenKey((k) => k + 1);
          onToggleMastered();
        }}
      />

      <motion.div
        layout
        transition={SPRING}
        {...longPressHandlers}
        className={`glass-card ${!isEditing ? 'long-pressable-card' : ''} ${isMastered && !isEditing ? 'is-completed' : ''} ${isSelected ? 'is-selected' : ''}`}
      >
        <GlassSheenSweep triggerKey={sheenKey} />

        <div
          className="glass-card-accent-bar"
          style={{
            background: domainColor,
            opacity: isMastered ? 0.3 : 0.85,
          }}
        />

        {isEditing ? (
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="category-choices-wrap">
              <button
                type="button"
                className={`cat-filter-pill ${catDraft === '' ? 'is-active-pill' : ''}`}
                onClick={() => setCatDraft('')}
              >
                未分類
              </button>
              {subCategories.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  className={`cat-filter-pill ${catDraft === sub ? 'is-active-pill' : ''}`}
                  onClick={() => setCatDraft(sub)}
                >
                  {sub}
                </button>
              ))}
              <button
                type="button"
                className={`cat-filter-pill ${addingCat ? 'is-active-pill' : ''}`}
                onClick={() => setAddingCat((v) => !v)}
                aria-label="カテゴリー追加"
              >
                <Plus size={14} />
              </button>
            </div>

            {addingCat && (
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  className="glass-input"
                  style={{ padding: '8px 12px', fontSize: '0.88rem' }}
                  placeholder="カテゴリー名"
                  value={newCatInput}
                  autoFocus
                  onChange={(e) => setNewCatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitNewSubCat();
                    }
                  }}
                />
                <button
                  type="button"
                  className="mini-action-btn is-primary-subtle"
                  onClick={commitNewSubCat}
                >
                  追加
                </button>
              </div>
            )}

            <textarea
              className="glass-textarea"
              rows={4}
              value={textDraft}
              placeholder="振り返り"
              autoFocus
              onChange={(e) => setTextDraft(e.target.value)}
            />

            <div className="inline-editor-footer">
              <button
                type="button"
                className="sheet-btn-close"
                style={{ height: 40, fontSize: '0.84rem' }}
                onClick={() => setIsEditing(false)}
              >
                <X size={15} />
                閉じる
              </button>
              <button
                type="button"
                className="sheet-btn-save"
                style={{ height: 40, fontSize: '0.84rem' }}
                disabled={!textDraft.trim()}
                onClick={saveEdit}
              >
                <Check size={15} strokeWidth={2.6} />
                保存
              </button>
            </div>
          </div>
        ) : (
          <>
            {(item.category || sessionDate) && (
              <div className="card-top-meta">
                {item.category ? (
                  <span
                    className="card-category-pill"
                    style={{
                      borderColor: `${domainColor}40`,
                      background: `${domainColor}12`,
                    }}
                  >
                    <span
                      className="cat-mini-dot"
                      style={{ background: domainColor }}
                    />
                    <span>{item.category}</span>
                  </span>
                ) : (
                  <span />
                )}

                {sessionDate && (
                  <span
                    className="num-font"
                    style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}
                  >
                    {sessionDate}
                  </span>
                )}
              </div>
            )}

            <div
              className="card-memo"
              style={{
                marginTop: 0,
                fontSize: '0.95rem',
                fontWeight: 600,
                color: isMastered
                  ? 'var(--text-secondary)'
                  : 'var(--text-primary)',
              }}
            >
              {item.text}
            </div>

            {(!compactActions || isSelected) && (
              <div className="card-actions-row">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  className={`card-icon-action-btn ${!isMastered ? 'is-primary-subtle' : ''}`}
                  aria-label={isMastered ? '戻す' : '完了'}
                  title={isMastered ? '戻す' : '完了'}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSheenKey((k) => k + 1);
                    onToggleMastered();
                  }}
                >
                  {isMastered ? (
                    <RotateCcw size={14} />
                  ) : (
                    <Check size={15} />
                  )}
                </motion.button>

                {!isMastered && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    className="card-icon-action-btn"
                    aria-label="編集"
                    title="編集"
                    onClick={openEdit}
                  >
                    <Pencil size={14} />
                  </motion.button>
                )}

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

/* =========================================================
   3. Goal Domain Detail / Briefing View (分野詳細・復習・履歴・完了)
   ========================================================= */
interface GoalDomainDetailViewProps {
  domain: GoalDomain;
  palettes: ColorPalette[];
  selectedSubCategory: string; // 'ALL' or sub-category string
  compactActions?: boolean;
  onUpdateDomainMeta: (patch: {
    name: string;
    goal: string;
    paletteId: string;
    customColor?: string;
  }) => void;
  onAddSubCategory: (cat: string) => void;
  onToggleMastered: (itemId: string) => void;
  onUpdateItem: (itemId: string, text: string, category: string) => void;
  onDeleteItem: (itemId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onOpenLogSheet: () => void;
  onUpdatePresetColor: (paletteId: string, hex: string) => void;
  onResetPresets: () => void;
}

export const GoalDomainDetailView: React.FC<GoalDomainDetailViewProps> = ({
  domain,
  palettes,
  selectedSubCategory,
  compactActions = true,
  onUpdateDomainMeta,
  onAddSubCategory,
  onToggleMastered,
  onUpdateItem,
  onDeleteItem,
  onDeleteSession,
  onOpenLogSheet,
  onUpdatePresetColor,
  onResetPresets,
}) => {
  const [subTab, setSubTab] = useState<'briefing' | 'timeline' | 'mastered'>(
    'briefing'
  );
  const [editingMeta, setEditingMeta] = useState(false);
  const [nameDraft, setNameDraft] = useState(domain.name);
  const [goalDraft, setGoalDraft] = useState(domain.goal);
  const [paletteIdDraft, setPaletteIdDraft] = useState(domain.paletteId);
  const [customColorDraft, setCustomColorDraft] = useState<string | undefined>(
    domain.customColor
  );

  const domainColor = resolveCategoryColor(domain, palettes);

  const matchesCategory = (cat?: string) => {
    if (selectedSubCategory === 'ALL') return true;
    return (cat || '') === selectedSubCategory;
  };

  const sessionDateMap = new Map<string, string>();
  for (const s of domain.sessions) {
    sessionDateMap.set(s.id, s.date);
  }

  const activeItems = domain.reflections.filter(
    (r) => r.status === 'active' && matchesCategory(r.category)
  );
  const masteredItems = domain.reflections.filter(
    (r) => r.status === 'mastered' && matchesCategory(r.category)
  );

  const filteredSessions =
    selectedSubCategory === 'ALL'
      ? domain.sessions
      : domain.sessions.filter((ses) =>
          domain.reflections.some(
            (r) => r.sessionId === ses.id && matchesCategory(r.category)
          )
        );

  const lastSession = filteredSessions[0];
  const lastSessionItems = lastSession
    ? domain.reflections.filter(
        (r) => r.sessionId === lastSession.id && matchesCategory(r.category)
      )
    : [];

  const openMetaEditor = () => {
    setNameDraft(domain.name);
    setGoalDraft(domain.goal);
    setPaletteIdDraft(domain.paletteId);
    setCustomColorDraft(domain.customColor);
    setEditingMeta(true);
  };

  const saveMetaEditor = () => {
    if (!nameDraft.trim()) return;
    onUpdateDomainMeta({
      name: nameDraft.trim(),
      goal: goalDraft.trim(),
      paletteId: paletteIdDraft,
      customColor: customColorDraft,
    });
    setEditingMeta(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
      {/* Domain Goal Header Card */}
      <motion.div layout transition={SPRING} className="glass-card">
        <div
          className="glass-card-accent-bar"
          style={{ background: domainColor, opacity: 0.9 }}
        />

        {editingMeta ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              type="text"
              className="glass-input"
              placeholder="項目名"
              value={nameDraft}
              autoFocus
              onChange={(e) => setNameDraft(e.target.value)}
            />
            <textarea
              className="glass-textarea"
              rows={2}
              placeholder="目標"
              value={goalDraft}
              onChange={(e) => setGoalDraft(e.target.value)}
            />
            <TagColorPicker
              palettes={palettes}
              selectedPaletteId={paletteIdDraft}
              customColor={customColorDraft}
              onSelectPreset={(pid) => {
                setPaletteIdDraft(pid);
                setCustomColorDraft(undefined);
              }}
              onChangeCustomColor={(hex) => setCustomColorDraft(hex)}
              onUpdatePresetColor={(pid, hex) => {
                onUpdatePresetColor(pid, hex);
                setPaletteIdDraft(pid);
                setCustomColorDraft(undefined);
              }}
              onResetPresets={onResetPresets}
            />
            <div className="inline-editor-footer">
              <button
                type="button"
                className="sheet-btn-close"
                style={{ height: 40, fontSize: '0.84rem' }}
                onClick={() => setEditingMeta(false)}
              >
                <X size={15} />
                閉じる
              </button>
              <button
                type="button"
                className="sheet-btn-save"
                style={{ height: 40, fontSize: '0.84rem' }}
                disabled={!nameDraft.trim()}
                onClick={saveMetaEditor}
              >
                <Check size={15} strokeWidth={2.6} />
                保存
              </button>
            </div>
          </div>
        ) : (
          <div onClick={openMetaEditor} style={{ cursor: 'pointer' }}>
            <div className="goal-domain-header">
              <div className="goal-domain-title-row">
                <span
                  className="cat-dot"
                  style={{
                    width: 10,
                    height: 10,
                    background: domainColor,
                    boxShadow: `0 0 10px ${domainColor}80`,
                  }}
                />
                <span className="goal-domain-name">{domain.name}</span>
              </div>
              <Pencil size={14} style={{ opacity: 0.45, flexShrink: 0 }} />
            </div>

            {domain.goal.length > 0 && (
              <div className="goal-domain-statement">{domain.goal}</div>
            )}
          </div>
        )}
      </motion.div>

      {/* Monochrome Glass 3-SubTab Switcher */}
      <div className="goal-subtabs-bar">
        {(
          [
            {
              id: 'briefing',
              label: '復習・課題',
              count: activeItems.length,
            },
            {
              id: 'timeline',
              label: '履歴',
              count: filteredSessions.length,
            },
            {
              id: 'mastered',
              label: '完了',
              count: masteredItems.length,
            },
          ] as const
        ).map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`mode-tab-btn ${active ? 'active' : ''}`}
              style={{ fontSize: '0.78rem', height: 35 }}
              onClick={() => setSubTab(t.id)}
            >
              {active && (
                <motion.span
                  layoutId="goal-detail-subtab-pill"
                  className="mode-tab-indicator"
                  transition={SPRING}
                />
              )}
              <span>{t.label}</span>
              <span className="num-font" style={{ opacity: 0.72 }}>
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Sub-Tab Content */}
      {subTab === 'briefing' && (
        <motion.div
          key={`briefing-${selectedSubCategory}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          {/* 前回の復習 */}
          {lastSession &&
            (lastSessionItems.length > 0 ||
              (selectedSubCategory === 'ALL' && lastSession.note)) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="checklist-section-divider" style={{ marginTop: 2 }}>
                  <span>前回の復習</span>
                  <span className="num-font" style={{ opacity: 0.75 }}>
                    {lastSession.date}
                  </span>
                </div>

                <div className="glass-card" style={{ cursor: 'default' }}>
                  <div
                    className="glass-card-accent-bar"
                    style={{ background: domainColor, opacity: 0.65 }}
                  />

                  {selectedSubCategory === 'ALL' &&
                    (lastSession.note || '').length > 0 && (
                      <div
                        className="card-memo"
                        style={{
                          marginTop: 0,
                          marginBottom: lastSessionItems.length > 0 ? 10 : 0,
                        }}
                      >
                        {lastSession.note}
                      </div>
                    )}

                  {lastSessionItems.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      {lastSessionItems.map((it) => (
                        <div
                          key={it.id}
                          className="goal-latest-preview"
                          style={{
                            marginTop: 0,
                            borderLeftColor: domainColor,
                          }}
                        >
                          {it.category && (
                            <span className="goal-subcat-mini">
                              {it.category}
                            </span>
                          )}
                          <div
                            style={{
                              fontSize: '0.88rem',
                              lineHeight: 1.55,
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word',
                              color: 'var(--text-primary)',
                            }}
                          >
                            {it.text}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

          {/* 振り返り一覧 */}
          {activeItems.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="checklist-section-divider" style={{ marginTop: 2 }}>
                <span>振り返り一覧</span>
                <span className="num-font">{activeItems.length}</span>
              </div>

              <LayoutGroup id="goal-active-reflections">
                <div className="timeline-list">
                  <div className="timeline-spine" />
                  {activeItems.map((item) => (
                    <ReflectionCard
                      key={item.id}
                      item={item}
                      sessionDate={sessionDateMap.get(item.sessionId)}
                      domainColor={domainColor}
                      subCategories={domain.categories}
                      compactActions={compactActions}
                      onToggleMastered={() => onToggleMastered(item.id)}
                      onUpdate={(txt, cat) =>
                        onUpdateItem(item.id, txt, cat)
                      }
                      onDelete={() => onDeleteItem(item.id)}
                      onAddSubCategory={onAddSubCategory}
                    />
                  ))}
                </div>
              </LayoutGroup>
            </div>
          ) : (
            !lastSession && (
              <div className="empty-slot-placeholder" style={{ marginTop: 18 }}>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  className="empty-add-trigger"
                  onClick={onOpenLogSheet}
                >
                  <Plus size={18} />
                  記録する
                </motion.button>
              </div>
            )
          )}
        </motion.div>
      )}

      {subTab === 'timeline' && (
        <motion.div
          key={`timeline-${selectedSubCategory}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          {filteredSessions.length === 0 ? (
            <div className="empty-slot-placeholder" style={{ marginTop: 18 }}>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                className="empty-add-trigger"
                onClick={onOpenLogSheet}
              >
                <Plus size={18} />
                記録する
              </motion.button>
            </div>
          ) : (
            filteredSessions.map((ses) => {
              const sesItems = domain.reflections.filter(
                (r) =>
                  r.sessionId === ses.id && matchesCategory(r.category)
              );
              return (
                <div
                  key={ses.id}
                  className="glass-card"
                  style={{ cursor: 'default' }}
                >
                  <div
                    className="glass-card-accent-bar"
                    style={{ background: domainColor, opacity: 0.55 }}
                  />
                  <div className="card-top-meta">
                    <span className="card-time-range num-font">
                      {ses.date}
                    </span>
                    {selectedSubCategory === 'ALL' && (
                      <button
                        type="button"
                        className="card-icon-action-btn danger"
                        aria-label="削除"
                        title="削除"
                        onClick={() => onDeleteSession(ses.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  {selectedSubCategory === 'ALL' && (ses.note || '').length > 0 && (
                    <div
                      className="card-memo"
                      style={{
                        marginTop: 2,
                        marginBottom: sesItems.length > 0 ? 10 : 0,
                      }}
                    >
                      {ses.note}
                    </div>
                  )}

                  {sesItems.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      {sesItems.map((it) => (
                        <div
                          key={it.id}
                          className="goal-latest-preview"
                          style={{
                            marginTop: 0,
                            borderLeftColor: domainColor,
                            opacity: it.status === 'mastered' ? 0.58 : 1,
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              marginBottom: it.category || it.status === 'mastered' ? 4 : 0,
                            }}
                          >
                            {it.category && (
                              <span
                                className="goal-subcat-mini"
                                style={{ marginBottom: 0 }}
                              >
                                {it.category}
                              </span>
                            )}
                            {it.status === 'mastered' && (
                              <span
                                className="checklist-status-tag done"
                                style={{ fontSize: '0.66rem', padding: '1px 7px' }}
                              >
                                完了
                              </span>
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: '0.88rem',
                              lineHeight: 1.55,
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word',
                              color: 'var(--text-primary)',
                            }}
                          >
                            {it.text}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </motion.div>
      )}

      {subTab === 'mastered' && (
        <motion.div
          key={`mastered-${selectedSubCategory}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          {masteredItems.length > 0 && (
            <LayoutGroup id="goal-mastered-reflections">
              <div className="timeline-list">
                <div className="timeline-spine" />
                {masteredItems.map((item) => (
                  <ReflectionCard
                    key={item.id}
                    item={item}
                    sessionDate={sessionDateMap.get(item.sessionId)}
                    domainColor={domainColor}
                    subCategories={domain.categories}
                    compactActions={compactActions}
                    onToggleMastered={() => onToggleMastered(item.id)}
                    onUpdate={(txt, cat) =>
                      onUpdateItem(item.id, txt, cat)
                    }
                    onDelete={() => onDeleteItem(item.id)}
                    onAddSubCategory={onAddSubCategory}
                  />
                ))}
              </div>
            </LayoutGroup>
          )}
        </motion.div>
      )}
    </div>
  );
};
