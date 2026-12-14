// Entry of the Cocos client: this component sits on the Canvas of the Main scene. It loads the fonts, shows the menu
// and switches between the menu, the deck pick, the draft, a match (local or online) and the VFX gallery. Every screen is
// built in code (see ui/kit.ts).
import { _decorator, Component, Node, ResolutionPolicy, view } from "cc";
import type { BotLevel } from "./shared/bot/index";
import { STARTER_DECKS } from "./shared/content/starter-decks";
import { otherSide, type DeckCard, type Side } from "./shared/engine/index";
import type { StartMessage } from "./shared/online";
import { lastDeckId, rememberDeck } from "./net/identity";
import { contentHost, randomStarterDeck, startLocalMatch, type MatchMode } from "./net/local-match";
import { BOARD_SCENARIOS, drills, startBoardScenario, type BoardScenario, type Drill } from "./net/board-scenario";
import { fetchDecks, joinOnline, type OnlineSession } from "./net/online-match";
import { buildDeckPick, type PickableDeck } from "./screens/deck-pick";
import { buildDraft, type Drafters } from "./screens/draft";
import { buildLobby, type LobbyMode } from "./screens/lobby";
import { buildMatch } from "./screens/match";
import { buildVfxGallery } from "./screens/vfx-gallery";
import { C, alpha, box, button, clear, image, kit, loadFonts, onTap, rect, skin, text } from "./ui/kit";
// every hero's VFX registers itself on import; variants under review register their installers
import "./vfx/all";
import "./vfx/variants/all";
import { VARIANTS } from "./vfx/variants/index";
import { variantsToInstall } from "./vfx/variants/latest";
import { SANGRATH_STUDY } from "./data/moon-names";

const { ccclass } = _decorator;

@ccclass("App")
export class App extends Component {
  private root: Node | null = null;
  /** Cleanup of the VFX gallery while it is open. */
  private leaveGallery: (() => void) | null = null;
  /** Cleanup of the lobby (its timers) while it is open. */
  private leaveLobby: (() => void) | null = null;

  start(): void {
    view.setDesignResolutionSize(1920, 1080, ResolutionPolicy.SHOW_ALL);
    this.root = box("root", this.node, 1920, 1080);
    // `?vfx` (optionally `&hero=<id>`) in the preview URL opens the VFX gallery directly; `?watch` (optionally
    // `&level=easy|normal|hard`) starts a bot-against-bot match at once, for recording.
    const query = typeof location === "undefined" ? null : new URLSearchParams(location.search);
    // `?variant=<id>` installs a VFX variant under review over its hero's current effects; several ids may be joined by commas
    // (a copy check: "krillmaw,lirien-vc"). The gallery (`?vfx`) installs the newest variant of EVERY hero (variants/latest.ts);
    // there `?variant=<id>` swaps only those heroes and `?variant=default` keeps every hero's default (owner 2026-12-05).
    // One broken variant must not stop the others (nor the app): it is skipped with a warning.
    const variant = query?.get("variant") || (SANGRATH_STUDY ? "sangrath-a" : undefined);
    variantsToInstall(variant, !!query?.has("vfx")).forEach((v) => {
      try {
        VARIANTS.get(v)?.install();
      } catch (err) {
        console.warn(`VFX variant ${v} failed to install:`, err);
      }
    });
    // Handle for the end-to-end test in the browser console: `__app.online(null)`, `__app.play({ kind: "bot", level: "easy" })`.
    (globalThis as Record<string, unknown>).__app = { online: (vsBot: BotLevel | null) => this.online(vsBot), play: (mode: MatchMode) => this.play(mode), menu: () => this.showMenu(), scenario: (name: BoardScenario) => this.scenario(name) };
    void loadFonts().then(() => {
      if (query?.has("vfx")) this.showGallery(query.get("hero") ?? undefined);
      // `?scenario=stress` (dev, net/board-scenario.ts): a match board arranged so every layer shows at once
      else if (BOARD_SCENARIOS.includes(query?.get("scenario") as BoardScenario)) this.scenario(query?.get("scenario") as BoardScenario);
      else if (query?.has("watch")) this.draftLocal({ kind: "watch", level: (query.get("level") as "easy" | "normal" | "hard" | null) ?? "hard" }, { A: randomStarterDeck(), B: randomStarterDeck() });
      else this.showMenu();
    });
  }

