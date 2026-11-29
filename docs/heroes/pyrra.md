# Pyrra, the Mad Gunner

Cô gái gấu mèo thợ súng, xạ thủ nhặt mạng mạnh dần theo Điên. Thay Jinx của source cũ (`starci-league-2`, hero `jinx`).

**Lối chơi (đề xuất, chờ thầy chốt):** Pyrra mang hai khẩu súng, đổi ở **Standby** (thầy chốt). Cả hai súng ăn **Điên**, nhưng tiêu Điên
theo hai kiểu khác nhau, nên mỗi lượt người chơi đọc bàn rồi chọn:
- **Súng Ráp** (súng máy): Điên thành **Tốc Đánh**, tức thêm phát bắn. Dồn **một** mục tiêu yếu máu: mỗi phát trúng kẻ yếu máu lại cho
  thêm Điên, nên càng bắn càng nhanh.
- **Pháo Trống** (pháo tên lửa): Điên thành **sát thương nổ**, và mỗi phát nổ lan sang 2 địch khác. Khi cả đội địch đã bị thương
  (sau một R cả bàn của đồng đội), mỗi quả pháo tích Điên trên **3 người** cùng lúc.

Nhịp: Pháo Trống để **nuôi Điên** khi cả bàn yếu máu, Súng Ráp để **xả Điên** kết liễu từng người. E bắn cả hai súng một lúc; R đổi
kiểu theo khẩu đang cầm.

Vai: **Xạ thủ** (đánh thường 150% Công, đánh được mọi địch) · Máu 340 · Công 85 · Giáp 28 · Kháng 30 · Tốc Đánh 100% (chờ chốt).
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung. Luật chung: Q luôn yếu hơn E; không có trần tích lũy.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng (q0) |
|---|---|---|---|---|---|
| Passive | Frenzy · Gun Swap | | | | **Đổi súng:** ở **Standby** (đầu lượt mình, sau khi rút bài, trước lá hay đòn đầu tiên), Pyrra đổi súng miễn phí. Ra sân lần đầu cầm Súng Ráp. **Điên:** mỗi lần Pyrra gây sát thương (đòn hay chiêu, mỗi phát, mỗi vụ nổ) lên địch **dưới 50% Máu**: +1 Điên; hạ gục: **+3 Điên**. Không trần; Pyrra bị hạ mất **một nửa** Điên. **Súng Ráp:** +60% Tốc Đánh, thêm **+5% Tốc Đánh mỗi Điên**. **Pháo Trống:** đòn đánh nổ lan sang tối đa 2 địch khác 50% sát thương, đòn đánh **+2% sát thương mỗi Điên** |
| Q | Loose Cannon | thường | 15 | 1 địch | Bắn bằng khẩu đang cầm, {40 + 60% Công} vật lý. Súng Ráp: chia **3 viên** (mỗi viên 1/3, 3 lần tích Điên). Pháo Trống: **1 quả** nổ lan 2 địch khác 50% |
| E | Double Barrel | thường | 30 | 1 địch | Bắn **cả hai súng** một lúc, không cần đổi: 3 viên Súng Ráp, mỗi viên {15 + 25% Công}, rồi 1 quả Pháo Trống {30 + 40% Công} nổ lan 2 địch khác 50% |
| R | Grand Finale | thường | 60 | 1 địch bất kỳ | Tên lửa lớn: {100 + 80% Công} + **20% Máu đã mất** mục tiêu. Cầm Súng Ráp: phần Máu đã mất thành **40%** (kết liễu một người). Cầm Pháo Trống: nổ lan **mọi địch khác** 50% (dọn bàn) |

## Bậc chiêu (q0, q1, q2)

Q và E lên bậc sau mỗi 3 lần tự tung; R lên q1 sau lá đầu.

