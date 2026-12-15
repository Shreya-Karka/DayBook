import { addDays, atMinutes, startOfDay, toDayKey } from "@/lib/dates";
import type { TicketPriority } from "@/features/tickets/ticket.types";

/**
 * Turns one line of text into a ticket draft, so creating work feels like
 * typing a sentence rather than filling a form:
 *
 *   "Prep system design interview tomorrow 4pm 90m p1"
 *   -> title "Prep system design interview", URGENT, tomorrow 16:00, 90 minutes
 *
 * Recognised words are removed from the title. Anything not recognised stays
 * in the title, so the parser never loses what the user typed.
 */

export interface QuickAddResult {
  title: string;
  priority?: TicketPriority;
  day?: Date; // local midnight of the chosen day
  timeMin?: number; // minutes after midnight
  durationMinutes?: number;
  /** A repeat rule (see tickets/repeat.ts): "every Monday" -> WEEKLY:1. */
  repeat?: string;
}

/** What a repeat phrase asked for, before its day is known. */
type RepeatAsk = "DAILY" | "WEEKDAYS" | "WEEKLY" | "MONTHLY" | { weekday: number };

const PRIORITY_WORDS: Record<string, TicketPriority> = {
  p1: "URGENT",
  p2: "HIGH",
  p3: "MEDIUM",
  p4: "LOW",
  "!urgent": "URGENT",
  "!u": "URGENT",
  "!high": "HIGH",
  "!h": "HIGH",
  "!medium": "MEDIUM",
  "!med": "MEDIUM",
  "!m": "MEDIUM",
  "!low": "LOW",
  "!l": "LOW",
};

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];
const CONNECTORS = new Set(["at", "for", "on", "by"]);

/** "mon", "tues", "thursday" -> weekday number; anything else -> -1. */
function weekdayIndex(word: string): number {
  const w = word.toLowerCase();
  return w.length < 3 ? -1 : WEEKDAYS.findIndex((name) => name.startsWith(w));
}

/** "dec", "sept", "march" -> month number; anything else -> -1. */
function monthIndex(word: string): number {
  const w = word.toLowerCase();
  return w.length < 3 ? -1 : MONTHS.findIndex((name) => name.startsWith(w));
}

function parseTime(word: string): number | undefined {
  const w = word.toLowerCase();
  if (w === "noon") return 12 * 60;
  const ampm = /^(\d{1,2})(?::(\d{2}))?(am|pm|a|p)$/.exec(w);
  if (ampm) {
    let h = Number(ampm[1]);
    const m = Number(ampm[2] ?? 0);
    if (h < 1 || h > 12 || m > 59) return undefined;
    const pm = ampm[3]!.startsWith("p");
    if (h === 12) h = 0;
    return (pm ? h + 12 : h) * 60 + m;
  }
  const h24 = /^(\d{1,2}):(\d{2})$/.exec(w);
  if (h24) {
    const h = Number(h24[1]);
    const m = Number(h24[2]);
    if (h > 23 || m > 59) return undefined;
    return h * 60 + m;
  }
  return undefined;
}

function parseDuration(word: string): number | undefined {
  const match = /^(\d+(?:\.\d+)?)(m|min|mins|minutes|h|hr|hrs|hour|hours)$/i.exec(word);
  if (!match) return undefined;
  const value = Number(match[1]);
  const minutes = match[2]!.toLowerCase().startsWith("h") ? value * 60 : value;
  const rounded = Math.round(minutes / 5) * 5;
  return rounded >= 5 && rounded <= 12 * 60 ? rounded : undefined;
}

/** Next date with this weekday, counting today. */
function upcomingWeekday(today: Date, weekday: number, strictlyAfter: boolean): Date {
  let diff = (weekday - today.getDay() + 7) % 7;
  if (strictlyAfter && diff === 0) diff = 7;
  return addDays(today, diff);
}

function monthDay(today: Date, month: number, day: number): Date | undefined {
  if (day < 1 || day > 31) return undefined;
  let d = new Date(today.getFullYear(), month, day);
  if (d.getMonth() !== month) return undefined; // e.g. Feb 31
  if (d < today) d = new Date(today.getFullYear() + 1, month, day);
  return d;
}