  /** The lobby (screens/lobby.ts): featured hero, mode picker and one big "CHƠI" button. */
  private showMenu = (): void => {
    const root = this.root as Node;
    this.leaveGallery?.();
    this.leaveGallery = null;
    this.leaveLobby?.();
    this.leaveLobby = buildLobby(root, {
      play: (mode: LobbyMode) => {
        this.leaveLobby?.();
        this.leaveLobby = null;
        if (mode.kind === "online") this.online(null);
        else if (mode.kind === "onlineBot") this.online("normal");
        else if (mode.kind === "bot") this.play({ kind: "bot", level: mode.level });
        else if (mode.kind === "hotseat") this.play({ kind: "hotseat" });
        else this.play({ kind: "watch", level: "hard" });
      },
      gallery: () => {
        this.leaveLobby?.();
        this.leaveLobby = null;
        this.showGallery();
      },
    });
  };

  /** The developer gallery of every hero's VFX. */
  private showGallery = (hero?: string): void => {
    const root = this.root as Node;
    clear(root);
    this.leaveGallery = buildVfxGallery(root, this.showMenu, hero);
  };

  /** A local game: each person picks a deck (a bot takes a random one), then the draft and the match. */
  private play = (mode: MatchMode): void => {
    const root = this.root as Node;
    const starters: PickableDeck[] = STARTER_DECKS;
    const pickFor = (title: string, then: (deck: DeckCard[]) => void): void =>
      buildDeckPick(root, contentHost(), starters, (deck) => (rememberDeck(deck.id), then(deck.cards)), this.showMenu, title, lastDeckId());
    if (mode.kind === "watch") return this.draftLocal(mode, { A: randomStarterDeck(), B: randomStarterDeck() });
    if (mode.kind === "bot") return pickFor("Chọn bộ bài", (deck) => this.draftLocal(mode, { A: deck, B: randomStarterDeck() }));
    pickFor("Người chơi A chọn bộ bài", (a) => pickFor("Người chơi B chọn bộ bài", (b) => this.draftLocal(mode, { A: a, B: b })));
  };

  /** Ban and pick, then the local match with the rosters it produced and the decks picked. */
  private draftLocal = (mode: MatchMode, decks: Record<Side, DeckCard[]>): void => {
    const root = this.root as Node;
    clear(root);
    const drafters: Drafters = mode.kind === "watch" ? { A: "bot", B: "bot" } : mode.kind === "bot" ? { A: "person", B: "bot" } : { A: "person", B: "person" };
    buildDraft(root, contentHost(), drafters, (result) => {
      clear(root);
      buildMatch(root, startLocalMatch(mode, result.rosters, decks), this.showMenu, result.hidden, () => this.play(mode));
    }, this.showMenu);
  };

  /** A dev board scenario (net/board-scenario.ts): a real local match against the bot, arranged so every layer shows. */
  private scenario = (name: BoardScenario): void => {
    const root = this.root as Node;
    clear(root);
    const practice = drills.includes(name as Drill) ? {name:name as Drill, open:this.scenario} : undefined;
    if(practice && typeof history!=="undefined") history.replaceState(null,"","?scenario="+name);
    buildMatch(root, startBoardScenario(name), this.showMenu, undefined, () => this.scenario(name), undefined, practice);
  };

