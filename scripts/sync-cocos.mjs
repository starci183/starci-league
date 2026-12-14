// Copies what the Cocos client shares with the rest of the repo (run again whenever packages/shared or art/ changes):
// 1. packages/shared/src -> cocos/assets/scripts/shared: the same rules engine, content and bot as the server.
//    Tests are left out, `.ts` import suffixes are stripped (Cocos resolves bare specifiers), and the .meta files
//    Creator generated are kept so uuids stay stable between syncs.
// 2. art/<hero>/final -> cocos/assets/resources/art/heroes/<heroId>/{card,p,q,e,r}.png|jpg, cards scaled to 512 px.
// 4. cocos/node_modules/colyseus.js (cocos/package.json) -> cocos/assets/scripts/vendor/colyseus.js: the library's own Cocos
//    Creator bundle, loaded as a plugin script (its committed .meta says so) that sets the global `Colyseus`. Creator cannot
//    bundle the npm package itself (its CommonJS build pulls in `ws` and hides its exports from Creator's rollup).
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { skills as moonSkills } from '../art/ui/match-v4/skill-book.js';
import { dirname, join, relative } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const COCOS = join(ROOT, 'cocos/assets');

/** Every file under `dir`, as paths relative to it. */
const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true, recursive: true })
        .filter((e) => e.isFile())
        .map((e) => relative(dir, join(e.parentPath ?? e.path, e.name)))
    : [];

/** Replaces `out` with `fill()`'s output while keeping the .meta files Creator generated for files that still exist. */
const syncKeepingMetas = (out, fill) => {
  const metas = new Map(walk(out).filter((f) => f.endsWith('.meta')).map((f) => [f, readFileSync(join(out, f))]));
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  fill();
  for (const [rel, data] of metas) if (existsSync(join(out, rel.slice(0, -'.meta'.length)))) writeFileSync(join(out, rel), data);
};

