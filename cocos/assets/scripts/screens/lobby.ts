// The lobby (owner 2026-12-09: "redesign visualize trang này lại cho đẹp như sảnh đấu, nghiên cứu các game").
// Layout after the home screens of MOBA and card-game clients (League client, Wild Rift, Marvel Snap, Master Duel,
// Clash Royale): one painted hall, a featured hero standing on the dais at the left, the mode picker on the right
// with ONE big gold "CHƠI" button, a thin top bar (logo, player) and a bottom bar with a rotating rules tip.
// Visual and notes: art/ui/lobby/.
import { Color, Node, tween, UIOpacity, Vec3 } from "cc";
import type { BotLevel } from "../shared/bot/index";
import { heroesPlugin } from "../shared/content/index";
import { C, alpha, box, clear, image, kit, onTap, rect, text } from "../ui/kit";

export type LobbyMode =
  | { kind: "online" }
  | { kind: "onlineBot" }
  | { kind: "bot"; level: BotLevel }
  | { kind: "hotseat" }
  | { kind: "watch" };

export type LobbyActions = {
  play: (mode: LobbyMode) => void;
  gallery: () => void;
};

const ROLE: Record<string, string> = { fighter: "Đấu sĩ", tank: "Đỡ đòn", assassin: "Sát thủ", marksman: "Xạ thủ", mage: "Pháp sư", support: "Hỗ trợ" };
const DAMAGE: Record<string, string> = { physical: "Sát thương vật lý", magic: "Sát thương phép", true: "Sát thương chuẩn" };

const TIPS = [
  "Lá Quick đáp lại ngay khi đối thủ dùng chiêu: các lá nối nhau thành chuỗi, lá vào sau giải quyết trước.",
  "Mỗi Draw Phase bạn chọn rút từ bộ bài hoặc rút lá chiêu của tướng.",
  "Tay tối đa 6 lá: thừa thì cuối lượt phải bỏ bớt.",
  "Đội hình 5 tướng: thứ tự bạn chọn là lượt mỗi tướng ra sân.",
  "Chạm vào tướng trên sân để nhắm lá đang chọn.",
];

type Tile = { id: string; title: string; detail: string };
const TILES: Tile[] = [
  { id: "online", title: "Đấu online", detail: "Ghép trận với người chơi khác" },
  { id: "bot", title: "Đấu với Bot", detail: "Luyện tập, chọn độ khó" },
  { id: "hotseat", title: "Hai người · chung máy", detail: "Chuyền máy cho bạn bè" },
  { id: "watch", title: "Xem Bot đấu Bot", detail: "Xem một trận mẫu để học luật" },
];
type BotChoice = BotLevel | "server";
const BOT_CHOICES: { id: BotChoice; label: string }[] = [
  { id: "easy", label: "Dễ" },
  { id: "normal", label: "Thường" },
  { id: "hard", label: "Khó" },
  { id: "server", label: "Máy chủ" },
];

const STORE = "starci.lobby";
type Saved = { tile: string; bot: BotChoice; hero: number };
const load = (): Saved => {
  const fallback: Saved = { tile: "bot", bot: "normal", hero: Math.floor(Math.random() * (heroesPlugin.heroes?.length ?? 1)) };
  try {
    const raw = globalThis.localStorage?.getItem(STORE);
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<Saved>), hero: fallback.hero } : fallback;
  } catch {
    return fallback;
  }
};
const save = (s: Saved): void => {
  try {
    globalThis.localStorage?.setItem(STORE, JSON.stringify(s));
  } catch {
    /* storage blocked: the lobby still works, it only forgets the choice */
  }
};

const INK = new Color(8, 11, 22, 255);

