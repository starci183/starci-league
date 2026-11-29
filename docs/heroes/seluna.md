# Seluna, the Starhealer

Cô gái hươu thiên giới, trợ thủ hồi máu cả đội. Thay Soraka của source cũ (`starci-league-2`, hero `soraka`): giữ cơ chế Thánh Quang,
đổi Máu lấy hồi và điều ước hồi cả đội; tên, hình và chiêu là của mình. Vũ khí: gậy sao.

**Lối chơi (bám kit cũ, cân bằng sau): trợ thủ lấy máu mình nuôi đội.** Mỗi lượng Máu Seluna hồi cho phe mình tích thành
**Thánh Quang** (không trần). Thánh Quang làm mọi lần hồi của nàng mạnh lên, nên trận càng dài thì đội càng khó chết. Khi địch nhắm một
đồng minh, Seluna **cắt 40 Máu của chính mình** để hồi lớn cho người đó ngay trước khi đòn rơi xuống. Đội mình còn nhiều Máu hơn địch
thì đòn đánh thường của cả đội đau thêm một chút. R **Constellation Wish** hồi cả đội, gấp đôi cho ai sắp gục. Khác Malus (Táo hồi nhỏ
miễn phí, gỡ hiệu ứng) và Zephyra (Khiên): Seluna là người hồi lớn duy nhất, và trả giá bằng Máu của mình.

Vai: **Trợ thủ** (đánh thường 100% Công, sát thương phép, đánh kẻ đối diện) · Máu 375 · Công 66 · Phép 0 · Giáp 28 · Kháng 30.
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung.
Luật chung: Q luôn yếu hơn E; không có trần tích lũy; số đếm theo đơn vị X,Y.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Starlight Grace | | | Khi một tướng phe mình được hồi Máu (do bất kỳ ai): cứ mỗi **{p1}** Máu thật được hồi, đặt 1 dấu Thánh Quang lên tướng này (không giới hạn).<br>Liên tục: mọi lần hồi Máu tướng phe mình nhận được tăng **{p2}** cho mỗi dấu Thánh Quang trên tướng này.<br>Khi một tướng phe mình đánh thường một tướng địch, sau đòn đó nếu người đánh còn nhiều Máu hơn mục tiêu: gây **{p3 + p4 × Phép}** sát thương (cùng loại với đòn đánh) cho mục tiêu.<br>Khi tướng này bị hạ: mất **{p5}** số dấu Thánh Quang |
| Q | Falling Star | thường | {q0} | 1 địch | Chọn 1 tướng địch; gây {q1 + q2 × Phép} sát thương phép cho nó, rồi nếu gây được sát thương, tướng này hồi {q3 + q4 × Phép} Máu |
| E | Life Exchange | **Quick khi đồng minh khác bị nhắm** | {e0} | đồng minh đang bị nhắm | Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chỉ chọn đúng 1 tướng đồng minh khác (không đang Cô Lập) làm mục tiêu; chọn tướng đó. Tướng này mất {e1} Máu (không xuống dưới 1, không phải sát thương), rồi tướng được chọn hồi {e2 + e3 × Phép} Máu |
| R | Constellation Wish | thường | {r0} | mọi đồng minh | Mọi tướng đồng minh hồi {r1 + r2 × Phép} Máu; tướng đang dưới {r3} Máu tối đa hồi gấp {r4} |

