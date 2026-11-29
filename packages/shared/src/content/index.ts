import type { Plugin } from "../engine/host.ts";
import { basePlugin } from "./base.ts";
import { brannoch } from "./heroes/brannoch.ts";
import { tiffany } from "./heroes/tiffany.ts";
import { MARKS } from "./marks.ts";
import { spellsPlugin } from "./spells.ts";
import { itemsPlugin } from "./items.ts";
import { aurelle } from "./heroes/aurelle.ts";
import { borvik, frostmark } from "./heroes/borvik.ts";
import { cinderclaw, magmaShell } from "./heroes/cinderclaw.ts";
import { clasp } from "./heroes/clasp.ts";
import { lirien } from "./heroes/lirien.ts";
import { mirri } from "./heroes/mirri.ts";
import { isolated, isolatedPrey, kaszhra, stealth } from "./heroes/kaszhra.ts";
import { krillmaw, torrent } from "./heroes/krillmaw.ts";
import { bloomShield, guardianStrike, malus, orchardGuardian } from "./heroes/malus.ts";
import { mordrek } from "./heroes/mordrek.ts";
import { lit, noctua } from "./heroes/noctua.ts";
import { pyrra } from "./heroes/pyrra.ts";
import { dagger, ravessa } from "./heroes/ravessa.ts";
import { charm, rinka } from "./heroes/rinka.ts";
import { demonForm, sangrath } from "./heroes/sangrath.ts";
import { seluna } from "./heroes/seluna.ts";
import { dawnguard, solenne } from "./heroes/solenne.ts";
import { valbrand } from "./heroes/valbrand.ts";
import { velothur } from "./heroes/velothur.ts";
import { eyeOfTheStorm, zephyra } from "./heroes/zephyra.ts";

/** The heroes written so far, as one plugin; the rest of the 20 join here as they are coded. */
export const heroesPlugin: Plugin = {
  id: "heroes",
  heroes: [mirri, lirien, valbrand, cinderclaw, mordrek, pyrra, aurelle, velothur, krillmaw, rinka, kaszhra, seluna, solenne, zephyra, borvik, sangrath, noctua, malus, clasp, ravessa, brannoch, tiffany],
  /** Skills that belong to no hero's Q/E/R: Ravessa's Dagger cards. */
  skills: [dagger],
  statuses: [magmaShell, torrent, charm, isolated, stealth, dawnguard, eyeOfTheStorm, frostmark, demonForm, lit, bloomShield, orchardGuardian],
  marks: MARKS,
  /** Standby triggers that target an enemy and so go on the chain (`activateTrigger`). */
  triggers: [isolatedPrey, guardianStrike],
};

/** Every content plugin of the game, in load order (base statuses first). */
export const allPlugins: Plugin[] = [basePlugin, heroesPlugin, spellsPlugin, itemsPlugin];
