# Solenne, the Dawn Shield

Nữ hiệp sĩ bình minh, đỡ đòn khoá chân bằng Choáng. Thay Leona của source cũ (`starci-league-2`, hero `leona`): giữ cơ chế (mọi chiêu
theo Giáp, Q Choáng kẻ đối diện, E Quick phản đòn Choáng kẻ đang đánh và tự tăng Giáp, R sát thương cả bàn), tên, hình và chiêu là
của mình. Vũ khí: khiên tròn mặt trời mọc và kiếm ngắn.

**Lối chơi (bám kit cũ, cân bằng sau): Giáp là cả sức mạnh lẫn thời gian Choáng.** Mọi chiêu của Solenne scale theo **Giáp**: đồ Giáp
làm nàng vừa trâu vừa đau, vừa Choáng lâu hơn. Q khoá kẻ đối diện trong lượt mình. E là phản đòn: kẻ nào đánh hay dùng chiêu nhắm
Solenne thì bị đâm kiếm và Choáng ngay giữa Chuỗi, nên **đòn của nó hụt** (luật Chuỗi: người tung bị Choáng lúc giải quyết thì mắt xích
hụt), rồi Solenne dày Giáp thêm 2 lượt. R giáng cột nắng lên mọi địch, nhưng chỉ **kẻ đối diện** bị Choáng lâu. Khác Borvik: Borvik
đỡ cho đồng đội và R Choáng cả bàn; Solenne tự đứng ra hứng, phản bằng vô hiệu, và R chỉ khoá chặt một người. Khác Clasp E (chỉ vô
hiệu chiêu, cướp lá): Dawn Riposte phản được cả **đòn đánh thường**, gây sát thương và cho Giáp.

Vai: **Đỡ đòn** · Máu 500 · Công 64 · Phép 0 · Giáp 35 (**43,75** với Dawnplate) · Kháng 33. Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả
từ bể chung. Luật chung: Q luôn yếu hơn E; không có trần tích lũy; số đếm theo đơn vị X,Y. Choáng N lượt = N lượt của bên bị Choáng
(hết ở cuối lượt đó); thời gian lẻ theo X,Y (1,18 lượt = 1 lượt chắc và 18% thêm lượt thứ 2).

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Dawnplate | | | Liên tục: tướng này có thêm **{p1}** Giáp gốc. Liên tục: mọi chiêu của tướng này tính theo **Giáp**, kể cả Giáp tạm của Dawn Riposte. |
| Q | Sunrise Bash | thường | {q0} | kẻ đối diện | Tướng đối diện tướng này; gây {q1 + q2 × Giáp} sát thương vật lý cho nó, rồi nó bị **Choáng {q3 + q4 × Giáp} lượt**. |
| E | Dawn Riposte | **Quick khi Solenne bị nhắm** | {e0} | kẻ đang nhắm | Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chọn tướng này làm mục tiêu: gây {e1 + e2 × Giáp} sát thương phép cho người dùng nó, rồi người đó bị **Choáng {e3 + e4 × Giáp} lượt** (bị Choáng lúc mắt xích giải quyết thì mắt xích đó hụt), rồi tướng này nhận **{e5 + e6 × Giáp} Giáp** trong **{e7} lượt**. |
| R | Daybreak | thường | {r0} | mọi địch | Mọi tướng địch; gây {r1 + r2 × Giáp} sát thương phép cho từng tướng địch, và tướng đối diện tướng này bị **Choáng {r3 + r4 × Giáp} lượt**. |

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 500 / 64 / 0 / 35 / 33 | Chỉ số gốc (Giáp trước Dawnplate) |
| p1 | 25% | Dawnplate: Giáp gốc thêm (35 → 43,75) |
| q0 | 20 | Mana của Q |
| q1, q2 | 20, 0,8 | Q: sát thương gốc, hệ số Giáp |
| q3, q4 | 1, 0,004 | Q: lượt Choáng gốc, mỗi điểm Giáp thêm (X,Y) |
| e0 | 25 | Mana của E |
| e1, e2 | 35, 0,6 | E: sát thương gốc, hệ số Giáp |
| e3, e4 | 1, 0,003 | E: lượt Choáng gốc, mỗi điểm Giáp thêm (X,Y) |
| e5, e6 | 10, 0,4 | E: Giáp tạm gốc, hệ số Giáp |
| e7 | 2 | E: số lượt giữ Giáp tạm |
| r0 | 60 | Mana của R |
| r1, r2 | 70, 0,9 | R: sát thương gốc, hệ số Giáp |
| r3, r4 | 2, 0,005 | R: lượt Choáng kẻ đối diện gốc, mỗi điểm Giáp thêm (X,Y) |

