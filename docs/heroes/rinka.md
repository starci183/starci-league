# Rinka, the Spirit Fox

Cô cáo linh hồn nhiều đuôi, pháp sư cơ động tích Tinh Hoa. Thay Ahri của source cũ (`starci-league-2`, hero `ahri`): giữ cơ chế
Tinh Hoa, đổi chỗ với đồng minh và Say Mê; tên, hình và chiêu là của mình. Vũ khí: quạt giấy và lửa hồ ly.

**Lối chơi (đề xuất, chờ thầy chốt): hồ ly hút hồn một kẻ.** Mỗi đòn đánh, mỗi chiêu và mỗi lần đổi đường cho Rinka 1 **Tinh Hoa**
(không trần). Tinh Hoa làm chiêu đau hơn, đòn đánh thường nặng hơn và **nhanh hơn** (Tốc Đánh): cuối ván Rinka bắn 2 đến 3 phát lửa
hồ ly mỗi lá Đánh thường. R **Enthrall** mê hoặc 1 địch bất kỳ và **kéo nó về đứng đối diện Rinka**. Từ đó nó là "con mồi": đánh
Rinka yếu hẳn đi, còn mỗi sát thương Rinka gây lên nó lại hồi máu cho nàng. Sau đó người chơi chọn: ở lại đấu tay đôi bằng đòn đánh
nhanh, hay dùng E **đổi chỗ** với một đồng minh để trao con mồi cho đấu sĩ phe mình (Mordrek, Valbrand chỉ đánh kẻ đối diện).
Khác Aurelle (học từ mana cả đội, dồn chiêu): Rinka mạnh lên từ chính hành động của mình và thiên về đòn đánh thường.

Vai: **Pháp sư** (đánh thường 100% Công, sát thương phép, đánh kẻ đối diện) · Máu 340 · Công 70 · Phép 0 · Giáp 28 · Kháng 30 ·
Tốc Đánh 100%. Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung.
Luật chung: Q luôn yếu hơn E; không có trần tích lũy; số đếm theo đơn vị X,Y.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Essence | | | | Khi tướng này đánh thường, tung một chiêu, hoặc đổi đường (bằng E, Tốc Biến, hoặc chiêu khiến nó đổi chỗ): đặt {p1} dấu Tinh Hoa lên tướng này (không giới hạn). Liên tục: Q, E, R của tướng này gây thêm {p2} sát thương cho mỗi dấu Tinh Hoa; mỗi phát đòn đánh của tướng này gây thêm {p3} sát thương phép cho mỗi dấu Tinh Hoa; tướng này có thêm {p4} Tốc Đánh cho mỗi dấu Tinh Hoa. Khi tướng này bị hạ: mất {p5} số dấu Tinh Hoa (làm tròn xuống). |
| Q | Fan Gust | thường | {q0} | 1 địch | Chọn 1 tướng địch; gây {q1 + q2 × Phép} sát thương phép (cộng phần Tinh Hoa) cho nó, rồi nếu nó còn sống: gây {q3} Máu đã mất của nó sát thương chuẩn cho nó. |
| E | Spirit Swap | thường | {e0} | 1 đồng minh khác | Chọn 1 tướng đồng minh khác; tướng này đổi chỗ với nó, rồi nếu có tướng địch đối diện tướng này ở chỗ mới và nó không Tàng Hình: gây {e1 + e2 × Phép} sát thương phép (cộng phần Tinh Hoa tính trước khi đổi chỗ) cho tướng đó. |
| R | Enthrall | thường | {r0} | 1 địch | Chọn 1 tướng địch; gây {r1 + r2 × Phép} sát thương phép (cộng phần Tinh Hoa) cho nó, rồi nó bị Say Mê (không hết hạn, người gắn là tướng này); bỏ Say Mê của tướng này trên mọi tướng khác, rồi kéo nó về đường đối diện tướng này. |

**Say Mê (`charm`, trạng thái mới, có nguồn).** Nằm trên 1 địch và ghi **người gắn**. Mọi phần của nó chạy cho người gắn, ai gắn
cũng vậy (Rinka, Mirri copy R, kẻ cướp lá R):
- **Kéo:** khi được gắn, kẻ Say Mê dời về đường đối diện người gắn. Đường đó có địch sống thì hai địch đổi chỗ; đường trống thì dời
  vào; đường có tướng chết (đang giữ chỗ) thì không kéo. Đã đứng đối diện thì không dời.
