# Pyrra, the Mad Gunner

Cô gái gấu mèo thợ súng, xạ thủ nhặt mạng mạnh dần theo Điên. Thay Jinx của source cũ (`starci-league-2`, hero `jinx`).

**Lối chơi (đề xuất, chờ thầy chốt):** Pyrra mang hai khẩu súng, đổi ở **Standby** (thầy chốt). Cả hai súng ăn **Điên**, nhưng tiêu Điên
theo hai kiểu khác nhau, nên mỗi lượt người chơi đọc bàn rồi chọn:
- **Súng Ráp** (súng máy): Điên thành **Tốc Đánh**, tức thêm phát bắn. Dồn **một** mục tiêu yếu máu: mỗi phát trúng kẻ yếu máu lại cho
  thêm Điên, nên càng bắn càng nhanh.
- **Pháo Trống** (pháo tên lửa): Điên thành **sát thương nổ**, và mỗi phát nổ lan sang địch khác. Khi cả đội địch đã bị thương
  (sau một R cả bàn của đồng đội), mỗi quả pháo tích Điên trên nhiều người cùng lúc.

Nhịp: Pháo Trống để **nuôi Điên** khi cả bàn yếu máu, Súng Ráp để **xả Điên** kết liễu từng người. E bắn cả hai súng một lúc; R đổi
kiểu theo khẩu đang cầm.

Vai: **Xạ thủ** (đánh thường 150% Công, đánh được mọi địch). Chỉ số ở mục Tham số (chờ chốt).
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung. Luật chung: Q luôn yếu hơn E; không có trần tích lũy.

Mỗi số trong ô Hiệu ứng là một tham số: `q0` / `e0` / `r0` là mana, rồi `q1, q2...` là từng số trong chữ của chiêu theo thứ tự;
nội tại dùng `p1, p2...`. Số đếm (số viên, số địch nổ lan, số Điên) tính theo đơn vị X,Y: phần nguyên chắc chắn, phần lẻ là cơ hội
có thêm một.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Frenzy · Gun Swap | | | | **Đổi súng:** ở **Standby** (đầu lượt mình, sau khi rút bài, trước lá hay đòn đầu tiên), Pyrra đổi súng miễn phí. Ra sân lần đầu cầm Súng Ráp. **Điên:** mỗi lần Pyrra gây sát thương (đòn hay chiêu, mỗi phát, mỗi vụ nổ) lên địch dưới {p7} Máu: +{p6} Điên; hạ gục: +{p8} Điên. Không trần; Pyrra bị hạ mất {p9} số Điên. **Súng Ráp:** +{p1} Tốc Đánh, +{p2} Tốc Đánh mỗi Điên. **Pháo Trống:** đòn đánh nổ lan {p3} địch khác {p4} sát thương, +{p5} sát thương đòn đánh mỗi Điên |
| Q | Loose Cannon | thường | {q0} | 1 địch | Bắn bằng khẩu đang cầm, {q1 + q2 × Công} vật lý. Súng Ráp chia {q3} viên (mỗi viên chia đều sát thương, mỗi viên một lần tích Điên). Pháo Trống: 1 quả, nổ lan {q4} địch khác {q5} |
| E | Double Barrel | thường | {e0} | 1 địch | Bắn **cả hai súng** một lúc, không cần đổi: {e1} viên Súng Ráp, mỗi viên {e2 + e3 × Công}, rồi 1 quả Pháo Trống {e4 + e5 × Công} nổ lan {e6} địch khác {e7} |
| R | Grand Finale | thường | {r0} | 1 địch bất kỳ | Tên lửa lớn: {r1 + r2 × Công} +{r3} Máu đã mất của mục tiêu. Cầm Súng Ráp: phần Máu đã mất thành {r4} (kết liễu một người). Cầm Pháo Trống: nổ lan mọi địch khác {r5} (dọn bàn) |

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu | 340 | Máu tối đa |
| Công | 85 | Công vật lý |
| Giáp | 28 | Giáp |
| Kháng | 30 | Kháng phép |
| Tốc Đánh | 100% | Tốc Đánh gốc |
| p1 | 60% | Súng Ráp: Tốc Đánh cộng thêm |
| p2 | 5% | Súng Ráp: Tốc Đánh mỗi Điên |
| p3 | 2 | Pháo Trống: số địch khác bị nổ lan (X,Y) |
| p4 | 50% | Pháo Trống: sát thương nổ lan, theo sát thương đòn đánh |
| p5 | 2% | Pháo Trống: sát thương đòn đánh mỗi Điên |
| p6 | 1 | Điên mỗi lần trúng địch yếu máu (X,Y) |
| p7 | 50% | Vạch yếu máu: Máu hiện tại dưới mức này tính là yếu |
| p8 | 3 | Điên mỗi lần hạ gục (X,Y) |
| p9 | 50% | Phần Điên mất khi Pyrra bị hạ |
| q0 | 15 | Mana của Q |
| q1 | 40 | Q: sát thương gốc |
| q2 | 0,6 | Q: hệ số Công |
| q3 | 3 | Q Súng Ráp: số viên (X,Y) |
| q4 | 2 | Q Pháo Trống: số địch khác bị nổ lan (X,Y) |
| q5 | 50% | Q Pháo Trống: sát thương nổ lan |
| e0 | 30 | Mana của E |
| e1 | 3 | E: số viên Súng Ráp (X,Y) |
| e2 | 15 | E: sát thương gốc mỗi viên |
| e3 | 0,25 | E: hệ số Công mỗi viên |
| e4 | 30 | E: sát thương gốc quả pháo |
| e5 | 0,4 | E: hệ số Công quả pháo |
| e6 | 2 | E: số địch khác bị nổ lan (X,Y) |
| e7 | 50% | E: sát thương nổ lan |
| r0 | 60 | Mana của R |
| r1 | 100 | R: sát thương gốc |
| r2 | 0,8 | R: hệ số Công |
| r3 | 20% | R: phần Máu đã mất của mục tiêu cộng vào |
| r4 | 40% | R Súng Ráp: phần Máu đã mất thay cho r3 |
| r5 | 50% | R Pháo Trống: sát thương nổ lan lên mọi địch khác |

