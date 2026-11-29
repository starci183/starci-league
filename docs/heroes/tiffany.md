# Tiffany, the Pop Star

Ca sĩ nhạc pop, pháp sư hỗ trợ (thầy duyệt 30/11/2026). Tướng mới, không thay ai.

**Lối chơi (thầy chốt):** pháp sư gây sát thương diện rộng và hồi máu cho đồng minh thấp máu nhất. Mọi sát thương Tiffany gây ra
biến một phần thành máu cho đồng đội yếu nhất (Fan Love). Hát càng lâu, mỗi tướng khác trên sân cổ vũ nàng thêm **Hâm Mộ** mỗi lượt,
không trần, nên R Grand Concert mạnh dần theo ván.

Vai: **Pháp sư** · Máu 340 · Công 60 · Phép 0 · Giáp 28 · Kháng 32. Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung.
Luật chung: Q luôn yếu hơn E; không có trần tích lũy.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Fan Love | | | | Khi tướng này gây sát thương cho một tướng địch: đồng minh thấp Máu nhất (theo phần trăm Máu, tính cả tướng này, chỉ xét tướng đã mất Máu) hồi {p1} lượng sát thương đó. Trong Standby Phase của bạn: tăng chuỗi lượt của tướng này thêm 1, rồi đặt {p2} dấu Hâm Mộ lên tướng này cho mỗi tướng khác còn sống trên sân, cộng {p4} dấu cho mỗi lượt trong chuỗi (không giới hạn). Khi tướng này bị hạ: mất {p3} số dấu Hâm Mộ (làm tròn xuống) và chuỗi lượt về 0 |
| Q | Encore Note | thường | {q0} | 1 địch | Chọn 1 tướng địch; gây {q1 + q2 × Phép} sát thương phép cho nó, rồi gây {q3} lượng sát thương đó cho 1 tướng địch khác (nếu có) |
| E | Healing Ballad | thường | {e0} | mọi địch | Gây {e1 + e2 × Phép} sát thương phép cho mỗi tướng địch |
| R | Grand Concert | thường | {r0} | mọi địch | Gây {r1 + r2 × Phép + r3 × số dấu Hâm Mộ trên tướng này} sát thương phép cho mỗi tướng địch (chiêu mượn đọc 0 dấu Hâm Mộ) |

## Tham số (balance)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 340 / 60 / 0 / 28 / 32 | Chỉ số gốc |
| p1 | 0,3 | Phần sát thương thành máu cho đồng minh yếu nhất |
| p2 | 1 | Hâm Mộ mỗi tướng khác trên sân, mỗi lượt |
| p3 | 0,5 | Phần Hâm Mộ mất khi bị hạ |
| p4 | 1 | Hâm Mộ thêm mỗi lượt theo chuỗi lượt còn sống (lượt thứ n: +n × p4) |
| q0 | 15 | Mana của Q |
| q1, q2 | 70, 0,5 | Q: sát thương gốc, hệ số Phép |
| q3 | 0,6 | Q: phần sát thương khi nảy |
| e0 | 30 | Mana của E |
| e1, e2 | 75, 0,5 | E: sát thương gốc mỗi địch, hệ số Phép |
| r0 | 60 | Mana của R |
| r1, r2 | 110, 0,6 | R: sát thương gốc mỗi địch, hệ số Phép |
| r3 | 3 | R: sát thương thêm mỗi Hâm Mộ |

Buff/nerf: chỉ sửa số trong `BALANCE.tiffany` (`packages/shared/src/content/balance.ts`).

Q yếu hơn E: Q 70 lên một địch (+42 nảy), E 75 lên **mọi** địch.

## Ví dụ (Phép 0, chưa tính Kháng)

- Sân 6 tướng (5 tướng khác), nàng sống 6 lượt liền: mỗi lượt +5 từ sân, cộng 1, 2, ..., 6 theo chuỗi = 30 + 21 = **51 Hâm Mộ**.
  R = 110 + 153 = **263** lên mỗi địch. Chết là chuỗi về 0, mất nửa Hâm Mộ.
- E trúng 3 địch: 225 sát thương, đồng minh yếu nhất hồi 67.

## Khi bị copy hoặc bị cướp

- Fan Love và Hâm Mộ là nội tại của Tiffany: chiêu mượn không hồi máu và R mượn đọc 0 Hâm Mộ.
- Mirri copy Grand Concert: {r1 + r2 × Phép} lên mọi địch của Mirri, không có phần Hâm Mộ.

## Vì sao chọn Tiffany (why pick me)

1. **Đánh là hồi:** mọi sát thương của nàng chữa cho đồng đội yếu nhất.
2. **Mạnh dần không trần:** sân càng đông và nàng sống càng lâu, Hâm Mộ càng nhanh (tăng dần theo thời gian), R cuối ván đánh cả bàn rất đau.
3. **Diện rộng:** E và R trúng mọi địch.

## Điểm yếu và cách khắc chế

- Máu 340, pháp sư mỏng; bị hạ mất nửa Hâm Mộ.
- Hồi máu chỉ từ sát thương: Khiên địch dày thì hồi ít.
- Sát thương từng mục tiêu thấp hơn pháp sư dồn một người.

## Code

Đã code (30/11/2026) trong `packages/shared/src/content/heroes/tiffany.ts`, số từ `BALANCE.tiffany`, test ở `tiffany.test.ts`.

## Art

Card và chân dung: `art/tiffany/final/` (session vẽ).
