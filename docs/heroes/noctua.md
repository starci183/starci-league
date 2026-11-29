# Noctua, the Moth Lantern

Cô gái bướm đêm cầm kiếm kim và đèn lồng, đấu sĩ đánh lừa. Tướng mới, không thay ai.

**Lối chơi (bám kit cũ, cân bằng sau): soi rồi đâm, và khó bị đánh trúng.** Noctua treo đèn lên một địch (E): kẻ đó **Bị Chiếu**,
ăn thêm sát thương từ chính Noctua, và kiếm kim (Q) đâm kẻ Bị Chiếu đau hơn hẳn. Cánh mắt cú (nội tại) làm đòn đánh thường nhắm
Noctua có lúc trượt, nên đấu sĩ, sát thủ và xạ thủ đối diện cô thấy khó chịu. R thả đàn bướm phủ bụi: mọi địch **Mù**, đòn đánh
thường kế tiếp của chúng trượt. Khác Kaszhra (né cả mắt xích, Tàng Hình) và Pyrra (phản đòn): Noctua không né chắc chắn, cô làm
địch **đánh hụt** theo xác suất và theo lượt, còn sát thương của cô dồn vào một người đã bị soi.

Vai: **Đấu sĩ** (đánh thường 100% Công, nút Đánh không cần lá 66% mỗi lượt, đánh kẻ đối diện) · Máu 440 · Công 72 · Phép 0 · Giáp 32 ·
Kháng 30. Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung. Luật chung: Q luôn yếu hơn E; không có trần tích lũy.

Trạng thái mới:
- **Bị Chiếu** (id `lit`, trước gọi là "Soi"; đổi vì "Soi N" là từ khoá xem bài): kẻ mang chịu thêm {e1} sát thương **từ người đã
  chiếu nó** (mỗi người chiếu có dấu riêng). Q của bất kỳ ai đọc được dấu này. Không phải khống chế.
- **Mù** (id `blind`, trạng thái chung): đòn đánh thường kế tiếp của kẻ mang trượt hết mọi phát, rồi Mù mất. Chiêu không bị ảnh
  hưởng. Là khống chế (lá tái chế không gắn được).