Khi code, các số này vào `BALANCE.pyrra` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.

Q yếu hơn E: Q 91 lên mục tiêu, E 172 lên mục tiêu (3 × 36 + 64, Công 85, chưa đồ) cộng 2 vụ nổ lan. Sửa số thì giữ luật này.

## Ví dụ (số đề xuất, Công 85, chưa đồ, chưa tính Giáp)

Đòn đánh thường = 150% × 85 = 128.
- **Súng Ráp, 0 Điên:** 160% Tốc Đánh = 1 phát chắc + 60% có phát 2. **12 Điên:** 220% = 2 phát chắc + 20% có phát 3: một lá Đánh
  thường thành 256–384 sát thương lên một người.
- **Pháo Trống, 12 Điên:** đòn đánh 128 × 1,24 = 159, và 80 lên mỗi địch nổ lan. Cả 3 đều dưới 50% Máu: một lá Đánh thường = +3 Điên.
- **Nuôi rồi xả:** đồng đội tung R cả bàn → Pyrra cầm Pháo Trống, mỗi quả nổ cho 3 Điên → lượt sau đổi Súng Ráp ở Standby, mỗi lá
  Đánh thường bắn 2–3 phát, mỗi phát kết liễu lại thêm 3 Điên.

## Khi bị copy hoặc bị cướp

- **Súng là trạng thái trên Pyrra.** Kẻ khác (Mirri copy R, Clasp cướp Q/E, Cinderclaw dùng Vỏ) không cầm súng: Q bắn 1 phát thường,
  E vẫn bắn đủ cả hai (E không cần súng), R không có phần thưởng theo súng ({r3} Máu đã mất, không lan).
- **Điên là nội tại của Pyrra:** chiêu mượn không tích Điên cho ai.

## Vì sao chọn Pyrra (why pick me)

1. **Hai súng, hai lối đánh trong một tướng.** Mỗi Standby là một quyết định: nuôi Điên trên cả bàn hay xả Điên vào một người.
2. **Hạ một người, mạnh hẳn lên.** +{p8} Điên mỗi lần hạ gục, không trần: Pyrra cuối ván bắn 3–4 phát một lá Đánh thường.
3. **Hợp đồng đội đánh cả bàn.** Sau R của Lirien, Cinderclaw, Velothur, Pháo Trống biến cả đội địch yếu máu thành Điên.
4. **R theo súng:** kết liễu một người (Súng Ráp) hoặc dọn cả bàn (Pháo Trống), khác R kết liễu của Krillmaw.

## Điểm yếu và cách khắc chế

- **Cần địch dưới {p7} Máu** mới tích Điên; hồi máu và Khiên (Seluna, Zephyra, Malus) đẩy địch lên khỏi vạch.
- **Chỉ đổi súng ở Standby:** chọn sai khẩu là chịu cả lượt (E bắn cả hai là lối thoát, nhưng tốn {e0} mana).
- **Máu 340, Giáp 28:** sát thủ dồn sớm trước khi có Điên; bị hạ mất {p9} số Điên.

## Code

Đã code (29/11/2026) trong `packages/shared/src/content/heroes/pyrra.ts`, mọi số đọc từ `BALANCE.pyrra`. Súng (`pyrra.gun`) và Điên
(`pyrra.frenzy`) là stack trên Pyrra; Tốc Đánh tính lại mỗi khi đổi súng hay Điên đổi. **Standby** = phe chưa đánh lá hay đòn nào
trong lượt (`Player.actsThisTurn === 0`): hành động `swapGun` chỉ chạy lúc đó. Pháo Trống nổ lan đòn đánh thường qua nội tại.
Kẻ khác tung chiêu của Pyrra không cầm súng: Q bắn 1 phát thường, R không có phần theo súng. Test trong `engine/engine.test.ts`.


## Art

Màu: cam, xanh ngọc, xám gấu mèo. Tai và đuôi gấu mèo, kính bảo hộ, pháo trống tự chế. Card: `art/pyrra/final/card.jpg`.
