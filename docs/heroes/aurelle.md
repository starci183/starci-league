# Aurelle, the Light Scholar

Nữ học viên học viện ánh sáng, pháp sư. Thay Lux của source cũ (`starci-league-2`, hero `lux`): tên, hình và chiêu là của mình. Vũ khí:
gậy phép ánh sáng, đầu gậy là một khối sáng hình mặt trời. Bản v2 (**thầy duyệt 02/12/2026**, "Duyệt cả 3"): giữ nội tại Học Ánh Sáng và
nút Tia Nắng của kit 01/12/2026; Q trói (Xích Chân), E đọc mana cả đội tiêu trong lượt, Tia Nắng gốc 300 → 260.

**USP: pháp sư duy nhất học từ mana cả đội tiêu: mỗi mana phe mình trả làm nàng mạnh vĩnh viễn, và cả lượt dồn mana rồi nàng chốt.**

**Lối chơi:** Aurelle là "người chốt lượt" của đội. Đồng đội tung chiêu trước: mỗi {p1} mana phe mình trả, nàng học {p2} Phép mãi mãi
(chết không mất). Cuối lượt nàng tung E **Cầu Quang Minh**: quả cầu sáng nặng thêm theo **mọi mana phe mình đã trả trong lượt này**, nên một
lượt đội dồn mana là một lượt E rất nặng. Q **Xích Ánh Sáng** là chiêu Nhanh dùng bất cứ lúc nào: dải sáng trói một địch (Xích Chân), dùng
trong lượt đối thủ để khóa kẻ sắp đánh (đòn đánh đang chờ của nó hụt), và mana trả cho nó cũng là bài học. R **Tia Nắng** không có lá:
nút riêng, 120 mana, 1 lần mỗi lượt; 120 mana đó dạy nàng 48 Phép **trước khi** tia nắng rơi xuống. Khác Lirien (dấu trên địch, phản
chiêu), Mirri (dùng R của địch), Cinderclaw (dùng lại Mộ), Velothur (tia ngẫu nhiên nổ dây chuyền), Rinka, Tiffany: chỉ Aurelle đọc
**mana**, của cả đội.

Vai: **Pháp sư** (mỗi lượt 1 lá Q/E tạm, 0 mana, 70% sức) · Máu 320 · Công 60 · Phép 0 (tăng dần) · Giáp 28 · Kháng 34.
Lá: **8 Q, 8 E, 0 R** (R là nút, không có lá). Mana trả từ bể chung. Luật chung: Q và E ngang sức (thầy, 02/12/2026); không trần tích
lũy; số đếm và thời gian theo X,Y; một lượt khống chế = một lượt của bên bị dính.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Học Ánh Sáng | | | | Khi phe của tướng này trả mana từ bể chung (bất kỳ đồng minh nào, kể cả tướng này, cả lúc Nhanh trong lượt đối thủ): cứ mỗi {p1} mana đã trả, tướng này nhận vĩnh viễn {p2} Phép (không giới hạn; phần lẻ chưa đủ {p1} được giữ cho lần sau). Bị hạ không mất Phép đã học. |
| Q | Xích Ánh Sáng | **Nhanh** (bất cứ lúc nào) | {q0} | 1 địch | Nhanh: dùng trong lượt bất kỳ bên nào, hoặc trả lời bất kỳ mắt xích nào. Chọn 1 tướng địch; gây {q1 + q2 × Phép} sát thương phép cho nó, rồi nếu nó còn sống: nó bị Xích Chân {q3} lượt (không đánh thường được; đòn đánh thường của nó đang chờ trên Chuỗi sẽ hụt). |
| E | Cầu Quang Minh | thường | {e0} | 1 địch | Chọn 1 tướng địch; gây {e1 + e2 × Phép} + {e3} × M sát thương phép cho nó. M = tổng mana phe bạn đã trả từ đầu lượt này của bạn tới lúc lá này giải quyết (kể cả giá của chính lá này, của Tia Nắng, của lá Nhanh). |
| R | Tia Nắng | thường, **nút riêng, không cần thẻ** | {r0} | 1 địch | Không có lá trong bộ bài: bấm nút trên tướng này, 1 lần mỗi lượt, trong Main Phase của phe bạn, khi bể có từ {r0} mana. Chọn 1 tướng địch; gây {r2 + r3 × Phép} sát thương phép cho nó. |

