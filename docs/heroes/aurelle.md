# Aurelle, the Light Scholar

Nữ học viên học viện ánh sáng, pháp sư. Thay Lux của source cũ (`starci-league-2`, hero `lux`): giữ cơ chế, tên, hình và chiêu là của
mình. Vũ khí: gậy phép ánh sáng, đầu gậy là một khối sáng hình mặt trời.

**Lối chơi (kit mới của thầy, 01/12/2026): pháp sư "học" từ bể mana chung.** Mỗi khi phe mình tiêu mana (bất kỳ ai tiêu, kể cả
Aurelle), Aurelle học thêm **Phép** và giữ **vĩnh viễn**, bị hạ cũng không mất. Vì mana là bể chung, đội càng tung chiêu thì Aurelle
càng mạnh. Q là tia sáng nhỏ dùng **Nhanh bất cứ lúc nào**, E là đòn chính. R Sunbeam **không cần thẻ**: Aurelle có một **nút riêng**,
mỗi lượt bấm được 1 lần, tốn đúng 120 mana.

Vai: **Pháp sư** · Máu 320 · Công 60 · Phép 0 (tăng dần nhờ nội tại) · Giáp 28 · Kháng 34. Lá trong bộ: **8 Q, 8 E, 0 R** (R là nút,
không có lá). Mana trả từ bể chung. Luật chung: Q luôn yếu hơn E; không có trần tích lũy; số đếm theo đơn vị X,Y.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Lumen Study | | | | Khi phe của tướng này trả mana từ bể chung (bất kỳ đồng minh nào, kể cả tướng này): cứ mỗi {p1} mana đã trả, tướng này nhận vĩnh viễn {p2} Phép (không giới hạn; phần lẻ chưa đủ {p1} được giữ cho lần sau). Bị hạ không mất Phép đã học. |
| Q | Light Bind | **Nhanh** (bất cứ lúc nào) | {q0} | 1 địch | Nhanh: dùng được trong lượt đối thủ hoặc để trả lời bất kỳ mắt xích nào. Chọn 1 tướng địch; gây {q1 + q2 × Phép} sát thương phép cho nó. |
| E | Lucent Orb | thường | {e0} | 1 địch | Chọn 1 tướng địch; gây {e1 + e2 × Phép} sát thương phép cho nó. |
| R | Sunbeam | thường, **nút riêng, không cần thẻ** | {r0} | 1 địch | Không có lá trong bộ bài: bấm nút trên tướng này, 1 lần mỗi lượt, trong Main Phase của phe bạn, khi bể có từ {r0} mana. Chọn 1 tướng địch; gây {r2 + r3 × Phép} sát thương phép cho nó. |

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 320 / 60 / 0 / 28 / 34 | Chỉ số gốc |
| p1 | 5 | Số mana phe tiêu cho 1 bước học |
| p2 | 2 | Phép nhận vĩnh viễn mỗi bước học |
| q0 | 15 | Mana của Q |
| q1, q2 | 50, 0,5 | Q: sát thương gốc, hệ số Phép |
| e0 | 30 | Mana của E |
| e1, e2 | 135, 0,6 | E: sát thương gốc, hệ số Phép |
| r0 | 120 | Mana của R (giá cố định, thầy chốt) |
| r2, r3 | 300, 0,9 | R: sát thương gốc, hệ số Phép |

Khi code, các số này vào `BALANCE.aurelle` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.

Vì sao các số này: bể chung khởi đầu 80 và chỉ hồi 5 mỗi lượt, nên cả ván một phe tiêu khoảng 230 mana. Với {p2} = 2 Phép mỗi 5 mana,
cuối ván Aurelle có khoảng 90 Phép, cỡ một món đồ Phép lớn; {p2} = 1 thì chỉ khoảng 45, quá ít để là bản sắc của nàng. R 120 mana bằng
1,5 bể khởi đầu, gấp đôi giá một lá R thường, nên đánh nhỉnh hơn R lá của pháp sư khác (Rinka 285 + 0,7 × Phép, 60 mana) và vẫn trong dải
R của docs/BALANCE.md: 300 sát thương phép qua 32 Kháng còn 227, khoảng 54% Máu tham chiếu 420.

Q yếu hơn E: Q 50 sát thương (cái giá của việc dùng Nhanh bất cứ lúc nào), E 135.

## Ví dụ (chưa tính Kháng)

