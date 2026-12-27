import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CalendarPlus,
  Camera,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Pause,
  Palette,
  Play,
  QrCode,
  RefreshCw,
  RotateCcw,
  Target,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AppData,
  AppSettings,
  ChecklistItem,
  ColorPalette,
  GoalDomain,
  ScheduleItem,
  UI_THEMES,
  resolveCategoryColor,
} from '../types';
import {
  formatDateKey,
  minutesToHHMM,
  normalizeTimeRange,
  parseBackupJson,
  shiftDateKey,
  timeToMinutes,
} from '../storage';
import {
  GCalCacheData,
  buildGasCalendarScript,
  buildMobileSyncHashUrl,
  buildShareableGasUrl,
  cleanAccessKeyInput,
  copyTextSafe,
  decodeQrFromImageFile,
} from '../googleCalendar';
import { SheetShell } from './BottomSheets';
import { CheckNodeButton } from './MotionEffects';

/* =========================================================
   1. Schedule From Checklist Sheet (チェック → 予定へ配置)
   ========================================================= */
interface ScheduleFromChecklistSheetProps {
  item: ChecklistItem | null;
  targetDate: string;
  initialStartTime: string;
  initialEndTime: string;
  goalDomains: GoalDomain[];
  palettes: ColorPalette[];
  onClose: () => void;
  onConfirm: (payload: {
    checklistItem: ChecklistItem;
    dateKey: string;
    startTime: string;
    endTime: string;
    linkedGoalDomainId?: string;
  }) => void;
}

export const ScheduleFromChecklistSheet: React.FC<
  ScheduleFromChecklistSheetProps
