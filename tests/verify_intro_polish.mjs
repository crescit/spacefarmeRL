// verify_intro_polish.mjs — SF118: one clean text box, full-bleed art, SPACE turns pages, ESC skips.
import { readFileSync } from 'node:fs';
globalThis.Phaser = globalThis.Phaser || { Scene: class {} };
const { crawlPages } = await import('../client/scenes/IntroScene.js');
const { story } = await import('../client/systems/StoryService.js');

const src = readFileSync(new URL('../client/scenes/IntroScene.js', import.meta.url), 'utf8');
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failed++;
};
const method = (name) => { const at = src.indexOf(`\n  ${name}(`); return src.slice(at, src.indexOf('\n  }\n', at)); };

const pages = crawlPages(story.intro.crawl);
check('pages keep every line of the story, in order',
  pages.join('\n').split('\n').filter(Boolean).join('|') === story.intro.crawl.filter(Boolean).join('|'), `${pages.length} pages`);
check('no page is taller than the 7-line box', pages.every((p) => p.split('\n').length <= 7));

const cover = method('_coverArt');
check('art scale covers the canvas: max(w/imgW, h/imgH)', /Math\.max\(w \/ imgW, h \/ imgH\)/.test(cover));
check('cover reads the live canvas size', /this\.scale\?\.width/.test(cover) && /this\.scale\?\.on\?\.\('resize'/.test(src));
check('the push-in only grows from the cover scale', /setScale\(cover\)/.test(cover) && /scale: cover \* push/.test(cover)
  && [...src.matchAll(/_coverArt\(this\.\w+, ([\d.]+)/g)].every((m) => Number(m[1]) >= 1));
check('reduced motion holds the art still', /if \(reducedMotion\(\)\) return;/.test(cover));

check('the text box is one rounded panel', (src.match(/strokeRoundedRect\(/g) || []).length === 1 && !/crawlPanelTop|crawlPanelBase/.test(src));
check('the hint is on screen', src.includes("'SPACE next · ESC skip'"));
check('ESC skips to the title', /e\.key === 'Escape'\) \{ this\.skipCrawl\(\)/.test(src) && /this\.showTitle\(\)/.test(method('skipCrawl')));
check('a long press skips too', /delayedCall\(LONG_PRESS_MS, [\s\S]{0,60}this\.skipCrawl\(\)/.test(src));
check('SPACE finishes or turns the page, never jumps to the title',
  /this\._finishPage\(\)/.test(method('handleSpace')) && /this\.nextPage\(\)/.test(method('handleSpace')) && !/showTitle|skipCrawl/.test(method('handleSpace')));

if (failed) { console.error(`\nINTRO POLISH: ${failed} check(s) failed`); process.exit(1); }
console.log('\nINTRO POLISH: all checks passed');