/** Builds the lobby on `root`; returns its cleanup (stops the hero rotation and the tip ticker). */
export const buildLobby = (root: Node, actions: LobbyActions): (() => void) => {
  clear(root);
  const state = load();
  const heroes = heroesPlugin.heroes ?? [];
  const timers: ReturnType<typeof setInterval>[] = [];

  // ── the hall ──────────────────────────────────────────────────────────────
  rect(root, 1920, 1080, 0, 0, C.bg, undefined, 0);
  image(root, "bg/lobby", 1920, 1080, 0, 0);
  // soft darkening where the panels sit (right side, top and bottom bars)
  for (let i = 0; i < 6; i++) rect(root, 760 - i * 70, 1080, 580 + i * 35, 0, alpha(INK, 34), undefined, 0);
  // painted sfumato bars (art/ui/lobby/kit): the top bar, and the same piece flipped for the bottom bar
  // owner 2026-12-09: "kiểu border 1 width nhé": one thin even gold line round both bars
  kit(root, "lobby/bar-slim", 1920, 66, 0, 507, 0.6);
  kit(root, "lobby/bar-slim", 1920, 66, 0, -507, 0.6);

  // ── top bar ───────────────────────────────────────────────────────────────
  image(root, "skin/ornament/gem-gold", 30, 30, -860, 508);
  text(root, "StarCi League", -690, 509, { size: 32, title: true, color: C.gold, width: 320, align: "left" });
  const profile = kit(root, "lobby/tag", 260, 52, 790, 508, 0.62);
  rect(profile, 38, 38, -92, 0, alpha(C.bg, 255), C.gold, 19, 2);
  image(profile, `art/heroes/${heroes[0]?.id ?? "aurelle"}/portrait`, 34, 34, -92, 0);
  text(profile, "Khách", 10, 8, { size: 19, title: true, color: C.text, width: 150, align: "left" });
  text(profile, "Tài khoản khách", 10, -11, { size: 14, color: C.muted, width: 150, align: "left" });
  const vfx = kit(root, "lobby/tag", 150, 44, 570, 508, 0.55);
  text(vfx, "Xem VFX", 0, 1, { size: 16, title: true, color: C.text, width: 160 });
  onTap(vfx, actions.gallery);

  // ── featured hero (left, on the dais) ─────────────────────────────────────
  const stage = box("stage", root, 900, 900, -290, 14);
  let heroIndex = ((state.hero % heroes.length) + heroes.length) % heroes.length;
  const showHero = (fade: boolean): void => {
    stage.removeAllChildren();
    const hero = heroes[heroIndex];
    if (!hero) return;
    const holder = box("hero", stage, 900, 900, 0, 0);
    const op = holder.addComponent(UIOpacity);
    // a teal glow, the card art, the name plate, then the painted sfumato frame over it (its window sits 38 px below
    // the frame's centre at this size: art/ui/lobby/kit/frames/hero-frame.png scaled 1.053)
    rect(holder, 660, 620, 0, 80, alpha(C.teal, 24), undefined, 60);
    const art = box("art", holder, 560, 540, 0, 80);
    image(art, `art/heroes/${hero.id}/card`, 560, 560, 0, -10);
    rect(art, 560, 170, 0, -185, alpha(INK, 150), undefined, 0);
    rect(art, 560, 90, 0, -225, alpha(INK, 140), undefined, 0);
    text(art, hero.name, 0, -175, { size: 64, title: true, color: C.gold, width: 520 });
    text(art, `${ROLE[hero.role] ?? hero.role} · ${DAMAGE[hero.damageType] ?? ""}`, 0, -228, { size: 24, color: C.text, width: 520 });
    kit(holder, "lobby/hero-frame", 679, 700, 0, 80 + 27);
    // ‹ › and the counter
    const arrow = (label: string, x: number, step: number): void => {
      const b = kit(holder, "lobby/arrow", 78, 78, x, 80);
      text(b, label, 0, 3, { size: 40, title: true, color: C.gold, width: 60 });
      onTap(b, () => {
        heroIndex = (heroIndex + step + heroes.length) % heroes.length;
        restartRotation();
        showHero(true);
      });
    };
    arrow("‹", -356, -1);
    arrow("›", 356, 1);
    const count = kit(holder, "lobby/tag", 160, 44, 0, -258, 0.55);
    text(count, `${heroIndex + 1} / ${heroes.length}`, 0, 1, { size: 21, title: true, color: C.gold, width: 140 });
    if (fade) {
      op.opacity = 0;
      holder.setScale(new Vec3(0.97, 0.97, 1));
      tween(op).to(0.35, { opacity: 255 }).start();
      tween(holder).to(0.35, { scale: new Vec3(1, 1, 1) }, { easing: "quadOut" }).start();
    }
  };
  let rotation: ReturnType<typeof setInterval> | null = null;
  const restartRotation = (): void => {
    if (rotation) clearInterval(rotation);
    rotation = setInterval(() => {
      if (!stage.isValid) return;
      heroIndex = (heroIndex + 1) % heroes.length;
      showHero(true);
    }, 7000);
  };
  showHero(false);
  restartRotation();

  // ── mode picker (right) ───────────────────────────────────────────────────
  const PX = 560;
  // the painted frame has its crest above the plate: the holder is 62 px taller at the top than the plate
  kit(root, "lobby/panel", 668, 872, PX, -4 + 31, 1);
  const panel = box("panel", root, 640, 800, PX, -4);
  text(panel, "Chọn chế độ", 0, 318, { size: 40, title: true, color: C.gold, width: 560 });
  image(panel, "skin/ornament/divider", 480, 26, 0, 282);

  const modeHost = box("modes", panel, 600, 560, 0, 8);
  const playHost = box("play", panel, 600, 170, 0, -300);
  const renderModes = (): void => {
    modeHost.removeAllChildren();
    let y = 250;
    TILES.forEach((t) => {
      const on = state.tile === t.id;
      const h = on && t.id === "bot" ? 160 : 96;
      const tile = kit(modeHost, on ? "lobby/tile-on" : "lobby/tile", 560, h, 0, y - h / 2, 0.72);
      text(tile, t.title, 0, h / 2 - 32, { size: 28, title: true, color: on ? C.gold : C.text, width: 480, align: "left" });
      text(tile, t.detail, 0, h / 2 - 64, { size: 19, color: on ? C.text : C.muted, width: 480, align: "left" });
      onTap(tile, () => {
        state.tile = t.id;
        save({ ...state, hero: heroIndex });
        renderModes();
      });
      if (on && t.id === "bot") {
        BOT_CHOICES.forEach((b, i) => {
          const picked = state.bot === b.id;
          const chip = kit(tile, picked ? "lobby/chip-on" : "lobby/chip", 124, 48, -189 + i * 126, -h / 2 + 40, 0.62);
          text(chip, b.label, 0, 1, { size: 19, title: true, color: picked ? INK : C.text, width: 112 });
          onTap(chip, () => {
            state.bot = b.id;
            save({ ...state, hero: heroIndex });
            renderModes();
          });
        });
      }
      y -= h + 12;
    });
    renderPlay();
  };
  const chosen = (): LobbyMode => {
    if (state.tile === "online") return { kind: "online" };
    if (state.tile === "hotseat") return { kind: "hotseat" };
    if (state.tile === "watch") return { kind: "watch" };
    return state.bot === "server" ? { kind: "onlineBot" } : { kind: "bot", level: state.bot };
  };
  const summary = (): string => {
    const tile = TILES.find((t) => t.id === state.tile);
    if (state.tile !== "bot") return tile?.title ?? "";
    return `Đấu với Bot · ${BOT_CHOICES.find((b) => b.id === state.bot)?.label ?? ""}`;
  };
  const renderPlay = (): void => {
    playHost.removeAllChildren();
    const play = kit(playHost, "lobby/play", 540, 118, 0, 14, 0.8);
    text(play, "CHƠI", 0, 2, { size: 50, title: true, color: new Color(30, 20, 4, 255), width: 400 });
    onTap(play, () => actions.play(chosen()));
    text(playHost, summary(), 0, -64, { size: 20, color: C.muted, width: 540 });
  };
  renderModes();

  // ── bottom bar: rotating tip ──────────────────────────────────────────────
  const tipHost = box("tip", root, 1500, 60, -150, -507);
  let tip = Math.floor(Math.random() * TIPS.length);
  const showTip = (): void => {
    tipHost.removeAllChildren();
    const chip = kit(tipHost, "lobby/chip", 86, 38, -700, 0, 0.5);
    text(chip, "Mẹo", 0, 1, { size: 18, title: true, color: C.teal, width: 70 });
    text(tipHost, TIPS[tip] ?? "", 24, 0, { size: 21, color: C.text, width: 1340, align: "left" });
  };
  showTip();
  timers.push(
    setInterval(() => {
      if (!tipHost.isValid) return;
      tip = (tip + 1) % TIPS.length;
      showTip();
    }, 9000),
  );
  text(root, "Bản thử nghiệm", 800, -507, { size: 18, color: C.muted, width: 200, align: "right" });

  return () => {
    if (rotation) clearInterval(rotation);
    timers.forEach(clearInterval);
  };
};
