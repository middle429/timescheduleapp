import { GoogleCalendarEvent, GoogleCalendarMeta } from './types';
import { shiftDateKey } from './storage';

const GCAL_CACHE_KEY = 'fluid_schedule_gcal_cache_v1';

export interface GCalCacheData {
  rangeStart: string;
  rangeEnd: string;
  fetchedAt: number;
  calendars: GoogleCalendarMeta[];
  eventsByDate: Record<string, GoogleCalendarEvent[]>;
}

export function generateAccessKey(): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 20; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function loadGCalCache(): GCalCacheData | null {
  try {
    const raw = localStorage.getItem(GCAL_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GCalCacheData>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.eventsByDate ||
      typeof parsed.eventsByDate !== 'object'
    ) {
      return null;
    }
    return {
      rangeStart: parsed.rangeStart || '',
      rangeEnd: parsed.rangeEnd || '',
      fetchedAt: typeof parsed.fetchedAt === 'number' ? parsed.fetchedAt : 0,
      calendars: Array.isArray(parsed.calendars) ? parsed.calendars : [],
      eventsByDate: parsed.eventsByDate,
    };
  } catch {
    return null;
  }
}

export function saveGCalCache(cache: GCalCacheData): void {
  try {
    localStorage.setItem(GCAL_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore quota errors
  }
}

export function clearGCalCache(): void {
  try {
    localStorage.removeItem(GCAL_CACHE_KEY);
  } catch {
    // ignore
  }
}

export function cleanAccessKeyInput(rawKey: string): string {
  return rawKey
    .replace(/const\s+ACCESS_KEY\s*=/i, '')
    .replace(/["';\s]/g, '')
    .trim();
}

export function parseGasEndpointInput(
  rawInput: string,
  fallbackKey: string
): { url: string; key: string } | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if (
      !u.hostname.includes('script.google.com') &&
      !u.hostname.includes('googleusercontent.com')
    ) {
      return null;
    }
    const extractedKey =
      u.searchParams.get('key') || cleanAccessKeyInput(fallbackKey);
    u.search = '';
    u.hash = '';
    return {
      url: u.toString(),
      key: extractedKey,
    };
  } catch {
    return null;
  }
}

export async function copyTextSafe(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback to textarea execCommand below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function buildMobileSyncHashUrl(baseUrl: string, key: string): string {
  const share = buildShareableGasUrl(baseUrl, key);
  if (!share) return '';
  const originPath = `${window.location.origin}${window.location.pathname}`;
  return `${originPath}#gcal=${encodeURIComponent(share)}`;
}

export function extractGCalFromLocationHash(hash: string): string | null {
  if (!hash || !hash.includes('gcal=')) return null;
  const cleaned = hash.startsWith('#') ? hash.slice(1) : hash;
  const params = new URLSearchParams(cleaned);
  const raw = params.get('gcal');
  return raw ? raw.trim() : null;
}

export async function decodeQrFromImageFile(file: File): Promise<string | null> {
  const { default: jsQR } = await import('jsqr');
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1100;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const code = jsQR(imgData.data, w, h);
        URL.revokeObjectURL(objectUrl);
        resolve(code?.data ? code.data.trim() : null);
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

export function buildShareableGasUrl(baseUrl: string, key: string): string {
  if (!baseUrl) return '';
  try {
    const u = new URL(baseUrl);
    if (key) {
      u.searchParams.set('key', key);
    }
    return u.toString();
  } catch {
    return baseUrl;
  }
}

export async function fetchGoogleCalendarRange(params: {
  url: string;
  key: string;
  centerDateKey: string;
  existingCache?: GCalCacheData | null;
}): Promise<{ cache: GCalCacheData; totalEvents: number }> {
  const { url, key, centerDateKey, existingCache } = params;
  const rangeStart = shiftDateKey(centerDateKey, -21);
  const rangeEnd = shiftDateKey(centerDateKey, 60);

  const reqUrl = new URL(url);
  if (key) {
    reqUrl.searchParams.set('key', key);
  }
  reqUrl.searchParams.set('start', rangeStart);
  reqUrl.searchParams.set('end', rangeEnd);
  reqUrl.searchParams.set('_t', String(Date.now()));

  const res = await fetch(reqUrl.toString(), {
    method: 'GET',
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`HTTP_${res.status}`);
  }

  const text = await res.text();
  let json: {
    ok?: boolean;
    error?: string;
    calendars?: GoogleCalendarMeta[];
    events?: GoogleCalendarEvent[];
  };
  try {
    json = JSON.parse(text);
  } catch {
    // Usually means GAS returned an HTML login screen because "アクセスできるユーザー" wasn't set to "全員"
    throw new Error('NOT_PUBLIC_JSON');
  }

  if (!json || json.ok === false) {
    throw new Error(json?.error || 'SCRIPT_ERROR');
  }

  const calendars: GoogleCalendarMeta[] = Array.isArray(json.calendars)
    ? json.calendars.map((c) => ({
        id: String(c.id || ''),
        name: String(c.name || 'Google'),
        color: String(c.color || '#e2e8f0'),
      }))
    : [];

  const rawEvents: GoogleCalendarEvent[] = Array.isArray(json.events)
    ? json.events
    : [];

  // Merge with existing cache outside [rangeStart, rangeEnd], replacing all dates inside [rangeStart, rangeEnd]
  const nextEventsByDate: Record<string, GoogleCalendarEvent[]> = {};
  if (existingCache?.eventsByDate) {
    for (const [dKey, list] of Object.entries(existingCache.eventsByDate)) {
      if (dKey < rangeStart || dKey > rangeEnd) {
        nextEventsByDate[dKey] = list;
      }
    }
  }

  for (const ev of rawEvents) {
    if (!ev || !ev.date) continue;
    const item: GoogleCalendarEvent = {
      id: String(ev.id || `${ev.date}_${ev.startTime}_${ev.title}`),
      date: String(ev.date),
      startTime: ev.allDay ? '00:00' : String(ev.startTime || '09:00'),
      endTime: ev.allDay ? '23:59' : String(ev.endTime || '10:00'),
      allDay: Boolean(ev.allDay),
      title: String(ev.title || '(無題)'),
      memo: String(ev.memo || ''),
      calendarId: String(ev.calendarId || ''),
      calendarName: String(ev.calendarName || 'Google'),
      color: String(ev.color || '#e2e8f0'),
    };
    if (!nextEventsByDate[item.date]) {
      nextEventsByDate[item.date] = [];
    }
    nextEventsByDate[item.date].push(item);
  }

  const nextCache: GCalCacheData = {
    rangeStart:
      existingCache?.rangeStart && existingCache.rangeStart < rangeStart
        ? existingCache.rangeStart
        : rangeStart,
    rangeEnd:
      existingCache?.rangeEnd && existingCache.rangeEnd > rangeEnd
        ? existingCache.rangeEnd
        : rangeEnd,
    fetchedAt: Date.now(),
    calendars,
    eventsByDate: nextEventsByDate,
  };

  saveGCalCache(nextCache);
  return {
    cache: nextCache,
    totalEvents: rawEvents.length,
  };
}

export function buildGasCalendarScript(accessKey: string): string {
  return `// Googleカレンダー読み取り専用スクリプト（アプリ側の予定は一切書き込まれません）
const ACCESS_KEY = "${accessKey}";

function doGet(e) {
  const params = (e && e.parameter) ? e.parameter : {};
  if (ACCESS_KEY && params.key !== ACCESS_KEY) {
    return jsonOut({ ok: false, error: "INVALID_KEY" });
  }

  const tz = Session.getScriptTimeZone() || "Asia/Tokyo";
  const now = new Date();
  const startStr = params.start || Utilities.formatDate(new Date(now.getTime() - 21 * 86400000), tz, "yyyy-MM-dd");
  const endStr = params.end || Utilities.formatDate(new Date(now.getTime() + 60 * 86400000), tz, "yyyy-MM-dd");

  const sp = startStr.split("-").map(Number);
  const ep = endStr.split("-").map(Number);
  const rangeStart = new Date(sp[0], sp[1] - 1, sp[2], 0, 0, 0, 0);
  const rangeEnd = new Date(ep[0], ep[1] - 1, ep[2], 23, 59, 59, 999);

  const calendars = CalendarApp.getAllCalendars().filter(function(c) {
    return !c.isHidden();
  });

  const calList = [];
  const eventsOut = [];

  calendars.forEach(function(cal) {
    const calId = cal.getId();
    const calName = cal.getName();
    const calColor = cal.getColor() || "#e2e8f0";
    calList.push({ id: calId, name: calName, color: calColor });

    let events = [];
    try {
      events = cal.getEvents(rangeStart, rangeEnd);
    } catch (err) {
      return;
    }

    events.forEach(function(ev) {
      const uid = ev.getId() + "_" + calId;
      const title = ev.getTitle() || "(無題)";
      const loc = (ev.getLocation() || "").trim();
      const rawDesc = (ev.getDescription() || "")
        .replace(/<br\\s*\\/?>/gi, "\\n")
        .replace(/<\\/p>/gi, "\\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .trim();
      const memo = [loc ? "📍 " + loc : "", rawDesc].filter(Boolean).join("\\n");

      if (ev.isAllDayEvent()) {
        const sDate = ev.getAllDayStartDate();
        const eDate = ev.getAllDayEndDate();
        const cur = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate());
        const endDay = new Date(eDate.getFullYear(), eDate.getMonth(), eDate.getDate());
        if (endDay <= cur) {
          endDay.setDate(cur.getDate() + 1);
        }
        while (cur < endDay) {
          if (cur >= rangeStart && cur <= rangeEnd) {
            const dKey = Utilities.formatDate(cur, tz, "yyyy-MM-dd");
            eventsOut.push({
              id: uid + "_" + dKey,
              date: dKey,
              startTime: "00:00",
              endTime: "23:59",
              allDay: true,
              title: title,
              memo: memo,
              calendarId: calId,
              calendarName: calName,
              color: calColor
            });
          }
          cur.setDate(cur.getDate() + 1);
        }
      } else {
        const sTime = ev.getStartTime();
        const eTime = ev.getEndTime();
        const sDayKey = Utilities.formatDate(sTime, tz, "yyyy-MM-dd");
        const eDayKey = Utilities.formatDate(eTime, tz, "yyyy-MM-dd");
        const startHHMM = Utilities.formatDate(sTime, tz, "HH:mm");
        const endHHMM = Utilities.formatDate(eTime, tz, "HH:mm");

        if (sDayKey === eDayKey) {
          eventsOut.push({
            id: uid + "_" + sDayKey + "_" + startHHMM,
            date: sDayKey,
            startTime: startHHMM,
            endTime: endHHMM,
            allDay: false,
            title: title,
            memo: memo,
            calendarId: calId,
            calendarName: calName,
            color: calColor
          });
        } else {
          eventsOut.push({
            id: uid + "_" + sDayKey + "_" + startHHMM,
            date: sDayKey,
            startTime: startHHMM,
            endTime: "23:59",
            allDay: false,
            title: title,
            memo: memo,
            calendarId: calId,
            calendarName: calName,
            color: calColor
          });
          if (endHHMM !== "00:00") {
            eventsOut.push({
              id: uid + "_" + eDayKey + "_00:00",
              date: eDayKey,
              startTime: "00:00",
              endTime: endHHMM,
              allDay: false,
              title: title,
              memo: memo,
              calendarId: calId,
              calendarName: calName,
              color: calColor
            });
          }
        }
      }
    });
  });

  return jsonOut({ ok: true, calendars: calList, events: eventsOut });
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
}
