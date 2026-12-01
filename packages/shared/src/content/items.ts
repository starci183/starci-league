import { oppositeOf } from "../engine/cast.ts";
import { applyStatus, dealDamage, healUnit, isAlive, shieldUnit } from "../engine/combat.ts";
import { activateTrigger, cardSlots } from "../engine/game.ts";
import { getHero, getStatus, type ItemDef, type Plugin, type StatusDef, type TriggerDef, type World } from "../engine/host.ts";
import { critChanceOf } from "../engine/items.ts";
import { nextId, random } from "../engine/rng.ts";
import { RULES } from "../engine/rules.ts";
import { otherSide, type Slot, type Stats, type Unit } from "../engine/types.ts";
import { ITEM_BALANCE } from "./balance.ts";

/**
 * The items of the card game (law V2, the old game's card-mode items of 01/11/2026): 8 components and the 36 finished items of
 * the 8×8 recipe table. Every number comes from ITEM_BALANCE (content/balance.ts); docs/ITEMS.md has the player text.
 * Ids are the art file ids (art/items/components/<id>.png, art/items/combined/<id>.png).
 */

const B = ITEM_BALANCE;

/** A hidden stack key of an item's own bookkeeping on its wearer. */
const K = (id: string, name: string): string => `item.${id}.${name}`;
/** Skill id an item's own damage carries (so it is neither a basic attack hit nor a skill hit). */
const PROC = (id: string): string => `item.${id}`;

/** A number per (round, side) turn, for "once per turn" flags. */
const turnIndex = (world: World): number => world.state.round * 2 + (world.state.turn === "A" ? 0 : 1);
/** The wearer's own turns started so far (cooldown clock). */
const ownTurns = (world: World, unit: Unit): number => world.state.players[unit.side].turnsTaken;
/** A living enemy hero (no token). */
const foeHero = (me: Unit, u: Unit | null | undefined): u is Unit => !!u && u.side !== me.side && !u.token && isAlive(u);
/** A hit or damage event of a basic attack (it carries no skill id). */
const isAttackHit = (skillId: string | null): boolean => skillId === null;
/** A hit of a skill card (a registered skill module), not a passive or item proc. */
const isSkillHit = (world: World, skillId: string | null): boolean => skillId !== null && world.host.skills.has(skillId);
const chance = (world: World, p: number): boolean => p > 0 && random(world.state) < p;
const uidNumber = (uid: string): number => Number(uid.replace(/\D/g, "")) || 0;

/** Restores team mana to the wearer's side, capped at the pool's max. */
const gainMana = (world: World, unit: Unit, amount: number): void => {
  const player = world.state.players[unit.side];
  player.mana = Math.min(RULES.mana.max, player.mana + amount);
};

/** Mana a free card costs less: more than any cost, so it costs 0. */
const FREE = 9999;

/**
 * Gives the wearer a free skill card (old "lá miễn phí"): a temporary card of one of its slots, costing no mana, lasting until
 * the end of the opponent's turn. `quick` picks among its Quick skills only.
 */
const freeCard = (world: World, me: Unit, slots: Slot[] | "quick"): void => {
  if (!isAlive(me) || me.token) return;
  const hero = getHero(world.host, me.heroId);
  // Only slots that come as cards: a cardless slot (`HeroDef.deckCopies` 0, Aurelle's Sunbeam button) is never handed out.
  const pool = (slots === "quick" ? (["Q", "E", "R"] as const).filter((s) => hero.skills[s].speed === "quick") : slots).filter((s) =>
    cardSlots(hero).includes(s),
  );
  if (pool.length === 0) return;
  const slot = pool[Math.floor(random(world.state) * pool.length)] as Slot;
  world.state.players[me.side].hand.push({
    cid: nextId(world.state, "c"),
    kind: "skill",
    skillId: hero.skills[slot].id,
    heroId: me.heroId,
    temp: true,
    tempUntil: otherSide(me.side),
    discount: FREE,
  });
};

