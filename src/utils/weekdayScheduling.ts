export const DAYS_OF_WEEK = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export const SHIFT_TYPES = [
  "morning",
  "afternoon",
  "evening",
  "full_day",
] as const;

export type ShiftType = (typeof SHIFT_TYPES)[number];

export const TIME_FILTER_SLOTS = ["morning", "afternoon", "evening"] as const;

export type TimeFilterSlot = (typeof TIME_FILTER_SLOTS)[number];

export const TIME_SLOT_WINDOWS: Record<
  TimeFilterSlot,
  { startMin: number; endMin: number }
> = {
  morning: { startMin: 4 * 60, endMin: 12 * 60 },   // 04:00 - 12:00
  afternoon: { startMin: 12 * 60, endMin: 16 * 60 }, // 12:00 - 16:00
  evening: { startMin: 16 * 60, endMin: 24 * 60 },   // 16:00 - 24:00
};

export interface ScheduleSlot {
  shift?: ShiftType;
  openingTime: string;
  closingTime: string;
}

export interface OpenDaySchedule {
  openingTime: string;
  closingTime: string;
  slots?: ScheduleSlot[];
  [key: string]: any;
}

export type DaySchedule = OpenDaySchedule | "closed";

export type WeekdayScheduling = Record<DayOfWeek, DaySchedule> &
  Record<string, any>;

/**
 * Parses diverse time string formats (e.g., "9am", "9pm", "9:30 AM", "09:00", "09:00:00.000")
 * into normalized "HH:MM" 24-hour format string.
 */
export function formatTimeToHHMM(timeStr: any): string | null {
  if (timeStr === null || timeStr === undefined) return null;
  if (typeof timeStr !== "string") {
    timeStr = String(timeStr);
  }

  const trimmed = timeStr.trim();
  if (!trimmed) return null;

  // Check 12-hour format with AM/PM e.g. "9am", "9:30pm", "09:00 AM"
  const ampmRegex = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i;
  const ampmMatch = trimmed.match(ampmRegex);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = ampmMatch[2] ? parseInt(ampmMatch[2], 10) : 0;
    const meridian = ampmMatch[3].toLowerCase();

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) {
      return null;
    }

    if (meridian === "pm" && hours < 12) {
      hours += 12;
    } else if (meridian === "am" && hours === 12) {
      hours = 0;
    }

    const hh = String(hours).padStart(2, "0");
    const mm = String(minutes).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  // Check 24-hour format e.g. "09:00", "9:00", "22:00:00", "22:00:00.000"
  const time24Regex = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;
  const match24 = trimmed.match(time24Regex);
  if (match24) {
    const hours = parseInt(match24[1], 10);
    const minutes = parseInt(match24[2], 10);
    if (
      ((hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) ||
        (hours === 24 && minutes === 0))
    ) {
      const hh = String(hours).padStart(2, "0");
      const mm = String(minutes).padStart(2, "0");
      return `${hh}:${mm}`;
    }
  }

  return null;
}

