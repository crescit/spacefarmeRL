// verify_birthday_ui.mjs — SF99: the birthday surfaces the player SEES.
// 1. `birthdayToday` (client/systems/Clock.js) resolves the StoryBank birthday
//    table ({ season, day }) to absolute colony days, including season wrap
//    and year 2. 2. Static checks: PlanetScene uses birthdayToday on the clock
//    date line and shows both toast/reply strings for gift-limit + birthday.
import { birthdayToday, dateLabel } from '../client/systems/Clock.js';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const NPC_DATA = require(path.join(__dirname, '..', 'shared', 'story', 'npcs.js'));

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const npcs = Object.values(NPC_DATA);
const byId = Object.fromEntries(npcs.map((n) => [n.id, n]));

console.log('== birthdayToday: season wrap + year 2 ==');
// Nova: season 0 day 5 → absolute day 5. Year 2 starts at day 121, so Nova's
// next birthday is day 125 (season wrap past Winter 30 → Spring again).
check('day 5 is Nova', birthdayToday(npcs, 5).includes('nova'), JSON.stringify(birthdayToday(npcs, 5)));
check('day 4 is nobody', birthdayToday(npcs, 4).length === 0, JSON.stringify(birthdayToday(npcs, 4)));
check('day 30 is nobody (last Spring day)', birthdayToday(npcs, 30).length === 0);
check('day 33 = Summer 3 → Zephyr', birthdayToday(npcs, 33).includes('zephyr'), JSON.stringify(birthdayToday(npcs, 33)));
check('day 48 = Summer 18 → Vega', birthdayToday(npcs, 48).includes('vega'), JSON.stringify(birthdayToday(npcs, 48)));
check('Fall 8 = day 98 → Comet', birthdayToday(npcs, 98).includes('comet'), JSON.stringify(birthdayToday(npcs, 98)));
check('Winter 30 = day 120 → C.O.R.A.', birthdayToday(npcs, 120).includes('cora'), JSON.stringify(birthdayToday(npcs, 120)));
check('season wrap: day 121 = Spring 1 → nobody', birthdayToday(npcs, 121).length === 0);
// Year 2 begins at day 121: the same birthday table repeats every
// daysPerSeason*4 = 120 days, so Nova's year-2 birthday is day 125.
check('year 2: day 125 is Nova again (season wrap)', birthdayToday(npcs, 125).includes('nova'), JSON.stringify(birthdayToday(npcs, 125)));
check('year 3: day 245 is Nova again', birthdayToday(npcs, 245).includes('nova'), JSON.stringify(birthdayToday(npcs, 245)));
check('year 4 wrap: day 485 = Spring 5 → Nova', birthdayToday(npcs, 485).includes('nova'), JSON.stringify(birthdayToday(npcs, 485)));
check('beyond a year birthdays repeat, never drift', birthdayToday(npcs, 125 + 120).includes('nova') && birthdayToday(npcs, 121).length === 0, JSON.stringify(birthdayToday(npcs, 365)));

console.log('== every StoryBank birthday resolves to itself ==');
for (const n of npcs) {
  const abs = n.birthday.season * 30 + n.birthday.day;
  check(`${n.id} (S${n.birthday.season} D${n.birthday.day}) -> day ${abs}`,
    birthdayToday(npcs, abs).includes(n.id) && birthdayToday(npcs, abs).length === 1);
  check(`${n.id} not matched off-by-one (day ${abs - 1}, ${abs + 1})`,
    !birthdayToday(npcs, abs - 1).includes(n.id) && !birthdayToday(npcs, abs + 1).includes(n.id));
}

console.log('== every NPC listed exactly once across one year ==');
const all = [];
for (let d = 1; d <= 120; d++) all.push(...birthdayToday(npcs, d));
check('10 birthdays in 120 days', all.length === npcs.length, `${all.length} of ${npcs.length}`);
check('no NPC matched twice', new Set(all).size === all.length);

console.log('== degenerate inputs ==');
check('empty npc list → []', birthdayToday([], 5).length === 0);
check('null npcs → []', birthdayToday(null, 5).length === 0);
check('day 0 → []', birthdayToday(npcs, 0).length === 0);
check('fractional day floors', birthdayToday(npcs, 5.9).includes('nova'), JSON.stringify(birthdayToday(npcs, 5.9)));
check('custom daysPerSeason: 40 -> Nova S0 D5 stays day 5', birthdayToday(npcs, 5, 40).includes('nova'));
check('custom daysPerSeason 40: Zephyr S1 D3 -> day 43', birthdayToday(npcs, 43, 40).includes('zephyr'), JSON.stringify(birthdayToday(npcs, 43, 40)));
check('custom daysPerSeason 40: Vega S1 D18 -> day 58', birthdayToday(npcs, 58, 40).includes('vega'), JSON.stringify(birthdayToday(npcs, 58, 40)));
check('custom daysPerSeason 40: day 41 is nobody', birthdayToday(npcs, 41, 40).length === 0);

console.log('== clock date label composes with the birthday tail ==');
check('day 5 label is "Fri 5 Spring"', dateLabel(5) === 'Fri 5 Spring', dateLabel(5));
check('day 125 label carries · Y2', dateLabel(125) === 'Sat 5 Spring · Y2', dateLabel(125));

console.log('== static wiring: PlanetScene uses birthdayToday + both strings ==');
const sceneSrc = readFileSync(path.join(__dirname, '..', 'client', 'scenes', 'PlanetScene.js'), 'utf8');
check('scene imports birthdayToday from Clock.js', /import\s*\{[^}]*birthdayToday[^}]*\}\s*from\s*'\.\.\/systems\/Clock\.js'/.test(sceneSrc));
check('clock panel refresh calls birthdayToday', /birthdayToday\(Object\.values\(NPC_DATA\)/.test(sceneSrc));
check('clock date line appends the 🎂 tail', /dateLabel\(this\.dayCount \|\| 1\) \+ \(tail \? ` · 🎂 \$\{tail\}` : ''\)/.test(sceneSrc));
check('gift-limit toast: "<Name> already got two gifts this week."',
  sceneSrc.includes('`${npc.name} already got two gifts this week.`'), 'string missing');
check('birthday reply: "Happy birthday, <Name>!"',
  sceneSrc.includes('`Happy birthday, ${npc.name}!\\n`'), 'string missing');
check('network gift-limit reason handled', /res\.reason === 'gift-limit'/.test(sceneSrc));
check('network birthday flag read (res.birthday)', /res\.birthday \? `Happy birthday/.test(sceneSrc));

console.log(failures === 0 ? '\nPASS' : `\nFAIL (${failures})`);
if (failures > 0) process.exit(1);