| Chiêu | q0 | q1 | q2 |
|---|---|---|---|
| Q Loose Cannon | {40 + 60% Công} | {50 + 65% Công} | {60 + 70% Công}; Súng Ráp 4 viên, Pháo Trống lan 3 địch |
| E Double Barrel | 3 × {15 + 25% Công} + {30 + 40% Công} lan 50% | 3 × {18 + 28% Công} + {38 + 45% Công} lan 55% | 3 × {21 + 30% Công} + {45 + 50% Công} lan 60% |
| R Grand Finale | {100 + 80% Công} + 20% / 40% Máu đã mất | {120 + 90% Công} + 25% / 50% Máu đã mất | (không có) |

Q yếu hơn E: Q 91 lên mục tiêu, E 172 lên mục tiêu (Công 85, chưa đồ) cộng 2 vụ nổ lan.

## Ví dụ (Công 85, chưa đồ, chưa tính Giáp)

Đòn đánh thường = 150% × 85 = 128.
- **Súng Ráp, 0 Điên:** 160% Tốc Đánh = 1 phát chắc + 60% có phát 2. **12 Điên:** 220% = 2 phát chắc + 20% có phát 3: một lá Đánh
  thường thành 256–384 sát thương lên một người.
- **Pháo Trống, 12 Điên:** đòn đánh 128 × 1,24 = 159, và 80 lên mỗi địch nổ lan. Cả 3 đều dưới 50% Máu: một lá Đánh thường = +3 Điên.
- **Nuôi rồi xả:** đồng đội tung R cả bàn → Pyrra cầm Pháo Trống, mỗi quả nổ cho 3 Điên → lượt sau đổi Súng Ráp ở Standby, mỗi lá
  Đánh thường bắn 2–3 phát, mỗi phát kết liễu lại thêm 3 Điên.

## Khi bị copy hoặc bị cướp

- **Súng là trạng thái trên Pyrra.** Kẻ khác (Mirri copy R, Clasp cướp Q/E, Cinderclaw dùng Vỏ) không cầm súng: Q bắn 1 phát thường,
  E vẫn bắn đủ cả hai (E không cần súng), R không có phần thưởng theo súng (20% Máu đã mất, không lan).
- **Điên là nội tại của Pyrra:** chiêu mượn không tích Điên cho ai.

## Vì sao chọn Pyrra (why pick me)

1. **Hai súng, hai lối đánh trong một tướng.** Mỗi Standby là một quyết định: nuôi Điên trên cả bàn hay xả Điên vào một người.
2. **Hạ một người, mạnh hẳn lên.** +3 Điên mỗi lần hạ gục, không trần: Pyrra cuối ván bắn 3–4 phát một lá Đánh thường.
3. **Hợp đồng đội đánh cả bàn.** Sau R của Lirien, Cinderclaw, Velothur, Pháo Trống biến cả đội địch yếu máu thành Điên.
4. **R theo súng:** kết liễu một người (Súng Ráp) hoặc dọn cả bàn (Pháo Trống), khác R kết liễu của Krillmaw.

## Điểm yếu và cách khắc chế

- **Cần địch dưới 50% Máu** mới tích Điên; hồi máu và Khiên (Seluna, Zephyra, Malus) đẩy địch lên khỏi vạch.
- **Chỉ đổi súng ở Standby:** chọn sai khẩu là chịu cả lượt (E bắn cả hai là lối thoát, nhưng tốn 30 mana).
- **Máu 340, Giáp 28:** sát thủ dồn sớm trước khi có Điên; bị hạ mất nửa Điên.

## Code

Chưa code. Engine cần thêm: bước **Standby** (hoặc cờ "lượt này phe đã đánh lá hay đòn chưa") để hành động đổi súng chỉ chạy đầu lượt;
Tốc Đánh đọc theo trạng thái (Súng Ráp + Điên); đòn đánh thường nổ lan (Pháo Trống). Súng và Điên là stack trên Pyrra.

## Art

Màu: cam, xanh ngọc, xám gấu mèo. Tai và đuôi gấu mèo, kính bảo hộ, pháo trống tự chế. Card: `art/pyrra/final/card.jpg`.