export function timeToMinutes(hhmm: string | null | undefined): number | null {
  const formatted = formatTimeToHHMM(hhmm);
  if (!formatted) return null;
  const parts = formatted.split(":");
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function normalizeShiftType(raw: unknown): ShiftType | undefined {
  if (!raw) return undefined;
  const cleaned = String(raw)
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (
    cleaned === "morning" ||
    cleaned === "afternoon" ||
    cleaned === "evening" ||
    cleaned === "full_day"
  ) {
    return cleaned;
  }
  if (cleaned === "fullday" || cleaned === "all_day" || cleaned === "full") {
    return "full_day";
  }
  return undefined;
}

function isObjectClosed(obj: any): boolean {
  if (!obj || typeof obj !== "object") return true;
  return (
    obj.isClosed === true ||
    obj.closed === true ||
    obj.isOpen === false ||
    obj.openStatus === false ||
    String(obj.status || "").toLowerCase().trim() === "closed"
  );
}

function normalizeSingleSlot(
  slotObj: any,
  fallbackShift?: ShiftType,
): ScheduleSlot | null {
  if (!slotObj || typeof slotObj !== "object" || isObjectClosed(slotObj)) {
    return null;
  }

  const openingTime = formatTimeToHHMM(
    slotObj.openingTime ??
      slotObj.open ??
      slotObj.opening_time ??
      slotObj.from ??
      slotObj.startTime,
  );
  const closingTime = formatTimeToHHMM(
    slotObj.closingTime ??
      slotObj.close ??
      slotObj.closing_time ??
      slotObj.to ??
      slotObj.endTime ??
      slotObj.endtime,
  );

  if (!openingTime || !closingTime) {
    return null;
  }

  const shift =
    normalizeShiftType(slotObj.shift ?? slotObj.label ?? slotObj.type) ||
    fallbackShift;

  return shift
    ? { shift, openingTime, closingTime }
    : { openingTime, closingTime };
}

function buildOpenDayFromSlots(slots: ScheduleSlot[]): OpenDaySchedule | "closed" {
  if (!slots || slots.length === 0) return "closed";

  const sorted = [...slots].sort((a, b) => {
    const aMin = timeToMinutes(a.openingTime) ?? 0;
    const bMin = timeToMinutes(b.openingTime) ?? 0;
    return aMin - bMin;
  });

  const earliestOpen = sorted[0].openingTime;
  let latestClose = sorted[sorted.length - 1].closingTime;
  let latestMin = -1;

  for (const s of sorted) {
    const oMin = timeToMinutes(s.openingTime) ?? 0;
    let cMin = timeToMinutes(s.closingTime) ?? 0;
    if (cMin <= oMin) cMin += 1440;
    if (cMin > latestMin) {
      latestMin = cMin;
      latestClose = s.closingTime;
    }
  }

  return {
    openingTime: earliestOpen,
    closingTime: latestClose,
    slots: sorted,
  };
}

function normalizeDayInput(dayData: any): DaySchedule {
  if (
    !dayData ||
    dayData === "closed" ||
    (typeof dayData === "string" && dayData.toLowerCase().trim() === "closed")
  ) {
    return "closed";
  }

  if (typeof dayData !== "object") {
    return "closed";
  }

  if (isObjectClosed(dayData)) {
    return "closed";
  }

  // Case A: Explicit slots / shifts array
  const rawSlots = Array.isArray(dayData.slots)
    ? dayData.slots
    : Array.isArray(dayData.shifts)
      ? dayData.shifts
      : null;

  if (rawSlots) {
    const normalizedSlots = rawSlots
      .map((s: any) => normalizeSingleSlot(s))
      .filter((s: ScheduleSlot | null): s is ScheduleSlot => s !== null);
    return buildOpenDayFromSlots(normalizedSlots);
  }

  // Case B: Named shift keys inside day object (e.g. { morning: {...}, afternoon: "closed", evening: {...} })
  const hasShiftKeys = SHIFT_TYPES.some((k) => k in dayData);
  if (hasShiftKeys) {
    const namedSlots: ScheduleSlot[] = [];
    for (const shiftKey of SHIFT_TYPES) {
      const val = dayData[shiftKey];
      if (!val || val === "closed") continue;
      const slot = normalizeSingleSlot(val, shiftKey);
      if (slot) namedSlots.push(slot);
    }
    return buildOpenDayFromSlots(namedSlots);
  }

  // Case C: Standard single { openingTime, closingTime } window
  const openingTime = formatTimeToHHMM(
    dayData.openingTime ??
      dayData.open ??
      dayData.opening_time ??
      dayData.from,
  );
  const closingTime = formatTimeToHHMM(
    dayData.closingTime ??
      dayData.close ??
      dayData.closing_time ??
      dayData.to,
  );

  if (!openingTime || !closingTime) {
    return "closed";
  }

  return {
    openingTime,
    closingTime,
  };
}

/**
 * Reorders any weekdayScheduling object strictly in Monday-Sunday order
 * with openingTime always before closingTime (preserving slots if present).
 */
export function orderWeekdayScheduling(
  scheduling: any,
): WeekdayScheduling | null {
  if (!scheduling) return null;

  let raw = scheduling;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (typeof raw !== "object" || raw === null) {
    return null;
  }

  const ordered = {} as WeekdayScheduling;

  for (const day of DAYS_OF_WEEK) {
    ordered[day] = normalizeDayInput(raw[day]);
  }

  return ordered;
}

/**
 * Normalizes weekday scheduling input.
 *
 * Requirements:
 * 1. Everyday object: { everyday: { openingTime: "9am", closingTime: "9pm" } }
 *    or { everyday: { slots: [{ shift: "morning", ... }, { shift: "evening", ... }] } }
 *    -> All 7 days get the schedule in Monday-Sunday order
 * 2. Per-day custom timings: { monday: { openingTime: "06:00", closingTime: "22:00" }, ... }
 *    or { monday: { slots: [...] }, sunday: "closed" }
 * 3. Array of days: [{ day: "monday", openingTime: "...", closingTime: "..." }, ...]
 */
export function normalizeWeekdayScheduling(
  input: any,
): WeekdayScheduling | null {
  if (!input) return null;

  let raw = input;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (typeof raw !== "object" || raw === null) {
    return null;
  }

  // Unwrap nested properties if passed under weekdayScheduling or weekday_scheduling
  if (raw.weekdayScheduling && typeof raw.weekdayScheduling === "object") {
    raw = raw.weekdayScheduling;
  } else if (
    raw.weekday_scheduling &&
    typeof raw.weekday_scheduling === "object"
  ) {
    raw = raw.weekday_scheduling;
  }

  /* =====================================================
     CASE 1: EVERYDAY / ALL DAYS SCHEDULE
  ===================================================== */
  const everydayObj =
    raw.everyday ||
    raw.everyDay ||
    raw.allDays ||
    raw.all_days ||
    (raw.isEveryday || raw.mode === "everyday" || raw.type === "everyday"
      ? raw
      : null);

  if (everydayObj && typeof everydayObj === "object") {
    const normalizedEveryday = normalizeDayInput(everydayObj);
    if (normalizedEveryday !== "closed") {
      const result = {} as WeekdayScheduling;
      for (const day of DAYS_OF_WEEK) {
        result[day] =
          normalizedEveryday.slots
            ? {
                openingTime: normalizedEveryday.openingTime,
                closingTime: normalizedEveryday.closingTime,
                slots: normalizedEveryday.slots.map((s) => ({ ...s })),
              }
            : {
                openingTime: normalizedEveryday.openingTime,
                closingTime: normalizedEveryday.closingTime,
              };
      }
      return result;
    }
  }

  // Legacy flat fallback: only openingTime and closingTime provided without day keys
  const hasSpecificDays =
    Array.isArray(raw) ||
    DAYS_OF_WEEK.some(
      (d) => d in raw || d.charAt(0).toUpperCase() + d.slice(1) in raw,
    );

  if (
    !hasSpecificDays &&
    (raw.slots ||
      raw.shifts ||
      ((raw.openingTime || raw.open) && (raw.closingTime || raw.close)))
  ) {
    const normalizedFlat = normalizeDayInput(raw);
    if (normalizedFlat !== "closed") {
      const result = {} as WeekdayScheduling;
      for (const day of DAYS_OF_WEEK) {
        result[day] =
          normalizedFlat.slots
            ? {
                openingTime: normalizedFlat.openingTime,
                closingTime: normalizedFlat.closingTime,
                slots: normalizedFlat.slots.map((s) => ({ ...s })),
              }
            : {
                openingTime: normalizedFlat.openingTime,
                closingTime: normalizedFlat.closingTime,
              };
      }
      return result;
    }
  }

  /* =====================================================
     CASE 2: PER-DAY CUSTOM SCHEDULE / ARRAY OF DAYS
  ===================================================== */
  const dayMap: Record<string, any> = {};

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (item && typeof item === "object" && item.day) {
        const key = String(item.day).trim().toLowerCase();
        dayMap[key] = item;
      }
    }
  } else {
    for (const key of Object.keys(raw)) {
      const lowerKey = key.trim().toLowerCase();
      dayMap[lowerKey] = raw[key];
    }
  }

  const result = {} as WeekdayScheduling;

  for (const day of DAYS_OF_WEEK) {
    result[day] = normalizeDayInput(dayMap[day]);
  }

  return result;
}

