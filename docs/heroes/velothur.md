# Velothur, the Abyss Gazer

Hải sâm biển sâu, pháp sư phân rã. Thay Vel'Koz của source cũ (`starci-league-2`, hero `velkoz`): giữ cơ chế (tia chiêu gắn Phân Rã,
đủ tầng thì nổ sát thương chuẩn theo Máu tối đa; chiêu cuối bắn nhiều tia ngẫu nhiên), tên, hình và chiêu là của mình.

**Lối chơi (đề xuất, chờ thầy chốt): mỗi tia là một hạt giống, nổ thì lây.** Mọi tia chiêu của Velothur gắn **Phân Rã** lên kẻ trúng.
Đủ {p1} Phân Rã thì kẻ đó **nổ sát thương chuẩn theo Máu tối đa**, và Phân Rã **lây** sang một địch khác ngẫu nhiên. Kẻ được lây mà
đã có sẵn tầng thì nổ tiếp: một tia đúng lúc có thể châm cả chuỗi nổ dây chuyền. Q và R rơi ngẫu nhiên (gieo tầng khắp bàn), E là chiêu
duy nhất Velothur tự chọn người (gom tầng rồi châm nổ). Càng ít địch trên sân, tia ngẫu nhiên càng dồn vào ít người. Khác Lirien:
Lăng Kính của Lirien nằm mãi và cộng % Máu mỗi lần trúng; Phân Rã thì **tiêu đi khi nổ**, gây sát thương **chuẩn**, và lây.

Vai: **Pháp sư** · Máu 330 · Công 60 · Phép 0 · Giáp 28 · Kháng 30 (chờ chốt). Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung.
Luật chung: Q và E ngang sức (thầy, 02/12/2026; trước đó Q luôn yếu hơn E); không có trần tích lũy; số đếm theo đơn vị X,Y.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Tháo Gỡ | | | Khi một tia chiêu của tướng này gây sát thương cho một tướng địch còn sống: đặt 1 dấu Phân Rã lên tướng đó (không giới hạn). Khi một tướng địch có từ {p1} dấu Phân Rã trở lên: bỏ {p1} dấu trên nó, gây {p2 + p3 × Phép + p4 × Máu tối đa của nó} sát thương chuẩn cho nó, rồi chọn ngẫu nhiên 1 tướng địch khác tướng đó và đặt {p5} dấu Phân Rã lên tướng được chọn (nó có thể nổ tiếp). Khi tướng mang dấu Phân Rã bị hạ: mất {p6} số dấu. |
| Q | Tia Chẻ | thường | {q0} | 1 địch, rồi ngẫu nhiên | Chọn 1 tướng địch; gây {q1 + q2 × Phép} sát thương phép cho nó (1 tia), rồi chọn ngẫu nhiên {q3} tướng địch khác nó (không trùng) và gây {q4 + q5 × Phép} sát thương phép cho mỗi tướng đó (mỗi tướng 1 tia). |
| E | Khe Vực Thẳm | thường | {e0} | tối đa {e1} địch | Chọn tối đa {e1} tướng địch; gây {e2 + e3 × Phép} sát thương phép cho mỗi tướng đó (tia 1), rồi với mỗi tướng đó còn sống: gây {e4} × Máu đã mất của nó sát thương phép (tia 2). |
| R | Ánh Nhìn Vực Sâu | thường | {r0} | mọi địch (ngẫu nhiên từng tia) | Chọn ngẫu nhiên 1 tướng địch còn sống (được trùng) và gây {r2 + r3 × Phép} sát thương phép cho nó, lặp lại {r1} lần (mỗi lần 1 tia), dừng sớm nếu không còn tướng địch. |

