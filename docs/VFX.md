# VFX: một concept cho cả 20 tướng

Mọi hiệu ứng trong `cocos/assets/scripts/vfx/heroes/<id>.ts` theo đúng tài liệu này: đánh thường, Nội tại (P), Q, E, R và các
khoá phụ của tướng. Mục tiêu: **nhìn hiệu ứng là biết engine vừa làm gì**, và 20 tướng trông như cùng một game.

Tài liệu này gộp và viết lại cho game mới ba file của game cũ (`starci-league-2/docs/VFX_RULES.md`, `VFX_EXAMPLES.md`,
`VFX_ACTION_MAPPING.md`). Chỗ nào khác game cũ thì tài liệu này thắng.

## Phong cách chốt (thầy duyệt 30/11/2026)

Thầy duyệt hướng **"pha lê điện ảnh"** của Lirien (`cocos/assets/scripts/vfx/heroes/lirien.ts`) làm chuẩn cho cả 20 tướng. Mỗi
tướng dịch hướng này sang **chất liệu của mình** (lửa, nước, lá, bóng tối, máy móc...), nhưng giữ đủ các luật sau:

1. **Viền mảnh:** nét viền và đường sáng khoảng 1 px (0,8 đến 1,2 px). Không vẽ viền dày.
2. **Không vòng tròn hình học.** Bỏ vòng tròn to dần và quầng tròn. Gợn chạm, vùng hiệu ứng, dấu mục tiêu phải là **hình của
   chất liệu**: tấm băng lục giác, lưỡi lửa, vũng nước bắn, lá xoáy, khói tan, bánh răng, chữ rune... Chỉ motif dùng chung của
   bên gọi (`quickRing`, `reflectBack`) được giữ vòng của nó.
3. **Vẽ có chi tiết:** mỗi khối chính có 2 đến 3 tông (tối, thân, sáng), một mặt sáng, một đường gờ mảnh, một điểm loé bên trong
   và viền sáng mảnh. Các mảnh khác nhau về cỡ, góc, nhịp, không có hai mảnh giống hệt.
4. **Lấp lánh sáng tạo thay cho vòng tròn:** tia sao 4 cánh loé lệch nhịp, vệt sáng chạy dọc mép khối, điểm sáng nhấp nháy ở đầu
   khối, bụi sáng nhấp nháy rồi trôi hoặc rơi. Mỗi tướng chọn loại lấp lánh hợp chất liệu (tàn lửa, giọt nước, phấn hoa...).
5. **Đủ bốn pha, đủ chậm để xem trọn:** dồn lực (khối hình thành dần) → căng (giữ, rung, ánh sáng chạy) → phóng / bay → chạm lớn
   → dư âm lắng chậm. Thời lượng ở tốc độ 1: đánh thường ~1,0 s, nội tại ~0,8 s, Q ~1,8 s, E ~2,0 s, R ~3,0 s. Trong trận game
   còn chạy chậm 0,6.
6. **Hợp đồng mục 5 giữ nguyên:** một nhịp `onBeat` mỗi cú theo `ctx.hops`, promise xong 0,3 s sau nhịp cuối, dư âm chạy nền.

Lấy `heroes/lirien.ts` làm mẫu: các hàm vẽ khối nhiều mặt, `hexBloom`, sương giá phân nhánh, tia sao, bụi nhấp nháy, `payoff`.
Hàm dùng được cho nhiều tướng thì chép vào file tướng mình (không sửa file chung).

## 0. Phạm vi của agent một tướng

- Chỉ sửa **một file**: `cocos/assets/scripts/vfx/heroes/<id>.ts`. File đó đã có sẵn (đang `export {}`) và đã được
  `vfx/all.ts` import.
- Không sửa file chung (`particles.ts`, `helpers.ts`, `kit.ts`, `motifs.ts`, `shape.ts`, `swap.ts`, `tone.ts`, `palettes.ts`,
  `registry.ts`, `types.ts`, `sim.ts`, `keys.ts`, `all.ts`, `screens/vfx-gallery.ts`). Thiếu công cụ thì viết hàm riêng trong
  file tướng; công cụ dùng được cho nhiều tướng thì ghi vào báo cáo để người điều phối gộp vào file chung.
- Không sửa `packages/`, `art/`, `docs/heroes/`. Luật chiêu đọc ở `docs/heroes/<id>.md`, hình chiêu ở `art/<id>/final/`
  (Cinderclaw: `art/crab/final/`).