| Lúc | Phép đã học | Q | E | R (đã cộng 48 Phép từ chính 120 mana của nó) |
|---|---|---|---|---|
| Đầu ván | 0 | 50 | 135 | 343 |
| Đội đã tiêu 100 mana | 40 | 70 | 159 | 379 |
| Sau 1 lần Sunbeam (đã tiêu 220) | 88 | 94 | 188 | 422 |

- **Sunbeam tự dạy:** 120 mana của chính Sunbeam cũng là mana phe tiêu: trả xong là nàng có thêm 48 Phép, **trước khi** tia sáng gây sát
  thương. Đầu ván: 300 + 0,9 × 48 = **343** sát thương phép.
- **Q trong lượt đối thủ:** địch tung chiêu vào một đồng minh, Aurelle trả lời bằng Q vào kẻ đó: 15 mana, nàng học 6 Phép, Q gây
  50 + 0,5 × 6 = **53**.

## Khi bị copy hoặc bị cướp

- **Phép đã học là chỉ số của Aurelle:** chiêu mượn đọc Phép (hoặc Công) của kẻ tung theo luật mượn, không có phần thưởng riêng nào.
- **Mirri copy Sunbeam:** Mirri trả giá R của Aurelle {r0} + 20 (giá Copycat) = 140 mana; chiêu copy đi qua lá Copycat của Mirri, không
  dùng nút. Mana Mirri trả là mana phe Mirri tiêu (Aurelle cùng phe thì học từ đó).
- **Cướp hoặc tái chế R:** Aurelle không có lá R trong bộ bài, mộ, hay lá tạm (lá tạm của pháp sư và lá miễn phí của đồ chỉ ra Q hoặc E
  của nàng), nên không có lá R để cướp hay nhặt lại.
- **Mana phe địch tiêu không tính:** Aurelle chỉ học từ phe mình.

## Vì sao chọn Aurelle (why pick me)

1. **Mạnh theo cả đội.** Mỗi chiêu đồng đội tung là Aurelle học thêm Phép; không ai phải nhường mana cho nàng.
2. **Vĩnh viễn.** Phép đã học không mất khi bị hạ; cuối ván mọi chiêu của nàng đều to.
3. **R không cần thẻ.** Không phải chờ bốc lá R: đủ 120 mana là bấm, mỗi lượt một lần.
4. **Q Nhanh bất cứ lúc nào:** kết liễu hay đánh trả trong lượt đối thủ, không cần bị nhắm.

## Điểm yếu và cách khắc chế

- **Đầu ván yếu:** chưa có Phép; Q và E chỉ là số gốc.
- **R ăn bể chung:** 120 mana là cả đội nhịn chiêu nhiều lượt; bể hồi chậm (5 mỗi lượt).
- **Máu 320:** dồn sớm; Câm Lặng hay Choáng khóa cả nút Sunbeam. Clasp E vô hiệu được Sunbeam đang trên Chuỗi (nút vẫn đi qua Chuỗi).

## Code

Đã code lại (01/12/2026) trong `packages/shared/src/content/heroes/aurelle.ts`, mọi số đọc từ `BALANCE.aurelle`; test trong
`aurelle.test.ts`. Nội tại học từ sự kiện `manaSpent` (mỗi lần phe mình trả mana), cộng thẳng vào `unit.base.ap`; stack `aurelle.lumen`
(dấu "Phép Đã Học", công khai) đếm số Phép đã học, phần mana lẻ nằm ở `aurelle.study`. Không có `onDeath`.
R là **hành động tướng** `sunbeam` (`HeroDef.actions`, Main Phase): `options` liệt kê các tướng địch chọn được; `run` đặt một lá
Sunbeam tạm lên tay rồi gọi `playSkill`, nên Chuỗi, trả mana, `manaSpent` và log chạy như mọi chiêu (bị từ chối thì rút lá tạm lại).
Giới hạn 1 lần mỗi lượt theo `player.turnsTaken` (stack `aurelle.sunbeamTurn`, như Nhặt Vỏ của Cinderclaw). Không bao giờ có lá R nhờ
`HeroDef.deckCopies: { R: 0 }` (đọc qua `cardSlots`); ô có 0 lá không ra lá chiêu của Draw Phase (owner, 2026-12-02), lá tạm của pháp sư hay lá miễn phí của đồ. Bot thấy
nút qua `options`; client cocos hiện nút "Sunbeam: <tướng địch>" khi bấm vào Aurelle (giao diện hành động tướng chung).

## Art

Màu: trắng và vàng. Đồng phục học viện: áo trắng viền vàng, áo choàng ngắn, nơ vàng, váy ngắn xếp ly trắng, tất trắng. Card:
`art/aurelle/final/card.jpg` (đã đúng concept anime).
