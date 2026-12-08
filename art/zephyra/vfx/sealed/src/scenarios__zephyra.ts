// Zephyra scenarios (kit 02/12, VFX 04/12): real engine chains, five occupied lanes on both sides. Mockup board: Zephyra side A
// lane 2 (bottom middle); corner boards put her in lane 0 or lane 4. Imported by heroes/zephyra.ts and variants/zephyra.ts.
import { defineScenarios } from "../scenarios";

const A = ["rinka", "lirien", "zephyra", "krillmaw", "seluna"];
const B = ["pyrra", "aurelle", "valbrand", "noctua", "mirri"];
/** Zephyra in the left corner (lane 0) and in the right corner (lane 4). */
const AL = ["zephyra", "lirien", "rinka", "krillmaw", "seluna"];
const AR = ["rinka", "lirien", "seluna", "krillmaw", "zephyra"];

defineScenarios("zephyra", [
  {
    name: "Đánh thường · lông vũ (giữa)", slot: "basic", board: { A, B },
    chains: [[{ side: "A", hero: "zephyra", key: "basic", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "Đánh thường · góc trái", slot: "basic", board: { A: AL, B },
    chains: [[{ side: "A", hero: "zephyra", key: "basic", target: { side: "B", lane: 0 } }]],
  },
  {
    name: "Đánh thường · góc phải", slot: "basic", board: { A: AR, B },
    chains: [[{ side: "A", hero: "zephyra", key: "basic", target: { side: "B", lane: 4 } }]],
  },
  {
    name: "Đánh thường · chéo xa nhất", slot: "basic", board: { A: AL, B },
    chains: [[{ side: "A", hero: "zephyra", key: "basic", target: { side: "B", lane: 4 } }]],
  },
  {
    name: "P · Khiên vỡ chuyền sang đường kề", slot: "p", board: { A, B },
    setup: ({ unit }) => { unit("B", "valbrand").base.ad = 420; unit("A", "zephyra").base.maxHp = 1200; unit("A", "zephyra").hp = 1200; },
    chains: [
      [{ side: "A", hero: "zephyra", key: "Q", target: { side: "A", lane: 2 } }],
      [{ side: "B", hero: "valbrand", key: "basic", target: { side: "A", lane: 2 } }],
    ],
  },
  {
    name: "P · Khiên ở biên vỡ, chỉ một đường kề", slot: "p", board: { A, B },
    setup: ({ unit }) => { unit("A", "rinka").shield = 12; },
    chains: [[{ side: "B", hero: "pyrra", key: "basic", target: { side: "A", lane: 0 } }]],
  },
  {
    name: "Q · Khiên lớn cho Krillmaw", slot: "q", board: { A, B },
    chains: [[{ side: "A", hero: "zephyra", key: "Q", target: { side: "A", lane: 3 } }]],
  },
  {
    name: "Q · tự che", slot: "q", board: { A, B },
    chains: [[{ side: "A", hero: "zephyra", key: "Q", target: { side: "A", lane: 2 } }]],
  },
  {
    name: "Q · xa nhất (góc trái sang góc phải)", slot: "q", board: { A: AL, B },
    chains: [[{ side: "A", hero: "zephyra", key: "Q", target: { side: "A", lane: 4 } }]],
  },
  // Follow proofs (borvik.ts template; Leafstep is a redirect, never used here). Bước Bóng is a plain move: Ravessa answers and
  // swaps with the unit the link is locked on, so that unit stands in Ravessa's old lane when the link resolves.
  // Q locked on Krillmaw (A lane 3); our Ravessa (A lane 1) answers with Bước Bóng at Noctua (B lane 3) and swaps with Krillmaw,
  // so Krillmaw stands in lane 1 when the tornado forms: it must form on Krillmaw's new card.
  {
    name: "Q · mục tiêu đổi chỗ trước (Ravessa Bước Bóng đổi với Krillmaw)", slot: "q", board: { A: ["rinka", "ravessa", "zephyra", "krillmaw", "seluna"], B },
    chains: [[{ side: "A", hero: "zephyra", key: "Q", target: { side: "A", lane: 3 } }, { side: "A", hero: "ravessa", key: "E", target: { side: "B", lane: 3 } }]],
  },
  // a basic hits the unit opposite: locked on Aurelle (B lane 2, facing Zephyra); the enemy Ravessa (B lane 3) answers with Bước Bóng
  // at Zephyra (A lane 2) and swaps with Aurelle, so Aurelle stands in lane 3 when the feather lands: it must land on Aurelle there.
  {
    name: "Đánh thường · mục tiêu đổi chỗ trước (Ravessa địch Bước Bóng đổi với Aurelle)", slot: "basic", board: { A, B: ["pyrra", "valbrand", "aurelle", "ravessa", "mirri"] },
    chains: [[{ side: "A", hero: "zephyra", key: "basic", target: { side: "B", lane: 2 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 2 } }]],
  },
  // a dent: Noctua's plain basic (about 50) only dents the 120 Shield, so zephyra_shield_absorb plays (soft ripple), no break
  {
    name: "Q · Khiên đỡ một đòn, chưa vỡ (gợn khiên)", slot: "q", board: { A, B },
    chains: [
      [{ side: "A", hero: "zephyra", key: "Q", target: { side: "A", lane: 3 } }],
      [{ side: "B", hero: "noctua", key: "basic", target: { side: "A", lane: 3 } }],
    ],
  },
  {
    name: "Q · Khiên gió bị đánh vỡ (vỡ khiên + chuyền)", slot: "q", board: { A, B },
    setup: ({ unit }) => { unit("B", "noctua").base.ad = 420; unit("A", "krillmaw").base.maxHp = 1200; unit("A", "krillmaw").hp = 1200; },
    chains: [
      [{ side: "A", hero: "zephyra", key: "Q", target: { side: "A", lane: 3 } }],
      [{ side: "B", hero: "noctua", key: "basic", target: { side: "A", lane: 3 } }],
    ],
  },
  {
    name: "E · che Rinka (góc trái)", slot: "e", board: { A, B },
    chains: [[
      { side: "B", hero: "pyrra", key: "basic", target: { side: "A", lane: 0 } },
      { side: "A", hero: "zephyra", key: "E", target: { side: "A", lane: 0 } },
    ]],
  },
  {
    name: "E · che Krillmaw", slot: "e", board: { A, B },
    chains: [[
      { side: "B", hero: "noctua", key: "basic", target: { side: "A", lane: 3 } },
      { side: "A", hero: "zephyra", key: "E", target: { side: "A", lane: 3 } },
    ]],
  },
  {
    name: "E · che Seluna (góc phải)", slot: "e", board: { A, B },
    chains: [[
      { side: "B", hero: "mirri", key: "basic", target: { side: "A", lane: 4 } },
      { side: "A", hero: "zephyra", key: "E", target: { side: "A", lane: 4 } },
    ]],
  },
  {
    name: "E · đòn địch làm vỡ Khiên", slot: "e", board: { A, B },
    setup: ({ unit }) => { unit("B", "noctua").base.ad = 420; unit("A", "krillmaw").base.maxHp = 1200; unit("A", "krillmaw").hp = 1200; },
    chains: [[
      { side: "B", hero: "noctua", key: "basic", target: { side: "A", lane: 3 } },
      { side: "A", hero: "zephyra", key: "E", target: { side: "A", lane: 3 } },
    ]],
  },
  {
    name: "R · Bão Lốc che cả đội", slot: "r", board: { A, B },
    chains: [[{ side: "A", hero: "zephyra", key: "R" }]],
  },
  {
    name: "R · Zephyra ở góc trái (cánh vẫn ở giữa bàn)", slot: "r", board: { A: AL, B },
    chains: [[{ side: "A", hero: "zephyra", key: "R" }]],
  },
  {
    name: "R → Khiên vỡ · chuyền toàn bộ", slot: "r", board: { A, B },
    setup: ({ unit }) => {
      unit("B", "valbrand").base.ad = 400;
      unit("A", "zephyra").base.maxHp = 1200;
      unit("A", "zephyra").hp = 1200;
    },
    chains: [
      [{ side: "A", hero: "zephyra", key: "R" }],
      [{ side: "B", hero: "valbrand", key: "basic", target: { side: "A", lane: 2 } }],
    ],
  },
]);