- Xong thì `npm run typecheck` phải xanh.

## 1. Concept hình ảnh (chốt theo `art/STYLE.md`, "Concept chốt")

Nét của game là **anime sạch như Lirien** (`art/lirien/final/`): khối đơn giản, cel shading mềm, ánh sáng dịu hơi sương,
lõi sáng gần trắng, màu theo tướng. VFX phải cùng nét với icon chiêu của chính tướng đó.

1. **Khối cel, không tả thực.** Hình phẳng 2 đến 3 tông (tối, thân, sáng) với mép rõ, phủ một lớp quầng sáng mềm. Không khói
   tả thực dày đặc, không đá vụn, không mảnh tam giác vón cục, không vết nứt đen gấp khúc, không kết cấu bẩn, rỉ, sần.
2. **Lõi sáng gần trắng.** Mọi tia, quả cầu, vệt chém có lõi `core` của bảng màu (1 đến 2 px ở tia), thân màu `main`, quầng
   ngoài `deep` rất mờ. Một điểm sáng nhất mỗi khoảnh khắc, đúng chỗ đòn chạm.
3. **Bảng màu của tướng** (mục 2): một màu chính, một màu phụ, một màu nhấn nhỏ. Không lấy màu ngoài bảng, trừ các motif chung
   ở mục 6 (vàng chuỗi Quick, màu trạng thái) vốn cố ý giống nhau ở mọi tướng.
4. **Đơn giản, đọc được trên bàn nhỏ.** Mỗi chiêu một ý hình chính (một tia, một vệt chém, một quả cầu, một cột sáng) cộng
   chạm và dư âm. Nhìn ảnh chụp một khung ở cỡ lá bài vẫn biết chiêu gì. Thà ít mà rõ hơn nhiều mà rối.
5. **Có vòng đời.** Mọi thứ hình thành, bùng, rồi tan theo chất liệu của nó (pha lê kết tinh rồi vỡ thành bụi sáng, lửa bén
   rồi tàn thành tàn lửa, nước bắn rồi rơi). Không hình nào hiện ra đã đủ to rồi biến mất trong một khung.
6. **Bám icon.** Trước khi vẽ, mở 4 icon của tướng (`art/<id>/final/*.png`) và card: VFX lấy hình, chất liệu, hướng chuyển
   động từ icon (icon Q của Velothur là một dòng lửa tẽ nhánh thì Q là tia lửa tẽ nhánh). Ghi một dòng đầu file: mỗi ô lấy ý từ
   icon nào.

### 1.1 Vẽ dấu vết, không vẽ vũ khí

- Không vẽ hình vũ khí (kiếm, súng, cung, xẻng...): chân dung trên lá đã có. Vẽ **vệt** của nó: vệt chém cong có lõi trắng,
  vệt đạn sáng, vệt lao, sóng chạm.
- Vật thể **do chính phép tạo ra và là trọng tâm chiêu** thì được vẽ, bằng khối cel đơn giản: mảnh pha lê của Lirien, bầy
  bướm của Noctua, quả táo và cây của Malus, tên lửa của Pyrra, lá bài bị đốt của Mordrek, lá bài bị hút của Clasp.
- **Không bao giờ vẽ thứ tướng không có.** Clasp: kẹp nam châm và điện, không xích, không móc, không nắm đấm. Mordrek: xẻng
  và đèn hồn, không kiếm. Kaszhra: đúng 2 càng liềm. Pyrra: Súng Ráp và Pháo Trống, không vũ khí khác. Nghi ngờ thì đọc mục
  Art của `docs/heroes/<id>.md`.

## 2. Bảng màu (`vfx/palettes.ts`)

Mỗi tướng một `Palette { core, main, deep, accent, dust? }`, lấy từ mục Art của tài liệu tướng và từ hình đã duyệt. Hiệu ứng
đọc `ctx.palette`, không tự viết mã màu của tướng. Dạng riêng có bảng riêng: `paletteOf(hero, form)`.

