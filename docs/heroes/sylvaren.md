# Sylvaren, the Greenwood Archer

Xạ thủ rừng xanh: chàng tiên rừng (wood-elf) nam, du hiệp của rừng xanh, cung dài bằng gỗ sống, áo choàng lục. Tướng mới (thiết kế
của thầy, 30/11/2026), không thay ai. Tên làm việc cũ: "Sylvaren, the Slow Arrow".

**Lối chơi: bắn chậm, bắn vào ô chứ không bắn vào người.** Đòn đánh thường, Q và R của Sylvaren **không gây sát thương ngay**: mỗi
mũi tên cắm một **Dấu Tên** xuống **ô** của mục tiêu (một đường bên địch, không phải lên tướng). Đầu **Standby Phase lượt sau của
phe Sylvaren**, mọi Dấu Tên trên một ô nổ vào kẻ đang đứng ở ô đó lúc ấy, rồi biến mất. Ô trống thì tên rơi xuống đất, không trúng ai.
Nhiều dấu trên một ô cộng dồn: nổ cùng lúc. Dấu Tên công khai, hai phe đều thấy. Vì vậy đối thủ có một lượt để **né**: đổi chỗ, kéo
tướng đi, hay chịu đòn. Còn Sylvaren thì đặt bẫy: bắn vào ô của tướng khó di chuyển, hoặc phủ R lên ba ô trước mặt để đường nào cũng
đau. Dấu Tên đã cắm thì vẫn nổ **kể cả khi Sylvaren đã bị hạ**. E Leafstep là chiêu giữ mạng: bị nhắm thì lách đi, đẩy đòn sang một
đồng minh khác, đòn còn {e1}.

Vai: **Xạ thủ** (đánh thường 150% Công, đánh được mọi địch) · Máu 330 · Công 82 · Phép 0 · Giáp 28 · Kháng 30 · sát thương vật lý.
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung. Luật chung: Q luôn yếu hơn E; không có trần tích lũy.

**Ô** = một đường của phe địch (đường 0 đến 4). "Kẻ đứng ở ô" = tướng địch còn sống ở đường đó (lính triệu hồi không đứng ở đường nào).
Số trên dấu tính **lúc cắm** (Công lúc đó, chí mạng của đòn đánh, mọi hệ số giảm/tăng của Chuỗi); Giáp, Khiên và hiệu ứng của kẻ
trúng tính **lúc nổ**.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Seedling Arrows | | | | Bắn chậm nhưng mạnh hơn: mọi Dấu Tên tướng này đặt (đòn đánh, Q, R) mang {p1} sát thương. Mỗi phát đòn đánh của tướng này trúng một tướng địch không gây sát thương ngay: đặt 1 Dấu Tên mang {p1} sát thương của phát đó lên ô của tướng địch ấy. Đầu Standby Phase lượt sau của phe bạn: mỗi Dấu Tên của phe bạn gây sát thương của nó cho tướng địch đang đứng ở ô đó (ô trống: không trúng ai), rồi mọi dấu biến mất. Dấu trên cùng một ô cộng dồn. Dấu vẫn nổ khi tướng này đã bị hạ. Đòn đánh vào lính triệu hồi gây sát thương ngay |
| Q | Thornshot | thường | {q0} | 1 địch | Chọn 1 tướng địch; đặt 1 Dấu Tên {q1 + q2 × Công} sát thương vật lý lên ô nó đang đứng (nổ ở Standby Phase lượt sau của phe bạn) |
| E | Leafstep | **Nhanh khi Sylvaren bị nhắm** (đòn đánh hay chiêu một mục tiêu của đối thủ) | {e0} | 1 đồng minh khác | Nhanh: khi một đòn đánh hoặc chiêu một mục tiêu của đối thủ chọn tướng này làm mục tiêu: chọn 1 tướng đồng minh khác còn sống; đòn đó đổi mục tiêu sang tướng ấy và chỉ gây {e1} sát thương |
| R | Verdant Volley | thường | {r0} | 3 ô trước mặt | Đặt 1 Dấu Tên {r1 + r2 × Công} sát thương vật lý lên ô đối diện tướng này và lên hai ô ở hai đường kề (kể cả ô trống; ở đường biên chỉ 2 ô). Nổ ở Standby Phase lượt sau của phe bạn |

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 330 / 82 / 0 / 28 / 30 | Chỉ số gốc |
| p1 | 130% | Nội tại: mọi Dấu Tên của chính Sylvaren mang 130% sát thương (thầy, 30/11: bắn chậm nhưng sát thương tăng 30%); Q/R bị copy hay cướp không có phần thưởng này |
| q0 | 15 | Mana của Q |
| q1 | 80 | Q: sát thương gốc của Dấu Tên |
| q2 | 0,8 | Q: hệ số Công |
| e0 | 30 | Mana của E |
| e1 | 60% | E: phần sát thương đòn bị đẩy sang đồng minh còn lại (giảm 40%) |
| r0 | 60 | Mana của R |
| r1 | 120 | R: sát thương gốc của mỗi Dấu Tên |
| r2 | 0,7 | R: hệ số Công |