> = ({
  item,
  targetDate,
  initialStartTime,
  initialEndTime,
  goalDomains,
  palettes,
  onClose,
  onConfirm,
}) => {
  const [dateKey, setDateKey] = useState(targetDate);
  const [startTime, setStartTime] = useState(initialStartTime);
  const [endTime, setEndTime] = useState(initialEndTime);
  const [linkedGoalDomainId, setLinkedGoalDomainId] = useState<
    string | undefined
  >(undefined);

  useEffect(() => {
    if (item) {
      setDateKey(targetDate);
      setStartTime(initialStartTime);
      setEndTime(initialEndTime);
      const matched = goalDomains.find(
        (d) => item.title.includes(d.name) || d.name.includes(item.title)
      );
      setLinkedGoalDomainId(matched?.id);
    }
  }, [item, targetDate, initialStartTime, initialEndTime, goalDomains]);

  return (
    <SheetShell
      open={Boolean(item)}
      onClose={onClose}
      elevated
      footer={
        <>
          <button type="button" className="sheet-btn-close" onClick={onClose}>
            <X size={17} />
            閉じる
          </button>
          <button
            type="button"
            className="sheet-btn-save"
            onClick={() => {
              if (!item) return;
              const norm = normalizeTimeRange(
                startTime || '09:00',
                endTime || '10:00'
              );
              onConfirm({
                checklistItem: item,
                dateKey: dateKey || targetDate,
                startTime: norm.startTime,
                endTime: norm.endTime,
                linkedGoalDomainId,
              });
              onClose();
            }}
          >
            <CalendarPlus size={17} />
            予定に追加
          </button>
        </>
      }
    >
      {item && (
        <>
          <div className="glass-card" style={{ cursor: 'default' }}>
            <div className="card-title">{item.title}</div>
            {(item.memo || '').length > 0 && (
              <div className="card-memo">{item.memo}</div>
            )}
          </div>

          <input
            type="date"
            className="glass-input time-input num-font"
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
            aria-label="日付"
          />

          <div className="time-range-block">
            <div className="time-inputs-row">
              <input
                type="time"
                className="glass-input time-input num-font"
                value={startTime}
                onChange={(e) => {
                  const nextStart = e.target.value;
                  if (!nextStart) {
                    setStartTime(nextStart);
                    return;
                  }
                  const prevDur =
                    timeToMinutes(endTime) - timeToMinutes(startTime);
                  const keepDur = prevDur > 0 ? prevDur : 60;
                  setStartTime(nextStart);
                  setEndTime(
                    minutesToHHMM(
                      Math.min(
                        23 * 60 + 59,
                        timeToMinutes(nextStart) + keepDur
                      )
                    )
                  );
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
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                aria-label="終了時刻"
              />
            </div>

            <div className="quick-duration-row">
              {[
                { label: '30m', mins: 30 },
                { label: '1h', mins: 60 },
                { label: '1.5h', mins: 90 },
                { label: '2h', mins: 120 },
              ].map((qd) => {
                const curDur =
                  timeToMinutes(endTime) - timeToMinutes(startTime);
                const active = curDur === qd.mins;
                return (
                  <button
                    key={qd.mins}
                    type="button"
                    className={`cat-filter-pill quick-dur-pill num-font ${active ? 'is-active-pill' : ''}`}
                    onClick={() => {
                      const sMin = timeToMinutes(startTime || '09:00');
                      setEndTime(
                        minutesToHHMM(
                          Math.min(23 * 60 + 59, sMin + qd.mins)
                        )
                      );
                    }}
                  >
                    {qd.label}
                  </button>
                );
              })}
            </div>
          </div>

          {goalDomains.length > 0 && (
            <div className="category-choices-wrap">
              {goalDomains.map((dom) => {
                const domColor = resolveCategoryColor(dom, palettes);
                const linked = linkedGoalDomainId === dom.id;
                return (
                  <button
                    key={dom.id}
                    type="button"
                    className={`cat-filter-pill ${linked ? 'is-active-pill' : ''}`}
                    onClick={() =>
                      setLinkedGoalDomainId(linked ? undefined : dom.id)
                    }
                  >
                    <Target size={12} style={{ color: domColor }} />
                    <span>{dom.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </SheetShell>
  );
};

/* =========================================================
   2. Goal Quick Briefing Sheet (予定からの直前ブリーフィング)
   ========================================================= */
interface GoalQuickBriefingSheetProps {
  domain: GoalDomain | null;
  palettes: ColorPalette[];
  onClose: () => void;
  onToggleMastered: (domainId: string, itemId: string) => void;
  onJumpToGoalDomain: (domainId: string) => void;
}

export const GoalQuickBriefingSheet: React.FC<GoalQuickBriefingSheetProps> = ({
  domain,
  palettes,
  onClose,
  onToggleMastered,
  onJumpToGoalDomain,
}) => {
  const domainColor = domain
    ? resolveCategoryColor(domain, palettes)
    : '#e2e8f0';
  const activeReflections = domain
    ? domain.reflections.filter((r) => r.status === 'active')
    : [];
  const lastSession = domain?.sessions[0] ?? null;

  return (
    <SheetShell
      open={Boolean(domain)}
      onClose={onClose}
      elevated
      footer={
        <>
          <button type="button" className="sheet-btn-close" onClick={onClose}>
            <X size={17} />
            閉じる
          </button>
          {domain && (
            <button
              type="button"
              className="sheet-btn-save"
              onClick={() => {
                onJumpToGoalDomain(domain.id);
                onClose();
              }}
            >
              <ArrowUpRight size={17} />
              目標を開く
            </button>
          )}
        </>
      }
    >
      {domain && (
        <>
          <div className="glass-card" style={{ cursor: 'default' }}>
            <div
              className="glass-card-accent-bar"
              style={{ background: domainColor, opacity: 0.9 }}
            />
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
            {(domain.goal || '').length > 0 && (
              <div className="goal-domain-statement">{domain.goal}</div>
            )}
          </div>

          {lastSession && (lastSession.note || '').length > 0 && (
            <div className="inline-new-cat-box">
              <div
                className="num-font"
                style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}
              >
                {lastSession.date}
              </div>
              <div className="card-memo" style={{ marginTop: 0 }}>
                {lastSession.note}
              </div>
            </div>
          )}

          {activeReflections.length > 0 && (
            <div className="timeline-list">
              {activeReflections.map((ref) => (
                <div key={ref.id} className="timeline-item-row">
                  <CheckNodeButton
                    completed={false}
                    ariaLabel="完了"
                    onToggle={(e) => {
                      e.stopPropagation();
                      onToggleMastered(domain.id, ref.id);
                    }}
                  />
                  <div className="glass-card" style={{ cursor: 'default' }}>
                    <div
                      className="glass-card-accent-bar"
                      style={{ background: domainColor, opacity: 0.8 }}
                    />
                    {ref.category && (
                      <span
                        className="goal-subcat-mini"
                        style={{ marginBottom: 6 }}
                      >
                        {ref.category}
                      </span>
                    )}
                    <div
                      className="card-memo"
                      style={{
                        marginTop: 0,
                        color: 'var(--text-primary)',
                        fontWeight: 600,
                      }}
                    >
                      {ref.text}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </SheetShell>
  );
};

/* =========================================================
   3. Focus Timer Sheet (カウントダウンリング集中モード)
   ========================================================= */
type TimerPresetMode = 'schedule' | 'pomo25' | 'break5';

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

interface FocusTimerSheetProps {
  item: ScheduleItem | null;
  linkedDomain?: GoalDomain;
  onClose: () => void;
  onCompleteSchedule: (id: string) => void;
}

export const FocusTimerSheet: React.FC<FocusTimerSheetProps> = ({
  item,
  linkedDomain,
  onClose,
  onCompleteSchedule,
}) => {
  const [mode, setMode] = useState<TimerPresetMode>('schedule');
  const [running, setRunning] = useState(true);
  const [customTotal, setCustomTotal] = useState(25 * 60);
  const [targetEndMs, setTargetEndMs] = useState<number | null>(null);
  const [pausedRemaining, setPausedRemaining] = useState(25 * 60);
  const [wallNow, setWallNow] = useState(() => new Date());

  const hasScheduleTime = Boolean(item?.startTime && item?.endTime);

  useEffect(() => {
    if (item) {
      const now = new Date();
      const nowSec =
        now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
      const endSec =
        item.startTime && item.endTime ? timeToMinutes(item.endTime) * 60 : -1;
      if (endSec > nowSec) {
        setMode('schedule');
        setTargetEndMs(null);
      } else {
        setMode('pomo25');
        setCustomTotal(25 * 60);
        setPausedRemaining(25 * 60);
        setTargetEndMs(now.getTime() + 25 * 60 * 1000);
      }
      setRunning(true);
      setWallNow(now);
    }
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const id = window.setInterval(() => {
      setWallNow(new Date());
    }, 500);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        setWallNow(new Date());
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [item]);

  const switchMode = (next: TimerPresetMode) => {
    const now = new Date();
    setWallNow(now);
    setMode(next);
    if (next === 'pomo25') {
      setCustomTotal(25 * 60);
      setPausedRemaining(25 * 60);
      setTargetEndMs(now.getTime() + 25 * 60 * 1000);
      setRunning(true);
    } else if (next === 'break5') {
      setCustomTotal(5 * 60);
      setPausedRemaining(5 * 60);
      setTargetEndMs(now.getTime() + 5 * 60 * 1000);
      setRunning(true);
    } else {
      setTargetEndMs(null);
      setRunning(true);
    }
  };

  const togglePauseResume = () => {
    const nowMs = Date.now();
    if (running) {
      const rem = targetEndMs
        ? Math.max(0, Math.ceil((targetEndMs - nowMs) / 1000))
        : pausedRemaining;
      setPausedRemaining(rem);
      setTargetEndMs(null);
      setRunning(false);
    } else {
      setTargetEndMs(nowMs + pausedRemaining * 1000);
      setWallNow(new Date(nowMs));
      setRunning(true);
    }
  };

  const resetCustomTimer = () => {
    const nowMs = Date.now();
    setPausedRemaining(customTotal);
    setTargetEndMs(nowMs + customTotal * 1000);
    setWallNow(new Date(nowMs));
    setRunning(true);
  };

  const { remainingSec, progressRatio } = useMemo(() => {
    if (!item) return { remainingSec: 0, progressRatio: 0 };
    if (mode === 'schedule') {
      const startSec = timeToMinutes(item.startTime) * 60;
      const endSec = timeToMinutes(item.endTime) * 60;
      const nowSec =
        wallNow.getHours() * 3600 +
        wallNow.getMinutes() * 60 +
        wallNow.getSeconds();
      const total = Math.max(60, endSec - startSec);
      const rem = Math.max(0, endSec - nowSec);
      const elapsed = Math.min(total, Math.max(0, nowSec - startSec));
      return {
        remainingSec: rem,
        progressRatio: Math.min(1, Math.max(0, 1 - elapsed / total)),
      };
    }
    const curRem = running && targetEndMs
      ? Math.max(0, Math.ceil((targetEndMs - wallNow.getTime()) / 1000))
      : pausedRemaining;
    return {
      remainingSec: curRem,
      progressRatio:
        customTotal > 0 ? Math.max(0, curRem / customTotal) : 0,
    };
  }, [
    item,
    mode,
    wallNow,
    running,
    targetEndMs,
    pausedRemaining,
    customTotal,
  ]);

  const radius = 86;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressRatio);
  const topCue = linkedDomain?.reflections.find((r) => r.status === 'active');

  return (
    <SheetShell
      open={Boolean(item)}
      onClose={onClose}
      elevated
      footer={
        <>
          <button type="button" className="sheet-btn-close" onClick={onClose}>
            <X size={17} />
            閉じる
          </button>

          {mode !== 'schedule' && (
            <button
              type="button"
              className="sheet-btn-close"
              onClick={togglePauseResume}
            >
              {running ? <Pause size={16} /> : <Play size={16} />}
              {running ? '停止' : '再開'}
            </button>
          )}

          {item && (
            <button
              type="button"
              className="sheet-btn-save"
              onClick={() => {
                onCompleteSchedule(item.id);
                onClose();
              }}
            >
              <Check size={18} strokeWidth={2.6} />
              完了
            </button>
          )}
        </>
      }
    >
      {item && (
        <div className="focus-timer-container">
          {/* Timer Mode Switch Pills */}
          <div className="focus-mode-pills">
            {hasScheduleTime && (
              <button
                type="button"
                className={`cat-filter-pill ${mode === 'schedule' ? 'is-active-pill' : ''}`}
                onClick={() => switchMode('schedule')}
              >
                予定残り
              </button>
            )}
            <button
              type="button"
              className={`cat-filter-pill ${mode === 'pomo25' ? 'is-active-pill' : ''}`}
              onClick={() => switchMode('pomo25')}
            >
              25分
            </button>
            <button
              type="button"
              className={`cat-filter-pill ${mode === 'break5' ? 'is-active-pill' : ''}`}
              onClick={() => switchMode('break5')}
            >
              5分
            </button>
            {mode !== 'schedule' && (
              <button
                type="button"
                className="cat-icon-btn"
                aria-label="リセット"
                onClick={resetCustomTimer}
              >
                <RotateCcw size={13} />
              </button>
            )}
          </div>

          {/* Kinetic Monochrome Countdown Ring */}
          <div className="focus-ring-stage">
            <div
              className={`focus-ring-halo ${running ? 'is-running' : ''}`}
            />
            <svg width="210" height="210" viewBox="0 0 210 210">
              <circle
                cx="105"
                cy="105"
                r={radius}
                fill="none"
                stroke="rgba(var(--fg-rgb), 0.11)"
                strokeWidth="5"
              />
              <circle
                cx="105"
                cy="105"
                r={radius}
                fill="none"
                stroke="var(--accent-mono)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 105 105)"
                style={{
                  transition: 'stroke-dashoffset 0.45s ease-out',
                  filter: 'drop-shadow(0 0 8px rgba(var(--accent-rgb), 0.45))',
                }}
              />
            </svg>
            <div className="focus-ring-center">
              <div className="focus-countdown-digits num-font">
                {formatSeconds(remainingSec)}
              </div>
              {hasScheduleTime && (
                <div className="focus-time-sub num-font">
                  {item.startTime} - {item.endTime}
                </div>
              )}
            </div>
          </div>

          <div className="focus-task-summary">
            <div className="card-title">{item.title}</div>
            {(item.memo || '').length > 0 && (
              <div className="card-memo">{item.memo}</div>
            )}
          </div>

          {topCue && (
            <div className="goal-latest-preview" style={{ width: '100%' }}>
              <span className="goal-subcat-mini">
                {linkedDomain?.name}
                {topCue.category ? ` / ${topCue.category}` : ''}
              </span>
              <div className="goal-latest-text">{topCue.text}</div>
            </div>
          )}
        </div>
      )}
    </SheetShell>
  );
};

/* =========================================================
   4. Insights Heatmap, Feature Toggles & JSON Backup Sheet
   ========================================================= */
interface InsightsAndDataSheetProps {
  open: boolean;
  data: AppData;
  todayKey: string;
  gcalCache: GCalCacheData | null;
  gcalSyncStatus: 'idle' | 'loading' | 'ok' | 'error';
  gcalErrorText: string;
  onClose: () => void;
  onSelectDateFromHeatmap: (dateKey: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onConnectGoogleCalendar: (
    rawUrl: string,
    overrideKey?: string
  ) => Promise<boolean>;
  onRefreshGoogleCalendar: () => void;
  onDisconnectGoogleCalendar: () => void;
  onImportData: (restored: AppData) => void;
}

export const InsightsAndDataSheet: React.FC<InsightsAndDataSheetProps> = ({
  open,
  data,
  todayKey,
  gcalCache,
  gcalSyncStatus,
  gcalErrorText,
  onClose,
  onSelectDateFromHeatmap,
  onUpdateSettings,
  onConnectGoogleCalendar,
  onRefreshGoogleCalendar,
  onDisconnectGoogleCalendar,
  onImportData,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [scriptCopied, setScriptCopied] = useState(false);
  const [shareUrlCopied, setShareUrlCopied] = useState(false);
  const [showGCalQr, setShowGCalQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrScanError, setQrScanError] = useState(false);
  const [showGCalSetup, setShowGCalSetup] = useState(false);
  const [showGCalGuide, setShowGCalGuide] = useState(false);
  const [gasUrlDraft, setGasUrlDraft] = useState('');
  const [gasKeyDraft, setGasKeyDraft] = useState('');
  const [pasteHintError, setPasteHintError] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [restoreStatus, setRestoreStatus] = useState<'idle' | 'ok' | 'err'>(
    'idle'
  );

  const isGCalConnected = Boolean(data.settings.googleCalendarUrl);

  useEffect(() => {
    if (open) {
      setCopied(false);
      setScriptCopied(false);
      setShareUrlCopied(false);
      setShowGCalQr(false);
      setQrScanError(false);
      setPasteHintError(false);
      setShowGCalSetup(!data.settings.googleCalendarUrl);
      setShowGCalGuide(false);
      setGasUrlDraft(data.settings.googleCalendarUrl || '');
      setGasKeyDraft(data.settings.googleCalendarKey || '');
      setShowPasteBox(false);
      setPasteText('');
      setRestoreStatus('idle');
    }
  }, [open, data.settings.googleCalendarUrl, data.settings.googleCalendarKey]);

  useEffect(() => {
    if (!open || !showGCalQr || !data.settings.googleCalendarUrl) {
      return;
    }
    const syncLink = buildMobileSyncHashUrl(
      data.settings.googleCalendarUrl,
      data.settings.googleCalendarKey
    );
    if (!syncLink) return;
    let cancelled = false;
    import('qrcode')
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(syncLink, {
          width: 224,
          margin: 2,
          color: {
            dark: '#07080b',
            light: '#f8fafc',
          },
        })
      )
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      cancelled = true;
    };
  }, [
    open,
    showGCalQr,
    data.settings.googleCalendarUrl,
    data.settings.googleCalendarKey,
  ]);

  // Compute 12 weeks (84 days) monochrome activity heatmap ending at end of current week
  const { weeksGrid, totalDoneSched, totalGoalLogs, streakDays } =
    useMemo(() => {
      const activityByDate = new Map<string, number>();
      let doneSched = 0;
      for (const [dKey, items] of Object.entries(data.schedulesByDate)) {
        const c = items.filter((i) => i.completed).length;
        if (c > 0) {
          doneSched += c;
          activityByDate.set(dKey, (activityByDate.get(dKey) ?? 0) + c);
        }
      }
      if (gcalCache?.eventsByDate) {
        const doneMap = data.settings.googleCompletedMap || {};
        for (const [dKey, evs] of Object.entries(gcalCache.eventsByDate)) {
          const c = evs.filter((ev) => Boolean(doneMap[ev.id])).length;
          if (c > 0) {
            doneSched += c;
            activityByDate.set(dKey, (activityByDate.get(dKey) ?? 0) + c);
          }
        }
      }
      let goalLogs = 0;
      for (const dom of data.goalDomains) {
        for (const ses of dom.sessions) {
          goalLogs += 1;
          activityByDate.set(
            ses.date,
            (activityByDate.get(ses.date) ?? 0) + 1
          );
        }
      }

      // Continuous streak up to today (or yesterday)
      let streak = 0;
      let cursor = todayKey;
      if ((activityByDate.get(cursor) ?? 0) === 0) {
        cursor = shiftDateKey(todayKey, -1);
      }
      while ((activityByDate.get(cursor) ?? 0) > 0) {
        streak += 1;
        cursor = shiftDateKey(cursor, -1);
      }

      // Build 12 columns x 7 rows (Sun..Sat)
      const [ty, tm, td] = todayKey.split('-').map(Number);
      const todayObj = new Date(ty, (tm || 1) - 1, td || 1);
      const endOfWeekOffset = 6 - todayObj.getDay();
      const endKey = shiftDateKey(todayKey, endOfWeekOffset);

      const cols: { dateKey: string; count: number; isFuture: boolean }[][] =
        [];
      for (let w = 11; w >= 0; w--) {
        const col: { dateKey: string; count: number; isFuture: boolean }[] = [];
        for (let d = 6; d >= 0; d--) {
          const offset = -(w * 7 + d);
          const k = shiftDateKey(endKey, offset);
          col.push({
            dateKey: k,
            count: activityByDate.get(k) ?? 0,
            isFuture: k > todayKey,
          });
        }
        cols.push(col);
      }

      return {
        weeksGrid: cols,
        totalDoneSched: doneSched,
        totalGoalLogs: goalLogs,
        streakDays: streak,
      };
    }, [
      data.schedulesByDate,
      data.goalDomains,
      data.settings.googleCompletedMap,
      gcalCache,
      todayKey,
    ]);

  const handleCopyGasScript = async () => {
    const activeKey =
      cleanAccessKeyInput(gasKeyDraft) || data.settings.googleCalendarKey;
    if (activeKey !== data.settings.googleCalendarKey) {
      onUpdateSettings({ googleCalendarKey: activeKey });
    }
    const code = buildGasCalendarScript(activeKey);
    const ok = await copyTextSafe(code);
    if (ok) {
      setScriptCopied(true);
      window.setTimeout(() => setScriptCopied(false), 2400);
    }
  };

  const handleCopyShareableGasUrl = async () => {
    const shareUrl = buildShareableGasUrl(
      data.settings.googleCalendarUrl,
      data.settings.googleCalendarKey
    );
    if (!shareUrl) return;
    const ok = await copyTextSafe(shareUrl);
    if (ok) {
      setShareUrlCopied(true);
      window.setTimeout(() => setShareUrlCopied(false), 2200);
    }
  };

  const applyPastedGCalText = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      try {
        const u = new URL(trimmed);
        const gcalParam = u.hash.includes('gcal=')
          ? new URLSearchParams(u.hash.replace(/^#/, '')).get('gcal')
          : null;
        const target = gcalParam || trimmed;
        const tu = new URL(target);
        const k = tu.searchParams.get('key');
        if (k) setGasKeyDraft(cleanAccessKeyInput(k));
        tu.search = '';
        tu.hash = '';
        setGasUrlDraft(tu.toString());
        return;
      } catch {
        setGasUrlDraft(trimmed);
        return;
      }
    }
    setGasKeyDraft(cleanAccessKeyInput(trimmed));
  };

  const handleQrImageSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setQrScanError(false);
    const decoded = await decodeQrFromImageFile(file);
    if (!decoded) {
      setQrScanError(true);
      return;
    }
    // Extract gcal param if it's our #gcal= link, else treat as direct GAS URL
    let urlToConnect = decoded;
    try {
      const u = new URL(decoded);
      if (u.hash.includes('gcal=')) {
        const g = new URLSearchParams(u.hash.replace(/^#/, '')).get('gcal');
        if (g) urlToConnect = g;
      }
    } catch {
      // ignore
    }
    applyPastedGCalText(urlToConnect);
    const ok = await onConnectGoogleCalendar(urlToConnect);
    if (ok) {
      setShowGCalSetup(false);
    }
  };

  const handleOneTapPasteGCal = async () => {
    setPasteHintError(false);
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const clip = await navigator.clipboard.readText();
        if (clip && clip.trim()) {
          applyPastedGCalText(clip);
          return;
        }
      }
      setPasteHintError(true);
    } catch {
      setPasteHintError(true);
    }
  };

  const handleToggleGCalSubCalendar = (calId: string) => {
    const hidden = data.settings.hiddenGoogleCalendarIds || [];
    const next = hidden.includes(calId)
      ? hidden.filter((id) => id !== calId)
      : [...hidden, calId];
    onUpdateSettings({ hiddenGoogleCalendarIds: next });
  };

  const lastFetchedLabel = useMemo(() => {
    if (!gcalCache?.fetchedAt) return '';
    const d = new Date(gcalCache.fetchedAt);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }, [gcalCache?.fetchedAt]);

  const handleDownloadJson = () => {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `schedule-backup-${formatDateKey(new Date())}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyJson = async () => {
    const ok = await copyTextSafe(JSON.stringify(data));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseBackupJson(text);
      if (parsed) {
        onImportData(parsed);
        setRestoreStatus('ok');
      } else {
        setRestoreStatus('err');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePasteRestore = () => {
    const parsed = parseBackupJson(pasteText.trim());
    if (parsed) {
      onImportData(parsed);
      setRestoreStatus('ok');
      setShowPasteBox(false);
      setPasteText('');
    } else {
      setRestoreStatus('err');
    }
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
      {/* 0. UI Color Palette Selector */}
      <div className="inline-new-cat-box">
        <div className="gcal-title-inline">
          <Palette size={14} />
          <span>カラーパレット</span>
        </div>

        <div className="ui-theme-grid">
          {UI_THEMES.map((theme) => {
            const active = (data.settings.uiTheme || 'obsidian') === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                className={`ui-theme-tile ${active ? 'is-active-theme' : ''}`}
                onClick={() => onUpdateSettings({ uiTheme: theme.id })}
              >
                <span
                  className="ui-theme-orb"
                  style={{
                    background: `linear-gradient(135deg, ${theme.bgPreview} 0%, ${theme.surfacePreview} 100%)`,
                  }}
                >
                  <span
                    className="ui-theme-orb-accent"
                    style={{
                      background: theme.accentPreview,
                      boxShadow: `0 0 7px ${theme.accentPreview}88`,
                    }}
                  />
                </span>
                <span className="ui-theme-name">{theme.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Monochrome Activity Heatmap */}
      <div className="inline-new-cat-box">
        <div className="heatmap-metrics-row">
          <div className="heatmap-metric-item">
            <span className="heatmap-metric-val num-font">{totalDoneSched}</span>
            <span className="heatmap-metric-label">完了</span>
          </div>
          <div className="heatmap-metric-item">
            <span className="heatmap-metric-val num-font">{totalGoalLogs}</span>
            <span className="heatmap-metric-label">記録</span>
          </div>
          <div className="heatmap-metric-item">
            <span className="heatmap-metric-val num-font">{streakDays}</span>
            <span className="heatmap-metric-label">連続日</span>
          </div>
        </div>

        <div className="heatmap-grid">
          {weeksGrid.map((col, cIdx) => (
            <div key={cIdx} className="heatmap-col">
              {col.map((cell) => {
                const level =
                  cell.count === 0
                    ? 0
                    : cell.count === 1
                      ? 1
                      : cell.count === 2
                        ? 2
                        : 3;
                const isToday = cell.dateKey === todayKey;
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    disabled={cell.isFuture}
                    className={`heatmap-cell lv-${level} ${isToday ? 'is-today' : ''}`}
                    title={`${cell.dateKey}: ${cell.count}`}
                    onClick={() => {
                      onSelectDateFromHeatmap(cell.dateKey);
                      onClose();
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* 2. Optional Feature Switches (使ってみてON/OFF可能) */}
      <div className="sheet-list">
        <div
          className="toggle-setting-row"
          onClick={() =>
            onUpdateSettings({ showFreeSlots: !data.settings.showFreeSlots })
          }
        >
          <span>空き時間の表示</span>
          <button
            type="button"
            className={`glass-switch-btn ${data.settings.showFreeSlots ? 'on' : ''}`}
            aria-label="空き時間の表示"
          >
            <span className="glass-switch-knob" />
          </button>
        </div>

        <div
          className="toggle-setting-row"
          onClick={() =>
            onUpdateSettings({
              autoApplyWeekdayPatterns:
                !data.settings.autoApplyWeekdayPatterns,
            })
          }
        >
          <span>曜日パターンの自動適用</span>
          <button
            type="button"
            className={`glass-switch-btn ${data.settings.autoApplyWeekdayPatterns ? 'on' : ''}`}
            aria-label="曜日パターンの自動適用"
          >
            <span className="glass-switch-knob" />
          </button>
        </div>

        <div
          className="toggle-setting-row"
          onClick={() =>
            onUpdateSettings({ compactCards: !data.settings.compactCards })
          }
        >
          <span>カード操作ボタンを折りたたみ</span>
          <button
            type="button"
            className={`glass-switch-btn ${data.settings.compactCards ? 'on' : ''}`}
            aria-label="カード操作ボタンを折りたたみ"
          >
            <span className="glass-switch-knob" />
          </button>
        </div>

        {isGCalConnected && (
          <div
            className="toggle-setting-row"
            onClick={() =>
              onUpdateSettings({
                showGoogleCalendar: !data.settings.showGoogleCalendar,
              })
            }
          >
            <span>Googleカレンダー表示</span>
            <button
              type="button"
              className={`glass-switch-btn ${data.settings.showGoogleCalendar ? 'on' : ''}`}
              aria-label="Googleカレンダー表示"
            >
              <span className="glass-switch-knob" />
            </button>
          </div>
        )}
      </div>

      {/* 3. Read-Only Google Calendar Auto-Fetch Integration */}
      <div className="inline-new-cat-box">
        <div className="gcal-header-row">
          <div className="gcal-title-inline">
            <Calendar size={14} />
            <span>Googleカレンダー</span>
            {isGCalConnected && lastFetchedLabel && (
              <span className="gcal-sync-time num-font">
                {gcalSyncStatus === 'loading' ? '更新中...' : lastFetchedLabel}
              </span>
            )}
          </div>

          <div className="gcal-header-actions">
            <div
          className="toggle-setting-row"
          onClick={() =>
            onUpdateSettings({ compactCards: !data.settings.compactCards })
          }
        >
          <span>カード操作ボタンを折りたたみ</span>
          <button
            type="button"
            className={`glass-switch-btn ${data.settings.compactCards ? 'on' : ''}`}
            aria-label="カード操作ボタンを折りたたみ"
          >
            <span className="glass-switch-knob" />
          </button>
        </div>

        {isGCalConnected && (
              <>
                <button
                  type="button"
                  className="card-icon-action-btn"
                  aria-label="今すぐ更新"
                  title="今すぐ更新"
                  disabled={gcalSyncStatus === 'loading'}
                  onClick={onRefreshGoogleCalendar}
                >
                  <RefreshCw
                    size={13}
                    className={gcalSyncStatus === 'loading' ? 'spin-icon' : ''}
                  />
                </button>
                <button
                  type="button"
                  className={`card-icon-action-btn ${showGCalQr ? 'is-done' : ''}`}
                  aria-label="スマホへQR連携"
                  title="スマホへQR連携"
                  onClick={() => setShowGCalQr((v) => !v)}
                >
                  <QrCode size={13} />
                </button>
                <button
                  type="button"
                  className={`card-icon-action-btn ${shareUrlCopied ? 'is-done' : ''}`}
                  aria-label="別端末用URLをコピー"
                  title="別端末用URLをコピー"
                  onClick={handleCopyShareableGasUrl}
                >
                  {shareUrlCopied ? <Check size={13} /> : <Link2 size={13} />}
                </button>
                <button
                  type="button"
                  className="card-icon-action-btn danger"
                  aria-label="連携解除"
                  title="連携解除"
                  onClick={() => {
                    onDisconnectGoogleCalendar();
                    setGasUrlDraft('');
                    setShowGCalSetup(true);
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </>
            )}
          </div>
        </div>

        {isGCalConnected &&
          gcalCache &&
          gcalCache.calendars.length > 0 && (
            <div className="gcal-cal-chips">
              {gcalCache.calendars.map((cal) => {
                const isHidden = (
                  data.settings.hiddenGoogleCalendarIds || []
                ).includes(cal.id);
                return (
                  <button
                    key={cal.id}
                    type="button"
                    className={`cat-filter-pill ${!isHidden ? 'is-active-pill' : ''}`}
                    style={{ opacity: isHidden ? 0.45 : 1 }}
                    onClick={() => handleToggleGCalSubCalendar(cal.id)}
                  >
                    <span
                      className="cat-dot"
                      style={{
                        background: cal.color || '#e2e8f0',
                        boxShadow: `0 0 6px ${cal.color || '#e2e8f0'}80`,
                      }}
                    />
                    <span>{cal.name}</span>
                  </button>
                );
              })}
            </div>
          )}

        {isGCalConnected && showGCalQr && (
          <div className="gcal-qr-panel">
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt="スマホ連携QRコード"
                className="gcal-qr-img"
              />
            )}
            <div className="gcal-qr-caption">
              スマホのカメラで読み取るとコピペ不要で自動連携されます
            </div>
            <button
              type="button"
              className={`mini-action-btn ${shareUrlCopied ? 'is-done' : ''}`}
              onClick={handleCopyShareableGasUrl}
            >
              {shareUrlCopied ? <Check size={13} /> : <Copy size={13} />}
              {shareUrlCopied ? 'コピー済' : 'キー付きURLをコピー'}
            </button>
          </div>
        )}

        {isGCalConnected && !showGCalSetup ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
            <button
              type="button"
              className={`mini-action-btn ${showGCalQr ? 'is-done' : 'is-primary-subtle'}`}
              onClick={() => setShowGCalQr((v) => !v)}
            >
              <QrCode size={13} />
              スマホへQR連携
            </button>
            <button
              type="button"
              className="mini-action-btn"
              onClick={() => setShowGCalSetup(true)}
            >
              URL変更・スクリプト再取得
            </button>
          </div>
        ) : (
          <div className="gcal-setup-body">
            <div className="backup-actions-grid">
              <button
                type="button"
                className={`mini-action-btn backup-btn ${scriptCopied ? 'is-done' : 'is-primary-subtle'}`}
                onClick={handleCopyGasScript}
              >
                {scriptCopied ? <Check size={13} /> : <Copy size={13} />}
                {scriptCopied ? 'コピー済' : '① スクリプトをコピー'}
              </button>

              <a
                href="https://script.google.com/home/start"
                target="_blank"
                rel="noopener noreferrer"
                className="mini-action-btn backup-btn gcal-ext-link"
              >
                <ExternalLink size={13} />
                ② GASを開く
              </a>
            </div>

            <button
              type="button"
              className="gcal-guide-toggle"
              onClick={() => setShowGCalGuide((v) => !v)}
            >
              {showGCalGuide ? '手順を閉じる' : '設定手順を表示（初回5分・読み取り専用）'}
            </button>

            {showGCalGuide && (
              <div className="gcal-guide-steps">
                <div>1. GASで「新しいプロジェクト」を開き、①のコードに貼り替えて保存</div>
                <div>2. 右上「デプロイ」＞「新しいデプロイ」＞種類「ウェブアプリ」</div>
                <div>3. アクセスできるユーザーを「全員」にしてデプロイ（権限を承認）</div>
                <div>4. 発行されたウェブアプリURL（.../exec）を下に貼り付け</div>
              </div>
            )}

            <div className="gcal-url-input-row">
              <input
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                className="glass-input gcal-paste-input"
                placeholder="キー（GAS 2行目の ACCESS_KEY）"
                value={gasKeyDraft}
                onChange={(e) =>
                  setGasKeyDraft(cleanAccessKeyInput(e.target.value))
                }
              />
            </div>

            <div className="gcal-url-input-row">
              <input
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                className="glass-input gcal-paste-input"
                placeholder="https://script.google.com/macros/s/.../exec"
                value={gasUrlDraft}
                onChange={(e) => applyPastedGCalText(e.target.value)}
              />
              <button
                type="button"
                className="mini-action-btn gcal-paste-btn"
                onClick={() => qrFileInputRef.current?.click()}
                title="PCのQRコードをカメラ・画像から読み取る"
              >
                <Camera size={14} />
                QR読取
              </button>
              <button
                type="button"
                className="mini-action-btn gcal-paste-btn"
                onClick={handleOneTapPasteGCal}
                title="クリップボードから貼り付け"
              >
                <ClipboardPaste size={14} />
                貼付
              </button>
              <button
                type="button"
                className="sheet-btn-save gcal-connect-btn"
                disabled={
                  !gasUrlDraft.trim() || gcalSyncStatus === 'loading'
                }
                onClick={async () => {
                  const ok = await onConnectGoogleCalendar(
                    gasUrlDraft,
                    gasKeyDraft
                  );
                  if (ok) {
                    setShowGCalSetup(false);
                  }
                }}
              >
                <Check size={15} />
                連携
              </button>
            </div>

            <input
              ref={qrFileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleQrImageSelected}
            />

            {qrScanError && (
              <div className="gcal-error-msg">
                画像からQRコードを検出できませんでした。QRコードが大きく写るように撮影してください
              </div>
            )}

            {pasteHintError && (
              <div className="gcal-guide-steps">
                入力欄を長押しして「ペースト」を選ぶか、PC側の「スマホへQR連携」をカメラで読み取ってください
              </div>
            )}
          </div>
        )}

        {gcalSyncStatus === 'error' && gcalErrorText && (
          <div className="gcal-error-msg">{gcalErrorText}</div>
        )}
      </div>

      {/* 3. One-Tap Backup & Restore */}
      <div className="inline-new-cat-box">
        <div className="backup-actions-grid">
          <button
            type="button"
            className="mini-action-btn is-primary-subtle backup-btn"
            onClick={handleDownloadJson}
          >
            <Download size={14} />
            書き出し
          </button>

          <button
            type="button"
            className="mini-action-btn backup-btn"
            onClick={handleCopyJson}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? '完了' : 'コピー'}
          </button>

          <button
            type="button"
            className="mini-action-btn backup-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} />
            読み込み
          </button>

          <button
            type="button"
            className={`mini-action-btn backup-btn ${showPasteBox ? 'is-done' : ''}`}
            onClick={() => setShowPasteBox((v) => !v)}
          >
            <ClipboardPaste size={14} />
            貼り付け
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />

        {showPasteBox && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <textarea
              className="glass-textarea"
              rows={3}
              placeholder="JSON"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
            />
            <button
              type="button"
              className="sheet-btn-save"
              style={{ height: 40, width: '100%', flex: 'none' }}
              disabled={!pasteText.trim()}
              onClick={handlePasteRestore}
            >
              <Check size={15} />
              復元
            </button>
          </div>
        )}

        {restoreStatus === 'ok' && (
          <div style={{ fontSize: '0.78rem', color: 'var(--text-primary)', textAlign: 'center' }}>
            復元完了
          </div>
        )}
        {restoreStatus === 'err' && (
          <div style={{ fontSize: '0.78rem', color: '#fda4af', textAlign: 'center' }}>
            形式エラー
          </div>
        )}
      </div>
    </SheetShell>
  );
};