| Tướng | core | main | deep | accent | Ghi chú |
|---|---|---|---|---|---|
| aurelle | fffbea | f5cf6a | 7a4e1a | fff1c2 | trắng, vàng |
| borvik | f0faff | 7fbff2 | 1e3c70 | d8eeff | xanh băng, trắng |
| clasp | eafffd | 4fd6cf | 0c4f56 | d2b48c | lõi xanh ngọc, đồng thiếc |
| cinderclaw | fff1c0 | f07a24 | 5a1a10 | ffc24a | dung nham cam, đồng |
| kaszhra | fbffe6 | 8cc63f | 1f3d14 | e4ec9a | xanh lá, kem |
| krillmaw | eafcff | 2fb4e8 | 0a3550 | ff8a6a | nước xanh ngọc, san hô |
| lirien | f4faff | a8c6f0 | 2a3f70 | dfe9ff | pha lê xanh, bạc (mẫu nét của game) |
| malus | fff8d8 | 7cc043 | 4a3620 | ffb7cf | lá xanh ánh vàng, hoa hồng; đỏ chỉ ở quả táo |
| mirri | f6ecff | a45cf0 | 2b1146 | e0c8ff | tím gương |
| mordrek | e8fff9 | 4eb5a7 | 0b2a28 | afe8d8 | xanh ma, rêu, đất |
| noctua | fff6e0 | f2b94a | 2b2638 | d8cfe8 | đèn vàng ấm, cánh bạc |
| pyrra | fff2d8 | ff8a2a | 1c2e30 | 3fd8c8 | dạng `cannon` cam, `rattler` xanh ngọc |
| ravessa | eefffa | 2fbf9a | 0a2d24 | d6dde0 | ngọc lục, bạc |
| rinka | fff3ec | e8402e | 5a0806 | ffd36a | đỏ son, vàng |
| sangrath | ffe2dc | c4161c | 2b0101 | ff6a5a | đỏ thẫm; dạng `demon` tối hơn |
| seluna | fffaf0 | c89ae0 | 2a1640 | ffe3a0 | tím nhạt, vàng sao |
| solenne | fff4ea | f08a6a | 5a221a | ffc9a0 | hồng cam bình minh |
| valbrand | f2f6ff | 3f6fe0 | 0a1847 | e8c46a | xanh lam, vàng |
| velothur | fff4c8 | ff8c1a | 141828 | ffcf55 | lửa cam trên nền navy |
| zephyra | f6fff0 | 7fcf9a | 16382a | f3e29a | xanh ngọc bích, lông trắng, vàng (hình đã duyệt là xanh lá, không phải xanh trời như tài liệu tướng ghi) |

## 3. Nhịp (timing)

Mỗi cú có bốn pha. Số là trần, không phải mục tiêu.

| Pha | Thời lượng | Nội dung |
|---|---|---|
| Tụ (anticipation) | ≤ 0,2 s (R ≤ 0,3 s) | hạt hút vào, quầng phồng tại tướng dùng (`kit.charge`) |
| Bay / vung (travel) | ≤ 0,35 s | đạn, tia, vệt chém đi tới mục tiêu; cận chiến thì vung ngay trên mục tiêu |
| Chạm (impact) | 0,1 đến 0,2 s | loé lõi trắng, vòng sóng, tia văng ngược hướng đòn (`kit.impact`), **gọi `onBeat(i)` đúng khung này** |
| Dư âm (linger) | ≤ 0,3 s giữ hàng | bụi, tàn, khói nhẹ chạy nền (`void`), không giữ promise quá 0,3 s sau nhịp cuối |

Ngân sách cả ô (từ lúc gọi tới lúc promise xong):

| Ô | Tối đa |
|---|---|
| Đánh thường | 0,6 s (cận chiến ~0,35 s) |
| Nội tại (P) | 0,6 s |
| Q | 1,0 s |
| E | 1,0 s (không tính vòng chuỗi Quick 0,25 s do bên gọi phát) |
| R | 1,6 s; chiêu nhiều nhịp (mưa, loạt đạn) tối đa 2,5 s |
| Khoá phụ (cây đánh, trao táo, đổi súng...) | 0,6 s |

Nhiều nhịp: chạm là đi tiếp, không dừng giữa các nhịp. R to nhất và sáng nhất bộ (`ctx.power` ≈ 1,6), nhưng vẫn trong khung bàn.

## 4. Lớp và kỹ thuật

### 4.1 Ba lớp của mọi hình

1. **Lớp thân** (hoà màu thường, `additive: false` hoặc `canvas(layer, false)`): khối cel `deep` và `main`, cho hình có trọng
   lượng và đọc được trên nền sáng.
2. **Lớp sáng** (hoà màu cộng, mặc định): quầng `main` mờ, lõi `core`. Đây là "soft glow".
3. **Lớp viền** (rim): nét mảnh `accent` hoặc `core` 1 đến 2 px dọc mép khối, phía hướng về nguồn sáng.