/** `qe` chance of a free Q or E card, then independently `r` chance of a free R card. */
const rollFree = (world: World, me: Unit, qe: number, r = 0): void => {
  if (chance(world, qe)) freeCard(world, me, ["Q", "E"]);
  if (chance(world, r)) freeCard(world, me, ["R"]);
};

type FlatStat = "ad" | "ap" | "armor" | "mr";
/** Sets a recomputed stat bonus of an item on its wearer's base: takes back the last value and adds the new one. */
const setBonus = (unit: Unit, key: string, stat: FlatStat, value: number): void => {
  const prev = unit.stacks[key] ?? 0;
  if (prev === value) return;
  unit.base[stat] += value - prev;
  unit.stacks[key] = value;
};

const stats = (s: Partial<Stats>): Partial<Stats> => ({ ...s });

// ---------------------------------------------------------------- the 8 components
const component = (id: keyof typeof B, name: string, extra: Partial<ItemDef> = {}): ItemDef => ({
  id,
  name,
  component: true,
  stats: stats(B[id].stats),
  ...extra,
});

const components: ItemDef[] = [
  component("long-sword", "Kiếm Dài"),
  component("oversized-rod", "Gậy Quá Khổ"),
  component("recurve-bow", "Cung Gỗ"),
  component("glove", "Găng Đấu Tập"),
  component("chain-vest", "Giáp Lưới"),
  component("cloak", "Áo Choàng Bạc"),
  component("giants-belt", "Đai Khổng Lồ"),
  component("tear", "Nước Mắt Nữ Thần", {
    beforeHitDealt: (world, carrier, hit) => {
      if (hit.source === carrier && isSkillHit(world, hit.skillId)) hit.amount *= 1 + B.tear.p1;
    },
  }),
];

/** The 8×8 recipe table of the old game (`CARD_RECIPES`): row i, column j ≥ i, in this component order. */
const PIECES = ["long-sword", "oversized-rod", "recurve-bow", "glove", "chain-vest", "cloak", "giants-belt", "tear"] as const;
const RECIPE_ROWS: string[][] = [
  ["kiem_tu_than", "sung_hextech", "cuong_dao", "vo_cuc_kiem", "ao_choang_bong_toi", "dao_tim", "sterak", "giao_shojin"],
  ["mu_rabadon", "nanh_nashor", "gang_bao_thach", "vuong_mien", "quy_thu", "mat_na_liandry", "truong_truong_sinh"],
  ["dai_bac", "diet_khong_lo", "tim_bang", "sat_thu_kraken", "y_chi_titan", "than_kiem_manamune"],
  ["ke_thu_thap", "giap_thien_than", "khan_giai_thuat", "tim_khong_than", "ban_dong_hanh_luden"],
  ["ao_choang_gai", "giap_gargoyle", "ao_choang_lua", "loi_the_ho_ve"],
  ["vuot_rong", "khien_hu_vo", "mu_thich_nghi"],
  ["giap_warmog", "day_chuyen_chuoc_toi"],
  ["bua_lam"],
];
/** Finished item id → its two components. */
export const ITEM_RECIPES: Record<string, [string, string]> = {};
RECIPE_ROWS.forEach((row, i) =>
  row.forEach((id, k) => {
    ITEM_RECIPES[id] = [PIECES[i] as string, PIECES[i + k] as string];
  }),
);

// ---------------------------------------------------------------- statuses of items
/** Status of Liandry's Torment: in each Standby Phase of the carrier's side it burns, per source, even once the wearer is dead. */
export const ASHES = "item.mat_na_liandry.ashes";
const ashes: StatusDef = {
  id: ASHES,
  name: "Tro Tàn",
  harmful: true,
  perSource: true,
  onEvent: (world, carrier, event) => {
    if (event.type !== "standby" || event.side !== carrier.side) return;
    for (const entry of carrier.statuses.filter((s) => s.id === ASHES)) {
      if (!isAlive(carrier)) return;
      const source = world.state.units.find((u) => u.uid === entry.sourceUid) ?? null;
      dealDamage(world, source, carrier, B.mat_na_liandry.p1 * carrier.base.maxHp, "magic", PROC("mat_na_liandry"));
    }
  },
};

