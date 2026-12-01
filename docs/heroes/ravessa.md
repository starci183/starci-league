# Ravessa, the Emerald Blade

Sát thủ song dao của lượt đối thủ. Thay cho tướng dao găm của source cũ (`starci-league-2`, hero `katarina`): tên, hình và chiêu là
của mình. Kit mới của thầy (2026-11-30) bỏ hẳn lá Dao: Ravessa không còn gom bài riêng mà **lấy bài khi ra sân, chơi Quick trong lượt
đối thủ, R chỉ ở mắt xích 3**.

**Lối chơi: lấy bài khi ra sân, chơi Quick trong lượt đối thủ, R chỉ ở mắt xích 3.** Vừa được gọi ra sân, Ravessa rút từ Bộ bài lên
tay 1 lá Q và 1 lá E của nàng (đôi khi cả 1 lá R), nên nàng vào trận là có bài ngay. Q và E đều là chiêu Nhanh, và **Nhanh thì thêm
hiệu ứng**: trong Main Phase của mình, Q chỉ đâm kẻ đối diện và E chỉ đổi chỗ với đồng minh; nhưng nối vào Chuỗi (trong lượt đối thủ
hay khi trả lời một mắt xích), Q đâm xong còn cho phe nàng rút bài, E đổi chỗ xong còn che nàng giảm sát thương nhận đến hết lượt. Vì
thế Ravessa thích giữ bài chờ đối thủ ra tay. R Emerald Lotus là đòn kết: chỉ nối được khi Chuỗi đã có ít nhất 2 mắt xích (nàng là
mắt xích 3 trở đi), chém kẻ đối diện và địch ở hai đường kề. Đối thủ tung một chiêu, Ravessa trả bằng Q, đối thủ bỏ qua: R vào.

Vai: **Sát thủ** (đánh thường 200% Công, kẻ đối diện) · Máu 320 · Công 76 · Phép 0 · Giáp 28 · Kháng 28 · sát thương vật lý. Lá
trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung. Số đếm theo đơn vị X,Y (phần nguyên chắc chắn, phần lẻ là xác suất thêm 1).
"Chơi Nhanh" = lá này trả lời một mắt xích trên Chuỗi, hoặc giải quyết trong lượt đối thủ; dùng trên Chuỗi trống trong lượt mình là
chơi thường.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Fallen Blades | | | | Khi tướng này được gọi ra sân (hồi sinh không tính): chuyển 1 lá Q và 1 lá E của tướng này từ Bộ bài lên tay, rồi với xác suất {p1}, chuyển thêm 1 lá R của tướng này từ Bộ bài lên tay. Lấy lá còn trong Bộ bài; không còn thì tạo lá mới (owner, 2026-12-02: Bộ bài không còn lá chiêu) |
| Q | Blade Toss | **Nhanh** | {q0} | kẻ đối diện | Nhanh. Chỉ dùng khi có tướng địch đối diện tướng này. Gây {q1 + q2 × Công} sát thương vật lý cho tướng đối diện tướng này. Nếu lá này được chơi Nhanh (trả lời một mắt xích hoặc trong lượt đối thủ): với xác suất {q3}, phe bạn rút thêm 1 lá |
| E | Shadow Step | **Nhanh** | {e0} | 1 đồng minh khác | Nhanh; chọn 1 tướng đồng minh khác còn sống. Đổi chỗ tướng này với nó. Nếu lá này được chơi Nhanh (trả lời một mắt xích hoặc trong lượt đối thủ): đến hết lượt này, tướng này nhận ít hơn {e1} sát thương |
| R | Emerald Lotus | **Nhanh** | {r0} | kẻ đối diện và 2 đường kề | Nhanh. Chỉ dùng làm mắt xích thứ 3 trở đi (Chuỗi đã có ít nhất {r3} mắt xích). Gây {r1 + r2 × Công} sát thương vật lý cho tướng địch đối diện tướng này và cho mỗi tướng địch ở hai đường kề đường đó |

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 320 / 76 / 0 / 28 / 28 | Chỉ số gốc |
| p1 | 30% | Nội tại: xác suất lấy thêm 1 lá R khi ra sân (X,Y) |
| q0 | 20 | Mana của Q |
| q1 | 35 | Q: sát thương gốc |
| q2 | 0,55 | Q: hệ số Công |
| q3 | 0,5 | Q chơi Nhanh: số lá phe bạn rút thêm (X,Y: 50% rút 1 lá) |
| e0 | 25 | Mana của E |
| e1 | 30% | E chơi Nhanh: sát thương nhận vào giảm đến hết lượt |
| r0 | 60 | Mana của R |
| r1 | 40 | R: sát thương gốc mỗi mục tiêu |
| r2 | 0,8 | R: hệ số Công |
| r3 | 2 | R: số mắt xích Chuỗi phải có sẵn khi nối R (2 = R là mắt xích 3 trở đi) |

Khi code, các số này vào `BALANCE.ravessa` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Nguồn số: mana và sát thương Q (q0 20, 35 + 55% Công) và R (r0 60, 40 + 80% Công) giữ từ kit Dao cũ; R đổi sang sát thương vật lý,
bỏ hệ số 150% lên kẻ đối diện. E không còn gây sát thương.

## Ví dụ (Công 76, chưa đồ, chưa tính Giáp/Kháng)