**Luật đi kèm (đã chốt khi code):**

- **M chỉ đếm lượt của phe Aurelle** và chỉ mana phe mình. Mana trả trong lượt đối thủ (Q Nhanh, lá Nhanh của đồng đội) vẫn dạy Phép,
  nhưng không cộng vào M. M về 0 ở đầu mỗi lượt của phe mình.
- **Luật chung mới (thầy, 02/12/2026): bị Xích Chân lúc giải quyết thì mắt xích Đánh thường hụt**, như Câm Lặng làm hụt mắt xích chiêu.
  Chạy cho mọi nguồn Xích Chân (Q của Aurelle, E của Brannoch, phép Xích Chân). Xích Chân không làm hụt chiêu.
- **Lá tạm của pháp sư** (0 mana, 70%): không dạy Phép (không trả mana); lá E tạm vẫn đọc M của lượt (nhân 70% như mọi sát thương của
  lá tạm). Q tạm vẫn Xích Chân trọn {q3} lượt (trạng thái không bị nhân).
- **Xích Chân** là khống chế: Malus ăn được (và dội nếu có cây), Thanh Tẩy gỡ được; chiêu tái chế (Vỏ của Cinderclaw) bỏ nó.
- Bỏ so với kit 01/12: Q 50 và E 135 cùng là "đánh 1 địch" không liên quan nội tại (trái luật Q ngang E).

## Tham số

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 320 / 60 / 0 / 28 / 34 | Chỉ số gốc |
| p1 | 5 | Số mana phe tiêu cho 1 bước học |
| p2 | 2 | Phép nhận vĩnh viễn mỗi bước học |
| q0 | 15 | Mana của Q |
| q1 | 110 | Q: sát thương gốc (v1 50: Q phải ngang E) |
| q2 | 0,5 | Q: hệ số Phép |
| q3 | 1 | Q: số lượt Xích Chân (X,Y) |
| e0 | 25 | Mana của E (v1 30: rẻ hơn để đội còn mana dồn trước) |
| e1 | 90 | E: sát thương gốc (v1 135) |
| e2 | 0,5 | E: hệ số Phép (v1 0,6) |
| e3 | 1 | E: sát thương thêm cho mỗi mana phe đã trả trong lượt (M) |
| r0 | 120 | Mana của R (giá cố định, thầy chốt) |
| r2 | 260 | R: sát thương gốc (v1 300, thầy duyệt hạ 02/12/2026) |
| r3 | 0,9 | R: hệ số Phép |

Các số nằm ở `BALANCE.aurelle` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.

Q và E ngang sức (mục tiêu chuẩn 420 Máu, Kháng 32, giảm còn ~76%):
- **Q:** 110 → 83 (20%) **+ Xích Chân 1 lượt**.
- **E một mình:** M = 25 (chính nó): 90 + 25 = 115 → 87 (21%). Đội trả trước 45 mana: M = 70, 160 → 121 (29%). E chỉ vượt dải 20-40%
  khi đội dồn rất nhiều mana trong một lượt (không trần, đúng ý).
- **R:** lần đầu (đã học 48 Phép từ chính 120 mana): 260 + 0,9 × 48 = 303 → 230 (55%), trong dải R 50-70%.

Nhịp mana: bể khởi đầu 80, chỉ hồi 5 mỗi lượt, nên một ván một phe tiêu khoảng 230 mana: Aurelle cuối ván khoảng 90 Phép. Lượt "dồn"
vì vậy hiếm và là quyết định của cả đội.

## Ví dụ (Phép 0 đầu ván, chưa tính Kháng)

- **Lượt dồn:** bể 80. Seluna tung Q (15), Mirri tung E (10): Aurelle học 10 Phép. Aurelle tung E (25): học thêm 10, Phép 20.
  M = 50. E gây 90 + 0,5 × 20 + 50 = **150**. Bể còn 30.