**Thứ tự:** mỗi tia gây sát thương, rồi gắn Phân Rã, rồi (nếu đủ {p1}) nổ và lây, rồi mới tới tia kế tiếp. Lây không phải tia: tầng lây
không tính là trúng, không gây sát thương riêng. Vì mỗi lần nổ tiêu {p1} tầng mà chỉ lây {p5} tầng ({p5} < {p1}), chuỗi nổ luôn dừng.

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 330 / 60 / 0 / 28 / 30 | Chỉ số gốc |
| p1 | 3 | Số Phân Rã để nổ |
| p2, p3 | 40, 0,3 | Nổ: sát thương chuẩn gốc, hệ số Phép |
| p4 | 0,05 | Nổ: phần Máu tối đa của kẻ nổ (5%) |
| p5 | 1,0 | Số Phân Rã lây mỗi lần nổ (X,Y); luôn nhỏ hơn p1 |
| p6 | 100% | Phần Phân Rã kẻ mang mất khi bị hạ |
| q0 | 15 | Mana của Q |
| q1, q2 | 30, 0,4 | Q tia chính: sát thương gốc, hệ số Phép |
| q3 | 2,0 | Q: số tia tách (X,Y) |
| q4, q5 | 60, 0,5 | Q mỗi tia tách: sát thương gốc, hệ số Phép |
| e0 | 30 | Mana của E |
| e1 | 3 | E: số địch chọn tối đa |
| e2, e3 | 60, 0,6 | E tia 1: sát thương gốc, hệ số Phép |
| e4 | 0,25 | E tia 2: phần Máu đã mất của mục tiêu (25%) |
| r0 | 60 | Mana của R |
| r1 | 10,0 | R: số tia (X,Y) |
| r2, r3 | 25, 0,2 | R mỗi tia: sát thương gốc, hệ số Phép |

Khi code, các số này vào `BALANCE.velothur` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Số đầu lấy theo file balance của Vel'Koz cũ (`velkoz.data.ts`). Đổi: Q tia chính 40 → 30 và tia tách 100 → 60 (giữ Q yếu hơn E),
R mỗi tia 22 → 25, thêm p5 (lây) và p6. E tia 1 70 → 60 ở lượt cân bằng 29/11 (xem docs/BALANCE.md).

Q yếu hơn E: Q tổng 30 + 2 × 60 = 150 rải trên 3 người, 3 Phân Rã, không chọn được người nhận đòn nặng. E ít nhất 3 × 60 = 180 cộng
phần Máu đã mất, 6 Phân Rã, và chọn đúng người. Buff Q thì giữ q1 + q3 × q4 < e1 × e2.

## Ví dụ (Phép 0, chưa tính Kháng; sát thương chuẩn không bị Kháng giảm)

Nổ: kẻ 330 Máu ăn 40 + 16,5 = **56,5**; kẻ 400 Máu ăn 40 + 20 = **60**; đỡ đòn 550 Máu ăn 40 + 27,5 = **67,5**.

**Q rồi E trong một lượt (45 mana).** Địch: A 400 Máu, B 550 Máu, C 330 Máu, chưa ai có Phân Rã.

| Bước | A | B | C |
|---|---|---|---|
| Q nhắm A, tách sang B và C | 30 (1 tầng) | 60 (1) | 60 (1) |
| E tia 1 lên cả ba | 60 (2) | 60 (2) | 60 (2) |
| E tia 2 lên A: 25% × 90 đã mất = 22,5 | 22,5 (3): **nổ 60**, lây sang C | | C lên 3: **nổ 56,5**, lây sang B |
| (chuỗi tiếp) | | B lên 3: **nổ 67,5**, lây sang A | |
| E tia 2 lên B: 25% × 187,5 = 46,9 | A còn 1 tầng | 46,9 (1) | |
| E tia 2 lên C: 25% × 176,5 = 44,1 | | | 44,1 (1) |
| **Tổng** | **172,5 (43%)** | **234,4 (43%)** | **220,6 (67%)** |

Chuỗi này là may: lây trúng đúng kẻ đã có 2 tầng. Không lây trúng thì mỗi người chỉ nổ một lần khi tia 2 của chính họ tới.

**R khi bàn địch còn 2 người (60 mana).** A 400 Máu (0 tầng), B 550 Máu (1 tầng). 10 tia, giả sử chia đều 5 và 5, xen kẽ A, B:
tia 4 đưa B lên 3, B nổ 67,5, lây sang A (A đang 2, lên 3), A nổ 60, lây lại B. Tia 8 lặp đúng chuỗi đó. Kết quả:
A 5 × 25 + 2 × 60 = **245 (61%)**, B 5 × 25 + 2 × 67,5 = **260 (47%)**. Bàn đủ 5 địch thì mỗi người chỉ khoảng 2 tia (50) cộng một vài
lần nổ: R thành chiêu gieo tầng cho E kế tiếp.

## Khi bị copy hoặc bị cướp

