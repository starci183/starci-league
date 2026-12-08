# Sylvaren, the Greenwood Archer

**Thầy duyệt 02/12/2026** (USP và bộ chiêu như dưới đây).

Xạ thủ rừng xanh: chàng tiên rừng (wood-elf) nam, du hiệp của rừng xanh, cung dài bằng gỗ sống, áo choàng lục. Tướng mới (thiết kế
của thầy, 30/11/2026), không thay ai. Tên làm việc cũ: "Sylvaren, the Slow Arrow".

**Lối chơi: bắn chậm, bắn vào ô chứ không bắn vào người.** Đòn đánh thường, Q và R của Sylvaren **không gây sát thương ngay**: mỗi
mũi tên cắm một **Dấu Tên** xuống **ô** của mục tiêu (một đường bên địch, không phải lên tướng). Đầu **Standby Phase lượt sau của
phe Sylvaren**, Dấu Tên trên mỗi ô nổ thành **tối đa ba đợt riêng theo thứ tự nội tại/đánh thường → Q → R** (thầy, 02/12/2026).
Mỗi nguồn có một chồng riêng: chỉ dấu cùng nguồn cộng sát thương, rồi cả chồng gây **một lần sát thương**. Mỗi đợt tính Giáp,
Khiên và kích hoạt phản ứng khi trúng/khi gây sát thương riêng; Khiên còn bao nhiêu chặn bấy nhiêu, phần dư giữ cho đợt sau.
Trước mỗi đợt, dò lại tướng đang đứng trong ô. Không có ô trống: đường nào cũng có một tướng mỗi bên; nếu tướng ấy đã gục thì
đợt đó tan, kể cả khi vừa bị đợt trước hạ. Chồng không có dấu không tạo đợt. Mọi dấu đã nổ hoặc tan đều biến mất.
Dấu Tên công khai, hai phe đều thấy. Đối thủ có thể đổi chỗ hoặc bị kéo khỏi ô để né mọi nguồn dấu, kể cả R.
R bắn một loạt tên vào ô đối diện và hai ô kề; R và E đều **không Xích Chân, không khóa đường**. Dấu Tên đã cắm thì vẫn nổ **kể cả khi Sylvaren đã bị hạ**.
E Bước Lá là chiêu giữ mạng: bị nhắm thì **lướt đổi đường với đồng minh được chọn**; đồng minh vào đường cũ nhận đòn còn {e1}.
Đồng thời cắm 1,0 Dấu Tên nội tại lên ô của kẻ vừa đánh hoặc tung chiêu, vẽ thành bẫy thòng lọng của thợ săn; bẫy không trói mục tiêu. Né cũng là đặt bẫy.

Vai: **Xạ thủ** (đánh thường 150% Công, đánh được mọi địch) · Máu 330 · Công 82 · Phép 0 · Giáp 28 · Kháng 30 · sát thương vật lý.
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung. Luật chung: Q và E ngang sức (thầy, 02/12/2026; trước đó Q luôn yếu hơn E); không có trần tích lũy.

**Ô** = một đường của phe địch (đường 0 đến 4). "Kẻ đứng ở ô" = tướng địch còn sống ở đường đó (lính triệu hồi không đứng ở đường nào).
Số trên dấu tính **lúc cắm** (Công lúc đó, chí mạng của đòn đánh, mọi hệ số giảm/tăng của Chuỗi); Giáp, Khiên và hiệu ứng của kẻ
trúng tính **lúc nổ**.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Tên Mầm | | | | Bắn chậm nhưng mạnh hơn: mọi Dấu Tên tướng này đặt (đòn đánh, Q, E, R) mang {p1} sát thương. Mỗi phát đòn đánh vào tướng địch không gây sát thương ngay: thêm 1,0 Dấu Tên mang {p1} sát thương của phát đó vào chồng nội tại trên ô mục tiêu. Đầu Standby Phase lượt sau của phe bạn: mỗi ô nổ tối đa 3 đợt theo thứ tự nội tại → Q → R; từng chồng cộng sát thương của riêng nó và gây một lần sát thương lên tướng còn sống đang đứng ở ô ấy lúc đợt đó nổ. Chồng rỗng bỏ qua; tướng đã gục thì đợt tan. Khiên và phản ứng xử lý riêng từng đợt, rồi dấu biến mất. Dấu vẫn nổ khi tướng này đã bị hạ. Đòn đánh vào lính triệu hồi gây sát thương ngay |
| Q | Tên Gai | thường | {q0} | 1 địch | Chọn 1 tướng địch; thêm 1,0 Dấu Tên {q1 + q2 × Công} sát thương vật lý vào chồng Q trên ô nó đang đứng. Các dấu Q cùng ô cộng thành một đợt, nổ sau chồng nội tại và trước chồng R ở Standby Phase lượt sau của phe bạn |
| E | đã gửi | `e.mp4`, `c-e-*.mp4` | né: lá bung rộng khoảng hai thẻ trên ô cũ; bẫy chờ 1.0 s trong variant (ước từ `swap.ts`, chưa đo) |
| R | đã gửi | `r.mp4`, `c-r-*.mp4` | v4: mỗi làn một tia vẽ riêng (`rarc-d0/d1/d2`, `_work/arcs2`), toả từ tâm thẻ, không chồng, không đè thẻ đồng minh hay thẻ không phải mục tiêu (`arcs2/check.py`); ba mũi tên đi chung một tia. Tia thẳng và mảnh hơn quạt vòng cung của mockup |

