import type { Plugin } from "../engine/host.ts";
import { basePlugin } from "./base.ts";
import { aurelle } from "./heroes/aurelle.ts";
import { cinderclaw, magmaShell } from "./heroes/cinderclaw.ts";
import { lirien } from "./heroes/lirien.ts";
import { mirri } from "./heroes/mirri.ts";
import { mordrek } from "./heroes/mordrek.ts";
import { pyrra } from "./heroes/pyrra.ts";
import { valbrand } from "./heroes/valbrand.ts";

/** The heroes written so far, as one plugin; the rest of the 20 join here as they are coded. */
export const heroesPlugin: Plugin = {
  id: "heroes",
  heroes: [mirri, lirien, valbrand, cinderclaw, mordrek, pyrra, aurelle],
  statuses: [magmaShell],
};

/** Every content plugin of the game, in load order (base statuses first). */
export const allPlugins: Plugin[] = [basePlugin, heroesPlugin];