Khi code, các số này vào `BALANCE.solenne` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Số lấy theo file balance của Leona cũ (`leona.data.ts`). Đổi: Máu 490 → 500 (dải đỡ đòn V3); Q q0 25 → 20 và q1 40 → 20 (giữ Q yếu
hơn E); R r3 1 → 2 vì R giờ chỉ Choáng kẻ đối diện (AUDIT: khác Borvik R Choáng cả bàn).

Q yếu hơn E: Q 55 sát thương vật lý và Choáng kẻ đối diện trong lượt mình. E 61 sát thương phép, Choáng, **vô hiệu nguyên một mắt xích**
của địch (có thể là R của nó), và +27,5 Giáp 2 lượt. Buff Q thì giữ q1 + q2 × Giáp < e1 + e2 × Giáp.

## Ví dụ (Giáp 43,75, chưa đồ)

Địch: Valbrand (Máu 450, Giáp 36, Kháng 30).

| Chiêu | Tính | Sau Giáp/Kháng của địch | Choáng |
|---|---|---|---|
| Q | 20 + 0,8 × 43,75 = 55 vật lý | 55 × 100 / 136 = **40** | Tướng đối diện tướng này; gây {q1 + q2 × Giáp} sát thương vật lý cho nó, rồi nó bị **Choáng {q3 + q4 × Giáp} lượt**. |
| E | 35 + 0,6 × 43,75 = 61,25 phép | 61,25 × 100 / 130 = **47**, đòn của Valbrand hụt | Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chọn tướng này làm mục tiêu: gây {e1 + e2 × Giáp} sát thương phép cho người dùng nó, rồi người đó bị **Choáng {e3 + e4 × Giáp} lượt** (bị Choáng lúc mắt xích giải quyết thì mắt xích đó hụt), rồi tướng này nhận **{e5 + e6 × Giáp} Giáp** trong **{e7} lượt**. |
| E (Giáp tạm) | 10 + 0,4 × 43,75 = 27,5 | Solenne lên **71,25** Giáp trong 2 lượt | |
| R | 70 + 0,9 × 43,75 = 109,4 phép, mọi địch | **84** mỗi người (Kháng 30) | Mọi tướng địch; gây {r1 + r2 × Giáp} sát thương phép cho từng tướng địch, và tướng đối diện tướng này bị **Choáng {r3 + r4 × Giáp} lượt**. |
| R ngay sau E | 70 + 0,9 × 71,25 = 134,1 | **103** mỗi người | kẻ đối diện 2,36 lượt |

Đòn vật lý vào Solenne: Giáp 43,75 chỉ cho qua 100 / 143,75 = **70%**; trong 2 lượt sau E (71,25 Giáp) chỉ còn **58%**.

**Chuỗi điển hình (lượt địch).** Valbrand dùng R nhắm Solenne. Solenne trả lời E (25 mana): E giải quyết trước, Valbrand ăn 47 và bị
Choáng; tới mắt xích R của Valbrand thì nó bị Choáng nên **R hụt hẳn**. Lượt sau của Solenne: R (60 mana) ăn theo Giáp tạm, 103 lên
mỗi địch, kẻ đối diện Choáng 2 lượt.

## Khi bị copy hoặc bị cướp