### 4.2 Công cụ

| File | Dùng cho |
|---|---|
| `kit.ts` | công cụ theo bảng màu: `softBeam`, `orb`, `impact`, `charge`, `bolt`, `groundWave`, `aura`, `shards`, `dust`, `canvas`, `seeded` |
| `helpers.ts` | hạt theo tông chung (`emit`, `burst`, `stream`, `over`, `wait`, `settle`), hình học bàn (`mainOf`, `targetsOf`, `aim`, `laneOf`, `oppositeOf`, `withNeighbours`), đường bay (`straight`, `bent`, `lob`, `fly`), khối dựng sẵn (`flash`, `ring`, `sparks`, `motes`, `drops`, `smoke`, `spikes`, `gather`, `vortex`, `rise`, `column`, `flames`, `fireBlast`, `seg`, `lightning`, `arc`, `star`, `strand`, `cardShape`, `slashArc`, `slashLine`), đòn cận chiến (`meleeSlash`, `meleeStab`, `meleeSmash`) |
| `motifs.ts` | motif chung: `quickRing`, `reflectBack`, `negated`, `statusMark` (mục 6) |
| `swap.ts` | đổi chỗ và kéo đường: `swapUnits`, `moveUnit` |
| `shape.ts` | vẽ Graphics: `taper`, `polyline`, `arcPt`, `col`, `polar` |
| `tone.ts` | `VFX_STD`: mật độ, độ sáng, trần cỡ chung của cả game |

### 4.3 Luật kỹ thuật

- Hạt luôn đi qua `helpers.emit/burst/stream` hoặc `kit` (đã áp tông chung). Không gọi `particles.ts` trực tiếp, không tự bớt
  hạt hay thu quầng: độ đậm cả game chỉnh ở một chỗ `VFX_STD`.
- Hình Graphics vẽ lại mỗi khung trong `over(...)` và **luôn gọi `done()`** khi xong. Hình gãy khúc dùng `seeded(seed)` để
  đứng yên giữa các khung, không `Math.random()` trong vòng vẽ.
- Nét mảnh: lõi 1 đến 2 px, quầng ≤ 8 px, mềm bằng nhiều lớp chồng mờ dần. Tia và cột trên bàn ≤ 40 px kể cả quầng
  (R được rộng hơn). Đánh thường mảnh hơn chiêu.
- Không tải ảnh, âm thanh hay file ngoài. Không đọc hay sửa trạng thái trận; hiệu ứng chỉ trình diễn.
- Hiệu ứng không bao giờ ném lỗi ra ngoài; `playSkill` đã bắt lỗi, nhưng một lỗi là một ô mất hình.

### 4.4 Cỡ trên bàn

Toạ độ Cocos, gốc giữa màn, y hướng lên. Lá tướng trên bàn 170 × 230 px, hai đường cạnh nhau cách 220 px, hàng địch ở trên
(y 170), hàng mình ở dưới (y −110). Hiệu ứng không che chân dung quá 0,3 s, không đè thanh máu, không tràn khỏi bàn. Cái gì
dày hơn nửa lá là quá dày. Trần cỡ hạt: quầng 230 px, vòng 340 px, mảnh 140 px, chấm 30 px (`VFX_STD.cap`).

## 5. Ánh xạ sang sự kiện engine

### 5.1 Hợp đồng `registerSkillVfx`

```ts
import { registerSkillVfx, skillKey, basicKey } from "../registry";

registerSkillVfx(basicKey("lirien"), async (ctx) => { /* đánh thường */ });
registerSkillVfx(skillKey("lirien", "q"), async (ctx) => { /* Q */ });
registerSkillVfx("lirien_reflect", async (ctx) => { /* khoá phụ */ }, "Phản chiêu (E)");
```

Khoá: `<hero>_p`, `<hero>_q`, `<hero>_e`, `<hero>_r`, `basic_<hero>`, và khoá phụ `<hero>_<tên>` (có nhãn tiếng Việt để hiện
trong màn xem thử). Ô chưa đăng ký chạy hiệu ứng mặc định (tia bảng màu + `impact`), nên game không bao giờ thiếu hình.

`VfxCtx` mỗi lần phát:

