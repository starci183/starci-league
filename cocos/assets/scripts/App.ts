// Entry of the Cocos client: this component sits on the Canvas of the Main scene. It loads the fonts, shows the menu
// and switches between the menu, a match and the VFX gallery. Every screen is built in code (see ui/kit.ts).
import { _decorator, Component, Node, ResolutionPolicy, view } from "cc";
import { contentHost, startLocalMatch, type MatchMode } from "./net/local-match";
import { buildDraft, type Drafters } from "./screens/draft";
import { buildMatch } from "./screens/match";
import { buildVfxGallery } from "./screens/vfx-gallery";
import { C, alpha, box, button, clear, image, loadFonts, rect, skin, text } from "./ui/kit";
// every hero's VFX registers itself on import; variants under review register their installers
import "./vfx/all";
import "./vfx/variants/all";
import { VARIANTS } from "./vfx/variants/index";

const { ccclass } = _decorator;

@ccclass("App")
export class App extends Component {
  private root: Node | null = null;
  /** Cleanup of the VFX gallery while it is open. */
  private leaveGallery: (() => void) | null = null;

  start(): void {
    view.setDesignResolutionSize(1920, 1080, ResolutionPolicy.SHOW_ALL);
    this.root = box("root", this.node, 1920, 1080);
    // `?vfx` (optionally `&hero=<id>`) in the preview URL opens the VFX gallery directly; `?watch` (optionally
    // `&level=easy|normal|hard`) starts a bot-against-bot match at once, for recording.
    const query = typeof location === "undefined" ? null : new URLSearchParams(location.search);
    // `?variant=<id>` installs a VFX variant under review over its hero's current effects.
    const variant = query?.get("variant");
    if (variant) VARIANTS.get(variant)?.install();
    void loadFonts().then(() => {
      if (query?.has("vfx")) this.showGallery(query.get("hero") ?? undefined);
      else if (query?.has("watch")) this.play({ kind: "watch", level: (query.get("level") as "easy" | "normal" | "hard" | null) ?? "hard" });
      else this.showMenu();
    });
  }

  /** The main menu: play the bot at three levels, or two players on one machine. */
  private showMenu = (): void => {
    const root = this.root as Node;
    this.leaveGallery?.();
    this.leaveGallery = null;
    clear(root);
    rect(root, 1920, 1080, 0, 0, C.bg);
    image(root, "bg/menu", 1920, 1080, 0, 0);
    rect(root, 1920, 1080, 0, 0, alpha(C.bg, 120));
    skin(root, "panel", 620, 620, 0, 30, 0.5);
    text(root, "StarCi League", 0, 300, { size: 96, title: true, color: C.gold });
    image(root, "skin/ornament/title-flourish", 720, 96, 0, 240);
    text(root, "5 đường · 20 tướng · chuỗi Quick", 0, 185, { size: 28, color: C.text });
    const modes: { label: string; mode: MatchMode; kind: "primary" | "gold" | "ghost" }[] = [
      { label: "Đấu Bot · Dễ", mode: { kind: "bot", level: "easy" }, kind: "primary" },
      { label: "Đấu Bot · Thường", mode: { kind: "bot", level: "normal" }, kind: "primary" },
      { label: "Đấu Bot · Khó", mode: { kind: "bot", level: "hard" }, kind: "gold" },
      { label: "Hai người · chung máy", mode: { kind: "hotseat" }, kind: "ghost" },
      { label: "Xem Bot đấu Bot", mode: { kind: "watch", level: "hard" }, kind: "ghost" },
    ];
    modes.forEach((m, i) => button(root, m.label, 460, 72, 0, 95 - i * 86, () => this.play(m.mode), m.kind));
    button(root, "Xem thử VFX", 260, 56, -780, -480, () => this.showGallery(), "ghost");
  };

  /** The developer gallery of every hero's VFX. */
  private showGallery = (hero?: string): void => {
    const root = this.root as Node;
    clear(root);
    this.leaveGallery = buildVfxGallery(root, this.showMenu, hero);
  };

  /** Ban and pick first, then the match with the rosters it produced. */
  private play = (mode: MatchMode): void => {
    const root = this.root as Node;
    clear(root);
    const drafters: Drafters = mode.kind === "watch" ? { A: "bot", B: "bot" } : mode.kind === "bot" ? { A: "person", B: "bot" } : { A: "person", B: "person" };
    buildDraft(root, contentHost(), drafters, (result) => {
      clear(root);
      buildMatch(root, startLocalMatch(mode, result.rosters), this.showMenu, result.hidden);
    }, this.showMenu);
  };
}
