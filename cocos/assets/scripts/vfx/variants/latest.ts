// The NEWEST VFX variant of every hero (owner 2026-12-05: "vfx chỉ có tướng hiện tại là mới còn lại cũ"). The VFX gallery installs
// all of them by default, so every hero on the board plays its newest look, not only the one being shown. In a real match each hero plays the default
// of vfx/heroes/<hero>.ts, unless LOCKED below names its variant (Brannoch, Solenne, Orrund, Sangrath: owner 2026-12-05).
// Evidence per hero: art/<hero>/vfx/_work/handoff.md, docs/heroes/<hero>.md (Sylvaren, Mirri), and the variant files' dates.
// UNCERTAIN (no handoff or doc names them; newest file taken): borvik-vc, kaszhra-vc, rinka, velvette-vc, cinderclaw-vc.
// A lead updates its own line when its newest variant changes.
import { VARIANTS } from "./index";

export const LATEST: Record<string, string> = {
  aurelle: "aurelle", // lead D 2026-12-06 (sealed)
  borvik: "borvik-vc", // uncertain: newest file (12-05), no handoff
  brannoch: "brannoch", // handoff: record with &variant=brannoch
  cinderclaw: "cinderclaw-vc", // only variant; handoff
  clasp: "clasp-vc", // handoff
  kaszhra: "kaszhra-vc", // uncertain: only variant, no handoff
  krillmaw: "krillmaw", // handoff: painted-only, default still krillmaw-v2
  lirien: "lirien-vc", // handoff
  malus: "malus", // lead D 2026-12-06 (sealed)
  mirri: "mirri-vc", // docs/heroes/mirri.md
  mordrek: "mordrek-vc", // handoff
  noctua: "noctua", // handoff (noctua.ts, newer than noctua-vc)
  orrund: "orrund", // handoff (orrund-lead)
  pyrra: "pyrra-lead", // handoff (file variants/pyrra.ts)
  ravessa: "ravessa", // lead D 2026-12-06 (sealed)
  rinka: "rinka", // uncertain: rinka.ts (lead, 12-05) newer than rinka-vc, no handoff
  sangrath: "sangrath-a", // Moon study. The sealed match variant remains available by name.
  seluna: "seluna", // handoff
  solenne: "solenne", // handoff
  sylvaren: "sylvaren", // docs/heroes/sylvaren.md
  tiffany: "tiffany", // handoff
  valbrand: "valbrand-vc", // handoff
  velothur: "velothur-vc", // handoff (v3)
  velvette: "velvette-vc", // uncertain: only variant, no handoff (Velvette has no default file at all)
  zephyra: "zephyra", // already the default
};

/**
 * LOCKED defaults (owner 2026-12-05, "trò cứ làm theo đề xuất chốt"): the variant a hero plays with NO `?variant=` and also with
 * `?variant=default`, in the gallery and in a real match. Sealed copies: art/<hero>/vfx/sealed/. Heroes not listed here keep the
 * default of vfx/heroes/<hero>.ts. Other variants stay selectable with `?variant=<id>`.
 */
