# Tiffany, the Pop Star

Ca sĩ nhạc pop, pháp sư hỗ trợ (thầy duyệt 30/11/2026). Tướng mới, không thay ai.

**Lối chơi (thầy chốt):** pháp sư gây sát thương diện rộng và hồi máu cho đồng minh thấp máu nhất. Mọi sát thương Tiffany gây ra
biến một phần thành máu cho đồng đội yếu nhất (Người Hâm Mộ). R Đại Nhạc Hội mạnh theo số đồng minh **còn sống bên cạnh nàng lúc chiêu
giải quyết**: đội càng đông, buổi diễn càng lớn.

**Bỏ Hâm Mộ (thầy, 05/12/2026):** quá nhiều tướng tích tầng, nên dấu Hâm Mộ (stack `tiffany.fans`) và chuỗi lượt (`tiffany.streak`)
bị bỏ hẳn, cùng p2, p3, p4. Người Hâm Mộ chỉ còn phần hồi máu; R đếm đồng minh sống ngay lúc giải quyết, không lưu dấu nào.

Vai: **Pháp sư** · Máu 340 · Công 60 · Phép 0 · Giáp 28 · Kháng 32. Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung.
Luật chung: Q và E ngang sức (thầy, 02/12/2026; trước đó Q luôn yếu hơn E).

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Người Hâm Mộ | | | | Khi tướng này gây sát thương cho một tướng địch: đồng minh thấp Máu nhất (theo phần trăm Máu, tính cả tướng này, chỉ xét tướng đã mất Máu) hồi {p1} lượng sát thương đó |
| Q | Nốt Hát Lại | thường | {q0} | 1 địch | Chọn 1 tướng địch; gây {q1 + q2 × Phép} sát thương phép cho nó, rồi gây {q3} lượng sát thương đó cho 1 tướng địch khác (nếu có) |
| E | Khúc Ca Chữa Lành | thường | {e0} | mọi địch | Gây {e1 + e2 × Phép} sát thương phép cho mỗi tướng địch |
| R | Đại Nhạc Hội | thường | {r0} | mọi địch | Gây {r1 + r2 × Phép + r3 × số đồng minh khác còn sống} sát thương phép cho mỗi tướng địch (đếm lúc chiêu giải quyết; chiêu mượn đếm đồng minh của kẻ mượn) |

## Tham số (balance)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 340 / 60 / 0 / 28 / 32 | Chỉ số gốc |
| p1 | 0,3 | Phần sát thương thành máu cho đồng minh yếu nhất |
| q0 | 15 | Mana của Q |
| q1, q2 | 70, 0,5 | Q: sát thương gốc, hệ số Phép |
| q3 | 0,6 | Q: phần sát thương khi nảy |
| e0 | 30 | Mana của E |
| e1, e2 | 75, 0,5 | E: sát thương gốc mỗi địch, hệ số Phép |
| r0 | 60 | Mana của R |
| r1, r2 | 140, 0,6 | R: sát thương gốc mỗi địch, hệ số Phép (r1 110 → 140, 05/12/2026) |
| r3 | 45 | R: sát thương thêm mỗi đồng minh khác còn sống (trước là 3 mỗi Hâm Mộ, 05/12/2026) |

Buff/nerf: chỉ sửa số trong `BALANCE.tiffany` (`packages/shared/src/content/balance.ts`).

Q yếu hơn E: Q 70 lên một địch (+42 nảy), E 75 lên **mọi** địch.

### Vì sao r1 = 140, r3 = 45

Tướng mới chỉ lên sân ở vòng 1, 5, 12, 21, 30 (`RULES.summonRounds`), nên giữa trận (vòng 5-11) mỗi bên có 2 tướng: Tiffany có
**1 đồng minh**. Bản cũ ở các vòng đó (mỗi Standby +1 Hâm Mộ cho mỗi tướng khác trên sân, cộng chuỗi lượt): vòng 5 có 22 Hâm Mộ, R =
110 + 66 = **176**; vòng 6 có 31, R = **203**. Bản mới với 1 đồng minh: 140 + 45 = **185**, nằm giữa hai mốc đó.

| Đồng minh khác còn sống | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| R mỗi địch (Phép 0) | 140 | 185 | 230 | 275 | 320 |

Một mình (vòng 1-4) R là 140, gần bản cũ vòng 1-4 (116 đến 152). Trần là 320 khi đủ 4 đồng minh, thay cho bản cũ không trần (vòng 12 đã
434). R giờ nhỏ đi khi đồng đội chết, nên đội đang thua không còn được một R lớn dần để lật kèo.

## Ví dụ (Phép 0, chưa tính Kháng)

- Giữa trận, 1 đồng minh còn sống: R = 140 + 45 = **185** lên mỗi địch. Đồng minh đó chết trước khi R giải quyết (bị đáp trên chuỗi)
  thì còn 140.
- E trúng 3 địch: 225 sát thương, đồng minh yếu nhất hồi 67.

## Khi bị copy hoặc bị cướp

- Người Hâm Mộ là nội tại của Tiffany: chiêu mượn không hồi máu.
- R mượn (Mirri copy, Cinderclaw tái chế) đếm **đồng minh còn sống của kẻ mượn**: Mirri copy Đại Nhạc Hội gây {r1 + r2 × Phép
  + r3 × số đồng minh khác của Mirri} (đọc Phép theo luật mượn) lên mọi địch của Mirri.

## Vì sao chọn Tiffany (why pick me)

1. **Đánh là hồi:** mọi sát thương của nàng chữa cho đồng đội yếu nhất.
2. **Đội đông, diễn lớn:** mỗi đồng minh còn sống thêm {r3} sát thương cho R lên mọi địch; đủ 4 đồng minh R là 320 mỗi địch.
3. **Diện rộng:** E và R trúng mọi địch.

## Điểm yếu và cách khắc chế

- Máu 340, pháp sư mỏng.
- R yếu đi theo từng đồng minh ngã xuống; hạ đồng đội nàng trước (kể cả trên chuỗi, trước khi R giải quyết) là cắt R.
- Hồi máu chỉ từ sát thương: Khiên địch dày thì hồi ít.
- Sát thương từng mục tiêu thấp hơn pháp sư dồn một người.

## Code

Đã code (30/11/2026) trong `packages/shared/src/content/heroes/tiffany.ts`, số từ `BALANCE.tiffany`, test ở `tiffany.test.ts`.
- **Người Hâm Mộ:** nội tại nghe `damageDealt` của nàng lên địch, hồi {p1} cho đồng minh sống có phần trăm Máu thấp nhất trong những
  người đã mất Máu (tính cả nàng). Không còn stack nào trên Tiffany (05/12/2026).
- **R:** đếm `world.state.units` cùng phe với `ctx.caster`, không phải chính nó, không phải token, còn sống, ngay trong `resolve`.
  Vì đọc `ctx.caster`, chiêu mượn tự đếm đồng minh của kẻ mượn.

## Art

Card và chân dung: `art/tiffany/final/` (session vẽ).