export function parseQuickAdd(input: string, now: Date): QuickAddResult {
  const today = startOfDay(now);
  const words = input.trim().split(/\s+/).filter(Boolean);
  const keep: string[] = [];
  const result: QuickAddResult = { title: "" };
  let repeatAsk: RepeatAsk | undefined;

  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    const lower = word.toLowerCase();
    const next = words[i + 1]?.toLowerCase();

    // A connector like "at" or "for" is dropped only if the next word is understood.
    if (CONNECTORS.has(lower) && next && recognises(next, words[i + 2])) continue;

    // Repeat words: daily, weekdays, weekly, monthly, every day, every
    // weekday, every Monday, every week, every month (DB-199).
    if (!repeatAsk) {
      // A lone word like "weekly" counts only after the title has started,
      // so "Weekly report" stays a title.
      const single = REPEAT_WORDS[lower];
      if (single && keep.length > 0) {
        repeatAsk = single;
        continue;
      }
      if (lower === "every" && next) {
        const after = EVERY_WORDS[next];
        if (after) {
          repeatAsk = after;
          i++;
          continue;
        }
        if (weekdayIndex(next) >= 0) {
          repeatAsk = { weekday: weekdayIndex(next) };
          i++;
          continue;
        }
      }
    }
    if (PRIORITY_WORDS[lower] && !result.priority) {
      result.priority = PRIORITY_WORDS[lower];
      continue;
    }
    if (!result.day && (lower === "today" || lower === "tod")) {
      result.day = today;
      continue;
    }
    if (!result.day && ["tomorrow", "tmrw", "tmr", "tom"].includes(lower)) {
      result.day = addDays(today, 1);
      continue;
    }
    if (!result.day && lower === "next" && next && weekdayIndex(next) >= 0) {
      result.day = upcomingWeekday(today, weekdayIndex(next), true);
      i++;
      continue;
    }
    if (!result.day && weekdayIndex(lower) >= 0) {
      result.day = upcomingWeekday(today, weekdayIndex(lower), false);
      continue;
    }
    if (!result.day && monthIndex(lower) >= 0 && next && /^\d{1,2}$/.test(next)) {
      const d = monthDay(today, monthIndex(lower), Number(next));
      if (d) {
        result.day = d;
        i++;
        continue;
      }
    }
    const slash = /^(\d{1,2})\/(\d{1,2})$/.exec(lower);
    if (!result.day && slash) {
      const d = monthDay(today, Number(slash[1]) - 1, Number(slash[2]));
      if (d) {
        result.day = d;
        continue;
      }
    }
    if (result.timeMin === undefined) {
      const t = parseTime(lower);
      if (t !== undefined) {
        result.timeMin = t;
        continue;
      }
    }
    if (result.durationMinutes === undefined) {
      const dur = parseDuration(lower);
      if (dur !== undefined) {
        result.durationMinutes = dur;
        continue;
      }
    }
    keep.push(word);
  }

  if (repeatAsk) applyRepeat(result, repeatAsk, today);
  result.title = keep.join(" ").trim() || input.trim();
  return result;
}

const REPEAT_WORDS: Record<string, RepeatAsk> = {
  daily: "DAILY",
  weekdays: "WEEKDAYS",
  weekly: "WEEKLY",
  monthly: "MONTHLY",
};
const EVERY_WORDS: Record<string, RepeatAsk> = {
  day: "DAILY",
  weekday: "WEEKDAYS",
  week: "WEEKLY",
  month: "MONTHLY",
};

/**
 * Turns the repeat phrase into a rule and makes sure the first ticket lands
 * on a day the rule allows: "every Friday" with no day means the coming
 * Friday, "weekly" repeats on the weekday of the day given (or today).
 */
function applyRepeat(result: QuickAddResult, ask: RepeatAsk, today: Date): void {
  if (typeof ask === "object") {
    result.repeat = `WEEKLY:${ask.weekday}`;
    if (!result.day || result.day.getDay() !== ask.weekday) {
      result.day = upcomingWeekday(result.day ?? today, ask.weekday, false);
    }
    return;
  }
  const day = result.day ?? today;
  switch (ask) {
    case "DAILY":
      result.repeat = "DAILY";
      break;
    case "WEEKDAYS": {
      result.repeat = "WEEKDAYS";
      const weekday = day.getDay();
      if (weekday === 6) result.day = addDays(day, 2);
      else if (weekday === 0) result.day = addDays(day, 1);
      break;
    }
    case "WEEKLY":
      result.repeat = `WEEKLY:${day.getDay()}`;
      break;
    case "MONTHLY":
      result.repeat = `MONTHLY:${day.getDate()}`;
      break;
  }
  if (!result.day && result.repeat) result.day = day;
}

function recognises(word: string, after?: string): boolean {
  const w = word.toLowerCase();
  return (
    parseTime(w) !== undefined ||
    parseDuration(w) !== undefined ||
    weekdayIndex(w) >= 0 ||
    ["today", "tomorrow", "tmrw", "noon", "next"].includes(w) ||
    (monthIndex(w) >= 0 && !!after && /^\d{1,2}$/.test(after))
  );
}

/**
 * The exact start time, when the text gave a time. A time with no day means
 * today, or tomorrow if that time has already passed. A day without a time
 * returns null: the planner then looks for open time on that day.
 */
export function resolveStart(r: QuickAddResult, now: Date): Date | null {
  if (r.timeMin === undefined) return null;
  const day = r.day ?? startOfDay(now);
  const start = atMinutes(day, r.timeMin);
  if (!r.day && start < now) return atMinutes(addDays(day, 1), r.timeMin);
  return start;
}

/** What a quick-add line creates on the Tickets screen (DB-27). */
export interface QuickAddTicketInput {
  title: string;
  priority?: TicketPriority;
  /** The day from the text, as a due date (YYYY-MM-DD). */
  dueDate?: string;
  /** Only when the text gave a time. */
  scheduledStart?: string;
  durationMinutes?: number;
  repeat?: string;
}

/**
 * Turns a parsed line into the fields of a new ticket. A day becomes the due
 * date; a time also plans the ticket at that moment. A time with no day takes
 * its day from resolveStart, so the due date and the planned time agree.
 */
export function toTicketInput(r: QuickAddResult, now: Date): QuickAddTicketInput {
  const start = resolveStart(r, now);
  const day = r.day ?? (start ? startOfDay(start) : undefined);
  return {
    title: r.title,
    ...(r.priority && { priority: r.priority }),
    ...(day && { dueDate: toDayKey(day) }),
    ...(start && { scheduledStart: start.toISOString() }),
    ...(r.durationMinutes !== undefined && { durationMinutes: r.durationMinutes }),
    ...(r.repeat && { repeat: r.repeat }),
  };
}