  /** A full-screen message with one button (loading, waiting, an error). */
  private notice = (title: string, detail: string, action: { label: string; go: () => void }): void => {
    const root = this.root as Node;
    clear(root);
    rect(root, 1920, 1080, 0, 0, C.bg);
    // loading / waiting / error: the lobby hall, the painted logo (art/ui/logo, owner 2026-12-09), one sfumato plate
    image(root, "bg/lobby", 1920, 1080, 0, 0);
    rect(root, 1920, 1080, 0, 0, alpha(C.bg, 120));
    image(root, "skin/logo", 620, 390, 0, 250);
    kit(root, "lobby/tile", 820, 300, 0, -110, 0.9);
    text(root, title, 0, -30, { size: 44, title: true, color: C.gold });
    text(root, detail, 0, -95, { size: 24, color: C.text, width: 700 });
    const go = kit(root, "lobby/tag", 260, 62, 0, -175, 0.75);
    text(go, action.label, 0, 1, { size: 24, title: true, color: C.text, width: 220 });
    onTap(go, action.go);
  };

  /**
   * Online play (owner, 2026-11-30: "chơi online nhé"): the guest's decks from the server, the deck pick, then a seat in a
   * match against another person (`vsBot` null: matchmaking) or against the server's bot.
   */
  private online = (vsBot: BotLevel | null): void => {
    const root = this.root as Node;
    let gone = false;
    this.notice(vsBot ? "Online · đấu Bot" : "Chơi online", "Đang tải bộ bài…", { label: "Hủy", go: () => ((gone = true), this.showMenu()) });
    fetchDecks().then(
      (res) => {
        if (gone) return;
        const pick = (deck: PickableDeck): void => {
          rememberDeck(deck.id);
          this.joinOnline(deck.id, vsBot);
        };
        buildDeckPick(root, contentHost(), res.decks, pick, this.showMenu, `Chọn bộ bài · ${res.name}`, lastDeckId());
      },
      (err: unknown) => {
        if (gone) return;
        console.warn("[online] decks failed", err);
        this.notice("Không kết nối được", "Máy chủ không trả lời. Thử lại sau, hoặc chơi với Bot trên máy này.", { label: "Menu", go: this.showMenu });
      },
    );
  };

  /** Waits for a seat ("Đang tìm đối thủ…", cancel leaves the queue), then the online draft and match. */
  private joinOnline = (deckId: string, vsBot: BotLevel | null): void => {
    let cancelled = false;
    let started = false;
    let session: OnlineSession | null = null;
    const cancel = (): void => {
      cancelled = true;
      session?.leave();
      this.showMenu();
    };
    this.notice(vsBot ? "Online · đấu Bot" : "Chơi online", vsBot ? "Đang vào trận với Bot…" : "Đang tìm đối thủ…", { label: "Hủy", go: cancel });
    joinOnline(deckId, vsBot).then(
      (s) => {
        if (cancelled) return s.leave();
        session = s;
        s.onEnd((message) => {
          if (!cancelled && !started) this.notice("Trận kết thúc", message, { label: "Menu", go: this.showMenu });
        });
        s.onSeat(() => s.onDraft(() => !cancelled && this.draftOnline(s, () => (started = true))));
      },
      (err: unknown) => {
        if (cancelled) return;
        console.warn("[online] join failed", err);
        this.notice("Không vào được trận", err instanceof Error ? err.message : String(err), { label: "Menu", go: this.showMenu });
      },
    );
  };

  /** The online draft (the server's view of it), then the match once both the draft screen and the server are done. */
  private draftOnline = (session: OnlineSession, onStarted: () => void): void => {
    const root = this.root as Node;
    const me = session.draft.me;
    const foe = otherSide(me);
    let start: StartMessage | null = null;
    let drafted = false;
    let foeName = "Đối thủ";
    session.onSeat((seat) => (foeName = seat.names[foe]));
    const begin = (): void => {
      if (!start || !drafted) return;
      onStarted();
      clear(root);
      buildMatch(root, session.match(start), this.showMenu, start.hidden);
    };
    clear(root);
    const drafters = { [me]: "person", [foe]: "remote" } as Drafters;
    const leave = (): void => {
      session.leave();
      this.showMenu();
    };
    buildDraft(root, contentHost(), drafters, () => ((drafted = true), begin()), leave, me, { remote: session.draft, names: { [me]: "Bạn", [foe]: foeName } });
    session.onStart((s) => ((start = s), begin()));
  };
}
