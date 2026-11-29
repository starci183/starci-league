// VFX variants under review: each file in this folder installs its own effects for one hero over the hero's current ones
// (registerSkillVfx replaces a key). A variant is chosen with `?variant=<id>` in the page URL (App.ts) so several
// redesigns can be built once and compared side by side; the approved one is then copied into vfx/heroes/<hero>.ts.
export const VARIANTS = new Map<string, { hero: string; note: string; install: () => void }>();

/** Called by a variant file when it is imported. */
export const defineVariant = (id: string, hero: string, note: string, install: () => void): void => {
  VARIANTS.set(id, { hero, note, install });
};
