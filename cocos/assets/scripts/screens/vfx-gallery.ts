// The VFX gallery (owner 2026-12-02): it looks exactly like the REAL match screen, because it IS the match screen
// (screens/match.ts) showing a scripted match: a scenario (vfx/scenarios.ts) sets the board up, then its cards are played one
// by one through the shared engine (net/scenario-match.ts), so the owner sees what a player sees: cards going to the chain
// with the ring and link numbers, the effects, the numbers, the shared crowd-control looks and the status icons.
// All controls sit in ONE small collapsible panel in the top-right corner: hero, variant, scenario, play/replay, speed, and a
// short caption. URLs: `?vfx&hero=<id>&variant=<id>&scenario=<name>` (`&autoplay` plays every scenario of the hero once and sets
// window.__vfxDone). Scripts: `window.__vfxScenario(name)` and `window.__vfxPlay(key, lane)` resolve when the screen is idle,
// `window.__vfxSetSpeed(s)` sets the speed;
// `window.__vfxIdle` is true between runs.
import type { Node } from "cc";
import { contentHost } from "../net/local-match";
import { BOT_BACK, DEFAULT_BACK } from "../shared/online";
import { scenarioMatch, type ScenarioMatch } from "../net/scenario-match";
import { C, arenaButton as button, box, clear, frameOf, onTap, skin, text } from "../ui/kit";
import { HERO_IDS } from "../vfx/palettes";
import { engineOf, type Pt } from "../vfx/particles";
import { playSkill } from "../vfx/registry";
import { scenariosOf } from "../vfx/scenarios";
import "../vfx/scenarios/all";
import type { ScenarioDef, SimKey } from "../vfx/sim";
import { VARIANTS } from "../vfx/variants/index";
import { galleryVariantOf, LATEST } from "../vfx/variants/latest";
import { buildMatch, laneX, ROW_Y } from "./match";

const SPEEDS = [1, 0.6, 0.25];
const PANEL = { w: 380, x: 960 - 190 - 12, top: 540 - 12 };

const pt = (side: "A" | "B", lane: number): Pt => ({ x: lane < 0 ? laneX(0) - 150 : laneX(lane), y: side === "A" ? ROW_Y.bottom : ROW_Y.top });