| Trường | Nghĩa |
|---|---|
| `layer` | lớp vẽ phủ màn |
| `from` | tâm lá của tướng dùng chiêu |
| `to` | các mục tiêu engine đã chọn, theo thứ tự engine; rỗng khi chiêu không chọn mục tiêu |
| `hops` | đường thật của **từng cú** theo thứ tự engine: `{ from, to, kind: "damage" \| "heal" \| "shield", crit? }`; `from` là tướng dùng chiêu, hoặc đơn vị liền trước khi nảy |
| `onBeat(i)` | báo cú thứ i vừa chạm; bên gọi hiện số và trừ máu ngay trong callback |
| `rows` | 5 điểm của hàng mình và hàng địch, theo đường 0..4 |
| `palette`, `power` | bảng màu tướng (theo dạng), cường độ (1, R ≈ 1,6) |
| `meta` | dạng đặc biệt: `form`, `spend`, `count`, `owner`, `allyHero`, `answer` |

### 5.2 Luật nhịp

1. **Một nhịp mỗi cú trúng.** Có `ctx.hops` thì cú i đi đúng `hops[i]` (từ `hops[i].from` tới `hops[i].to`) và gọi
   `ctx.onBeat?.(i)` đúng khung chạm. Không có `hops` thì mỗi điểm trong `ctx.to` là một nhịp, theo thứ tự.
2. **Không hẹn giờ đoán.** Cấm `wait(0.6)` rồi mới gọi `onBeat` "cho khớp"; nhịp gọi ngay sau khi hình chạm (`await bolt(...)`
   rồi `impact(...)` rồi `onBeat(i)`).
3. **Đúng số, đúng chỗ, đúng thứ tự.** Số tia, số mảnh, số nổ bằng số `hops` (hoặc số `to`). Không bịa mục tiêu, không chọn
   ngẫu nhiên khi engine đã chọn, không vẽ trúng tướng không có trong `hops`.
4. **Promise xong ngay sau nhịp cuối** (dư âm chạy nền, tối đa 0,3 s giữ hàng). Bên gọi dùng promise để xếp hàng mắt xích chuỗi.
5. `kind` đổi hình: `damage` dùng `impact`; `heal` dùng hạt bay lên và `aura` mềm (không loé, không tia văng); `shield` dùng một
   vòng khép lại quanh lá (`ring` co từ to về nhỏ) màu `accent`. Hồi máu và khiên không dùng hình của sát thương.

### 5.3 Phần bên gọi làm (hero file không làm)

Màn trận (và màn xem thử) giữ các việc chung này để 20 tướng giống nhau:

- **Vòng chuỗi Quick**: mắt xích nào là lời đáp trên chuỗi thì bên gọi phát `quickRing` trên tướng đáp **trước**, rồi mới
  phát hiệu ứng của chiêu với `meta.answer = true`.
- **Dấu trạng thái**: trạng thái mới (Choáng, Câm Lặng, Rã Giáp, Mù, Lit, Cô Lập, Tàng Hình, Mê Hoặc...) do bên gọi phát
  `statusMark` theo engine ngay sau nhịp đã gắn nó. Hero file không vẽ hình trạng thái. Icon trạng thái kéo dài nằm trên lá (UI).
- **Đổi chỗ, kéo đường**: bên gọi phát `swapUnits` / `moveUnit` theo sự kiện `unitMoved` của engine, đúng lúc engine đổi.
- **Mắt xích bị vô hiệu / né**: bên gọi phát `negated` trên tướng của mắt xích đó thay cho hiệu ứng của nó.
- **Số sát thương, thanh máu**: trong `onBeat`. Màu số theo loại sát thương.

Hero file chỉ vẽ cái riêng của chiêu: tụ, bay, chạm, và các khoá phụ của tướng.

## 6. Motif chung (`vfx/motifs.ts`)