- **Q trong lượt đối thủ:** Valbrand (đấu sĩ) đánh không cần lá vào Aurelle. Aurelle nối Q lên Valbrand (15 mana): Q giải quyết trước,
  110 + 0,5 × 6 = **113** và Valbrand bị Xích Chân; mắt xích Đánh thường của hắn hụt, và hắn không đánh thường được nữa trong lượt đó.
- **Tia Nắng + E:** bể 150. Aurelle bấm Tia Nắng (120): học 48 Phép, tia 260 + 0,9 × 48 = **303**. Rồi E (25): học 10, Phép 58,
  M = 145: 90 + 29 + 145 = **264**. Hai chiêu 145 mana, gần cả bể: một lượt kết liễu hiếm.
- **Mồi câu chiêu:** Solenne (Đỡ đòn địch) đứng kề Velothur. Aurelle muốn Tia Nắng Velothur: tung Q lên Velothur trước; Solenne câu Q
  về mình (Q Xích Chân Solenne, lượt câu đã dùng), rồi Tia Nắng bay thẳng vào Velothur.

## Tương tác

- **Chuỗi và Nhanh:** Q là lá Nhanh duy nhất của nàng, nối được vào mọi mắt xích, kể cả Chuỗi của phe mình (tự lồng Chuỗi). Q lên kẻ
  có mắt xích Đánh thường đang chờ: đòn đó hụt. Tia Nắng và E là tốc độ thường: Chuỗi trống, lượt mình; đối thủ trả lời được (Clasp E vô
  hiệu Tia Nắng nhưng không cướp được gì: lá Tia Nắng là lá tạm).
- **Câu chiêu của Đỡ đòn:** Q, E, Tia Nắng đều "1 địch", nên Đỡ đòn địch đứng kề mục tiêu câu được một chiêu mỗi lượt. Đánh Q trước để
  ăn lượt câu là combo chủ ý.
- **Ô triệu hồi:** Q, E, R không nhắm được vật triệu hồi (cây của Malus).
- **Mirri copy Tia Nắng:** Bắt Chước giá {r0} + 20 = 140, đọc Phép (hay Công) của Mirri theo luật mượn. Học Ánh Sáng không chạy cho Mirri;
  mana Mirri trả dạy Aurelle chỉ khi hai nàng cùng phe.
- **Clasp cướp Q / E:** Clasp tung Xích Ánh Sáng (Nhanh, Xích Chân, sát thương phép của Clasp); E cướp đọc M **của phe Clasp**.
  Không có lá R để cướp.
- **Vỏ của Cinderclaw:** Vỏ E đọc M của phe Cinderclaw; Vỏ Q gây sát thương nhưng **không Xích Chân**.
- **Malus phe địch:** Táo ăn Xích Chân của Q; có cây thì Aurelle bị Xích Chân dội lại.
- **Cô Lập** (Kaszhra) lên Aurelle không chặn nội tại: mana đồng đội trả vẫn dạy nàng.

## Vì sao không trùng ai

| Pháp sư | Thứ mình ăn | Aurelle khác ở đâu |
|---|---|---|
| Lirien | Lăng Kính trên địch, E phản chiêu | Aurelle không đặt dấu lên địch, không phản; tài nguyên là mana |
| Mirri | R của địch đối diện | Mirri tiêu mana rẻ liên tục: là "giáo viên" tốt cho Aurelle, không trùng |
| Cinderclaw | lá chiêu trong Mộ phe mình | Cinderclaw ăn lá đã dùng; Aurelle ăn mana đã tiêu |
| Velothur | tia ngẫu nhiên, Phân Rã nổ lây | Aurelle chọn mục tiêu, không ngẫu nhiên, không nổ |
| Rinka | Hồ Ly Lướt: một lượt tăng chiêu sau mỗi lần đổi đường, không tích | Aurelle mạnh nhờ đội và lớn dần; Phép học không mất khi chết |
| Tiffany | R đếm đồng minh còn sống lúc giải quyết | Aurelle đếm mana, không đếm tướng |