- **Phân Rã là nội tại của Velothur:** chỉ tia của chính Velothur gắn tầng, châm nổ và lây. Chiêu mượn vẫn bắn đủ số tia và gây đủ
  sát thương phép, nhưng không gắn tầng; tầng có sẵn trên mục tiêu vẫn nằm đó (luật mượn 4, 5), không nổ.
- **Mirri copy Ánh Nhìn Vực Sâu:** trả {r0} + 20 = 80 mana; mỗi tia đọc max(Công, Phép) của Mirri (Công 62: 25 + 0,2 × 62 = 37,4
  mỗi tia), vẫn ngẫu nhiên trên phe địch của Mirri.
- **Clasp cướp Q/E:** Clasp tung đúng chiêu gốc, trả mana từ bể phe Clasp; tia đọc Công/Phép của Clasp theo luật mượn.
- **Cinderclaw tung lại từ mộ:** chiêu của Velothur không có khống chế nên chạy đủ, chỉ không có Phân Rã.

## Vì sao chọn Velothur (why pick me)

1. **Giết đỡ đòn.** Nổ là sát thương chuẩn theo Máu tối đa: Giáp, Kháng và Máu to không cứu được.
2. **Nổ dây chuyền.** Một E châm đúng lúc có thể nổ cả ba người; mỗi tia Q, R gieo thêm tầng cho chuỗi sau.
3. **Đánh cả bàn mà vẫn dồn được.** Q, R rải khắp nơi; E gom vào đúng 3 người mình chọn. Cuối ván bàn địch thưa, R dồn 10 tia vào 2 người.
4. **Không cần đồng đội nuôi.** Mana thấp (Q 15, E 30), không phụ thuộc mộ hay bể mana đội tiêu.

## Điểm yếu và cách khắc chế

- **Ngẫu nhiên:** Q tách và R có thể rơi vào kẻ đầy máu thay vì kẻ sắp chết. Không kết liễu chắc một người.
- **Nhiều địch thì loãng:** bàn đủ 5 người, R chia mỗi người 2 tia, khó đủ {p1} tầng.
- **Khiên và hồi máu** (Malus, Zephyra, Seluna) nuốt các tia nhỏ; kẻ mang bị hạ là mất hết Phân Rã.
- **Máu 330, Giáp 28:** sát thủ dồn sớm. Velothur bị hạ thì tầng trên địch vẫn còn nhưng không ai châm nổ tới khi hắn hồi sinh.

## Code

Đã code (29/11): `packages/shared/src/content/heroes/velothur.ts`, số trong `BALANCE.velothur`, test ở
`content/heroes/velothur.test.ts` (nổ đúng {p1} với R một địch, chuỗi lây qua lại trong E, Q tách không trùng, R 5 địch chuỗi luôn dừng,
chiêu mượn không gắn tầng, kẻ mang bị hạ mất tầng).
- Stack `velothur.unravel` nằm trên **kẻ mang**. Không cần engine mới: mỗi tia là một `ctx.deal` phép riêng, rồi module gắn tầng ngay
  (chỉ khi `ctx.caster.heroId === "velothur"`, nên chiêu mượn chỉ gây sát thương), rồi nổ và lây, rồi mới tới tia kế.
- Nổ: `dealDamage` sát thương **chuẩn** (skillId `velothur.burst`, không phải tia). Lây: `otherEnemies` chọn 1 địch khác ngẫu nhiên
  (rng có hạt giống), nhận `rollCount(p5)` tầng.
- Q `oneEnemy`, tách bằng `otherEnemies` (không trùng). E `upToEnemies` 3; tia 2 đọc Máu đã mất lúc nó tới (sau mọi tia 1 và các vụ nổ),
  bỏ kẻ đã bị hạ. R `allEnemies`, mỗi tia chọn lại ngẫu nhiên trong địch còn đứng (được trùng, kể cả kẻ Tàng hình), dừng khi hết địch.
- Sai khác nhỏ: kẻ mang bị hạ mất {p6} tầng do nội tại của Velothur nghe `unitDied`, nên nếu Velothur đã chết trước thì tầng trên
  kẻ đó không bị xoá. Tia bị khiên nuốt hết vẫn gắn tầng (tia "trúng" khi mục tiêu còn sống sau đòn).

Hình mẫu: `art/velothur/ref-owner.jpg`.

## Art

Màu: navy, cam phát sáng. Card: `art/velothur/final/card.jpg`.