Dấu Tên của đòn đánh mang 130% sát thương đòn đánh (150% × Công × 130%).

Khi code, các số này vào `BALANCE.sylvaren` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
So với Pyrra (Q 65 + 0,6 × Công, R 215 + 0,8 × Công một người): Q và R của Sylvaren to hơn hoặc rộng hơn vì sát thương đến trễ một
lượt và né được.

## Ví dụ (Công 82, chưa đồ, chưa tính Giáp)

- Đánh thường: 150% × 82 × 130% = **160** vào Dấu Tên trên ô mục tiêu.
- Q: (80 + 0,8 × 82) × 130% = **189** vào Dấu Tên.
- R: (120 + 0,7 × 82) × 130% = **231** trên mỗi ô; đủ ba ô có người: 693.
- **Dồn một ô:** Q + 2 lá Đánh thường vào cùng kẻ đối diện = 189 + 160 + 160 = **509** nổ cùng lúc đầu lượt sau, đủ hạ một xạ thủ
  340 Máu nếu nó không chạy.
- E: Pyrra tung R 250 sát thương nhắm Sylvaren → Sylvaren đẩy sang tank cạnh bên, tank chỉ ăn 150.

## Khi bị copy hoặc bị cướp

- **Dấu Tên thuộc người tung.** Mirri copy Q/R, Clasp cướp Q, Cinderclaw tái chế: dấu là của kẻ tung, tính theo luật mượn (Công/Phép
  thích ứng, sát thương thành loại của kẻ tung, Copycat nhân 1,2), và nổ ở Standby Phase lượt sau của **phe kẻ tung**.
- **Nội tại chỉ là của Sylvaren:** đòn đánh của tướng khác vẫn gây sát thương ngay.
- **E mượn** đẩy đòn đang nhắm kẻ tung sang một đồng minh khác của kẻ tung.

## Vì sao chọn Sylvaren (why pick me)

1. **Ép đối thủ phải di chuyển.** Mỗi Dấu Tên là một câu hỏi: đứng lại chịu, hay tốn lá đổi chỗ.
2. **R khóa ba đường.** Ô trống cũng bị cắm dấu: kẻ đổi chỗ vào ô đó vẫn trúng.
3. **Chết vẫn bắn.** Hạ Sylvaren không cứu được kẻ đang đứng trên ô có dấu.
4. **E giữ xạ thủ sống:** sát thủ nhắm Sylvaren thì đòn rơi vào tank, còn 60%.

## Điểm yếu và cách khắc chế

- **Chậm một lượt:** đổi chỗ (Ravessa, Rinka), kéo tướng, hồi máu và Khiên trước Standby của phe Sylvaren làm dấu mất giá.
- **Không kết liễu ngay:** đòn đánh thường không gây sát thương tức thì, kẻ địch ít máu vẫn sống hết lượt.
- **Máu 330, Giáp 28:** mỏng; E cần một đồng minh khác còn sống và chỉ dùng được khi đòn nhắm đúng một mục tiêu.
- **Hiệu ứng "khi đòn đánh gây sát thương"** của đồ (hút máu, cộng dồn theo đòn đánh) không chạy lúc bắn, vì đòn đánh chưa gây sát thương.

## Code

Đã code (30/11/2026) trong `packages/shared/src/content/heroes/sylvaren.ts`, mọi số đọc từ `BALANCE.sylvaren`; test trong
`sylvaren.test.ts`. Dấu Tên là khái niệm engine mới, **Dấu trên ô** (`SlotMark` trong `GameState.slotMarks`, công khai qua view):
`placeSlotMark` cắm, `detonateSlotMarks` nổ ở đầu Standby Phase của phe chủ dấu (trước event `standby`, ngoài Chuỗi vì dấu không chọn
mục tiêu), dò kẻ đứng ở ô theo từng dấu, gây từ chủ dấu kể cả khi chủ đã bị hạ. Chiêu cắm dấu qua `ctx.markSlot(lane, amount, type)`
(nhận `amp` của bản copy, `damageScale` của câu trả lời, đổi loại sát thương khi mượn). Nội tại dùng `beforeHitDealt`: hủy phát đánh
và cắm dấu bằng sát thương thô của phát đó (bị Mù thì trượt như thường); engine giờ dừng một đòn bị chính nguồn hủy trước hook của
mục tiêu. E dùng `ctx.answer({ redirect: true, redirectTo })` (`LinkMod.redirectUid`): mắt xích đổi mục tiêu sang đồng minh được
chọn thay cho người trả lời (Bulwark của Borvik vẫn nhận về mình). R bỏ qua ô của kẻ đã né bằng câu trả lời né một phần.

## Art

Chưa có. Card: chàng tiên rừng nam, cung dài gỗ sống có lá non mọc trên thân cung, áo choàng lục, tên lông lá. Icon: nội tại = mũi tên
cắm xuống đất nảy mầm; Q = mũi tên gai; E = bước lướt giữa lá bay; R = mưa tên lá xanh phủ ba ô. Màu: lục rừng, nâu gỗ, vàng nắng.