- Q: 35 + 0,55 × 76 = **77** lên kẻ đối diện; chơi Nhanh thì thêm 50% rút 1 lá.
- E chơi Nhanh: đòn 200 sát thương sau đó trong lượt chỉ còn 140.
- R: 40 + 0,8 × 76 = **101** vật lý mỗi mục tiêu; đủ kẻ đối diện và hai đường kề: 303.
- Đánh thường: 200% × 76 = 152.

**Chuỗi điển hình (lượt đối thủ):** Pyrra tung Q nhắm Ravessa (mắt xích 1). Ravessa nối Q Blade Toss (mắt xích 2, 20 mana): đâm kẻ
đối diện 77 và 50% rút 1 lá. Đối thủ bỏ qua, Ravessa nối R Emerald Lotus (mắt xích 3, 60 mana): kẻ đối diện và hai đường kề mỗi
người ăn 101. Chuỗi giải quyết ngược: R, rồi Q, rồi chiêu của Pyrra.

**Ra sân:** Ravessa được gọi ở vòng 5: tay có ngay 1 Q và 1 E (30% thêm 1 R), đủ để giữ chờ đối thủ ra tay.

## Khi bị copy hoặc bị cướp

- **Mirri copy Emerald Lotus** (kẻ đối diện Mirri là Ravessa): Copycat đọc giá của R lúc chơi, nên **Copycat cũng chỉ nối được khi
  Chuỗi đã có ít nhất {r3} mắt xích**; Mirri trả {r0} + 20. R mượn chém quanh đường của Mirri, sát thương thành sát thương của Mirri.
- **Clasp cướp lá Q/E:** Clasp tung theo luật mượn; phần "chơi Nhanh" vẫn có (rút bài cho phe Clasp, giảm sát thương cho Clasp).
- **Cinderclaw tái chế** Q, E, R như lá khác; R tái chế vẫn phải ở mắt xích 3 trở đi.
- **Nội tại chỉ chạy khi chính Ravessa được gọi ra sân**, và chỉ lấy lá Q/E/R của Ravessa (trong Bộ bài phe nàng nếu có, không thì tạo lá mới).

## Vì sao chọn Ravessa (why pick me)

1. **Vào trận là có bài.** Ra sân là có Q và E trên tay, đôi khi cả R.
2. **Đánh trong lượt đối thủ.** Q và E Nhanh thêm hiệu ứng: rút bài, giảm sát thương; đối thủ ra tay là nàng có lời.
3. **R dọn ba đường** khi Chuỗi dài: đối thủ càng đánh qua đánh lại, R càng dễ vào.

## Điểm yếu và cách khắc chế

- **Máu 320, Giáp 28:** rất mỏng; E chỉ giảm 30% khi chơi Nhanh.
- **R cần Chuỗi dài.** Đối thủ không nối thêm, không mở Chuỗi khi nàng còn R, là R nằm chết trên tay.
- **Q cần kẻ đối diện.** Đường trước mặt nàng trống thì Q không dùng được.
- **E cần đồng minh còn sống.** Đứng một mình trên sân thì không đổi chỗ được.

## Code

Đã code: `packages/shared/src/content/heroes/ravessa.ts`, số ở `BALANCE.ravessa`, test ở `ravessa.test.ts`.

- Nội tại nghe sự kiện engine `summoned` (phát trong `placeUnit` khi một tướng ra sân lần đầu từ đội hình; hồi sinh không phát), lấy
  lá đầu tiên trong Bộ bài khớp `skillId` và `heroId` của nàng (không lấy lá tạm), không có thì tạo lá mới (owner, 2026-12-02: Bộ bài
  không còn lá chiêu), rồi `rollCount(p1)` cho lá R.
- "Chơi Nhanh" = `isQuickPlay(ctx)`: `ctx.answered !== null` (lá trả lời một mắt xích) hoặc lượt đang là của đối thủ người tung.
- Q: `speed: "quick"`, mục tiêu `opposite`, giá `null` khi không có kẻ đối diện; chơi Nhanh thì `drawCards(phe người tung,
  rollCount(q3))`.
- E: `speed: "quick"`, mục tiêu `oneAlly` (phải là đồng minh khác), nối được vào mọi Chuỗi khi phe nàng có quyền phản ứng. Chơi Nhanh
  thì trạng thái `ravessa.shadowVeil` (Shadow Veil): `beforeHitTaken` nhân sát thương × (1 − e1), tự gỡ ở sự kiện `turnEnd` kế tiếp
  (của bất kỳ phe nào), tức hết lượt đang diễn ra.
- R: `speed: "quick"`, giá `null` khi `chain.length < r3`; mục tiêu kiểu mới `oppositeAndAdjacent` của engine: tướng địch (không tính
  vật triệu hồi) ở đường của người tung và hai đường kề, tính lại lúc giải quyết; không chọn tay nên Tàng Hình và Khiêu Khích không
  ảnh hưởng.

## Art

Màu: xanh ngọc và bạc. Theo hình mẫu của thầy (`art/ravessa/ref-owner.jpg`): tóc nâu xoăn dài, khuyên ngọc lục bảo, váy lụa xanh ngọc viền bạc, đai đùi cắm kunai, cầm một kunai lớn. Card chốt 2026-11-29: `art/ravessa/final/card.jpg` (dáng ngồi vắt chân giữ từ hình mẫu, kunai to, nền xanh ngọc sạch).