| Tình huống | Motif | Ai gọi |
|---|---|---|
| Lời đáp Quick trên chuỗi | `quickRing`: vòng đôi vàng `CHAIN_GOLD` khép vào tướng đáp, 4 vạch, loé trắng, rồi một vòng màu tướng; 0,25 s. **Giống hệt ở mọi tướng** | bên gọi |
| Phản đòn (Lirien E, Pyrra E) | `reflectBack(layer, at, back, palette)`: đòn gốc chạm xong thì gập lại tại chỗ (chữ V sáng hướng về kẻ đánh), bay vòng cung về kẻ đánh bằng màu của tướng phản, chạm thì `impact` | khoá phụ `<hero>_reflect` |
| Chuyển đòn (Borvik E) | `reflectBack` với `back` là Borvik: đòn bẻ cong sang người đỡ | khoá phụ `borvik_redirect` |
| Vô hiệu, né (Clasp E, Ravessa E, Kaszhra R) | `negated`: vòng xám nứt rồi rơi trên tướng của mắt xích bị huỷ | bên gọi |
| Trạng thái | `statusMark(layer, at, id)`: `stun` sao vàng xoay, `silence` vòng gạch chéo tím xám, `shred` mảnh giáp hổ phách rơi, `blind` màn tối che mắt, `lit` đốm đèn ấm, `isolated` vòng lạnh đứt khúc quanh lá, `stealth` gợn sáng mờ dần, `charm` tim hồng bay lên, `grievous` dấu chéo đỏ, `frostmark` tinh thể băng | bên gọi |
| Đổi chỗ, kéo | `swapUnits`, `moveUnit` (bóng lá trượt, đáp đất sáng màu tướng) | bên gọi |

Không tự vẽ phiên bản riêng của các motif này. Chiêu của tướng có thể chồng thêm chất riêng **sau** motif (Lirien E: vòng chuỗi
rồi mới tới lá chắn pha lê).

## 7. VFX đúng y chiêu

- VFX diễn **đúng** điều `docs/heroes/<id>.md` và engine làm: đúng số mục tiêu, đúng đường, đúng số nhịp, đúng loại (sát thương,
  hồi máu, khiên). Chiêu đánh kẻ đối diện thì hình đi thẳng sang ô đối diện; chiêu "tối đa N địch" thì đúng số `hops`; chiêu cả
  bàn thì mỗi địch một nhịp.
- Không thêm mục tiêu, không thêm nhịp, không vẽ hiệu ứng phụ mà luật không có (không vẽ hồi máu cho chiêu không hồi).
- Hình có nguyên nhân: cái gì từ tướng dùng chiêu thì thấy nó rời tướng đó; không có gì tự hiện ở mục tiêu khi luật nói nó bay tới.
- Đổi luật chiêu thì đổi VFX cùng lúc.
- Chiêu mượn (copy của Mirri, lá cướp của Clasp, Vỏ của Cinderclaw): là chiêu của chủ cũ, nên bên gọi phát **khoá của chủ cũ**
  (`<owner>_<ô>`, bảng màu chủ cũ, `meta.owner`), xuất phát từ ô của tướng đang dùng. Hero file của Mirri, Clasp, Cinderclaw
  chỉ vẽ phần dẫn nhập của mình (khoá phụ ở mục 8).

## 8. Dạng đặc biệt

| Tướng | Dạng | Cách làm |
|---|---|---|
| Pyrra | Q có 2 dạng theo súng | `ctx.meta.form`: `"rattler"` = Rattle Burst, loạt viên đạn vạch sáng xanh ngọc, mỗi viên một nhịp; `"cannon"` = Drum Shell, một quả pháo cam nổ, nổ lan là các nhịp sau. `ctx.palette` đã đổi theo dạng. R cũng khác theo súng (kết liễu một người / nổ lan cả bàn). Khoá phụ `pyrra_swap` (Chọn súng, ở Standby), `pyrra_reflect` (bắn trả của E) |
| Aurelle | R theo mana chi | `ctx.meta.spend`: cột nắng to và sáng dần theo mana chi (từ `min` tới `max` của chiêu), số nhịp không đổi |
| Mordrek | đốt bài | `ctx.meta.count` = số lá đốt: các lá (`cardShape`) bay từ phía bộ bài đối thủ (mép trên màn) cháy thành hồn xanh rồi tan; khoá phụ `mordrek_burn` cho phần đốt bài đi kèm mọi cú trúng |
| Cinderclaw | Vỏ | khoá phụ `cinderclaw_shell` (Nhặt Vỏ): lá từ mộ được bọc vỏ dung nham rồi về tay. Tung Vỏ thì bên gọi phát khoá của chủ lá (mục 7), không có khống chế. E Magma Shell: vỏ dung nham bao quanh lá Cinderclaw |
| Clasp | cướp lá | khoá phụ `clasp_steal`: kẹp nam châm hút một lá (`cardShape`) từ tay đối thủ về; Q và E gọi lại hình này. E giật lá giữa chuỗi (bên gọi phát `negated` cho mắt xích bị huỷ) |
| Kaszhra | Tàng Hình | R: né (bên gọi phát `negated` cho mắt xích nhắm nàng), lá của nàng mờ thành lá rơi xanh; `stealth` và `isolated` do bên gọi phát qua `statusMark` |
| Malus | Cây Hộ Vệ | R trồng cây (token trên ô Malus, khối cel thân nâu tán xanh, nở hoa); khoá phụ `malus_guardian` (cây đánh kẻ đối diện đầu lượt), `malus_apple` (Trao Táo: quả táo đỏ bay vòng cung tới đồng minh, hồi máu) |
| Sangrath | Dạng Quỷ | `ctx.meta.form === "demon"`: bảng màu tối hơn; R là hoá quỷ trên chính ô Sangrath |
| Lirien | phản chiêu | khoá phụ `lirien_reflect` dùng `reflectBack` |
| Borvik | đỡ đòn | khoá phụ `borvik_redirect` dùng `reflectBack` về phía Borvik |