- "Lượt" của một trạng thái là lượt của **phe mang nó**: trạng thái đếm lùi ở cuối lượt phe đó.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Owl Eyes | | | | Khi một đòn đánh thường của tướng địch sắp trúng tướng này (xét từng phát): có xác suất {p1} huỷ phát đó (chiêu không bị ảnh hưởng) |
| Q | Needle Thrust | thường | {q0} | 1 địch | Chọn 1 tướng địch; gây {q1 + q2 × Công} sát thương vật lý cho nó. Nếu nó đang Bị Chiếu (bởi bất kỳ ai): thêm {q3} vào hệ số Công của sát thương đó |
| E | Lantern Lure | thường | {e0} | 1 địch | Chọn 1 tướng địch; nó nhận Bị Chiếu {e2} lượt từ tướng này (thay dấu Bị Chiếu cũ của chính tướng này nếu có): nó chịu thêm {e1} sát thương từ tướng này |
| R | Moth Swarm | thường | {r0} | mọi địch | Mọi tướng địch bị Mù {r1} lượt: đòn đánh thường kế tiếp của chúng trượt mọi phát, rồi hết Mù (chiêu không bị ảnh hưởng) |

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 440 / 72 / 0 / 32 / 30 | Chỉ số gốc |
| p1 | 20% | Owl Eyes: tỉ lệ mỗi phát đòn đánh thường của địch trượt Noctua. **Số tạm: thầy nói "tính sau"** |
| q0 | 15 | Mana của Q |
| q1 | 65 | Q: sát thương gốc (40 → 65 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| q2 | 0,7 | Q: hệ số Công |
| q3 | 0,5 | Q: hệ số Công thêm khi mục tiêu Bị Chiếu |
| e0 | 25 | Mana của E |
| e1 | 30% | E: sát thương thêm mục tiêu chịu từ người chiếu (20% → 30% ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| e2 | 2 | E: số lượt Bị Chiếu (lượt của phe mục tiêu) |
| r0 | 50 | Mana của R (40 → 50 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| r1 | 1 | R: số lượt Mù (lượt của phe mục tiêu) |

Khi code, các số này vào `BALANCE.noctua` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.

Q yếu hơn E: Q là một nhát 115 (Công 72). E không tự gây sát thương nhưng nhân mọi thứ Noctua đánh vào mục tiêu trong 2 lượt: một
lượt "Q + nút Đánh không cần lá + 1 lá Đánh thường" là 115 + 48 + 72 = 235 khi chưa chiếu, 197 + 62 + 94 = 353 khi đã chiếu, tức E
cho thêm khoảng 118 mỗi lượt, 236 nếu kéo đủ 2 lượt. Sửa số thì giữ phần E cho thêm (q3 và e1) lớn hơn một nhát Q.

## Ví dụ (số đề xuất, Công 72, chưa đồ, chưa tính Giáp)

- **Q thường:** 65 + 0,7 × 72 = 115.
- **Q lên kẻ Bị Chiếu bởi đồng đội:** 65 + 1,2 × 72 = 151 (không có 30% vì không phải Noctua chiếu).
- **Combo một lượt, 40 mana:** E lên Valbrand, rồi Q: 151,4 × 1,3 = 197; nút Đánh không cần lá 0,66 × 72 × 1,3 = 62; một lá Đánh
  thường 72 × 1,3 = 94. Tổng 353, khoảng 88% Máu một tướng 400. Qua Giáp 36 của Valbrand (× 100/136): 145 + 45 + 69 = 259.
- **Owl Eyes:** Pyrra Súng Ráp bắn 2 phát 128 vào Noctua: mỗi phát 20% trượt, trung bình mất 205 thay vì 256.
- **R lúc địch sắp dồn:** đối thủ có Pyrra, Valbrand, Kaszhra. Moth Swarm: lá Đánh thường đầu tiên của mỗi người trong lượt tới
  trượt hết (Pyrra mất 1–2 phát 128, Kaszhra mất 1 đòn 200% Công). Chiêu của chúng vẫn trúng.

## Khi bị copy hoặc bị cướp

- **Mirri copy R:** mọi địch của Mirri bị Mù như thường. Copycat luôn Quick, nên tung trong lượt đối thủ thì Mù hết ở cuối chính
  lượt đó (đòn kế tiếp trong lượt đó vẫn trượt).
- **Clasp cướp Q:** đọc dấu Bị Chiếu của bất kỳ ai, nên Q cướp được vẫn có phần thêm. **Clasp cướp E:** mục tiêu Bị Chiếu **bởi
  Clasp**, chịu thêm 30% từ Clasp, không phải từ Noctua. Dấu của Noctua (nếu có) giữ nguyên bên cạnh.
- **Cinderclaw (Vỏ, không khống chế):** Q và E chạy đủ (Bị Chiếu không phải khống chế); R tái chế không gắn Mù, nên không làm gì.
- **Owl Eyes là nội tại:** chỉ Noctua có, kẻ mượn chiêu không né được.
- Chiêu mượn đọc Công theo luật mượn 1 (max(Công, Phép) của người tung) và đổi loại sát thương theo người tung.

## Vì sao chọn Noctua (why pick me)

1. **Đấu sĩ khó đánh trúng.** Đấu sĩ, sát thủ, xạ thủ sống bằng đòn đánh thường: trước Noctua, cứ 5 phát thì trung bình 1 phát
   trượt, cộng R làm cả đội địch trượt thêm một đòn.
2. **Soi một người, cả đội cùng đâm.** Bị Chiếu cho Q của mọi người (Clasp cướp Q, Mirri) phần thêm; với chính Noctua thì mọi đòn
   và chiêu đau thêm 30%.
3. **R phòng thủ cả đội rẻ:** 50 mana, xoá một lượt đòn đánh thường của cả bàn đúng lúc địch định dồn. Hợp với đồng đội ít Máu
   (Pyrra, Aurelle) đứng gần.
4. **Combo dễ hiểu, dễ đo:** E rồi Q rồi đánh, gần 90% Máu một tướng trong một lượt.

## Điểm yếu và cách khắc chế

- **Pháp sư và chiêu:** Owl Eyes chỉ làm trượt đòn đánh thường; Lirien, Velothur, Cinderclaw đánh bằng chiêu thì không trượt.
  Mù cũng không chặn chiêu.
- **Ngẫu nhiên:** 20% là xác suất, có lượt không phát nào trượt.
- **E không gây sát thương:** E rồi bị Câm Lặng (Valbrand Q) hay bị Choáng là mất nhịp; chiêu gỡ hiệu ứng (Malus) xoá Bị Chiếu.
- **Bị Chiếu đếm theo lượt của phe địch:** vào cuối vòng, phe địch đi hai lượt liền (vòng sau họ đi trước), dấu có thể hết trước
  lượt thứ hai của Noctua.
- **Máu 440, không hồi máu, không Khiên:** bị dồn bằng chiêu là chết như một đấu sĩ thường.

## Code

Đã code (29/11/2026) trong `packages/shared/src/content/heroes/noctua.ts`, mọi số đọc từ `BALANCE.noctua`, test trong
`noctua.test.ts` (Q thường / Bị Chiếu bởi người khác / bởi Noctua, E và thời hạn, Owl Eyes 500 phát, R Mù rồi hết).
- **Owl Eyes:** `beforeHitTaken` trên Noctua: mỗi phát không có id chiêu (đòn đánh thường) từ địch, tung `random` của state < p1
  thì huỷ phát đó. Tính **theo từng phát** (đòn nhiều phát của Tốc Đánh thì mỗi phát tung riêng), không theo cả lá.
- **Bị Chiếu** (`lit`, `harmful`, `perSource`): trạng thái của Noctua, engine giữ một dấu riêng cho mỗi người chiếu (`sourceUid`) và
  chạy hook một lần mỗi kẻ mang; `beforeHitTaken` nhân e1 khi nguồn là người chiếu. E tung lại thì làm mới dấu của chính người tung
  (`removeStatus` theo nguồn rồi `applyStatus`).
- **Mù** (`blind`) thêm vào `content/base.ts` như trạng thái chung (`crowdControl`): `beforeHitDealt` huỷ mọi phát đánh thường của
  kẻ mang, hết khi có sự kiện `basicAttack` của nó, hoặc hết thời hạn.
- Không cần sửa engine. Lệch so với thẻ cũ: "treo đèn vào 1 đường" thành 1 địch (luật Yu-Gi-Oh), 25% mọi đòn thành 20% chỉ đòn
  đánh thường (đề xuất AUDIT, số tạm), "Soi" thành "Bị Chiếu".

Hình mẫu: `art/noctua/ref-owner.jpg`.

## Art

Màu: bạc xám, vàng, ánh đèn ấm. Card: `art/noctua/final/card.jpg`.