- **Mê:** kẻ Say Mê gây ít hơn **{r3}** sát thương lên người gắn (mọi đòn và chiêu).
- **Hút hồn:** người gắn hồi **{r4}** sát thương mình gây lên kẻ Say Mê (đòn hay chiêu).
- **Không hết hạn.** Mất khi kẻ mang bị hạ, khi người gắn bị hạ, hoặc khi bị Thanh Tẩy. Mỗi người gắn giữ **1** kẻ Say Mê: gắn kẻ
  mới thì kẻ cũ hết. Hai người gắn khác nhau (Rinka và Mirri) giữ hai Say Mê riêng.

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 340 / 70 / 0 / 28 / 30 | Chỉ số gốc |
| Tốc Đánh | 100% | Tốc Đánh gốc |
| p1 | 1 | Tinh Hoa mỗi lá Đánh thường, mỗi chiêu, mỗi lần đổi đường (X,Y) |
| p2 | 2 | Mỗi Tinh Hoa: sát thương cộng vào Q, E, R |
| p3 | 1 | Mỗi Tinh Hoa: sát thương phép cộng vào mỗi phát đánh thường |
| p4 | 3% | Mỗi Tinh Hoa: Tốc Đánh cộng thêm |
| p5 | 50% | Phần Tinh Hoa mất khi bị hạ |
| q0 | 15 | Mana của Q |
| q1, q2 | 110, 0,5 | Q: sát thương gốc, hệ số Phép (q1 45 → 110 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| q3 | 5% | Q: phần Máu đã mất của mục tiêu thành sát thương chuẩn |
| e0 | 30 | Mana của E |
| e1, e2 | 150, 0,6 | E: sát thương gốc, hệ số Phép (e1 80 → 150 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| r0 | 60 | Mana của R |
| r1, r2 | 285, 0,7 | R: sát thương gốc, hệ số Phép (r1 180 → 285 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| r3 | 40% | Say Mê: phần sát thương kẻ Say Mê gây lên người gắn bị giảm |
| r4 | 20% | Say Mê: phần sát thương người gắn gây lên kẻ Say Mê được hồi lại |

Khi code, các số này vào `BALANCE.rinka` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Số đầu lấy từ `ahri.data.ts` và bản V3 của Ahri (Q gốc, % Máu đã mất, mana Q/E rẻ), hạ mỗi Tinh Hoa từ 6 xuống 2 vì Tinh Hoa không
trần và nay cộng cả vào Tốc Đánh lẫn đòn đánh. R gốc nâng từ 70 lên 180 cho đúng dải chiêu cuối (50-70% Máu khi có Tinh Hoa), rồi lên 285 ở lượt cân bằng 29/11 (xem docs/BALANCE.md).
Say Mê cũ (+25% sát thương từ Ahri, −25% lên Ahri) nằm trong nội tại nên Mirri copy không được gì; nay thành trạng thái có nguồn.

Q yếu hơn E: Q 110 + {q3} Máu đã mất (lên tướng 550 Máu còn 1 Máu cũng chỉ 110 + 27 = 137), E 150. Tinh Hoa cộng như nhau vào cả hai.

## Ví dụ (Phép 0, chưa tính Kháng)

Rinka tích khoảng **3 Tinh Hoa mỗi lượt** (1 Q, 1 E là 2 Tinh Hoa, 1 lá Đánh thường).

| Vòng | Tinh Hoa | Q (mục tiêu mất 200 Máu) | E | R | Một lá Đánh thường |
|---|---|---|---|---|---|
| 1 | 0 | 110 + 10 = 120 | 150 | 285 | 70 × 1 phát = 70 |
| 8 | 24 | 110 + 48 + 10 = 168 | 198 | 333 | (70 + 24) = 94 mỗi phát, Tốc Đánh 172%: 1 phát chắc + 72% phát 2, trung bình 162 |
| 12 | 36 | 192 | 222 | 357 | 106 mỗi phát, Tốc Đánh 208%: 2 phát chắc + 8% phát 3, khoảng 220 |

- **Hút hồn ở vòng 8:** R kéo xạ thủ địch (Công 85, đánh 150% = 128) về đối diện. Mỗi đòn nó đánh Rinka còn 128 × 0,6 = 77. Rinka
  đánh nó trung bình 162 mỗi lá, hồi 32; Q 168 hồi thêm 34.
- **Trao con mồi:** lượt sau Rinka E đổi chỗ với Mordrek. Kẻ Say Mê giờ đứng trước Mordrek (hắn chỉ đánh kẻ đối diện), Rinka đứng
  trước kẻ mới và E đánh nó 198. Say Mê vẫn còn: Q của Rinka lên con mồi vẫn hút hồn.

## Khi bị copy hoặc bị cướp

- **Tinh Hoa là nội tại của Rinka:** chiêu mượn không cộng Tinh Hoa, không cho Tinh Hoa, đòn đánh của kẻ khác không nhanh lên.
- **Mirri copy Enthrall** (Rinka đứng đối diện Mirri): giá 60 + 20 = 80 mana. Chiêu đọc max(Công, Phép) của Mirri (62): (285 +
  0,7 × 62) × 1,2 = 394, nạp vào Gương. **Say Mê ghi người gắn là Mirri**: kẻ đó đánh Mirri yếu đi {r3}, Mirri hút hồn {r4}, và nó bị
  kéo về **đối diện Mirri**. Vì Copycat chỉ copy kẻ đối diện, Mirri dùng cú kéo này để đưa tướng có R tốt nhất về trước mặt cho lần
  copy sau. Rinka bị đổi chỗ đi nơi khác nếu kẻ bị kéo không phải nàng.
- **Clasp cướp Q:** Clasp tung Fan Gust theo luật mượn, trả từ bể phe Clasp. **Clasp cướp E:** Clasp đổi chỗ với đồng minh của hắn,
  kẻ đối diện chỗ mới của Clasp chịu sát thương.
- **Cinderclaw tái chế Q, E, R của Rinka** (đồng đội): Q và E chạy thường. R chỉ gây sát thương: Say Mê tính là khống chế (như thẻ
  Cinderclaw ghi), nên không gắn và không kéo.

## Vì sao chọn Rinka (why pick me)

1. **Pháp sư đánh tay.** Tinh Hoa không trần làm đòn đánh thường nhanh dần; cuối ván một lá Đánh thường là 2 đến 3 phát lửa hồ ly.
2. **Chọn đối thủ cho mình.** R kéo kẻ nguy hiểm nhất về trước mặt, nó đánh nàng yếu đi 40% và mỗi đòn nàng gây lại hồi máu.
3. **Xếp lại bàn.** E đổi chỗ chọn kẻ đối diện mới; sau R thì trao con mồi cho đấu sĩ phe mình. Mỗi lần đổi chỗ là thêm Tinh Hoa.
4. **R vẫn có ích ở tay Mirri:** Say Mê chạy cho người gắn, nên đội có Mirri cũng kéo được địch về trước mặt Mirri.

## Điểm yếu và cách khắc chế

- **Đầu ván yếu:** chưa có Tinh Hoa thì đòn đánh chỉ 70 một phát.
- **Máu 340, Giáp 28:** dồn sớm; bị hạ mất nửa Tinh Hoa và **mất luôn Say Mê**.
- **Kéo là con dao hai lưỡi:** kéo đấu sĩ địch về trước mặt thì nó đánh thẳng vào Rinka (dù yếu đi 40%). Đường đối diện có tướng chết
  thì không kéo được.
- **E cần đồng minh sống** để đổi chỗ, và có thể đẩy đồng minh vào thế xấu.
- **Thanh Tẩy** gỡ Say Mê. Borvik E hứng thay chiêu đơn mục tiêu. Clasp E vô hiệu được R 60 mana.

## Code

Đã code: `packages/shared/src/content/heroes/rinka.ts`, số trong `BALANCE.rinka`, test ở `rinka.test.ts`.
- **Tinh Hoa** là stack `rinka.essence` trên Rinka: +{p1} (X,Y) mỗi sự kiện `basicAttack` của nàng, mỗi `skillResolved` nàng tung và
  mỗi `unitMoved` của nàng (E, bị đồng đội hay địch đổi chỗ). Tốc Đánh: hook `attackSpeedBonus` của nội tại cộng {p4} × Tinh Hoa vào đòn
  của chính nàng; `base.attackSpeed` giữ 100% gốc (engine cộng mọi nguồn khi đòn giải quyết, nên Gió Thuận của Zephyra cộng dồn được).
  +{p3} mỗi phát đánh thường ở `beforeHitDealt` (`skillId === null`). Bị hạ mất floor({p5} × Tinh Hoa). Chiêu mượn không được cộng.
- **Q** `oneEnemy`: phép, rồi {q3} Máu đã mất **đọc sau luồng gió** thành sát thương chuẩn.
- **E** `oneAlly`, chọn chính mình thì không dùng được (`swapLanes`). Sát thương tính Tinh Hoa **trước** lần đổi chỗ (Tinh Hoa của
  lần đổi tính từ chiêu sau). Kẻ đối diện đang Tàng Hình thì không trúng.
- **Say Mê** là trạng thái `charm` (`crowdControl`, `harmful`, `perSource`), đăng ký trong plugin `heroes`, mọi phần đọc `sourceUid`. R
  gắn bằng `ctx.status`: engine giữ một bản cho mỗi người gắn, nên Rinka và Mirri giữ được hai Say Mê riêng trên một kẻ, và hook chỉ
  chạy một lần mỗi kẻ mang (bỏ được hai bộ chặn trùng cũ). Lần tung `recycled` không gắn (engine bỏ trạng thái `crowdControl`) nên cũng
  không kéo. Gắn xong thì người gắn bỏ con mồi cũ (`removeStatus` theo nguồn) và kéo con mồi bằng `pullToLane` (engine không có
  `onApply`). Người gắn chết thì Say Mê của người đó hết (`removeStatus`). "Không hết hạn" là `turns = Number.MAX_SAFE_INTEGER`
  (Infinity không qua được JSON).
- Không lệch số nào so với bảng.

## Art

Màu: đỏ son, trắng, vàng. Tai cáo, nhiều đuôi trắng đầu đỏ, kimono ngắn, quạt giấy. Card: `art/rinka/final/card.jpg`.
