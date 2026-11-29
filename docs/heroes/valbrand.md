# Valbrand, the Iron Vanguard

Hiệp sĩ đấu sĩ trơn, mạnh nhất khi đấu tay đôi đầu trận. Thay Garen của source cũ (`garen`).

| Ô | Tên | Hiệu ứng |
|---|---|---|
| Passive | Steadfast | Liên tục: tướng này có thêm {p1} Máu tối đa, thêm {p2} cho mỗi ô đồ trống ({p3} ô). Liên tục: sát thương Q và E do chính tướng này tung được nhân thêm {p4} cho mỗi đường địch không có tướng còn sống (tính cả 5 đường, kể cả đường chưa mở và đường có tướng đã chết) |
| Q | Silencing Strike | Tối đa {q4} lần mỗi lượt; chọn tướng đối diện tướng này. Gây {q1 + q2 × Công} sát thương vật lý cho nó, rồi nó bị Câm Lặng {q3} lượt |
| E | Iron Whirl | Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chọn tướng này làm mục tiêu, hoặc khi chuỗi trống trong lượt của bạn (tối đa {e6} lần mỗi lượt); chọn tướng đối diện tướng này. Chọn ngẫu nhiên tối đa {e4} tướng địch khác, gây {e1 + e2 × Công} sát thương vật lý cho tướng đối diện, rồi gây {e5} mức sát thương đó cho mỗi tướng vừa chọn, rồi tướng này hồi {e3} tổng sát thương đã gây (nếu còn sống) |
| R | Vanguard's Verdict | Tối đa {r4} lần mỗi lượt; chọn 1 tướng địch. Gây {r1 + r2 × Máu tối đa mục tiêu} sát thương chuẩn cho nó, nhân {r3} nếu nó là tướng đối diện tướng này |

## Tham số (balance)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu | 450 | Máu tối đa |
| Công | 75 | Sức mạnh công kích |
| Phép | 0 | Sức mạnh phép |
| Giáp | 36 | Giáp |
| Kháng | 30 | Kháng phép |
| p1 | 0.03 | Máu tối đa cộng thêm của Steadfast |
| p2 | 0.02 | Máu tối đa cộng thêm cho mỗi ô đồ trống |
| p3 | 3 | Số ô đồ (chưa có đồ, nên mọi ô đều trống) |
| p4 | 0.03 | Sát thương Q, E cộng thêm cho mỗi đường địch không có tướng còn sống |
| q0 | 0 | Mana của Q, trừ vào kho mana chung |
| q1 | 35 | Sát thương gốc của Q (20 → 35 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| q2 | 0.9 | Hệ số Công của Q |
| q3 | 1 | Số lượt Câm Lặng |
| q4 | 2 | Số lần Q tối đa mỗi lượt |
| e0 | 0 | Mana của E, trừ vào kho mana chung |
| e1 | 40 | Sát thương gốc của E (từ 15: E phải mạnh hơn Q; 25 → 40 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| e2 | 0.95 | Hệ số Công của E (từ 0,8) |
| e3 | 0.4 | Tỉ lệ hồi máu theo tổng sát thương E gây ra |
| e4 | 2 | Số địch khác tối đa bị E chém thêm (chọn ngẫu nhiên) |
| e5 | 0.3 | Tỉ lệ sát thương E lên các địch khác |
| e6 | 1 | Số lần E tối đa mỗi lượt |
| r0 | 0 | Mana của R, trừ vào kho mana chung |
| r1 | 60 | Sát thương chuẩn gốc của R |
| r2 | 0.12 | Hệ số Máu tối đa mục tiêu |
| r3 | 2 | Hệ số nhân khi mục tiêu là kẻ đối diện |
| r4 | 1 | Số lần R tối đa mỗi lượt |

Buff/nerf: chỉ sửa số trong `packages/shared/src/content/balance.ts`.

## Code

Code (`packages/shared/src/content/heroes/valbrand.ts`) đọc số từ `BALANCE.valbrand`, test ở `valbrand.test.ts`. Đã code đủ kit, gần Garen cũ:

- Steadfast: chưa có đồ nên cộng Máu một lần vào chỉ số gốc: 450 × (1 + p1 + p2 × p3) = 490.5, làm tròn thành 491. Khi có đồ, phần này phải tính lại theo số ô trống. Phần cộng sát thương Q/E đếm đường địch không có tướng còn sống trong cả 5 đường, và chỉ áp khi chính Valbrand dùng chiêu (Mirri sao chép hay lá bị cướp không được cộng).
- Giới hạn mỗi lượt (Q {q4}, E {e6}, R {r4}) đếm bằng stacks trên Valbrand (`valbrand.castTurn` giữ tổng `turnsTaken` của hai bên, `valbrand.castsQ/E/R`). Chỉ đếm khi chiêu được giải quyết, nên chiêu bị huỷ (fizzle) không tính lượt. Chỉ Valbrand bị giới hạn, người mượn chiêu thì không.
- E: dùng chủ động trên chuỗi trống ở lượt mình, hoặc Quick khi đòn đánh hay chiêu của địch ở đỉnh chuỗi nhắm vào Valbrand (`targetedNow`). Hai đường kề của kit cũ đổi thành tối đa {e4} địch khác chọn ngẫu nhiên (`otherEnemies`). Hồi máu tính theo tổng sát thương.
- Lưu ý: với Công 75, Q gốc (35 + 0.9 Công = 103) yếu hơn E gốc (40 + 0.95 Công = 111), đúng quy tắc "Q yếu hơn E".

## Art

Màu: xanh lam, bạc, vàng. Giáp hiệp sĩ, áo choàng lam, cầm đại kiếm. Card: `art/valbrand/final/card.jpg`.