## Tham số

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 330 / 82 / 0 / 28 / 30 | Chỉ số gốc |
| p1 | 130% | Nội tại: mọi Dấu Tên của chính Sylvaren mang 130% sát thương (thầy, 30/11: bắn chậm nhưng sát thương tăng 30%); chiêu bị copy hay cướp không có phần thưởng này |
| q0 | 25 | Mana của Q |
| q1 | 115 | Q: sát thương gốc của Dấu Tên |
| q2 | 0,8 | Q: hệ số Công |
| e0 | 25 | Mana của E |
| e1 | 60% | E: sát thương đồng minh nhận sau khi đổi đường (giảm 40%) |
| r0 | 60 | Mana của R |
| r1 | 120 | R: sát thương gốc của mỗi Dấu Tên |
| r2 | 0,7 | R: hệ số Công |

Dấu Tên của đòn đánh mang 130% sát thương đòn đánh (150% × Công × 130%).

Khi code, các số này vào `BALANCE.sylvaren` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Ở mốc chuẩn Giáp 32, Công 82 và đòn đáp trả 140 sát thương chuẩn: Q gây **178**; E đặt bẫy **121** và cứu **56** Máu toàn đội,
tổng **177**, lệch **0,6%**. Cả hai giá 25 mana; giá trị đổi vị trí phụ thuộc bàn đấu, không cộng điểm giả định.
Q, bẫy E và R đều trễ và né được bằng cách đổi chỗ trước Standby kế tiếp của phe Sylvaren; không cần thanh tẩy.

## Ví dụ (Công 82, chưa đồ, chưa tính Giáp)

- Đánh thường: 150% × 82 × 130% = **160** vào Dấu Tên trên ô mục tiêu.
- Q: (115 + 0,8 × 82) × 130% = **235** vào Dấu Tên.
- R: (120 + 0,7 × 82) × 130% = **231** trên mỗi ô; ba ô có tướng còn sống khi nổ: 693. Khi bắn chỉ cắm 1,0 dấu R mỗi ô, chưa gây sát thương hay khống chế.
- **Dồn một ô:** 2 lá Đánh thường + 2 Q + 1 R tạo ba chồng. Đầu Standby lượt sau nổ ba đợt: nội tại **320** → Q **470** → R **231**
  (tổng sát thương thô mỗi chồng được cộng trước khi làm tròn). Không gộp thành một đòn, cũng không nổ năm lần theo từng dấu.
- **Khiên 100, bỏ qua Giáp:** đợt nội tại 320 tiêu hết Khiên và gây 220 vào Máu; Q 470 rồi R 231 gây sát thương riêng. Nếu Khiên
  còn dư sau đợt đầu, phần dư tiếp tục chặn đợt kế tiếp.
- **Đổi chỗ trước Standby:** tướng mới vào ô nhận cả ba đợt nếu còn sống; tướng rời ô né được, kể cả dấu R, không cần thanh tẩy. Nếu tướng trong ô đã gục, cả ba
  đợt tan; nếu bị đợt nội tại hạ thì Q và R tan. Nếu phản ứng sau một đợt đổi chỗ, đợt tiếp theo trúng tướng mới trong ô.
- E: Pyrra tung R 250 sát thương nhắm Sylvaren → Sylvaren lướt sang đường của tank được chọn, tank trượt vào đường cũ và chỉ ăn 150; ô Pyrra đang đứng nhận thêm 1,0 Dấu Tên nội tại **160**, vẽ thành bẫy thòng lọng. Pyrra không bị trói hay khóa đường, có thể đổi chỗ né bẫy. Nếu ô đó đã có 1,0 dấu đánh thường, cả hai cộng thành một đợt nội tại **320**, rồi mới tới Q và R.

## Khi bị copy hoặc bị cướp

- **Dấu Tên thuộc người tung.** Mirri copy Q/R, Clasp cướp Q, Cinderclaw tái chế: dấu là của kẻ tung, tính theo luật mượn (Công/Phép
  thích ứng, sát thương thành loại của kẻ tung, Bắt Chước nhân 1,2), và nổ ở Standby Phase lượt sau của **phe kẻ tung**.
