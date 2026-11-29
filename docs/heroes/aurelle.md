# Aurelle, the Light Scholar

Nữ học viên học viện ánh sáng, pháp sư. Thay Lux của source cũ (`starci-league-2`, hero `lux`): giữ cơ chế, tên, hình và chiêu là của
mình. Vũ khí: gậy phép ánh sáng, đầu gậy là một khối sáng hình mặt trời.

**Lối chơi (thầy duyệt 29/11/2026): pháp sư "học" từ bể mana chung.** Mỗi khi phe mình tiêu mana (bất kỳ ai tiêu, kể cả Aurelle),
Aurelle học được **Ánh Sáng**. Ánh Sáng không trần và cộng sát thương cho mọi chiêu của nàng. Vì mana là bể chung, đội càng tung chiêu
đắt (Copycat của Mirri, E 80 mana của Lirien, R của Cinderclaw) thì Aurelle càng mạnh. Cuối ván, R Sunbeam cho chọn chi bao nhiêu mana
thì đau bấy nhiêu.

Vai: **Pháp sư** · Máu 320 · Công 60 · Phép 0 · Giáp 28 · Kháng 34. Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung.
Luật chung: Q luôn yếu hơn E; không có trần tích lũy; số đếm theo đơn vị X,Y.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Lumen Study | | | | Mỗi **{p1} mana** phe mình tiêu, Aurelle học **1 Ánh Sáng**. Mỗi Ánh Sáng: mọi chiêu của Aurelle **+{p2} sát thương**. Không trần; bị hạ mất **{p3}** số Ánh Sáng |
| Q | Light Bind | **Quick khi Aurelle bị nhắm** | {q0} | kẻ đang nhắm | Dải sáng quấn kẻ đang nhắm Aurelle: {q1 + q2 × Phép} sát thương phép (+ Ánh Sáng), Aurelle nhận Khiên {q3 + q4 × Phép} |
| E | Lucent Orb | thường | {e0} | 1 địch | Quả cầu sáng vỡ chói: {e1 + e2 × Phép} sát thương phép (+ Ánh Sáng). Từ **{e3} Ánh Sáng** trở lên: **Choáng {e4} lượt** |
| R | Sunbeam | thường | **chọn {r0} đến {r1}** (bước {r5}) | 1 địch | Aurelle chọn chi bao nhiêu mana: cột nắng {r2 + r3 × Phép} + **{r4} mỗi mana đã chi** (+ Ánh Sáng). Mana chi cho R cũng thành Ánh Sáng |

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 320 / 60 / 0 / 28 / 34 | Chỉ số gốc |
| p1 | 5 | Số mana phe tiêu để học 1 Ánh Sáng |
| p2 | 1 | Sát thương mỗi Ánh Sáng cộng vào mọi chiêu |
| p3 | 50% | Phần Ánh Sáng mất khi bị hạ |
| q0 | 15 | Mana của Q |
| q1, q2 | 50, 0,5 | Q: sát thương gốc, hệ số Phép |
| q3, q4 | 50, 0,4 | Q: Khiên gốc, hệ số Phép |
| e0 | 30 | Mana của E |
| e1, e2 | 135, 0,6 | E: sát thương gốc, hệ số Phép |
| e3 | 40 | E: số Ánh Sáng để Choáng |
| e4 | 1 | E: số lượt Choáng |
| r0, r1, r5 | 40, 120, 10 | R: chi ít nhất, nhiều nhất, theo bước 10 mana |
| r2, r3 | 150, 0,7 | R: sát thương gốc, hệ số Phép |
| r4 | 1,7 | R: sát thương mỗi mana đã chi |

Khi code, các số này vào `BALANCE.aurelle` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Số đầu lấy theo file balance của Lux cũ (`lux.data.ts`), riêng p2 tăng từ 0,5 lên 1 vì bể mana giờ dùng chung cả đội. Lượt cân bằng 29/11 (xem docs/BALANCE.md): q1 40 → 50, e1 80 → 135,
r2 70 → 150, r4 1,6 → 1,7.

Q yếu hơn E: Q 50 sát thương kèm Khiên 50 (phản ứng), E 135 và có Choáng từ 40 Ánh Sáng.

## Ví dụ (Phép 0, chưa tính Kháng)

Một ván 5v5: bể chung hồi 20 mana mỗi lượt, đội tiêu gần hết, khoảng **4 Ánh Sáng mỗi lượt**.

| Vòng | Ánh Sáng | Q | E | R chi 120 mana |
|---|---|---|---|---|
| 3 | 12 | 62 | 147 | 150 + 204 + 12 = 366 |
| 8 | 32 | 82 | 167 | 386 |
| 12 | 48 | 98 | 183, **Choáng** | 402, sau đó +24 Ánh Sáng |

Đội có Mirri (Copycat = R bị copy + 20) hay Lirien (E 80 mana) đẩy Ánh Sáng nhanh hơn nhiều.

## Khi bị copy hoặc bị cướp

- **Ánh Sáng là nội tại của Aurelle:** chiêu mượn không cộng Ánh Sáng, và E mượn không Choáng (kẻ tung không có Ánh Sáng).
- **Mirri copy Sunbeam:** Mirri chọn chi {r0} đến {r1} mana, trả mức đó + 20 (giá Copycat); mana Mirri chi vẫn là mana phe Mirri tiêu.
- **Mana phe địch tiêu không tính:** Aurelle chỉ học từ phe mình.

## Vì sao chọn Aurelle (why pick me)

1. **Mạnh theo cả đội.** Mỗi chiêu đồng đội tung là Aurelle học thêm; không ai phải nhường mana cho nàng.
2. **Không trần.** Cuối ván mỗi Q, E cộng vài chục sát thương; E Choáng.
3. **R linh hoạt.** Ít mana thì bắn nhỏ để kết liễu, dư mana thì dồn 120 vào một người.
4. **Q Quick tự vệ:** bị sát thủ nhắm thì có ngay Khiên và đánh trả.

## Điểm yếu và cách khắc chế

- **Đầu ván yếu:** chưa có Ánh Sáng, E chưa Choáng.
- **R ăn bể chung:** chi 120 mana là cả đội nhịn chiêu vài lượt.
- **Máu 320:** dồn sớm; bị hạ mất nửa Ánh Sáng. Clasp E vô hiệu được R đã chi mana lớn.

## Code

Đã code (29/11/2026) trong `packages/shared/src/content/heroes/aurelle.ts`, mọi số đọc từ `BALANCE.aurelle`. Ánh Sáng là stack
`aurelle.light`, học từ sự kiện `manaSpent` (mỗi lần phe mình trả mana); phần mana lẻ chưa đủ {p1} được giữ lại. R dùng **giá tự chọn**
(`SkillModule.spend`): người chơi chọn số mana khi đánh lá (`playSkill(..., spend)`); Mirri copy Sunbeam thì chi mức thấp nhất {r0}.
Q trúng kẻ của mắt xích nó trả lời (`ctx.answered`). Test trong `engine/engine.test.ts`.

## Art

Màu: trắng và vàng. Đồng phục học viện: áo trắng viền vàng, áo choàng ngắn, nơ vàng, váy ngắn xếp ly trắng, tất trắng. Card:
`art/aurelle/final/card.jpg` (đã đúng concept anime).