/** Trigger id of Áo Choàng Lửa's Hỏa Quyển: the burn of the enemy opposite the wearer, on the chain. */
export const HOA_QUYEN = "item.ao_choang_lua.hoaQuyen";
const hoaQuyen: TriggerDef = {
  id: HOA_QUYEN,
  name: "Hỏa Quyển",
  skillId: PROC("ao_choang_lua"),
  resolve: (ctx) => {
    for (const foe of ctx.targets) ctx.deal(foe, B.ao_choang_lua.p1 * ctx.carrier.base.maxHp, "magic");
  },
};

// ---------------------------------------------------------------- the 36 finished items
type ItemId = Exclude<keyof typeof B, (typeof PIECES)[number]>;
const item = (id: ItemId, name: string, extra: Partial<ItemDef> = {}): ItemDef => ({
  id,
  name,
  stats: stats(B[id].stats),
  recipe: ITEM_RECIPES[id],
  ...extra,
});

/** Frozen Heart's aura covers an enemy in the wearer's lane or the two beside it. */
const frostCovers = (wearer: Unit, enemy: Unit): boolean =>
  isAlive(wearer) && !wearer.token && !enemy.token && Math.abs(enemy.lane - wearer.lane) <= 1;

/** A cooldown in the wearer's own turns: ready now? */
const cdReady = (world: World, me: Unit, id: string): boolean => ownTurns(world, me) >= (me.stacks[K(id, "ready")] ?? 0);
const cdStart = (world: World, me: Unit, id: string, turns: number): void => {
  me.stacks[K(id, "ready")] = ownTurns(world, me) + turns;
};