- **Nội tại chỉ là của Sylvaren:** đòn đánh của tướng khác vẫn gây sát thương ngay.
- **E mượn** lướt đổi đường với một đồng minh khác của kẻ tung; đồng minh vào đường cũ nhận đòn còn {e1}. Đồng thời cắm 1,0 dấu nguồn nội tại lên ô kẻ tấn công, dùng Công/Phép thích ứng và loại sát thương của người mượn; không nhận hệ số thưởng {p1} của Sylvaren.
- **R tái chế** giữ dấu và sát thương; mọi phiên bản R đều không gây Xích Chân hay khóa đường.

## Vì sao chọn Sylvaren (why pick me)

1. **Ép đối thủ phải di chuyển.** Mỗi Dấu Tên là một câu hỏi: đứng lại chịu, hay tốn lá đổi chỗ.
2. **R phủ ba ô.** Loạt tên cắm 1,0 dấu R mỗi ô, ép đối thủ chọn đổi vị trí hay chịu đợt tên ở Standby sau.
3. **Chết vẫn bắn.** Hạ Sylvaren không cứu được kẻ đang đứng trên ô có dấu.
4. **E giữ xạ thủ sống và đặt bẫy:** Sylvaren đổi đường với đồng minh, người vào đường cũ nhận đòn còn 60%; ô kẻ tấn công nhận 1,0 dấu vào chồng nội tại.

## Điểm yếu và cách khắc chế

- **Chậm một lượt:** đổi chỗ, kéo tướng né mọi nguồn dấu, kể cả bẫy E và R. Hồi máu và Khiên trước Standby giúp chịu dấu.
- **Không kết liễu ngay:** đòn đánh thường không gây sát thương tức thì, kẻ địch ít máu vẫn sống hết lượt.
- **Máu 330, Giáp 28:** mỏng; E cần một đồng minh khác còn sống, cả hai không bị khóa đường, và chỉ dùng được khi đòn nhắm đúng một mục tiêu.
- **Hiệu ứng "khi đòn đánh gây sát thương"** của đồ (hút máu, cộng dồn theo đòn đánh) không chạy lúc bắn, vì đòn đánh chưa gây sát thương.

## Code

Đã code (30/11/2026) trong `packages/shared/src/content/heroes/sylvaren.ts`, mọi số đọc từ `BALANCE.sylvaren`; test trong
`sylvaren.test.ts`. Dấu Tên là khái niệm engine mới, **Dấu trên ô** (`SlotMark` trong `GameState.slotMarks`, công khai qua view):
`placeSlotMark` cắm với `source: "passive" | "Q" | "R"`; `detonateSlotMarks` cộng dấu cùng nguồn trên mỗi ô rồi nổ từng đợt
nội tại → Q → R ở đầu Standby Phase của phe chủ dấu (trước event `standby`, ngoài Chuỗi vì dấu không chọn mục tiêu). Mỗi đợt dò
lại kẻ đứng trong ô, gọi `dealDamage` riêng và phát một event `slotMarkDetonated` với `markSource`, `lane`, `amount` (tổng thô),
`damageDealt` (Máu mất) và `target` (`null` khi tan), để client phát một hiệu ứng tên rơi mỗi đợt. Chủ dấu vẫn là nguồn gây sát
thương kể cả khi đã bị hạ; các chủ dấu, chiêu và loại sát thương khác nhau vẫn tách riêng để giữ luật copy/cướp. Chiêu cắm dấu qua
`ctx.markSlot(lane, amount, type, source)`
(nhận `amp` của bản copy, `damageScale` của câu trả lời, đổi loại sát thương khi mượn). Nội tại dùng `beforeHitDealt`: hủy phát đánh
và cắm dấu bằng sát thương thô của phát đó (bị Mù thì trượt như thường); engine giờ dừng một đòn bị chính nguồn hủy trước hook của
mục tiêu. E gọi `swapLanes` trước để đổi đường và phát hai event `unitMoved`, rồi dùng `ctx.answer({ redirect: true, redirectTo })`
(`LinkMod.redirectUid`) cho đồng minh vào đường cũ nhận đòn giảm. Nếu đổi đường thất bại thì không chuyển đòn và không đặt bẫy.
E đọc kẻ tấn công từ `ctx.answered.casterUid`, cắm dấu trên ô
của kẻ đó bằng `placeSlotMark` với `source: "passive"` và `skillId: SEEDLING_ARROW`, để cộng cùng dấu đánh thường thành một đợt.
R chỉ gọi `ctx.markSlot` với `source: "R"` trên ô đối diện và hai ô kề; không áp dụng status. Ô của kẻ đã né bằng câu trả lời né một phần không nhận dấu. E cũng không áp dụng Root hay khóa đường.

