/**
 * Exports every hero's kit for the skill gallery: stats, skills (slot, name, speed, cost, target, forms, chosen spend), the
 * BALANCE parameters, the Vietnamese effect text and parameter meanings from docs/heroes/<id>.md, and the art paths; and every
 * item (component flag, recipe, stats, ITEM_BALANCE parameters, effect text and meanings from docs/ITEMS.md, art path).
 * Run: npx tsx scripts/export-skill-data.ts  →  art/gallery/skills.json
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BALANCE, ITEM_BALANCE } from "../packages/shared/src/content/balance.ts";
import { allPlugins } from "../packages/shared/src/content/index.ts";
import { createHost, loadPlugin } from "../packages/shared/src/engine/host.ts";

const host = createHost();
for (const plugin of allPlugins) loadPlugin(host, plugin);

/** Rows of the sheet's main skill table: Passive, Q, E, R → { name, speed, mana, target, effect }. */
const sheetRows = (id: string) => {
  const path = join("docs", "heroes", `${id}.md`);
  const rows: Record<string, { name: string; speed: string; mana: string; target: string; effect: string }> = {};
  const params: Record<string, string> = {};
  if (!existsSync(path)) return { rows, params, title: id };
  const text = readFileSync(path, "utf8");
  const title = text.split("\n")[0]?.replace(/^#\s*/, "") ?? id;
  for (const line of text.split("\n")) {
    const cells = line.split("|").map((c) => c.trim());
    const slot = cells[1];
    if (slot && ["Passive", "Q", "E", "R"].includes(slot) && cells.length >= 7) {
      rows[slot] = { name: cells[2] ?? "", speed: cells[3] ?? "", mana: cells[4] ?? "", target: cells[5] ?? "", effect: cells[6] ?? "" };
    } else if (slot && ["Passive", "Q", "E", "R"].includes(slot) && cells.length >= 4) {
      // Short tables (Ô | Tên | Hiệu ứng): speed, mana and target come from the code.
      rows[slot] = { name: cells[2] ?? "", speed: "", mana: "", target: "", effect: cells[3] ?? "" };
    }
    const key = cells[1];
    if (key && /^[pqer]\d+$/.test(key) && cells[3]) params[key] = cells[3];
  }
  return { rows, params, title };
};

const artOf = (id: string) => {
  const folder = id === "cinderclaw" ? "crab" : id;
  const dir = join("art", folder, "final");
  if (!existsSync(dir)) return {};
  const files = readdirSync(dir).filter((f) => /\.(png|jpg)$/.test(f) && !f.endsWith("-256.png"));
  const pick = (prefix: string) => files.filter((f) => f.startsWith(prefix)).map((f) => `art/${folder}/final/${f}`);
  return { card: pick("card")[0], passive: pick("p-")[0] ?? pick("passive-")[0], Q: pick("q-"), E: pick("e-"), R: pick("r-"), other: pick("gun-") };
};

const heroes = [...host.heroes.values()].map((hero) => {
  const sheet = sheetRows(hero.id);
  const balance = (BALANCE as Record<string, unknown>)[hero.id] ?? {};
  const skills = (["Q", "E", "R"] as const).map((slot) => {
    const s = hero.skills[slot];
    return {
      slot,
      id: s.id,
      name: s.name,
      speed: s.speed,
      cost: typeof s.cost === "number" ? s.cost : "điều kiện",
      target: s.target.kind,
      spend: s.spend ?? null,
      forms: s.form ? [s.form({ ...({} as object), heroId: hero.id, stacks: { "pyrra.gun": 0 } } as never), s.form({ heroId: hero.id, stacks: { "pyrra.gun": 1 } } as never)] : null,
      sheet: sheet.rows[slot] ?? null,
    };
  });
  return {
    id: hero.id,
    title: sheet.title,
    role: hero.role,
    damageType: hero.damageType,
    stats: hero.stats,
    passive: sheet.rows.Passive ?? null,
    actions: (hero.actions ?? []).map((a) => ({ id: a.id, name: a.name })),
    skills,
    balance,
    paramMeanings: sheet.params,
    art: artOf(hero.id),
  };
});

/** docs/ITEMS.md: each item's row (`| Name (`id`) | recipe | stats | effect |`) and its parameter table under `### Name (`id`)`. */
const itemSheet = () => {
  const effects: Record<string, string> = {};
  const params: Record<string, Record<string, string>> = {};
  const path = join("docs", "ITEMS.md");
  if (!existsSync(path)) return { effects, params };
  let current: string | null = null;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const heading = /^###\s.*\(`([^`]+)`\)/.exec(line);
    if (heading) current = heading[1] ?? null;
    else if (/^##\s/.test(line)) current = null;
    const cells = line.split("|").map((c) => c.trim());
    const id = /\(`([^`]+)`\)/.exec(cells[1] ?? "")?.[1];
    if (id && cells.length >= 6) effects[id] = cells[4] ?? "";
    else if (current && /^p\d+$/.test(cells[1] ?? "") && cells[3]) (params[current] ??= {})[cells[1] as string] = cells[3];
  }
  return { effects, params };
};

const sheet = itemSheet();
const items = [...host.items.values()].map((item) => {
  const { stats: _stats, ...balance } = ((ITEM_BALANCE as Record<string, { stats: object }>)[item.id] ?? { stats: {} }) as { stats: object };
  return {
    id: item.id,
    name: item.name,
    component: item.component === true,
    recipe: item.recipe ?? null,
    stats: item.stats,
    effect: sheet.effects[item.id] ?? null,
    balance,
    paramMeanings: sheet.params[item.id] ?? {},
    art: `art/items/${item.component ? "components" : "combined"}/${item.id}.png`,
  };
});

mkdirSync(join("art", "gallery"), { recursive: true });
writeFileSync(join("art", "gallery", "skills.json"), JSON.stringify({ generated: new Date().toISOString(), heroes, items }, null, 2));
console.log(`exported ${heroes.length} heroes and ${items.length} items to art/gallery/skills.json`);