export const LOCKED: Record<string, string> = {
  brannoch: "brannoch", // LOCKED 2026-12-05, sealed v6.24 (all five slots); sealed: art/brannoch/vfx/sealed/ (v4 seal in sealed/v4/)
  solenne: "solenne", // LOCKED 2026-12-05, v16 kit (basic/P v16d, E v16g, Q v16g, R v16h); sealed: art/solenne/vfx/sealed/ (v6 seal in sealed/v6/)
  mirri: "mirri-vc", // LOCKED 2026-12-05, sealed v7.2 (all slots v7.2, Q/E/R corners v7.1); sealed: art/mirri/vfx/sealed/
  orrund: "orrund", // sealed 2026-12-05, v13 (basic/P/Q/E v13, R v12 boulders)
  pyrra: "pyrra-lead", // LOCKED 2026-12-05, sealed v11 (basic/r v9, p/e v10, q + q-cannon v11); sealed: art/pyrra/vfx/sealed/
  rinka: "rinka", // LOCKED 2026-12-05, sealed v8.2 (q/e v8.2, basic/p/r + corners v8.1); sealed: art/rinka/vfx/sealed/
  seluna: "seluna", // LOCKED 2026-12-06, sealed v5.4.2 (basic/P/Q/E v5.3, R v5.4.2); sealed: art/seluna/vfx/sealed/
  tiffany: "tiffany", // LOCKED 2026-12-06, sealed v5.3.2 (basic/P/E v5.2, Q/R + corners v5.3.2); sealed: art/tiffany/vfx/sealed/
  velvette: "velvette-vc", // LOCKED 2026-12-06, sealed leadD (basic/Q v3, E + corners v2, P/R 12-05 clips); sealed: art/velvette/vfx/sealed/
  malus: "malus", // LOCKED 2026-12-06, sealed leadD r3 (all slots + p/q pollen, e break/wardbreak, r bounce: lead-v3); sealed: art/malus/vfx/sealed/
  aurelle: "aurelle", // LOCKED 2026-12-06, sealed leadD (basic/P/Q/R + corners lead-v2, E + corners lead-v3); sealed: art/aurelle/vfx/sealed/
  ravessa: "ravessa", // LOCKED 2026-12-06, sealed leadD r3 (basic/Q/E/R/dodge lead-v3, P lead-v1); sealed: art/ravessa/vfx/sealed/
  velothur: "velothur-vc", // LOCKED 2026-12-06, sealed leadD v4/v5 (basic/E v4, P/Q/R + corners v5); sealed: art/velothur/vfx/sealed/
  sangrath: "sangrath", // LOCKED 2026-12-05, sealed v3.4 (basic/Q/E v3.1, P + p-match v3.2, R v3.4, R expire/consume v3.2); sealed: art/sangrath/vfx/sealed/
  zephyra: "zephyra", // LOCKED 2026-12-05, sealed v8.1 (all slots); sealed: art/zephyra/vfx/sealed/
  lirien: "lirien-vc", // LOCKED 2026-12-06, sealed v7 (basic/E v6, P/Q/R v7); sealed: art/lirien/vfx/sealed/
  kaszhra: "kaszhra-vc", // LOCKED 2026-12-06, sealed v3 (basic/P/E/R v2, Q v3); sealed: art/kaszhra/vfx/sealed/
  mordrek: "mordrek-vc", // LOCKED 2026-12-06, sealed v11 (basic v11d, P/Q/E/R v11c); sealed: art/mordrek/vfx/sealed/
  valbrand: "valbrand-vc", // LOCKED 2026-12-06, sealed v7.2 (all slots + corners, tip-only mockups Q/E/R); sealed: art/valbrand/vfx/sealed/
  cinderclaw: "cinderclaw-vc", // LOCKED 2026-12-06, sealed v3 (new kit: Q/E/R cards to grave, P Draw Phase shell); sealed: art/cinderclaw/vfx/sealed/
  clasp: "clasp-vc", // LOCKED 2026-12-06, sealed v9 (all slots, basic/Q/E corners); sealed: art/clasp/vfx/sealed/
  sylvaren: "sylvaren", // LOCKED 2026-12-06, sealed v7 (all slots + corners, P-R form); sealed: art/sylvaren/vfx/sealed/
  borvik: "borvik-vc", // LOCKED 2026-12-06, sealed v2.4 (basic/qbreak/R v2.4, P/Q/E + corners v2.2); sealed: art/borvik/vfx/sealed/
  krillmaw: "krillmaw", // LOCKED 2026-12-06, sealed v5 (basic/Q/R v4, E/P v5); sealed: art/krillmaw/vfx/sealed/
  noctua: "noctua", // LOCKED 2026-12-06, sealed v6 (basic/P/Q/R v6, E v5); sealed: art/noctua/vfx/sealed/
};

/**
 * The variant ids to install for a `?variant=` value.
 * - Gallery: no value = the newest of every hero; `<id>[,<id>]` swaps only those heroes' entries; `default` = each hero's default
 *   (the LOCKED variant where there is one, else vfx/heroes/).
 * - A real match: the LOCKED variants plus the listed ids (a listed id replaces its hero's locked one).
 */
export const variantsToInstall = (param: string | null | undefined, gallery: boolean): string[] => {
  const asked = (param ?? "").split(",").map((v) => v.trim()).filter((v) => v && v !== "default");
  const wantsDefault = !!param?.split(",").includes("default");
  const byHero = new Map(Object.entries(gallery && !wantsDefault ? LATEST : LOCKED));
  const extra: string[] = [];
  for (const id of asked) {
    const hero = VARIANTS.get(id)?.hero;
    if (!hero) continue;
    // a second id for the same hero (a copy check) is installed after the first
    if (asked.filter((x) => VARIANTS.get(x)?.hero === hero).indexOf(id) > 0) extra.push(id);
    else byHero.set(hero, id);
  }
  return [...byHero.values(), ...extra];
};

/** The variant the gallery shows for `hero` with this `?variant=` value ("" = the hero's default). */
export const galleryVariantOf = (hero: string, param: string | null | undefined): string =>
  variantsToInstall(param, true).filter((id) => VARIANTS.get(id)?.hero === hero).at(-1) ?? "";