Xích Chân còn ở Brannoch E: trạng thái chung, không phải cơ chế lõi của ai; lõi của Aurelle là mana.

## Vì sao chọn Aurelle (why pick me)

1. **Mạnh theo cả đội:** mỗi chiêu đồng đội tung là Aurelle học thêm Phép; không ai phải nhường mana.
2. **Vĩnh viễn:** Phép đã học không mất khi bị hạ.
3. **R không cần thẻ:** đủ 120 mana là bấm, mỗi lượt một lần.
4. **Q Nhanh khóa đòn đánh:** trói kẻ sắp đánh trong lượt đối thủ, đòn của nó hụt.
5. **E chốt lượt:** thưởng cho lượt cả đội dồn mana.

## Điểm yếu và cách khắc chế

- **Đầu ván yếu:** chưa có Phép; E yếu khi đội không tiêu mana trong lượt.
- **Tia Nắng ngốn bể:** 120 mana là cả đội nhịn chiêu nhiều lượt; bể hồi chậm (5 mỗi lượt).
- **Máu 320:** dồn sớm; Câm Lặng hay Choáng khóa cả Q lẫn nút Tia Nắng.
- **Đỡ đòn câu chiêu** ăn mất một chiêu mỗi lượt; **Malus** gỡ Xích Chân; Xích Chân không chặn chiêu.

## Code

Đã code (v2, 02/12/2026) trong `packages/shared/src/content/heroes/aurelle.ts`, mọi số đọc từ `BALANCE.aurelle`; test trong
`aurelle.test.ts`.

- **Nội tại** học từ sự kiện `manaSpent` (mỗi lần phe mình trả mana), cộng thẳng vào `unit.base.ap`; stack `aurelle.lumen` (dấu "Phép
  Đã Học", công khai) đếm số Phép đã học, phần mana lẻ nằm ở `aurelle.study`. Không có `onDeath`.
- **M** = `Player.manaSpentThisTurn` (engine): cộng ở mọi lần phe trả mana trong lượt của chính phe đó (`playSkill`, `playSpell`, nút
  Tia Nắng đi qua `playSkill`), về 0 trong `startTurn`. Hàm `manaThisTurn(world, unit)` đọc phe của người tung (chiêu cướp đọc phe kẻ cướp).
- **Q** đặt trạng thái chung `root` (`blocksAttacks`, `crowdControl`) {q3} lượt lăn X,Y. Luật hụt nằm ở engine (`resolveLink`): mắt xích
  `attack` có người đánh mang `blocksAttacks` thì hụt, log "Một mắt xích bị hụt: người đánh bị Xích Chân".
- **R** là **hành động tướng** `sunbeam` (`HeroDef.actions`, Main Phase): `run` đặt một lá Tia Nắng tạm lên tay rồi gọi `playSkill`, nên
  Chuỗi, trả mana, `manaSpent`, M và log chạy như mọi chiêu (bị từ chối thì rút lá tạm lại). 1 lần mỗi lượt theo `player.turnsTaken`
  (stack `aurelle.sunbeamTurn`). Không bao giờ có lá R nhờ `HeroDef.deckCopies: { R: 0 }`.
- **Bot:** bot mô phỏng từng nước rồi chấm trạng thái, nên E sau khi đội tiêu mana tự có giá trị cao hơn; không cần luật riêng.

## Art

Màu: trắng và vàng. Đồng phục học viện: áo trắng viền vàng, áo choàng ngắn, nơ vàng, váy ngắn xếp ly trắng, tất trắng. Card:
`art/aurelle/final/card.jpg`. Icon niêm phong vẫn hợp kit v2: P (sách hút ánh sáng), Q (dải sáng trói mũi giáo địch: khớp Xích Chân),
E (quả cầu mặt trời; nếu vẽ lại thì thêm vài dòng sáng từ ngoài khung đổ vào quả cầu: mana của đội), R (cột nắng). Xích Chân dùng hiệu
ứng khống chế chung và icon trạng thái trên thẻ, không VFX riêng.
