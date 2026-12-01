// The VFX gallery for developers (ported in a minimal form from the old game's VfxGalleryScreen): pick a hero, then play its
// basic attack, P, Q, E, R and extra keys on a board laid out exactly like the match (screens/match.ts). Q, E, R and the
// basic attack run through the real engine first (vfx/sim.ts), so the effect gets the engine's targets and hops and the
// damage numbers pop on each beat; status marks and moves play after the effect. Open it from the menu, or with
// `?vfx&hero=<id>` in the preview URL; `window.__vfxPlay(key, lane)` plays a key from a script.
import type { Node } from "cc";
import { contentHost } from "../net/local-match";
import { C, alpha, box, button, clear, image, rect, skin, text } from "../ui/kit";
import { heroKeys, hasCustom, type VfxKeyInfo } from "../vfx/keys";
import { quickRing, statusMark } from "../vfx/motifs";
import { HERO_IDS, paletteOf } from "../vfx/palettes";
import { engineOf, type Pt } from "../vfx/particles";
import { playSkill } from "../vfx/registry";
import { simulate, type SimKey, type SimResult } from "../vfx/sim";
import { moveUnit } from "../vfx/swap";
import type { Hop, Rows, VfxMeta } from "../vfx/types";
import { laneX, ROW_Y, SLOT_H, SLOT_W } from "./match";

/** A special form of a hero to preview (docs/VFX.md, "Dạng đặc biệt"): the meta the effect reads, and the engine setup. */
type FormOption = { label: string; meta?: VfxMeta; stacks?: Record<string, number>; spend?: number };

const FORMS: Record<string, FormOption[]> = {
  pyrra: [
    { label: "Súng Ráp", meta: { form: "rattler" }, stacks: { "pyrra.gun": 0 } },
    { label: "Pháo Trống", meta: { form: "cannon" }, stacks: { "pyrra.gun": 1 } },
  ],
  sangrath: [{ label: "Thường" }, { label: "Dạng Quỷ", meta: { form: "demon" } }],
  mordrek: [{ label: "Đốt 1 lá", meta: { count: 1 } }, { label: "Đốt 3 lá", meta: { count: 3 } }],
};

/** Status ids of the engine mapped to the shared marks of motifs.ts. */
// Noctua's Lantern (Đèn Dụ, on herself while she takes a redirected attack) keeps the lantern mote of the old Lit mark.
const MARK: Record<string, string> = { "borvik.frostmark": "frostmark", "noctua.lantern": "lit" };

const pt = (side: "A" | "B", lane: number): Pt => ({ x: laneX(lane), y: side === "A" ? ROW_Y.bottom : ROW_Y.top });
const ROWS: Rows = { ally: [0, 1, 2, 3, 4].map((l) => pt("A", l)), foe: [0, 1, 2, 3, 4].map((l) => pt("B", l)) };
const CASTER = pt("A", 2);