const finished: ItemDef[] = [
  // ---- Long Sword row
  item("kiem_tu_than", "Kiếm Tử Thần"),
  item("sung_hextech", "Kiếm Súng Hextech", {
    onEvent: (world, me, e) => {
      if (e.type === "damageDealt" && e.source === me && e.target.side !== me.side && e.amount > 0) {
        healUnit(world, me, me, e.amount * B.sung_hextech.p1);
      }
    },
  }),
  item("cuong_dao", "Cuồng Đao Guinsoo", {
    onEvent: (_world, me, e) => {
      if (e.type !== "damageDealt" || e.source !== me || !isAttackHit(e.skillId) || !foeHero(me, e.target)) return;
      const max = Math.round(B.cuong_dao.p2 / B.cuong_dao.p1);
      me.stacks[K("cuong_dao", "hits")] = Math.min(max, (me.stacks[K("cuong_dao", "hits")] ?? 0) + 1);
    },
    attackSpeedBonus: (_world, carrier, attacker) =>
      attacker === carrier ? Math.min(B.cuong_dao.p2, B.cuong_dao.p1 * (carrier.stacks[K("cuong_dao", "hits")] ?? 0)) : 0,
  }),
  item("vo_cuc_kiem", "Vô Cực Kiếm", {
    beforeHitDealt: (_world, carrier, hit) => {
      if (!hit.crit || hit.source !== carrier || hit.type !== "physical") return;
      const armor = Math.max(0, hit.target.base.armor);
      hit.amount *= (100 + armor) / (100 + Math.max(0, armor - B.vo_cuc_kiem.p1));
    },
  }),
  item("ao_choang_bong_toi", "Áo Choàng Bóng Tối", {
    preventDeath: (_world, me) => {
      if (me.stacks[K("ao_choang_bong_toi", "used")]) return false;
      me.stacks[K("ao_choang_bong_toi", "used")] = 1;
      me.hp = B.ao_choang_bong_toi.p1;
      return true;
    },
  }),
  item("dao_tim", "Đao Tím", {
    onEvent: (world, me, e) => {
      if (e.type !== "damageDealt" || e.target !== me || e.amount <= 0 || !isAlive(me)) return;
      const line = B.dao_tim.p1 * me.base.maxHp;
      if (!(me.hp <= line && me.hp + e.amount > line) || !cdReady(world, me, "dao_tim")) return;
      cdStart(world, me, "dao_tim", B.dao_tim.p3);
      shieldUnit(world, me, me, B.dao_tim.p2, "magic");
    },
  }),
  item("sterak", "Móng Vuốt Sterak", {
    onEvent: (_world, me) => {
      const missing = me.base.maxHp > 0 ? Math.max(0, me.base.maxHp - me.hp) / me.base.maxHp : 0;
      setBonus(me, K("sterak", "ad"), "ad", B.sterak.p2 * Math.floor(missing / B.sterak.p1 + 1e-9));
    },
  }),
  item("giao_shojin", "Ngọn Giáo Shojin", {
    onEvent: (world, me, e) => {
      if (e.type !== "damageDealt" || e.source !== me || !isAttackHit(e.skillId) || !foeHero(me, e.target)) return;
      gainMana(world, me, B.giao_shojin.p1);
      rollFree(world, me, B.giao_shojin.p2, B.giao_shojin.p3);
    },
  }),

  // ---- Oversized Rod row
  item("mu_rabadon", "Mũ Phù Thủy Rabadon", {
    // Total AP × (1 + p1): the bonus is recomputed from the AP without it on every event (other items, Zephyra's Eye).
    onEvent: (_world, me) => {
      const key = K("mu_rabadon", "ap");
      const raw = me.base.ap - (me.stacks[key] ?? 0);
      setBonus(me, key, "ap", Math.round(Math.max(0, raw) * B.mu_rabadon.p1));
    },
  }),
  item("nanh_nashor", "Nanh Nashor", {
    onEvent: (world, me, e) => {
      if (e.type !== "damageDealt" || e.source !== me || !isAttackHit(e.skillId) || !isAlive(e.target)) return;
      dealDamage(world, me, e.target, B.nanh_nashor.p1 * me.base.ap, "magic", PROC("nanh_nashor"));
    },
  }),
  item("gang_bao_thach", "Găng Bảo Thạch", {
    beforeHitDealt: (world, carrier, hit) => {
      if (hit.crit || hit.source !== carrier || !isSkillHit(world, hit.skillId)) return;
      if (!chance(world, critChanceOf(world, carrier))) return;
      hit.amount *= RULES.critDamage;
      hit.crit = true;
    },
  }),
  item("vuong_mien", "Vương Miện Hoàng Gia", {
    onEvent: (world, me, e) => {
      if (e.type !== "skillResolved" || e.caster !== me) return;
      const ti = turnIndex(world);
      if (me.stacks[K("vuong_mien", "turn")] === ti) return;
      me.stacks[K("vuong_mien", "turn")] = ti;
      shieldUnit(world, me, me, B.vuong_mien.p1, "physical");
    },
  }),
  item("quy_thu", "Quỷ Thư Morello", {
    onEvent: (world, me, e) => {
      if (e.type === "damageDealt" && e.source === me && e.amount > 0 && isSkillHit(world, e.skillId) && foeHero(me, e.target)) {
        applyStatus(world, e.target, "grievous", B.quy_thu.p1, me.uid);
      }
    },
  }),
  item("mat_na_liandry", "Mặt Nạ Đọa Đày Liandry", {
    onEvent: (world, me, e) => {
      if (e.type === "damageDealt" && e.source === me && e.amount > 0 && isSkillHit(world, e.skillId) && foeHero(me, e.target)) {
        applyStatus(world, e.target, ASHES, B.mat_na_liandry.p2, me.uid);
      }
    },
  }),
  item("truong_truong_sinh", "Quyền Trượng Thiên Thần", {
    onEvent: (world, me, e) => {
      if (e.type === "skillResolved" && e.caster === me) rollFree(world, me, B.truong_truong_sinh.p1, B.truong_truong_sinh.p2);
    },
  }),

  // ---- Recurve Bow row
  item("dai_bac", "Đại Bác Liên Thanh", { anyTarget: true }),
  item("diet_khong_lo", "Diệt Khổng Lồ", {
    beforeHitDealt: (world, carrier, hit) => {
      if (hit.source !== carrier || !(isAttackHit(hit.skillId) || isSkillHit(world, hit.skillId)) || !foeHero(carrier, hit.target)) return;
      if (hit.target.base.maxHp > carrier.base.maxHp) hit.amount *= 1 + B.diet_khong_lo.p1;
    },
  }),
  item("tim_bang", "Tim Băng", {
    beforeAnyHit: (world, carrier, hit) => {
      const src = hit.source;
      if (!isAttackHit(hit.skillId) || !src || src.side === carrier.side || hit.target.side !== carrier.side) return;
      if (!frostCovers(carrier, src)) return;
      // One aura per attacker: only the first wearer on the board that covers it applies (several Frozen Hearts never multiply).
      const first = world.state.units.find((w) => w.side === carrier.side && (w.items ?? []).includes("tim_bang") && frostCovers(w, src));
      if (first === carrier) hit.amount *= 1 - B.tim_bang.p1;
    },
  }),
  item("sat_thu_kraken", "Móc Diệt Thủy Quái", {
    onEvent: (world, me, e) => {
      if (e.type !== "damageDealt" || e.source !== me || !isAttackHit(e.skillId)) return;
      const count = K("sat_thu_kraken", "count");
      if (!foeHero(me, e.target)) {
        me.stacks[count] = 0;
        return;
      }
      const ti = turnIndex(world);
      const same = me.stacks[K("sat_thu_kraken", "turn")] === ti && me.stacks[K("sat_thu_kraken", "target")] === uidNumber(e.target.uid);
      me.stacks[K("sat_thu_kraken", "turn")] = ti;
      me.stacks[K("sat_thu_kraken", "target")] = uidNumber(e.target.uid);
      me.stacks[count] = same ? (me.stacks[count] ?? 0) + 1 : 1;
      if (me.stacks[count] === B.sat_thu_kraken.p1 && isAlive(e.target)) {
        dealDamage(world, me, e.target, B.sat_thu_kraken.p2 + B.sat_thu_kraken.p3 * me.base.ad, "true", PROC("sat_thu_kraken"));
      }
    },
  }),
  item("y_chi_titan", "Rìu Đại Mãng Xà", {
    onEvent: (world, me, e) => {
      if (e.type !== "damageDealt" || e.source !== me || !isAttackHit(e.skillId) || !isAlive(e.target)) return;
      dealDamage(world, me, e.target, B.y_chi_titan.p1 * me.base.maxHp, "physical", PROC("y_chi_titan"));
    },
  }),
  item("than_kiem_manamune", "Kiếm Manamune", {
    onEvent: (world, me, e) => {
      const charge = K("than_kiem_manamune", "charge");
      if (e.type === "skillResolved" && e.caster === me) {
        me.stacks[charge] = 1;
        rollFree(world, me, B.than_kiem_manamune.p2);
      } else if (e.type === "damageDealt" && e.source === me && isAttackHit(e.skillId) && me.stacks[charge]) {
        me.stacks[charge] = 0;
        gainMana(world, me, B.than_kiem_manamune.p1);
      }
    },
  }),

  // ---- Sparring Gloves row
  item("ke_thu_thap", "Súng Hải Tặc", {
    beforeHitDealt: (world, carrier, hit) => {
      if (hit.source !== carrier || !(isAttackHit(hit.skillId) || isSkillHit(world, hit.skillId)) || !foeHero(carrier, hit.target)) return;
      const t = hit.target;
      if (t.base.maxHp > 0) hit.amount *= 1 + B.ke_thu_thap.p1 * Math.max(0, 1 - t.hp / t.base.maxHp);
    },
  }),
  item("giap_thien_than", "Giáp Thiên Thần", {
    preventDeath: (_world, me) => {
      if (me.stacks[K("giap_thien_than", "used")]) return false;
      me.stacks[K("giap_thien_than", "used")] = 1;
      me.hp = Math.max(1, Math.round(B.giap_thien_than.p1 * me.base.maxHp));
      return true;
    },
  }),
  item("khan_giai_thuat", "Khăn Giải Thuật", {
    beforeStatusTaken: (world, me, s) => {
      if (!getStatus(world.host, s.id).crowdControl) return;
      const ti = turnIndex(world);
      const src = uidNumber(s.sourceUid ?? "");
      // Every crowd control of the same source in the same turn as the cancelled one is cancelled too (one card).
      if (me.stacks[K("khan_giai_thuat", "turn")] === ti && me.stacks[K("khan_giai_thuat", "src")] === src) {
        s.cancelled = true;
        return;
      }
      if (!cdReady(world, me, "khan_giai_thuat")) return;
      cdStart(world, me, "khan_giai_thuat", B.khan_giai_thuat.p1);
      me.stacks[K("khan_giai_thuat", "turn")] = ti;
      me.stacks[K("khan_giai_thuat", "src")] = src;
      s.cancelled = true;
    },
  }),
  item("tim_khong_than", "Trái Tim Khổng Thần", {
    onEvent: (world, me, e) => {
      if (e.type !== "crit" || e.source !== me) return;
      const ti = turnIndex(world);
      if (me.stacks[K("tim_khong_than", "turn")] === ti) return;
      me.stacks[K("tim_khong_than", "turn")] = ti;
      me.base.maxHp += B.tim_khong_than.p1;
      me.hp += B.tim_khong_than.p1;
      me.stacks[K("tim_khong_than", "gained")] = (me.stacks[K("tim_khong_than", "gained")] ?? 0) + B.tim_khong_than.p1;
    },
  }),
  item("ban_dong_hanh_luden", "Vọng Âm Luden", {
    onEvent: (world, me, e) => {
      if (e.type !== "crit" || e.source !== me) return;
      gainMana(world, me, B.ban_dong_hanh_luden.p1);
      rollFree(world, me, B.ban_dong_hanh_luden.p2);
    },
  }),

  // ---- Chain Vest row
  item("ao_choang_gai", "Giáp Gai", {
    onEvent: (world, me, e) => {
      if (e.type !== "damageDealt" || e.target !== me || !isAttackHit(e.skillId) || !foeHero(me, e.source)) return;
      dealDamage(world, me, e.source, B.ao_choang_gai.p1 + B.ao_choang_gai.p2 * me.base.armor, "magic", PROC("ao_choang_gai"));
    },
  }),
  item("giap_gargoyle", "Thú Tượng Thạch Giáp", {
    onEvent: (world, me, e) => {
      const n = K("giap_gargoyle", "n");
      if (e.type === "turnEnd" || e.type === "turnStart") me.stacks[n] = 0;
      else if (e.type === "damageDealt" && e.target === me && e.amount > 0 && foeHero(me, e.source)) {
        const ti = turnIndex(world);
        const seen = K("giap_gargoyle", `src.${e.source.uid}`);
        if (me.stacks[seen] !== ti) {
          me.stacks[seen] = ti;
          me.stacks[n] = (me.stacks[n] ?? 0) + 1;
        }
      } else return;
      const bonus = B.giap_gargoyle.p1 * (me.stacks[n] ?? 0);
      setBonus(me, K("giap_gargoyle", "armor"), "armor", bonus);
      setBonus(me, K("giap_gargoyle", "mr"), "mr", bonus);
    },
  }),
  item("ao_choang_lua", "Áo Choàng Lửa", {
    onEvent: (world, me, e) => {
      // Owner, 2026-11-30: burns only the enemy opposite (no lane geometry). In the wearer's Standby Phase, as a trigger link
      // aimed at that enemy (the opponent may answer it).
      if (e.type !== "standby" || e.side !== me.side || !isAlive(me)) return;
      const foe = oppositeOf(world, me);
      if (foe) activateTrigger(world, me, HOA_QUYEN, [foe]);
    },
  }),
  item("loi_the_ho_ve", "Lời Thề Hiệp Sĩ", {
    onEvent: (world, me, e) => {
      if (e.type !== "standby" || e.side !== me.side) return;
      gainMana(world, me, B.loi_the_ho_ve.p1);
      rollFree(world, me, B.loi_the_ho_ve.p2);
    },
  }),

  // ---- Negatron Cloak row
  item("vuot_rong", "Vuốt Rồng", {
    onEvent: (world, me, e) => {
      if (e.type === "turnEnd" && e.side === me.side) healUnit(world, me, me, B.vuot_rong.p1 * me.base.maxHp);
    },
  }),
  item("khien_hu_vo", "Giáp Vai Nguyệt Thần", {
    beforeAnyHit: (world, carrier, hit) => {
      const src = hit.source;
      if (!src || src === carrier || src.side !== carrier.side || hit.target.side === carrier.side) return;
      if (oppositeOf(world, carrier) === hit.target) hit.amount *= 1 + B.khien_hu_vo.p1;
    },
  }),
  item("mu_thich_nghi", "Mũ Thích Nghi", {
    onEvent: (world, me, e) => {
      if (e.type !== "skillResolved" || e.caster.side === me.side || !e.targets.includes(me)) return;
      gainMana(world, me, B.mu_thich_nghi.p1);
      if (chance(world, B.mu_thich_nghi.p2)) freeCard(world, me, "quick");
    },
  }),

  // ---- Giant's Belt / Tear
  item("giap_warmog", "Giáp Máu Warmog", {
    onEvent: (world, me, e) => {
      const lost = K("giap_warmog", "lost");
      if (e.type === "damageDealt" && e.target === me && e.amount > 0 && world.state.turn !== me.side) me.stacks[lost] = 1;
      else if (e.type === "standby" && e.side === me.side) {
        if (!me.stacks[lost]) healUnit(world, me, me, B.giap_warmog.p1 * me.base.maxHp);
        me.stacks[lost] = 0;
      }
    },
  }),
  item("day_chuyen_chuoc_toi", "Dây Chuyền Chuộc Tội", {
    onEvent: (world, me, e) => {
      const pending = K("day_chuyen_chuoc_toi", "pending");
      if ((e.type === "healed" || e.type === "shielded") && e.source === me && e.target.side === me.side && e.amount > 0) me.stacks[pending] = 1;
      else if (e.type === "turnStart" || e.type === "basicAttack") me.stacks[pending] = 0;
      else if (e.type === "skillResolved" && e.caster === me && me.stacks[pending]) {
        me.stacks[pending] = 0;
        gainMana(world, me, B.day_chuyen_chuoc_toi.p1);
        rollFree(world, me, B.day_chuyen_chuoc_toi.p2);
      }
    },
  }),
  item("bua_lam", "Bùa Xanh", {
    onEvent: (world, me, e) => {
      if (e.type !== "standby" || e.side !== me.side) return;
      gainMana(world, me, B.bua_lam.p1);
      rollFree(world, me, B.bua_lam.p2, B.bua_lam.p3);
    },
  }),
];

/** Every item: the 8 components first, then the 36 finished items. */
export const ITEMS: ItemDef[] = [...components, ...finished];

/** The items as one plugin. */
export const itemsPlugin: Plugin = { id: "items", items: ITEMS, statuses: [ashes], triggers: [hoaQuyen] };