// 1. shared code
const sharedOut = join(COCOS, 'scripts/shared');
syncKeepingMetas(sharedOut, () => {
  cpSync(join(ROOT, 'packages/shared/src'), sharedOut, { recursive: true, filter: (src) => !src.endsWith('.test.ts') });
  for (const rel of walk(sharedOut).filter((f) => f.endsWith('.ts'))) {
    const file = join(sharedOut, rel);
    const code = readFileSync(file, 'utf8');
    const next = code.replace(/(from\s+["'][^"']+)\.ts(["'])/g, '$1$2').replace(/(import\(\s*["'][^"']+)\.ts(["'])/g, '$1$2');
    if (next !== code) writeFileSync(file, next);
  }
});

// 2. hero art: folder name -> hero id where they differ
const FOLDER_TO_HERO = { crab: 'cinderclaw' };
const heroIds = readdirSync(join(ROOT, 'packages/shared/src/content/heroes'))
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
  .map((f) => f.slice(0, -3));
const artOut = join(COCOS, 'resources/art/heroes');
const jobs = [];
syncKeepingMetas(artOut, () => {
  for (const folder of readdirSync(join(ROOT, 'art'))) {
    const final = join(ROOT, 'art', folder, 'final');
    const heroId = FOLDER_TO_HERO[folder] ?? folder;
    if (!heroIds.includes(heroId) || !existsSync(final)) continue;
    const dest = join(artOut, heroId);
    mkdirSync(dest, { recursive: true });
    const files = readdirSync(final);
    if (heroId === 'sangrath' && process.env.STARCI_SANGRATH_PREVIEW === '1') {
      const study = join(ROOT, 'art/sangrath/_work/moon');
      jobs.push([join(study, 'avatar.png'), join(dest, 'card.jpg'), 512],
        [join(study, 'avatar.png'), join(dest, 'portrait.jpg'), 320],
        [join(study, 'card.png'), join(dest, 'splash.jpg'), 1024]);
      for (const slot of 'pqer') cpSync(join(study, 'review-full', slot + '-256.png'), join(dest, slot + '.png'));
      continue;
    }
    if (files.includes('card.jpg')) jobs.push([join(final, 'card.jpg'), join(dest, 'card.jpg'), 512]);
    // Face portraits (square) for the ban/pick screen.
    if (files.includes('portrait.jpg')) jobs.push([join(final, 'portrait.jpg'), join(dest, 'portrait.jpg'), 320]);
    for (const slot of ['p', 'q', 'e', 'r']) {
      const prefix = slot === 'p' ? /^(p|passive)-/ : new RegExp(`^${slot}-`);
      const icon = files.filter((f) => prefix.test(f) && f.endsWith('-256.png')).sort()[0];
      if (icon) cpSync(join(final, icon), join(dest, `${slot}.png`));
    }
  }
  // Cards are 1024 px; the client never shows them larger than 512, so scale them in one Python call.
  const script = 'import sys,json\nfrom PIL import Image\nfor s,d,w in json.loads(sys.argv[1]):\n im=Image.open(s).convert("RGB")\n im.thumbnail((w,w*2))\n im.save(d,quality=88)';
  execFileSync('python', ['-c', script, JSON.stringify(jobs)], { stdio: 'inherit' });
});

// 2b. support card art (basic attack, gold) and item art -> resources/art/cards/<name>.png (256 px versions)
const cardsOut = join(COCOS, 'resources/art/cards');
syncKeepingMetas(cardsOut, () => {
  for (const dir of ['art/items/support', 'art/items/components', 'art/items/combined', 'art/spells']) {
    const from = join(ROOT, dir);
    if (!existsSync(from)) continue;
    for (const f of readdirSync(from).filter((n) => n.endsWith('-256.png'))) cpSync(join(from, f), join(cardsOut, f.replace('-256.png', '.png')));
  }
});

// 3. skill text for the card description boxes, from art/gallery/skills.json (the hero sheets' effect column): {params}
// are replaced with their BALANCE values (fractions below 1 as percents), markdown bold is dropped.
const kit = join(ROOT, 'art/gallery/skills.json');
if (existsSync(kit)) {
  const { heroes } = JSON.parse(readFileSync(kit, 'utf8'));
  const text = {};
  const fill = (s, balance) =>
    String(s ?? '')
      // Formulas keep their braces ({125 + 50% × Phép}) so the client can work them out with the caster's stats.
      .replace(/\{([^}]+)\}/g, (_, expr) =>
        '{' + expr.replace(/\b([pqer]\d+)\b/g, (name) => {
          const v = balance?.[name];
          if (typeof v !== 'number') return name;
          return v > 0 && v < 1 ? `${Math.round(v * 1000) / 10}%` : String(v);
        }) + '}',
      )
      .replace(/\*\*/g, '')
      .trim();
  // Items: their effect text, keyed "item:<id>" (stats are shown from the item's own data).
  const { items = [] } = JSON.parse(readFileSync(kit, 'utf8'));
  for (const item of items) text[`item:${item.id}`] = fill(item.effect, item.balance);
  for (const hero of heroes) {
    if (hero.passive) text[`${hero.id}.p`] = fill(hero.passive.effect, hero.balance);
    for (const skill of hero.skills ?? []) text[skill.id] = fill(skill.sheet?.effect, hero.balance);
  }
  // Spell text from the spell brief's table (| # | id | Tên | Loại | Hiệu ứng | ... |).
  const brief = join(ROOT, 'art/spells/BRIEF.md');
  if (existsSync(brief)) {
    for (const line of readFileSync(brief, 'utf8').split(/\r?\n/)) {
      const cells = line.split('|').map((c) => c.trim());
      if (cells.length > 6 && /^\d+$/.test(cells[1] ?? '')) text[`spell:${cells[2]}`] = cells[5];
    }
  }
  const out = join(COCOS, 'scripts/data');
  mkdirSync(out, { recursive: true });
  const skillNames = Object.fromEntries(Object.entries(moonSkills).flatMap(([id, rows]) =>
    rows.map(([name], i) => [id + '.' + 'pqer'[i], name])));
  const itemNames = JSON.parse(readFileSync(join(ROOT, 'art/ui/match-v4/equipment-names.json'), 'utf8'));
  // A cost function can encode availability while the actual mana is fixed.
  // Only a single unambiguous cost token can stand in for that function in the UI.
  const mana = {};
  for (const hero of heroes) for (const skill of hero.skills ?? []) {
    const token = /^\{([qer]0)\}$/.exec((skill.sheet?.mana ?? '').replaceAll('*', '').trim());
    if (token && typeof hero.balance?.[token[1]] === 'number') mana[skill.id] = hero.balance[token[1]];
  }
  writeFileSync(join(out, 'moon-names.ts'),
    '// Generated by scripts/sync-cocos.mjs. Only the display names change.\n' +
    'export const SKILL_NAMES: Record<string, string> = ' + JSON.stringify(skillNames, null, 2) + ';\n' +
    'export const ITEM_NAMES: Record<string, string> = ' + JSON.stringify(itemNames, null, 2) + ';\n' +
    'export const SHEET_MANA: Record<string, number> = ' + JSON.stringify(mana, null, 2) + ';\n' +
    'export const SANGRATH_STUDY: boolean = ' + (process.env.STARCI_SANGRATH_PREVIEW === '1') + ';\n');
  writeFileSync(
    join(out, 'skill-text.ts'),
    `// GENERATED by scripts/sync-cocos.mjs from art/gallery/skills.json: do not edit.\n/** Card text of every skill and passive, by skill id ("<hero>.p" for a passive). */\nexport const SKILL_TEXT: Record<string, string> = ${JSON.stringify(text, null, 2)};\n`,
  );
}

// 4. the Colyseus client
const colyseusDist = join(ROOT, 'cocos/node_modules/colyseus.js/dist/colyseus-cocos-creator.js');
if (!existsSync(colyseusDist)) {
  console.error('sync-cocos: cocos/node_modules/colyseus.js is missing: run `npm ci` in cocos/ first');
  process.exit(1);
}
mkdirSync(join(COCOS, 'scripts/vendor'), { recursive: true });
writeFileSync(join(COCOS, 'scripts/vendor/colyseus.js'), readFileSync(colyseusDist, 'utf8').replace(/\/\/# sourceMappingURL=.*\s*$/, ''));

console.log(`sync-cocos: shared code, skill text and ${jobs.length} hero images copied`);