- Khoá theo tướng (05/12/2026): chiêu nhắm một tướng giữ tướng đó dù tướng đó đổi chỗ, nên Bước Lá chuyển đòn một cách tường minh: `ctx.answer({ redirect: true, redirectTo: ally.uid })` chỉ cho mắt xích nó đáp; đồng minh trượt vào đường cũ nhận đòn còn {e1}. Mắt xích khác bên dưới vẫn nhắm Sylvaren và trúng hắn ở đường mới. Test "Khoá theo tướng" trong `sylvaren.test.ts`.

## Art

Chưa có. Card: chàng tiên rừng nam, cung dài gỗ sống có lá non mọc trên thân cung, áo choàng lục, tên lông lá. Icon: nội tại = mũi tên
cắm xuống đất nảy mầm; Q = mũi tên gai; E = Sylvaren nhấc lá bài bay sang đường mới, đồng minh trượt vào đường cũ, đặt bẫy thòng lọng của thợ săn trên ô kẻ tấn công (hình ảnh bẫy, không có hiệu ứng trói);
R = loạt mũi tên cắm vào ô đối diện và hai ô kề, không dây leo. Màu: lục rừng, nâu gỗ, vàng nắng. Nhịp nổ dấu vẫn là các đợt tên nội tại → Q → R.

## VFX (đang làm, 05/12/2026)

Poster `art/vfx-posters/sylvaren.png` (v2), mockup và clip trong `art/sylvaren/vfx/`, code `cocos/assets/scripts/vfx/variants/sylvaren.ts`
(chưa là mặc định, chờ thầy chốt). Đạo cụ Blender: `art/props/sylvaren_arrow`, `art/props/sylvaren_snare`. Đánh thường: tên bay
rồi tắt, không hiệu ứng trúng (dấu là UI trên thẻ); P: mầm lá nở khi dấu thật sự gây sát thương; E: né (tan thành lá, lướt) rồi để
bẫy thòng lọng trên ô kẻ tấn công.

### Bàn giao VFX (v4, build site-w6, 05/12/2026)

| Ô | Trạng thái | Clip (`art/sylvaren/vfx/clips/`) | Còn thiếu |
|---|---|---|---|
| Đánh thường | xong, đã gửi | `basic.mp4`, `c-basic-*.mp4` | không hiệu ứng trúng (đúng luật); banner "Đánh thường" che quỹ đạo giữa trận |
| Q | xong, đã gửi | `q.mp4`, `follow-q.mp4`, `c-q-*.mp4` | cỡ nổ trúng chờ thầy chốt 06/12, mặc định đang vừa phải |
| E | đã gửi | `e.mp4`, `c-e-*.mp4` | né: lá bung rộng khoảng hai thẻ trên ô cũ; bẫy chờ 1.0 s trong variant (ước từ `swap.ts`, chưa đo) |
| R | đã gửi | `r.mp4`, `c-r-*.mp4` | v4: mỗi làn một tia vẽ riêng (`rarc-d0/d1/d2`, `_work/arcs2`), toả từ tâm thẻ, không chồng, không đè thẻ đồng minh hay thẻ không phải mục tiêu (`arcs2/check.py`); ba mũi tên đi chung một tia. Tia thẳng và mảnh hơn quạt vòng cung của mockup |
| P | xong, đã gửi | `p.mp4`, `p-q.mp4`, `p-r.mp4`, `c-p-*.mp4` | vòng lá hẹp hơn mockup (giữ trong thẻ) |

- Khoá dựng/ghi: chỉ `bash tmp/with-lock.sh sylvaren bash art/sylvaren/vfx/_work/all.sh` (dựng, kiểm lỗi trang bằng `_work/pagecheck.mjs`, rồi mới ghi); cổng 7520/9520; bản ghi dùng `_work/record.mjs` (hỗ trợ `play:<key>:<làn>:<giây>`).
- Sheet: `art/sylvaren/vfx/spec.tsv` → `_work/pack2.py` → `cocos/assets/resources/vfx/sylvaren/{basic,p,q,e,r}-1-spritesheet.*`.
- Khoá gallery thêm: `sylvaren_mark_q`, `sylvaren_mark_r` (dạng nổ dấu theo `meta.form`).
- File chung đã sửa: một dòng `import "./sylvaren";` trong `variants/all.ts`; một dòng `if (board.isValid) render();` trong `pause()` của `screens/match.ts` (lỗi trang chung khi gallery dựng lại màn hình); thư mục đạo cụ mới `art/props/sylvaren_snare`.
- Việc chung: UI dấu ô (`drawSlotMarks`, huy hiệu dưới HP) đã có trong match.ts và hiện trong clip; match-fx phát khoá E trước bước đổi chỗ nên bẫy phải tự chờ trong variant.