/** Builds the gallery under `root`; returns the cleanup to call when leaving. */
export const buildVfxGallery = (root: Node, onBack: () => void, startHero?: string): (() => void) => {
  const host = contentHost();
  const heroes = HERO_IDS.filter((h) => host.heroes.has(h));
  let hero: string = startHero && heroes.includes(startHero as never) ? startHero : (heroes[0] ?? "lirien");
  let lane = 2;
  let formIndex = 0;
  let slow = false;
  let alive = true;
  let token = 0;
  let status = "Chọn một ô để phát";

  clear(root);
  const ui = box("GalleryUi", root, 1920, 1080);
  const fx = box("GalleryFx", root, 1920, 1080);

  const team = (): { mates: string[]; foes: string[] } => {
    const others = heroes.filter((h) => h !== hero);
    return { mates: others.slice(0, 4), foes: others.slice(4, 9) };
  };

  /** Form options of the hero: its special forms, plus the mana choices of a chosen-cost skill. */
  const formsOf = (): FormOption[] => {
    const own = FORMS[hero] ?? [{ label: "Thường" }];
    const def = host.heroes.get(hero);
    const spend = def ? Object.values(def.skills).find((s) => s.spend)?.spend : undefined;
    if (!spend) return own;
    const mid = spend.min + Math.round((spend.max - spend.min) / 2 / spend.step) * spend.step;
    return [...new Set([spend.min, mid, spend.max])].map((n) => ({ label: `Chi ${n} mana`, meta: { spend: n }, spend: n }));
  };

  const floatNumber = (at: Pt, value: string, color = C.text): void => {
    const node = text(fx, value, at.x, at.y + 40, { size: 34, title: true, color });
    void engineOf(fx).after(0.8, (t) => {
      if (node.isValid) node.setPosition(at.x, at.y + 40 + 60 * t);
      if (t >= 1 && node.isValid) node.destroy();
    });
  };

  const play = async (info: VfxKeyInfo): Promise<void> => {
    const id = ++token;
    // drop what the previous play left (particles, Graphics canvases, numbers) before starting
    engineOf(fx).clearAll();
    clear(fx);
    const form = formsOf()[formIndex] ?? { label: "Thường" };
    const simKey: SimKey | null = info.slot === "basic" ? "basic" : info.slot === "q" || info.slot === "e" || info.slot === "r" ? (info.slot.toUpperCase() as SimKey) : null;
    const sim: SimResult | null = simKey ? simulate({ hero, key: simKey, ...team(), lane, spend: form.spend, stacks: form.stacks }) : null;
    let to: Pt[] = [ROWS.foe[lane]];
    let hops: Hop[] | undefined;
    if (sim?.ok && sim.hits.length) {
      hops = sim.hits.map((h) => ({ from: h.via ? pt(h.via.side, h.via.lane) : CASTER, to: pt(h.side, h.lane), kind: h.kind }));
      const seen = new Set<string>();
      to = sim.hits.filter((h) => !seen.has(`${h.side}${h.lane}`) && seen.add(`${h.side}${h.lane}`)).map((h) => pt(h.side, h.lane));
    }
    const custom = hasCustom(info.key) ? "hiệu ứng riêng" : "hiệu ứng mặc định";
    const engine = sim ? (sim.ok ? `engine: ${sim.hits.length} nhịp` : `engine không chạy: ${sim.reason ?? ""}`) : "không qua engine";
    status = `${info.label} [${info.key}] · ${form.label} · ${custom} · ${engine}`;
    render();
    // A Quick skill resolves as an answer on the chain: the caller plays the shared chain ring first (docs/VFX.md).
    const slot = info.slot.toUpperCase();
    const quick = (slot === "Q" || slot === "E" || slot === "R") && host.heroes.get(hero)?.skills[slot].speed === "quick";
    if (quick) await quickRing(fx, CASTER, paletteOf(hero, form.meta?.form));
    if (!alive || id !== token) return;
    await playSkill(fx, info.key, CASTER, to, ROWS, {
      hops,
      meta: quick ? { ...form.meta, answer: true } : form.meta,
      onBeat: (i) => {
        const hit = sim?.ok ? sim.hits[i] : undefined;
        const at = hops?.[i]?.to ?? to[i] ?? to[0];
        if (!at || !alive || id !== token) return;
        const color = !hit || hit.kind === "damage" ? C.enemy : hit.kind === "heal" ? C.hp : C.shield;
        floatNumber(at, hit ? `${hit.kind === "damage" ? "-" : "+"}${hit.amount}` : `nhịp ${i + 1}`, color);
      },
    });
    if (!alive || id !== token || !sim?.ok) return;
    const p = paletteOf(hero, form.meta?.form);
    await Promise.all([
      ...sim.statuses.map((s) => statusMark(fx, pt(s.side, s.lane), MARK[s.id] ?? s.id)),
      ...sim.moves.map((m) => moveUnit(fx, m.heroId, pt(m.side, m.from), pt(m.side, m.to), p)),
    ]);
  };

  const playAll = async (): Promise<void> => {
    for (const info of heroKeys(host, hero)) {
      if (!alive) return;
      await play(info);
    }
  };

  const drawSlot = (heroId: string, at: Pt, mine: boolean, caster: boolean): void => {
    const card = skin(ui, caster ? "slot-gold" : mine ? "slot-ally" : "slot-enemy", SLOT_W, SLOT_H, at.x, at.y, 0.5);
    image(card, `art/heroes/${heroId}/card`, SLOT_W - 26, SLOT_H - 74, 0, 22);
    text(card, host.heroes.get(heroId)?.name ?? heroId, 0, -SLOT_H / 2 + 30, { size: 20, title: true });
  };

  const render = (): void => {
    if (!alive) return;
    clear(ui);
    rect(ui, 1920, 1080, 0, 0, C.bg);
    image(ui, "bg/board", 1920, 1080, 0, 0);
    rect(ui, 1920, 1080, 0, 0, alpha(C.bg, 150));
    text(ui, "Xem thử VFX", -800, 505, { size: 34, title: true, color: C.gold });
    // hero tabs: two rows of ten
    heroes.forEach((h, i) => {
      const name = host.heroes.get(h)?.name ?? h;
      button(ui, name, 160, 40, -720 + (i % 10) * 166, 450 - Math.floor(i / 10) * 48, () => ((hero = h), (formIndex = 0), (status = "Chọn một ô để phát"), render()), h === hero ? "gold" : "ghost");
    });
    // the board, laid out like the match
    const { mates, foes } = team();
    foes.forEach((h, l) => drawSlot(h, pt("B", l), false, false));
    drawSlot(hero, CASTER, true, true);
    mates.forEach((h, i) => drawSlot(h, pt("A", [0, 1, 3, 4][i]), true, false));
    // aimed lane
    rect(ui, SLOT_W + 16, 10, laneX(lane), ROW_Y.top + SLOT_H / 2 + 14, C.pick, undefined, 4);
    // keys
    heroKeys(host, hero).forEach((info, i) => {
      const label = `${hasCustom(info.key) ? "★ " : ""}${info.label}`;
      button(ui, label, 300, 50, -700 + (i % 5) * 310, -330 - Math.floor(i / 5) * 60, () => void play(info), hasCustom(info.key) ? "gold" : "primary");
    });
    // controls
    const x = 860;
    const forms = formsOf();
    button(ui, `Nhắm đường ${lane + 1}`, 280, 50, x, 150, () => ((lane = (lane + 1) % 5), render()), "ghost");
    if (forms.length > 1) button(ui, forms[formIndex]?.label ?? "", 280, 50, x, 90, () => ((formIndex = (formIndex + 1) % forms.length), render()), "ghost");
    button(ui, "Phát tất cả", 280, 50, x, 30, () => void playAll(), "gold");
    button(ui, slow ? "Tốc độ ×0,25" : "Tốc độ ×1", 280, 50, x, -30, () => {
      slow = !slow;
      (globalThis as unknown as { __vfxScale?: number }).__vfxScale = slow ? 0.25 : 1;
      render();
    }, "ghost");
    button(ui, "Về menu", 280, 50, x, -90, () => onBack(), "danger");
    text(ui, status, 0, -250, { size: 20, color: C.muted, width: 1500 });
    text(ui, "★ = hero đã có hiệu ứng riêng · số bật lên đúng lúc onBeat", 0, -480, { size: 18, color: C.muted });
  };

  (globalThis as unknown as { __vfxPlay?: (key: string, lane?: number) => Promise<void> }).__vfxPlay = async (key, aim) => {
    const info = heroKeys(host, key.startsWith("basic_") ? key.slice(6) : key.slice(0, key.lastIndexOf("_"))).find((k) => k.key === key);
    if (!info || !alive) return;
    hero = info.hero;
    if (aim !== undefined) lane = aim;
    await play(info);
  };

  render();
  // `&autoplay` in the URL plays every key of the hero once (for recording a review video); sets __vfxDone when finished.
  if (typeof location !== "undefined" && new URLSearchParams(location.search).has("autoplay")) {
    void playAll().then(() => ((globalThis as Record<string, unknown>).__vfxDone = true));
  }
  return () => {
    alive = false;
    token++;
    engineOf(fx).clearAll();
    (globalThis as unknown as { __vfxScale?: number }).__vfxScale = 1;
    clear(root);
  };
};