Tướng bị **Cô Lập** (Kaszhra) không nhận hồi từ đồng minh: R bỏ qua nó, E không dùng được lên nó (lá mờ, không mất Máu).
Người dùng là `ctx.caster` (AUDIT A9): Clasp cướp E thì Clasp trả 40 Máu của mình.

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 375 / 66 / 0 / 28 / 30 | Chỉ số gốc |
| p1 | 150 | Máu phe được Seluna hồi để có 1 Thánh Quang (phần lẻ giữ lại) |
| p2 | 3% | Mỗi Thánh Quang: hồi máu Seluna trao tăng thêm |
| p3, p4 | 12, 0,12 | Đòn đánh thường của tướng mình (nhiều Máu hơn mục tiêu): sát thương thêm gốc, hệ số Phép của Seluna |
| p5 | 50% | Phần Thánh Quang mất khi bị hạ |
| q0 | 15 | Mana của Q |
| q1, q2 | 75, 0,5 | Q: sát thương gốc, hệ số Phép (q1 45 → 75 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| q3, q4 | 30, 0,3 | Q: tự hồi gốc, hệ số Phép |
| e0 | 25 | Mana của E (20 → 25 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| e1 | 40 | E: Máu người dùng mất |
| e2, e3 | 100, 0,7 | E: hồi gốc cho đồng minh, hệ số Phép |
| r0 | 60 | Mana của R |
| r1, r2 | 70, 0,7 | R: hồi gốc, hệ số Phép |
| r3 | 40% | R: ngưỡng Máu để hồi gấp |
| r4 | 2 | R: hệ số hồi dưới ngưỡng |

Khi code, các số này vào `BALANCE.seluna` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Số lấy từ `soraka.data.ts`, trừ ba chỗ đụng luật đã chốt: Giáp 26 lên 28 (dải V3), Q 25 xuống 15 mana (Q rẻ hơn E), E hồi gốc 60 lên
100 (Q phải yếu hơn E: cũ E chỉ hồi 60 cho 40 Máu bỏ ra). Thánh Quang không trần (thầy chốt 10). p5 là số mới ghi ra từ luật cũ
"mất một nửa khi bị hạ".

Q yếu hơn E: Q 75 sát thương + tự hồi 30. E hồi 100 cho đồng minh đúng lúc nó bị đánh (lời ròng cho đội 60 Máu), đắt hơn Q (25 so với 15 mana).

## Ví dụ (Phép 0)

Thánh Quang nhân mọi lần hồi của Seluna: 10 Thánh Quang = ×1,3; 30 Thánh Quang = ×1,9.

| Thánh Quang | Q (lên Valbrand, Kháng 30) | E | R (trên 40%) | R (dưới 40%) |
|---|---|---|---|---|
| 0 | 75 × 100/130 = 58 sát thương, tự hồi 30 | 100 | 70 | 140 |
| 10 | 58, tự hồi 39 | 130 | 91 | 182 |
| 30 | 58, tự hồi 57 | 190 | 133 | 266 |

R cứu đội 5 người, 2 người dưới 40% Máu, 0 Thánh Quang: 3 × 70 + 2 × 140 = 490 Máu, tức 3 Thánh Quang (dư 40). Bị Vết Thương Sâu thì
mọi con số hồi trên còn một nửa.

Đòn đánh thường: Valbrand (Máu 450) chém Pyrra (Giáp 28), sau đòn Pyrra còn 200 Máu: Pyrra chịu thêm 12 × 100/128 = 9 sát thương.

## Khi bị copy hoặc bị cướp

- **Thánh Quang là nội tại của Seluna:** chỉ Seluna tích Thánh Quang. Nhưng hệ số Thánh Quang đọc theo **phe được hồi**: Mirri cùng phe
  Seluna copy R thì đội vẫn được nhân Thánh Quang của Seluna; Mirri phe địch copy thì không.
- **Mirri copy Constellation Wish:** hồi cả phe Mirri, ×1,2 (khuếch đại Copycat), gấp đôi cho tướng dưới 40%. Giá = {r0} + 20.
- **Clasp cướp Q:** Clasp gây 75 sát thương (đổi sang loại sát thương của Clasp), tự hồi 30. **Cướp E:** Clasp phải chờ một đồng
  minh của mình bị nhắm, và trả 40 Máu của Clasp.
- **Cinderclaw tái chế:** Q, E, R đều không có khống chế nên chạy đủ.
- **Đòn đánh thường thêm sát thương** là nội tại: chỉ chạy khi Seluna còn sống trên sân.

## Vì sao chọn Seluna (why pick me)

1. **Hồi lớn nhất bàn.** R gấp đôi cho tướng sắp gục cứu được nhiều người một lúc.
2. **Không trần.** Thánh Quang chỉ tăng, trận dài thì mỗi E hồi gần gấp đôi.
3. **E Quick rẻ.** 25 mana, đúng lúc địch dồn sát thủ vào một đồng minh: hồi trước khi đòn rơi.
4. **Đội trâu càng mạnh.** Đỡ đòn và Đấu sĩ nhiều Máu hơn mục tiêu thì mỗi đòn đánh đều đau thêm.

## Điểm yếu và cách khắc chế

- **Không cứu khỏi bị hạ:** sát thương dồn một lần lớn hơn lượng hồi vẫn giết được.
- **E ăn Máu của Seluna:** dùng nhiều lần thì Seluna thành mục tiêu dễ nhất, bị hạ mất nửa Thánh Quang.
- **Vết Thương Sâu** giảm nửa mọi lần hồi; **Cô Lập** (Kaszhra) cắt hẳn E và R khỏi một đồng minh.
- **Chiêu trúng mọi địch** (R diện rộng) không mở được E, vì E chỉ đáp khi đúng một đồng minh bị nhắm.

## Code

Đã code (29/11/2026) trong `packages/shared/src/content/heroes/seluna.ts`, mọi số đọc từ `BALANCE.seluna`; test ở
`packages/shared/src/content/heroes/seluna.test.ts`.

- Thánh Quang là stack `seluna.light` trên Seluna, phần Máu lẻ chưa đủ {p1} ở `seluna.healAcc`. Bị hạ mất {p5} (làm tròn xuống).
- **Như kit cũ:** nội tại nghe sự kiện `healed` của engine (mọi lần hồi, người hồi nào cũng được: Valbrand E, Mirri E, Rinka R, Táo
  của Malus...) và cộng lượng Máu thật được hồi của tướng phe mình vào bộ đếm; hook `beforeHeal` nhân **mọi** lần hồi phe mình nhận
  thêm {p2} mỗi Thánh Quang (mỗi Seluna sống trên phe nhân riêng). Hồi của phe địch không được nhân, không được đếm. Nội tại chỉ chạy
  khi Seluna còn sống.
- E dùng `cost` tính theo mục tiêu: chỉ chơi được khi mắt xích địch trên đỉnh chuỗi nhắm đúng một tướng (`topLinkIsSingleTarget`), mục
  tiêu nằm trong `aimedAtSide`, khác người dùng, và không bị Cô Lập (`blocksAllyHelp`). Trừ Máu trực tiếp (không phải sát thương, không
  qua Khiên).
- Đòn đánh thường thêm sát thương: nội tại nghe sự kiện `basicAttack` của tướng phe mình, so Máu sau đòn, rồi gây
  {p3 + p4 × Phép} (loại sát thương của người đánh) với nguồn là Seluna (`seluna.passive`), nên công hạ gục tính cho Seluna.
- Vai Trợ thủ: lần đầu được gọi ra sân, Seluna mang 1 lá Q và 1 lá E của mình lên tay (luật engine).

## Art

Màu: tím nhạt, vàng, trắng. Sừng hươu kết sao, váy thiên giới, cầm gậy sao. Card: `art/seluna/final/card.jpg`.