- **Giáp đọc của người tung:** luật mượn 1 chỉ đổi Công/Phép, nên chiêu mượn đọc Giáp của chính kẻ tung. Pháp sư Giáp thấp thì đau
  ít và Choáng ngắn. Dawnplate là nội tại của Solenne, không đi theo chiêu.
- **Mirri copy Daybreak:** trả {r0} + 20 = 80 mana; Giáp 30 của Mirri: 70 + 27 = 97 sát thương phép lên mọi địch của Mirri, kẻ đối
  diện Mirri Choáng 2,15 lượt.
- **Clasp cướp Q/E:** Clasp tung đúng chiêu gốc, trả mana từ bể phe Clasp, tính theo Giáp của Clasp. E cướp được vẫn chỉ dùng được
  khi Clasp bị nhắm.
- **Cinderclaw tung lại từ mộ:** không có khống chế, nên Q, E, R chỉ còn sát thương (E còn Giáp tạm nhưng **không** còn vô hiệu đòn).

## Vì sao chọn Solenne (why pick me)

1. **Phản đòn chắc tay.** E vô hiệu nguyên một mắt xích nhắm nàng, kể cả đòn đánh thường và R, rồi Choáng kẻ đó.
2. **Ba lần Choáng.** Q, E, R đều Choáng; R Choáng kẻ đối diện hơn 2 lượt.
3. **Lên Giáp là lên tất cả.** Một món Giáp vừa giảm sát thương vật lý vừa tăng sát thương và thời gian Choáng của mọi chiêu.
4. **Máu 500, Giáp 43,75:** đứng lâu trên sân, sát thủ và xạ thủ vật lý khó hạ.

## Điểm yếu và cách khắc chế

- **Sát thương phép và sát thương chuẩn:** Giáp không đỡ; Kháng 33 thường. Velothur (chuẩn theo Máu tối đa), Lirien dồn được nàng.
- **E chỉ khi chính Solenne bị nhắm:** đánh đồng đội của nàng thì E không tung được. Chiêu nhắm cả phe vẫn kích E, nên đối thủ nên
  mồi E bằng chiêu rẻ trước rồi mới tung R.
- **Rã Giáp** (Krillmaw Q, Mordrek E) và Câm Lặng (Valbrand Q) làm nàng yếu hẳn.
- **Sát thương thấp:** tank, Q và E chỉ cấu rỉa; cần đồng đội dồn trong lúc địch bị Choáng.

## Code

Đã code (29/11): `packages/shared/src/content/heroes/solenne.ts`, số trong `BALANCE.solenne`, test ở
`content/heroes/solenne.test.ts` (Q Choáng theo Giáp, E vô hiệu một đòn đánh và một chiêu nhờ Choáng, Giáp tạm giảm sát thương và
tăng chiêu, R chỉ Choáng kẻ đối diện, copy đọc Giáp người tung).
- Dawnplate: Giáp gốc của Solenne là 35 × (1 + {p1}) = 43,75 ngay trong `stats` (nội tại luôn bật, chỉ Solenne có). Sai khác nhỏ: bản
  cũ cộng 25% **tổng** Giáp (cả Giáp tạm của E); bản này chỉ cộng trên Giáp gốc.
- Giáp tạm của E là trạng thái `solenne.dawnguard` ({e7} lượt) cùng stack `solenne.dawnguard` (lượng Giáp): trạng thái giảm đòn vật
  lý như thể Giáp cao hơn (giống cách Rã Giáp làm ngược lại), và chiêu của bất kỳ ai mang nó tính Giáp tạm vào hệ số Giáp. Không cần
  engine mới.
- Thời gian Choáng theo X,Y bằng `rollCount`. E: `targetedNow`, sát thương và Choáng kẻ tung mắt xích được trả lời (`ctx.answered`);
  không cần `negate`, mắt xích tự hụt vì người tung bị Choáng.

## Art

Màu: hồng cam bình minh, vàng hồng, trắng. Giáp hiệp sĩ vàng hồng, khiên tròn mặt trời mọc, kiếm ngắn. Khác tông vàng trắng của Aurelle. Card: `art/solenne/final/card.jpg`.
