// Clock.js — colony clock (client-side, pure).
// One light for humans and agents: clock units 0..880 map linearly to minutes
// 360..1560 (6:00 AM -> 2:00 AM next day), rounded DOWN to 10 minutes.

export const DAY_START_MIN = 360;
export const DAY_END_MIN = 1560;
export const DAY_UNITS = 880;

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function minutesFor(units) {
  const clamped = Math.min(Math.max(units, 0), DAY_UNITS);
  const raw = DAY_START_MIN + (clamped / DAY_UNITS) * (DAY_END_MIN - DAY_START_MIN);
  return Math.floor(raw / 10) * 10;
}

export function clockLabel(units) {
  const mins = minutesFor(units);
  const total = mins % 1440;
  let hour24 = Math.floor(total / 60);
  const minute = total % 60;
  const ampm = hour24 < 12 ? 'AM' : 'PM';
  let hour12 = hour24 % 12;
  if (hour12 === 0) hour12 = 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${ampm}`;
}

export function weekday(day) {
  return WEEKDAYS[(day - 1) % 7];
}

export function dateLabel(day, daysPerSeason = 30, seasonNames = ['Spring', 'Summer', 'Fall', 'Winter']) {
  const seasonIndex = Math.floor((day - 1) / daysPerSeason) % seasonNames.length;
  const seasonDay = ((day - 1) % daysPerSeason) + 1;
  const year = Math.floor((day - 1) / (daysPerSeason * seasonNames.length)) + 1;
  const label = `${weekday(day)} ${seasonDay} ${seasonNames[seasonIndex]}`;
  return year >= 2 ? `${label} · Y${year}` : label;
}

export function isLate(units) {
  return minutesFor(units) >= 1440;
}

// SF99 — NPC birthdays on the clock: which of the StoryBank NPCs (shared/
// story/npcs.js, the one birthday table the server's x8 gift bonus also reads)
// has a birthday on absolute `day`. npc.birthday is { season, day } with day
// counted 1..daysPerSeason; the season of a birthday is the day's position
// WITHIN the year (season 0 = Spring, 3 = Winter), so it wraps with the
// calendar: year 2 day 5 == year 1 day 5, forever. Returns npc ids (two
// colony birthdays on one day are legal; order follows the input).
export function birthdayToday(npcs, day, daysPerSeason = 30) {
  if (!Array.isArray(npcs) || !npcs.length) return [];
  const d = Math.floor(day);
  if (!Number.isFinite(d) || d < 1) return [];
  const span = Math.max(1, Math.floor(daysPerSeason) || 30);
  const season = Math.floor(((d - 1) % (span * 4)) / span);
  const dayInSeason = ((d - 1) % span) + 1;
  return npcs
    .filter((n) => {
      const b = n && n.birthday;
      return !!b && b.season === season && b.day === dayInSeason;
    })
    .map((n) => n.id);
}