/**
 * Validates that the weekday scheduling object has at least one day open with valid opening and closing times.
 */
export function isValidWeekdayScheduling(scheduling: any): boolean {
  if (!scheduling || typeof scheduling !== "object") return false;

  for (const day of DAYS_OF_WEEK) {
    const d = scheduling[day];
    if (d && typeof d === "object") {
      if (Array.isArray(d.slots) && d.slots.length > 0) {
        return true;
      }
      if (d.openingTime && d.closingTime) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Formats a weekday scheduling object into a human-readable summary string.
 * Groups consecutive days with identical opening/closing times.
 * e.g. "Mon-Sun: 06:00-22:00" or "Mon-Sat: 06:00-11:00, 16:00-22:00, Sun: closed"
 */
export function formatWeekdaySchedulingToString(scheduling: any): string {
  if (!scheduling) return "none";

  let raw = scheduling;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return raw.trim() || "none";
    }
  }

  if (typeof raw !== "object" || raw === null) return "none";

  const ordered = orderWeekdayScheduling(
    normalizeWeekdayScheduling(raw) || raw,
  );
  if (!ordered || typeof ordered !== "object") return "none";

  const DAY_LABELS: Record<string, string> = {
    monday: "Mon",
    tuesday: "Tue",
    wednesday: "Wed",
    thursday: "Thu",
    friday: "Fri",
    saturday: "Sat",
    sunday: "Sun",
  };

  const dayStrings = DAYS_OF_WEEK.map((day) => {
    const val = ordered[day];
    if (val && typeof val === "object") {
      if (Array.isArray(val.slots) && val.slots.length > 0) {
        return val.slots
          .map((s) => `${s.openingTime}-${s.closingTime}`)
          .join(" & ");
      }
      if (val.openingTime && val.closingTime) {
        return `${val.openingTime}-${val.closingTime}`;
      }
    }
    return "closed";
  });

  const groups: { startDay: string; endDay: string; timing: string }[] = [];
  let currentGroup: {
    startDay: string;
    endDay: string;
    timing: string;
  } | null = null;

  for (let i = 0; i < DAYS_OF_WEEK.length; i++) {
    const day = DAYS_OF_WEEK[i];
    const timing = dayStrings[i];

    if (!currentGroup) {
      currentGroup = { startDay: day, endDay: day, timing };
    } else if (currentGroup.timing === timing) {
      currentGroup.endDay = day;
    } else {
      groups.push(currentGroup);
      currentGroup = { startDay: day, endDay: day, timing };
    }
  }
  if (currentGroup) {
    groups.push(currentGroup);
  }

  if (groups.length === 0) return "none";

  return groups
    .map((g) => {
      const label =
        g.startDay === g.endDay
          ? DAY_LABELS[g.startDay]
          : `${DAY_LABELS[g.startDay]}-${DAY_LABELS[g.endDay]}`;
      return `${label}: ${g.timing}`;
    })
    .join(", ");
}

/**
 * Parses `timeSlot` query parameter (string, comma-separated string, or string array).
 */
export function parseTimeSlotsQuery(raw: unknown): {
  slots: TimeFilterSlot[];
  invalidValues: string[];
} {
  if (raw === undefined || raw === null) {
    return { slots: [], invalidValues: [] };
  }

  const tokens = (Array.isArray(raw) ? raw : String(raw).split(","))
    .map((t) => String(t ?? "").trim().toLowerCase())
    .filter(Boolean);

  const validSet = new Set<TimeFilterSlot>();
  const invalidValues: string[] = [];

  for (const token of tokens) {
    if (
      token === "morning" ||
      token === "afternoon" ||
      token === "evening"
    ) {
      validSet.add(token);
    } else {
      invalidValues.push(token);
    }
  }

  return {
    slots: Array.from(validSet),
    invalidValues,
  };
}

interface MinuteInterval {
  start: number;
  end: number;
}

function expandTimeWindowToSameDayIntervals(
  openTime: string,
  closeTime: string,
): MinuteInterval[] {
  const openMin = timeToMinutes(openTime);
  const closeMin = timeToMinutes(closeTime);
  if (openMin === null || closeMin === null) return [];

  // 24-hour gym (e.g., 00:00 - 00:00)
  if (openMin === closeMin) {
    return [{ start: 0, end: 1440 }];
  }

  if (closeMin > openMin) {
    return [{ start: openMin, end: closeMin }];
  }

  // Overnight wrap (e.g., 06:00 - 01:00 -> [06:00-24:00] and [00:00-01:00])
  const intervals: MinuteInterval[] = [];
  if (openMin < 1440) intervals.push({ start: openMin, end: 1440 });
  if (closeMin > 0) intervals.push({ start: 0, end: closeMin });
  return intervals;
}

function subtractBlockedInterval(
  intervals: MinuteInterval[],
  blockStart: number,
  blockEnd: number,
): MinuteInterval[] {
  if (blockEnd <= blockStart) return intervals;
  const result: MinuteInterval[] = [];
  for (const iv of intervals) {
    if (blockEnd <= iv.start || blockStart >= iv.end) {
      result.push(iv);
      continue;
    }
    if (iv.start < blockStart) {
      result.push({ start: iv.start, end: blockStart });
    }
    if (blockEnd < iv.end) {
      result.push({ start: blockEnd, end: iv.end });
    }
  }
  return result;
}

function getOverlapMinutes(
  intervals: MinuteInterval[],
  winStart: number,
  winEnd: number,
): number {
  let total = 0;
  for (const iv of intervals) {
    const start = Math.max(iv.start, winStart);
    const end = Math.min(iv.end, winEnd);
    if (end > start) {
      total += end - start;
    }
  }
  return total;
}

/**
 * Checks whether a gym's `weekdayScheduling` (plus optional `holidays`)
 * is open during at least one of `requestedSlots` on `targetDateStr` / `targetDay`.
 *
 * Uses a minimum 60-minute overlap threshold (or full interval duration when shorter than 60 mins)
 * so marginal boundary crossovers (e.g. closing at 12:30 PM or opening at 4:30 PM) do not leak
 * into adjacent time slots.
 */
export function matchesGymTimeSlots(params: {
  weekdayScheduling: any;
  requestedSlots: TimeFilterSlot[];
  targetDateStr: string;
  targetDay?: DayOfWeek;
  holidays?: any[];
}): boolean {
  const { weekdayScheduling, requestedSlots, targetDateStr, holidays } = params;
  if (!requestedSlots || requestedSlots.length === 0) return true;

  const normalized = orderWeekdayScheduling(weekdayScheduling);
  if (!normalized) return false;

  let dayKey: DayOfWeek | undefined = params.targetDay;
  if (!dayKey) {
    const clean = String(targetDateStr || "").split("T")[0].trim();
    const parts = clean.split("-").map(Number);
    if (parts.length === 3 && !parts.some(isNaN)) {
      const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
      const jsDays: DayOfWeek[] = [
        "sunday",
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
      ];
      dayKey = jsDays[d.getUTCDay()];
    }
  }

  if (!dayKey) return false;

  const daySchedule = normalized[dayKey];
  if (!daySchedule || daySchedule === "closed") {
    return false;
  }

  const slotList: ScheduleSlot[] =
    Array.isArray(daySchedule.slots) && daySchedule.slots.length > 0
      ? daySchedule.slots
      : [
          {
            openingTime: daySchedule.openingTime,
            closingTime: daySchedule.closingTime,
          },
        ];

  let openIntervals: MinuteInterval[] = [];
  for (const s of slotList) {
    openIntervals.push(
      ...expandTimeWindowToSameDayIntervals(s.openingTime, s.closingTime),
    );
  }

  if (openIntervals.length === 0) return false;

  // Apply today's holidays (full-day or partial closure) if provided
  if (Array.isArray(holidays) && targetDateStr) {
    for (const h of holidays) {
      const start = String(h.startDate || h.start_date || "")
        .split("T")[0]
        .trim();
      const end = String(h.endDate || h.end_date || start)
        .split("T")[0]
        .trim();
      if (!start || targetDateStr < start || targetDateStr > (end || start)) {
        continue;
      }

      const cType = String(h.closureType || h.closure_type || "")
        .toLowerCase()
        .trim();
      const isFullDay =
        cType === "full_day" ||
        cType === "fullday" ||
        cType === "full day" ||
        cType === "full";

      if (isFullDay) {
        return false;
      }

      const hStart = timeToMinutes(h.startTime ?? h.start_time);
      const hEnd = timeToMinutes(h.endtime ?? h.endTime ?? h.end_time);
      if (hStart !== null && hEnd !== null && hEnd > hStart) {
        openIntervals = subtractBlockedInterval(openIntervals, hStart, hEnd);
      }
    }
  }

  if (openIntervals.length === 0) return false;

  const totalOpenMinutes = openIntervals.reduce(
    (sum, iv) => sum + (iv.end - iv.start),
    0,
  );
  const minOverlapRequired = Math.min(60, Math.max(1, totalOpenMinutes));

  return requestedSlots.some((slotName) => {
    const window = TIME_SLOT_WINDOWS[slotName];
    if (!window) return false;
    const overlap = getOverlapMinutes(
      openIntervals,
      window.startMin,
      window.endMin,
    );
    return overlap >= minOverlapRequired;
  });
}