Khoá phụ khác (một trạng thái đánh theo lượt, một hành động của tướng) đặt tên `<hero>_<tên>` và đăng ký kèm nhãn.

## 9. Kiểm trước khi xong

1. `npm run typecheck` xanh.
2. Mở Cocos Creator, Preview, bấm **Xem thử VFX** ở menu (hoặc thêm `?vfx&hero=<id>` vào URL preview). Chọn tướng; bấm từng
   ô. Q, E, R và đánh thường chạy qua engine thật (`vfx/sim.ts`): dòng trạng thái báo số nhịp engine, số sát thương bật lên
   đúng lúc `onBeat`. Nút **Nhắm đường** đổi mục tiêu, nút dạng đổi `meta` (súng Pyrra, mana Aurelle, Quỷ Sangrath...).
3. Soi khung chậm bằng nút **Tốc độ ×0,25** (hay `window.__vfxScale = 0.25`); duyệt nhịp số ở tốc độ thật. Tự động:
   `window.__vfxPlay("lirien_q", 2)`.
4. Kiểm theo danh sách dưới. Chiêu Quick cần chuỗi mà engine không cho đánh ở thế cờ demo thì màn xem thử phát với mục tiêu ở
   đường đang nhắm; vẫn phải đúng hình.

## 10. Danh sách kiểm cho một tướng (chép vào báo cáo)

```
Tướng: <id>   Bảng màu: palettes.ts (core / main / deep / accent)   Icon đã xem: art/<id>/final/*.png

[ ] Đầu file: mỗi ô lấy ý từ icon nào (1 dòng mỗi ô)
[ ] Đánh thường (basic_<id>): cận chiến chạm ngay / tầm xa bay tới; khác hẳn Q; ≤ 0,6 s; 1 nhịp mỗi cú (hops)
[ ] P (<id>_p): hình của lúc nội tại kích hoạt, nhẹ, ≤ 0,6 s
[ ] Q (<id>_q): đúng mục tiêu và số nhịp theo docs/heroes/<id>.md; ≤ 1,0 s
[ ] E (<id>_e): nếu Quick thì không tự vẽ vòng chuỗi (bên gọi vẽ), đọc meta.answer; ≤ 1,0 s
[ ] R (<id>_r): to và sáng nhất bộ (ctx.power), vẫn trong bàn; ≤ 1,6 s (nhiều nhịp ≤ 2,5 s)
[ ] Dạng đặc biệt (mục 8) và khoá phụ có nhãn: ...
[ ] Mỗi cú gọi ctx.onBeat(i) đúng khung chạm; số nhịp = số hops; không hẹn giờ đoán
[ ] Hồi máu / khiên dùng hình hồi máu / khiên, không dùng impact
[ ] Không vẽ trạng thái, đổi chỗ, vòng chuỗi, vô hiệu (bên gọi làm); phản đòn dùng reflectBack
[ ] Ba lớp: thân cel (thường) + quầng (cộng) + viền mảnh; lõi gần trắng; chỉ màu trong bảng
[ ] Không vũ khí vẽ hình, không thứ tướng không có, không đá vụn / nứt đen / khói tả thực
[ ] Graphics gọi done(); hình gãy khúc dùng seeded; không gọi particles.ts trực tiếp
[ ] Không che chân dung quá 0,3 s, không tràn bàn, tia ≤ 40 px (R rộng hơn được)
[ ] Đã xem ở màn Xem thử VFX cả 5 ô + dạng + khoá phụ; npm run typecheck xanh
```