/** Builds the gallery under `root`; returns the cleanup to call when leaving. */
export const buildVfxGallery = (root: Node, onBack: () => void, startHero?: string): (() => void) => {
  const host = contentHost();
  const heroes = HERO_IDS.filter((h) => host.heroes.has(h));
  const query = typeof location === "undefined" ? null : new URLSearchParams(location.search);
  let hero: string = startHero && heroes.includes(startHero as never) ? startHero : (heroes[0] ?? "lirien");
  const variant = query?.get("variant") ?? "";
  let speed = SPEEDS[0];
  let scenarioIndex = 0;
  let collapsed = true;
  let open: "hero" | "variant" | "scenario" | null = null;
  let caption = "";
  let alive = true;
  let current: ScenarioMatch | null = null;
  let runId = 0;

  clear(root);
  const stage = box("GalleryMatch", root, 1920, 1080);
  /** Effects without an engine action (a hero's extra key) play here, above the match screen. */
  const direct = box("GalleryDirect", root, 1920, 1080);
  const panel = box("GalleryPanel", root, 1920, 1080);
  const g = globalThis as Record<string, unknown>;
  g.__vfxIdle = true;

  /** The default board of a hero: four other heroes beside it (it stands in lane 2), five enemies. */
  const boardOf = (h: string): ScenarioDef["board"] => {
    const others = heroes.filter((x) => x !== h);
    const mates = others.slice(0, 4);
    return { A: [mates[0], mates[1], h, mates[2], mates[3]], B: others.slice(4, 9) };
  };

  /** A plain scenario for a slot with no scenario of its own: the hero plays the card at the enemy (or ally) of `lane`. */
  const autoScenario = (h: string, key: SimKey, lane = 2): ScenarioDef => {
    const board = boardOf(h);
    const name = key === "basic" ? "Đánh thường" : `${key} · ${host.heroes.get(h)?.skills[key].name ?? key}`;
    const quick = key !== "basic" && host.heroes.get(h)?.skills[key].speed === "quick";
    const own = { side: "A" as const, hero: h, key, target: { side: "B" as const, lane } };
    // a Quick skill answers an enemy basic attack on the hero (most Quick skills need a link aimed at their side)
    const chains = quick ? [[{ side: "B" as const, hero: board.B[2], key: "basic" as const, target: { side: "A" as const, lane: 2 } }, { ...own, target: undefined }]] : [[own]];
    return { name, slot: key === "basic" ? "basic" : key.toLowerCase(), board, chains };
  };

  /** The hero's scenarios: its own first, then a plain one for each slot it has none for. */
  const listOf = (h: string): ScenarioDef[] => {
    const own = scenariosOf(h);
    const auto = (["basic", "Q", "E", "R"] as SimKey[]).filter((k) => !own.some((s) => s.slot === (k === "basic" ? "basic" : k.toLowerCase()))).map((k) => autoScenario(h, k));
    return [...own, ...auto];
  };

  const runScenario = async (def: ScenarioDef): Promise<void> => {
    const id = ++runId;
    current?.stop();
    engineOf(direct).clearAll();
    clear(direct);
    g.__vfxIdle = false;
    caption = def.name;
    drawPanel();
    let match: ScenarioMatch;
    try {
      match = scenarioMatch(def);
    } catch (err) {
      caption = `${def.name} · không dựng được: ${(err as Error).message}`;
      g.__vfxIdle = true;
      drawPanel();
      return;
    }
    current = match;
    // The opening cue needs the actual cards and board already visible on a cold tunnel load.
    const important = ["grove", "card", "label", "medal", "mana", "action", "spark", "quick"].map(n => "skin/moon/" + n);
    important.push("skin/moon/back-" + DEFAULT_BACK, "skin/moon/back-" + BOT_BACK,
      "art/cards/basic-attack", "skin/kit5/bar/pip-on", "skin/kit5/fx/liquid-front", "skin/kit5/fx/liquid-back");
    for (const side of ["A", "B"] as const) {
      const p = match.world.state.players[side];
      if (p.roster[0]) important.push("art/heroes/" + p.roster[0] + "/portrait");
      for (const c of [...p.hand, ...p.grave.slice(-1)]) {
        if (c.kind === "item") important.push("art/cards/" + c.itemId);
        if (c.kind === "spell") important.push("art/cards/" + c.spellId);
        if (c.kind === "skill") important.push("art/heroes/" + c.skillId.replace(".", "/"));
      }
    }
    for (const u of match.world.state.units) {
      if (!u.token) important.push("art/heroes/" + u.heroId + "/card", "skin/roles/" + u.role);
    }
    // Scripted plays create their skill cards only when the chain begins.
    for (const chain of def.chains) for (const play of chain) {
      const art = "art/heroes/" + play.hero + "/";
      important.push(art + "portrait");
      if (play.key !== "basic") important.push(art + play.key.toLowerCase());
    }
    await Promise.all([...new Set(important)].map(frameOf));
    if (id !== runId || !alive) return;
    // Keep the previous board under the controls while a new hand loads.
    clear(stage);
    buildMatch(stage, match, () => onBack(), undefined, undefined, visible => { panel.active = !visible; });
    g.__vfxScale = speed;
    await match.run();
    if (id !== runId || !alive) return;
    if (match.refused.length) caption = `${def.name} · engine không cho: ${match.refused.join(", ")}`;
    g.__vfxIdle = true;
    drawPanel();
  };

  /** Plays a key with no engine action (an extra key) directly on the board, from the hero's slot at the aimed lane. */
  const playDirect = async (key: string, lane: number): Promise<void> => {
    if (!current) await runScenario({ ...autoScenario(hero, "basic", lane), chains: [] });
    g.__vfxIdle = false;
    g.__vfxScale = speed;
    const rows = { ally: [0, 1, 2, 3, 4].map((l) => pt("A", l)), foe: [0, 1, 2, 3, 4].map((l) => pt("B", l)) };
    await playSkill(direct, key, pt("A", 2), [pt("B", lane)], rows, { onBeat: () => undefined }).catch(() => undefined);
    g.__vfxIdle = true;
  };

  /** A spell key (no caster): plays on its targets, allies for heal / barrier / flash (two allies), a foe otherwise. */
  const playSpell = async (key: string, lane: number): Promise<void> => {
    if (!alive) return;
    if (!current) await runScenario({ ...autoScenario(hero, "basic", lane), chains: [] });
    g.__vfxIdle = false;
    g.__vfxScale = speed;
    const rows = { ally: [0, 1, 2, 3, 4].map((l) => pt("A", l)), foe: [0, 1, 2, 3, 4].map((l) => pt("B", l)) };
    const to = key === "spell_holy-light" || key === "spell_sanctuary" ? rows.ally : key === "spell_blood-moon" ? rows.foe : key === "spell_switcheroo" ? [pt("B", 1), pt("B", 3)] : key === "spell_flash" ? [pt("A", 1), pt("A", 3)] : ["spell_heal", "spell_barrier", "spell_cleanse", "spell_stealth", "spell_shroud", "spell_teleport", "spell_taunt", "spell_stone-form", "spell_undying", "spell_frenzy", "spell_haste", "spell_sacrifice"].includes(key) ? [pt("A", lane)] : [pt("B", lane)];
    await playSkill(direct, key, to[0], to, rows, { onBeat: () => undefined }).catch(() => undefined);
    g.__vfxIdle = true;
  };

  const reload = (params: Record<string, string>): void => {
    if (typeof location === "undefined") return;
    const q = new URLSearchParams(location.search);
    for (const [k, v] of Object.entries(params)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    location.search = q.toString();
  };

  /** One dropdown row: the current value; when open, the choices listed under it. */
  const dropdown = (label: string, value: string, y: number, which: typeof open, choices: { label: string; pick: () => void }[]): number => {
    text(panel, label, PANEL.x - 132, y, { size: 16, color: C.muted, width: 90, align: "left" });
    button(panel, `${value} ▾`, 260, 38, PANEL.x + 50, y, () => ((open = open === which ? null : which), drawPanel()), "ghost");
    if (open !== which) return y - 46;
    let yy = y - 42;
    const cols = choices.length > 10 ? 2 : 1;
    const w = cols === 2 ? 180 : PANEL.w - 30;
    choices.forEach((c, i) => {
      const cx = cols === 2 ? PANEL.x - 92 + (i % 2) * 186 : PANEL.x;
      const cy = yy - Math.floor(i / cols) * 34;
      button(panel, c.label, w, 32, cx, cy, () => ((open = null), c.pick()), "ghost");
    });
    yy -= Math.ceil(choices.length / cols) * 34;
    return yy - 10;
  };

  const drawPanel = (): void => {
    if (!alive) return;
    clear(panel);
    if (collapsed) {
      const sc = listOf(hero)[scenarioIndex];
      const x = PANEL.x;
      const slot = sc?.slot?.toLowerCase() ?? "";
      const title = hero === "sangrath" ? ({q:"Blood Slash",e:"Sanguine Guard",r:"Demon Reborn",p:"Blood Price"} as Record<string,string>)[slot] : null;
      const options = skin(panel,"moon/label",326,60,x,-276);
      text(options, title ?? (sc?.name ?? hero).split(" · ")[0], -16, 1, { title: true, size: 25, width: 258 });
      text(options, "⌄", 131, 5, { system: true, size: 25 });
      onTap(options, () => ((collapsed = false), drawPanel()));
      button(panel, "Phát lại", 326, 80, x, hero === "sangrath" ? -449 : -365, () => sc && void runScenario(sc));
      if (hero === "sangrath") {
        const selected = galleryVariantOf(hero, variant);
        ["A", "B", "C"].forEach((v, i) => {
          const id = "sangrath-" + v.toLowerCase();
          button(panel, v, 98, 54, x + (i - 1) * 114, -354, () => reload({ variant: id, scenario: sc?.name ?? "" }), selected === id ? "gold" : "ghost");
        });
      }
      return;
    }
    const list = listOf(hero);
    const sc = list[scenarioIndex];
    const variants = [...VARIANTS].filter(([, v]) => v.hero === hero);
    // measure first: the panel grows with an open dropdown
    const rows = 5 + (open === "hero" ? Math.ceil(heroes.length / 2) : open === "variant" ? variants.length + 2 : open === "scenario" ? list.length : 0);
    const h = 70 + rows * 40 + 70;
    skin(panel, "moon/panel", PANEL.w, h, PANEL.x, PANEL.top - h / 2);
    let y = PANEL.top - 24;
    text(panel, "Xem thử VFX", PANEL.x - 60, y, { size: 22, title: true, color: C.gold });
    button(panel, "Thu gọn", 110, 34, PANEL.x + 120, y, () => ((collapsed = true), (open = null), drawPanel()), "ghost");
    y -= 46;
    y = dropdown("Tướng", host.heroes.get(hero)?.name ?? hero, y, "hero", heroes.map((x) => ({ label: host.heroes.get(x)?.name ?? x, pick: () => reload({ hero: x, variant: "", scenario: "" }) })));
    // every hero plays its newest variant (variants/latest.ts); picking one here swaps only this hero, "Mặc định cũ" turns every
    // hero back to its default (`?variant=default`)
    const shown = galleryVariantOf(hero, variant);
    const others = variant.split(",").filter((v) => v && v !== "default" && VARIANTS.get(v)?.hero !== hero);
    y = dropdown("Bản VFX", shown ? `${shown}${shown === LATEST[hero] ? " (mới)" : ""}` : "Mặc định", y, "variant", [
      { label: `Mới nhất (${LATEST[hero] ?? "mặc định"})`, pick: () => reload({ variant: others.join(",") }) },
      ...variants.map(([id]) => ({ label: id, pick: () => reload({ variant: [...others, id].join(",") }) })),
      { label: "Mặc định cũ (mọi tướng)", pick: () => reload({ variant: "default" }) },
    ]);
    y = dropdown("Kịch bản", sc ? `${scenarioIndex + 1}. ${sc.name.slice(0, 22)}` : "-", y, "scenario", list.map((s, i) => ({ label: `${i + 1}. ${s.name}`, pick: () => ((scenarioIndex = i), void runScenario(s)) })));
    button(panel, g.__vfxIdle === false ? "Phát lại" : "Phát", 170, 40, PANEL.x - 95, y, () => sc && void runScenario(sc), "gold");
    button(panel, `Tốc độ ×${String(speed).replace(".", ",")}`, 170, 40, PANEL.x + 95, y, () => {
      speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
      g.__vfxScale = speed;
      drawPanel();
    }, "ghost");
    y -= 46;
    text(panel, caption || (sc?.name ?? ""), PANEL.x, y - 10, { size: 15, color: C.text, width: PANEL.w - 24 });
    button(panel, "Về menu", 120, 30, PANEL.x - PANEL.w / 2 + 70, PANEL.top - h + 22, () => onBack(), "red");
  };

  const findScenario = (name: string): { h: string; i: number } | null => {
    for (const h of [hero, ...heroes]) {
      const list = listOf(h);
      const i = list.findIndex((s) => s.name === name);
      const j = i >= 0 ? i : list.findIndex((s) => s.name.includes(name));
      if (j >= 0) return { h, i: j };
    }
    return null;
  };

  g.__vfxScenario = async (name: string): Promise<void> => {
    const hit = findScenario(name);
    if (!hit || !alive) return;
    hero = hit.h;
    scenarioIndex = hit.i;
    await runScenario(listOf(hero)[hit.i]);
  };
  g.__vfxPlay = async (key: string, lane = 2): Promise<void> => {
    if (key.startsWith("spell_")) return playSpell(key, lane);
    const h = key.startsWith("basic_") ? key.slice(6) : key.slice(0, key.indexOf("_"));
    if (!heroes.includes(h as never) || !alive) return;
    hero = h;
    const slot = key.startsWith("basic_") ? "basic" : key.slice(h.length + 1);
    const list = listOf(h);
    if (slot === "basic" || slot === "q" || slot === "e" || slot === "r") {
      const own = scenariosOf(h).find((s) => s.slot === slot);
      const def = own ?? autoScenario(h, slot === "basic" ? "basic" : (slot.toUpperCase() as SimKey), lane);
      scenarioIndex = Math.max(0, list.findIndex((s) => s.name === def.name));
      return runScenario(def);
    }
    if (slot === "p") {
      const i = list.findIndex((s) => s.slot === "p");
      if (i >= 0) {
        scenarioIndex = i;
        return runScenario(list[i]);
      }
    }
    return playDirect(key, lane);
  };
  g.__vfxKeys = (): string[] => listOf(hero).map((s) => s.name);
  /** Sets the effect speed of the following runs (the recorder's speed). */
  g.__vfxSetSpeed = (v: number): void => {
    speed = v;
    g.__vfxScale = v;
    drawPanel();
  };

  drawPanel();
  const wanted = query?.get("scenario");
  if (query?.has("autoplay")) {
    void (async () => {
      for (const s of listOf(hero)) {
        if (!alive) return;
        await runScenario(s);
      }
      g.__vfxDone = true;
    })();
  } else if (wanted) void (g.__vfxScenario as (n: string) => Promise<void>)(wanted);
  else {
    const first = listOf(hero)[0];
    if (first) void runScenario(first);
  }

  return () => {
    alive = false;
    runId++;
    current?.stop();
    engineOf(direct).clearAll();
    g.__vfxScale = 1;
    clear(root);
  };
};
