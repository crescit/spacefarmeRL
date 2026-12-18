// SF112 — skills on screen: a Skills tab in the pack (four rows: icon, level,
// xp bar, perk), a centred amber level-up banner for any levelUp (message or
// reply), queued behind the day summary; shared/skills.js dual-loads and
// index.html loads it right after weather.js. Static checks — plain node.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'client/scenes/PlanetScene.js'), 'utf8');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const net = readFileSync(join(root, 'client/systems/NetworkSystem.js'), 'utf8');

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`); }
};
const body = (header) => { const i = src.indexOf(`\n  ${header}`); return i < 0 ? '' : src.slice(i, src.indexOf('\n  }\n', i) + 4); };

// dual-load
check('PlanetScene reads window.SpaceFarmerSkills', /let skillsMod = globalThis\.SpaceFarmerSkills;/.test(src));
check('…and falls back to createRequire for Node', /skillsMod = createRequire\(import\.meta\.url\)\('\.\.\/\.\.\/shared\/skills\.js'\)/.test(src));
const w = html.indexOf('<script src="shared/weather.js"></script>'), k = html.indexOf('<script src="shared/skills.js"></script>');
check('index.html loads shared/skills.js right after weather.js', w > 0 && k > w && html.slice(w, k).split('\n').length === 2);

// Skills tab
check("pack has a 'Skills' tab", /\{ id: 'skills', label: 'Skills' \}/.test(src));
check('the Skills tab renders the skill rows instead of the grid', /if \(activeTab === 'skills'\) \{[\s\S]{0,260}this\._renderSkillsTab\(f\);[\s\S]{0,120}return;/.test(src));
const tab = body('_renderSkillsTab(f) {');
check('four rows, one per skill', /SKILLS\.forEach\(\(sk, i\) =>/.test(tab));
check("row icons: hoe / rod / pickaxe / flowers", /farming: 'item\.hoe', fishing: 'item\.rod', mining: 'item\.pickaxe', foraging: 'item\.flowers'/.test(tab));
check('row shows the level', /LEVEL \$\{pr\.level\}/.test(tab));
check('row shows an xp bar to the next level', /250 \* pr\.frac/.test(tab) && /pr\.next/.test(tab));
check('row shows the perk text', /perkText\(sk\)/.test(tab));
check('xp read from the server skillXp map', /ps\.skillXp\.get\(sk\)/.test(tab));

// banner
check('levelUp message hook wired', /window\.SpaceFarmer\.onLevelUp = \(d\) => this\._onLevelUp\(d\);/.test(src));
check('any action reply carrying levelUp shows the banner', /window\.SpaceFarmer\.onActionReply = \(t, d\) => \{ if \(d && d\.levelUp\) this\._onLevelUp\(d\.levelUp\); \};/.test(src));
const on = body('_onLevelUp(d) {');
check('the same level is shown once', /_levelsShown/.test(on));
check('queued after the day summary', /this\._pendingSummary \? 5600 : Math\.max\(0, \(this\._summaryUntil \|\| 0\) - this\.time\.now\)/.test(on)
  && /this\._summaryUntil = this\.time\.now \+ 5000;/.test(body('_showDaySummary(d) {')));
const ban = body('_levelUpBanner(d) {');
check("banner text 'FARMING LEVEL 3' style", /\$\{String\(d\.skill\)\.toUpperCase\(\)\} LEVEL \$\{d\.level\}/.test(ban));
check('banner is amber and centred', /color: '#f3bd67'/.test(ban) && /width \/ 2/.test(ban));
check('banner lasts 2.2 s', /delayedCall\(2200,/.test(ban));
check('star burst only without reduced motion', /if \(!reducedMotion\(\)\) \{[\s\S]{0,120}this\.add\.star\(/.test(ban));

// network
check("client registers the 'levelUp' message", /onMessage\('levelUp'/.test(net));

console.log(`\n${fail ? 'FAIL' : 'PASS'} ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
