export const BOOKING_DAY_KEYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"] as const;

export type BookingDayKey = (typeof BOOKING_DAY_KEYS)[number];

export type BookingDayHours = {
  enabled: boolean;
  from: string;
  to: string;
};

export type BookingSettings = {
  slotIntervalMinutes: number;
  minAdvanceMinutes: number;
  bookingWindowDays: number;
};

const DEFAULT_DAY_HOURS: Record<BookingDayKey, BookingDayHours> = {
  dom: { enabled: false, from: "09:00", to: "18:00" },
  seg: { enabled: true, from: "09:00", to: "19:00" },
  ter: { enabled: true, from: "09:00", to: "19:00" },
  qua: { enabled: true, from: "09:00", to: "19:00" },
  qui: { enabled: true, from: "09:00", to: "19:00" },
  sex: { enabled: true, from: "09:00", to: "19:00" },
  sab: { enabled: true, from: "09:00", to: "19:00" },
};

export const DEFAULT_BOOKING_SETTINGS: BookingSettings = {
  slotIntervalMinutes: 30,
  minAdvanceMinutes: 60,
  bookingWindowDays: 30,
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function boundedNumber(value: unknown, fallback: number, min: number, max: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function validTime(value: unknown, fallback: string) {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : fallback;
}

export function normalizeBookingDay(value: unknown, fallback: BookingDayHours): BookingDayHours {
  if (value === null) return { ...fallback, enabled: false };

  const raw = asRecord(value);
  if (Object.keys(raw).length === 0) return { ...fallback };

  const legacyOpen = typeof raw.open === "string" ? raw.open : undefined;
  const enabled =
    typeof raw.enabled === "boolean"
      ? raw.enabled
      : typeof raw.open === "boolean"
        ? raw.open
        : true;

  return {
    enabled,
    from: validTime(raw.from ?? legacyOpen, fallback.from),
    to: validTime(raw.to ?? raw.close, fallback.to),
  };
}

export function normalizeBusinessHours(value: unknown): Record<BookingDayKey, BookingDayHours> {
  const raw = asRecord(value);
  return Object.fromEntries(
    BOOKING_DAY_KEYS.map((key) => [key, normalizeBookingDay(raw[key], DEFAULT_DAY_HOURS[key])]),
  ) as Record<BookingDayKey, BookingDayHours>;
}

export function readBookingSettings(value: unknown): BookingSettings {
  const raw = asRecord(value);
  const settings = asRecord(raw._settings ?? raw.settings);
  const requestedInterval = boundedNumber(
    settings.slot_interval_minutes ?? settings.slotIntervalMinutes,
    DEFAULT_BOOKING_SETTINGS.slotIntervalMinutes,
    10,
    120,
  );
  const allowedIntervals = [10, 15, 20, 30, 45, 60];
  const slotIntervalMinutes = allowedIntervals.includes(requestedInterval)
    ? requestedInterval
    : DEFAULT_BOOKING_SETTINGS.slotIntervalMinutes;

  return {
    slotIntervalMinutes,
    minAdvanceMinutes: boundedNumber(
      settings.min_advance_minutes ?? settings.minAdvanceMinutes,
      DEFAULT_BOOKING_SETTINGS.minAdvanceMinutes,
      0,
      10080,
    ),
    bookingWindowDays: boundedNumber(
      settings.booking_window_days ?? settings.bookingWindowDays,
      DEFAULT_BOOKING_SETTINGS.bookingWindowDays,
      1,
      90,
    ),
  };
}

export function serializeBusinessHours(
  currentValue: unknown,
  hours: Record<BookingDayKey, BookingDayHours>,
  settings: BookingSettings,
) {
  const current = asRecord(currentValue);
  const dayEntries = Object.fromEntries(
    BOOKING_DAY_KEYS.map((key) => [
      key,
      {
        open: hours[key].enabled,
        from: hours[key].from,
        to: hours[key].to,
      },
    ]),
  );

  return {
    ...current,
    ...dayEntries,
    _settings: {
      slot_interval_minutes: settings.slotIntervalMinutes,
      min_advance_minutes: settings.minAdvanceMinutes,
      booking_window_days: settings.bookingWindowDays,
    },
  };
}

export function getBookingDayKey(date: Date): BookingDayKey {
  return BOOKING_DAY_KEYS[date.getDay()];
}

function timeToMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function professionalScheduleInheritsCompany(value: unknown) {
  const raw = asRecord(value);
  if (raw.inherit_company === true) return true;
  return !BOOKING_DAY_KEYS.some((key) => Object.prototype.hasOwnProperty.call(raw, key));
}

export function readProfessionalHours(
  companyBusinessHours: unknown,
  professionalWorkSchedule: unknown,
) {
  const companyHours = normalizeBusinessHours(companyBusinessHours);
  if (professionalScheduleInheritsCompany(professionalWorkSchedule)) return companyHours;

  const raw = asRecord(professionalWorkSchedule);
  return Object.fromEntries(
    BOOKING_DAY_KEYS.map((key) => [
      key,
      Object.prototype.hasOwnProperty.call(raw, key)
        ? normalizeBookingDay(raw[key], companyHours[key])
        : companyHours[key],
    ]),
  ) as Record<BookingDayKey, BookingDayHours>;
}

export function resolveProfessionalBusinessHours(
  companyBusinessHours: unknown,
  professionalWorkSchedule: unknown,
) {
  const companyHours = normalizeBusinessHours(companyBusinessHours);
  const professionalHours = readProfessionalHours(companyBusinessHours, professionalWorkSchedule);
  const settings = readBookingSettings(companyBusinessHours);

  const resolved = Object.fromEntries(
    BOOKING_DAY_KEYS.map((key) => {
      const companyDay = companyHours[key];
      const professionalDay = professionalHours[key];
      const from =
        timeToMinutes(companyDay.from) >= timeToMinutes(professionalDay.from)
          ? companyDay.from
          : professionalDay.from;
      const to =
        timeToMinutes(companyDay.to) <= timeToMinutes(professionalDay.to)
          ? companyDay.to
          : professionalDay.to;
      return [
        key,
        {
          enabled:
            companyDay.enabled &&
            professionalDay.enabled &&
            timeToMinutes(from) < timeToMinutes(to),
          from,
          to,
        },
      ];
    }),
  ) as Record<BookingDayKey, BookingDayHours>;

  return serializeBusinessHours(companyBusinessHours, resolved, settings);
}

export function serializeProfessionalWorkSchedule(
  hours: Record<BookingDayKey, BookingDayHours>,
  inheritCompany: boolean,
) {
  if (inheritCompany) return { inherit_company: true };
  return {
    inherit_company: false,
    ...Object.fromEntries(
      BOOKING_DAY_KEYS.map((key) => [
        key,
        {
          enabled: hours[key].enabled,
          from: hours[key].from,
          to: hours[key].to,
        },
      ]),
    ),
  };
}

export function generateBookingSlots({
  date,
  businessHours,
  serviceDurationMinutes,
  now = new Date(),
  calendarDate,
}: {
  date: Date;
  businessHours: unknown;
  serviceDurationMinutes: number;
  now?: Date;
  calendarDate?: string;
}) {
  const dayString =
    calendarDate ??
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayString)) return [];
  const dayAtNoon = new Date(`${dayString}T12:00:00Z`);
  if (Number.isNaN(dayAtNoon.getTime()) || dayAtNoon.toISOString().slice(0, 10) !== dayString)
    return [];
  const hours = normalizeBusinessHours(businessHours)[BOOKING_DAY_KEYS[dayAtNoon.getUTCDay()]];
  if (!hours.enabled) return [];

  const settings = readBookingSettings(businessHours);
  const opening = timeToMinutes(hours.from);
  const closing = timeToMinutes(hours.to);
  const duration = Math.max(5, serviceDurationMinutes || 30);
  const earliest = now.getTime() + settings.minAdvanceMinutes * 60_000;
  const slots: string[] = [];
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const horizon =
    new Date(`${today}T00:00:00-03:00`).getTime() + settings.bookingWindowDays * 86400000;
  if (new Date(`${dayString}T00:00:00-03:00`).getTime() >= horizon) return [];

  for (let minute = opening; minute + duration <= closing; minute += settings.slotIntervalMinutes) {
    const slotTime = `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
    const slot = new Date(`${dayString}T${slotTime}:00-03:00`);
    if (slot.getTime() < earliest) continue;
    slots.push(
      `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`,
    );
  }

  return slots;
}
