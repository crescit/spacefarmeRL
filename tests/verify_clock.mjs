// verify_clock.mjs — THE COLONY CLOCK: units -> minutes -> labels.
import { DAY_START_MIN, DAY_END_MIN, DAY_UNITS, minutesFor, clockLabel, weekday, dateLabel, isLate } from '../client/systems/Clock.js';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

// 1. Units 0 -> 6:00 AM; 880 -> 2:00 AM.
check('units 0 -> 6:00 AM', clockLabel(0) === '6:00 AM', clockLabel(0));
check('units 880 -> 2:00 AM', clockLabel(880) === '2:00 AM', clockLabel(880));
check('units 0 -> 360 minutes', minutesFor(0) === DAY_START_MIN, `${minutesFor(0)}`);
check('units 880 -> 1560 minutes', minutesFor(880) === DAY_END_MIN, `${minutesFor(880)}`);

// 2. DUSK (520) lands in the PM.
check('units 520 -> label ends PM', clockLabel(520).endsWith('PM'), clockLabel(520));

// 3. Rounding DOWN to 10 minutes.
check('minutes rounded down to 10', minutesFor(1) % 10 === 0, `${minutesFor(1)}`);
const raw = DAY_START_MIN + (1 / DAY_UNITS) * (DAY_END_MIN - DAY_START_MIN);
check('rounds down not up', minutesFor(1) === Math.floor(raw / 10) * 10, `${minutesFor(1)} vs raw ${raw}`);

// 4. Clamping.
check('clamped below 0', minutesFor(-5) === DAY_START_MIN, `${minutesFor(-5)}`);
check('clamped above DAY_UNITS', minutesFor(DAY_UNITS + 10) === DAY_END_MIN, `${minutesFor(DAY_UNITS + 10)}`);

// 5. Weekday wrap at day 8 (day 1 = Mon, day 8 = Mon).
check('day 1 = Mon', weekday(1) === 'Mon', weekday(1));
check('day 8 wraps to Mon', weekday(8) === 'Mon', weekday(8));
check('day 7 = Sun', weekday(7) === 'Sun', weekday(7));

// 6. Date labels: day 30/31/121, year label from year 2.
check('day 30 -> "Tue 30 Spring"', dateLabel(30) === 'Tue 30 Spring', dateLabel(30));
check('day 31 -> "Wed 1 Summer"', dateLabel(31) === 'Wed 1 Summer', dateLabel(31));
check('day 121 -> "Tue 1 Spring · Y2"', dateLabel(121) === 'Tue 1 Spring · Y2', dateLabel(121));

// 7. isLate: true at or after midnight (minutes >= 1440).
check('units 0 not late', !isLate(0), `${minutesFor(0)}`);
check('units 880 (2:00 AM) is late', isLate(880), `${minutesFor(880)}`);
// find first unit where rounded minutes >= 1440
let lateUnit = DAY_UNITS;
for (let u = 0; u <= DAY_UNITS; u++) {
  if (minutesFor(u) >= 1440) { lateUnit = u; break; }
}
check('first late unit is at/after midnight', isLate(lateUnit) && minutesFor(lateUnit) >= 1440, `unit ${lateUnit} -> ${minutesFor(lateUnit)}`);

// 8. 12-hour label shapes: 11:50 PM, 1:30 AM style.
check('11:50 PM shape', /^\d{1,2}:\d{2} PM$/.test(clockLabel(720)), clockLabel(720));
check('1:30 AM shape', /^\d{1,2}:\d{2} AM$/.test(clockLabel(830)), clockLabel(830));
check('no leading zero hour', !/^0/.test(clockLabel(0)), clockLabel(0));

if (failures) {
  console.error(`\nCLOCK: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nCLOCK: one light for humans and agents ✓');
