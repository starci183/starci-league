# Krillmaw, the Bubble Gunner

Tôm hùm mặc giáp vác pháo nước, xạ thủ lớn dần theo Đói. Thay Kog'Maw của source cũ (`starci-league-2`, hero `kogmaw`).

Hình mẫu: `art/krillmaw/ref-owner.jpg`.

**Lối chơi (đề xuất, chờ thầy chốt): càng ở lâu trên sân càng đói, càng đói càng xé tank.** Krillmaw nhận **Đói** mỗi đầu lượt mình
trên sân và mỗi khi có tướng chết. Đói không trần và **không mất khi Krillmaw bị hạ** (bị hạ còn được thêm Đói): cái giá của chết là
3 vòng nằm chờ không ăn được gì. Mỗi Đói làm đòn đánh đau thêm theo **% Máu tối đa mục tiêu**, nên tank càng trâu càng lủng.
Krillmaw **không chí mạng**: đồ Chí mạng nhân lượng Đói nhận được. Đầu ván Krillmaw yếu và cần đồng đội giữ; cuối ván, Q Rã Giáp mở
giáp, E xả nước trúng **mọi địch**, R dội cột nước theo % Máu tối đa, càng đói càng nặng.

Vai: **Xạ thủ** (đánh thường 150% Công, đánh được mọi địch) · Máu 340 · Công 77 · Phép 0 · Giáp 28 · Kháng 28 · Tốc Đánh 100%.
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung. Luật chung: Q luôn yếu hơn E; không có trần tích lũy; số đếm theo đơn vị X,Y.

Một **lượt** ở thẻ này là một lượt của bên chịu hiệu ứng (hết ở cuối lượt đó, theo AUDIT A4).

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Endless Appetite | | | | Trong Standby Phase của bạn: đặt {p1} dấu Đói lên tướng này (không giới hạn). Khi một tướng khác (phe nào cũng được) bị hạ: đặt {p2} dấu Đói lên tướng này (không giới hạn). Khi tướng này bị hạ: đặt {p6} dấu Đói lên tướng này, không bỏ dấu Đói nào. Liên tục: mỗi phát đòn đánh của tướng này trúng một tướng địch gây thêm {p3} Máu tối đa của mục tiêu + {p4} sát thương cho mỗi dấu Đói trên tướng này. Liên tục: mọi dấu Đói tướng này nhận được nhân (1 + {p5} × Chí mạng) (X,Y); tướng này không chí mạng |
| Q | Corroding Bubble | thường | {q0} | 1 địch | Chọn 1 tướng địch; gây {q1 + q2 × Công} sát thương vật lý cho nó, rồi nó bị Rã Giáp {q3} lượt. |
| E | Torrent Barrage | thường | {e0} | bản thân | Trong {e1} lượt của bạn (lượt tung là lượt thứ nhất), liên tục: mỗi phát đòn đánh của tướng này trúng một tướng địch gây thêm {e2} Máu tối đa của mục tiêu, rồi gây {e3} sát thương đòn đánh đó cho mỗi tướng địch sống khác; mỗi phát lan đó cũng gây thêm {e2} Máu tối đa của tướng bị trúng và thêm phần Đói. |
| R | Depth Charge | thường | {r0} | 1 địch bất kỳ | Chọn 1 tướng địch; gây {r1 + r2 × Công} + ({r3} + {r4} × số dấu Đói trên tướng này) Máu tối đa của nó sát thương vật lý cho nó. Nếu nó bị hạ: đặt {r5} dấu Đói lên tướng này (không giới hạn). |

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 340 / 77 / 0 / 28 / 28 | Chỉ số gốc |
| Tốc Đánh | 100% | Tốc Đánh gốc (1 phát chắc mỗi đòn) |
| p1 | 1 | Đói mỗi đầu lượt phe mình trên sân (X,Y) |
| p2 | 1 | Đói mỗi khi một tướng khác chết (X,Y) |
| p3 | 0,5% | Mỗi Đói: phần Máu tối đa mục tiêu cộng vào mỗi phát đòn đánh |
| p4 | 2 | Mỗi Đói: sát thương cố định cộng vào mỗi phát đòn đánh |
| p5 | 2 | Hệ số Chí mạng nhân lượng Đói nhận |
| p6 | 3 | Đói nhận khi Krillmaw bị hạ (X,Y) |
| q0 | 15 | Mana của Q |
| q1, q2 | 70, 0,6 | Q: sát thương gốc, hệ số Công (q1 40 → 70 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| q3 | 2 | Q: số lượt Rã Giáp |
| e0 | 30 | Mana của E |
| e1 | 2 | E: số lượt của phe Krillmaw |
| e2 | 4% | E: phần Máu tối đa mỗi phát trúng gây thêm |
| e3 | 20% | E: phần sát thương đòn đánh mỗi địch khác nhận (40% → 20% ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| r0 | 60 | Mana của R |
| r1, r2 | 175, 0,8 | R: sát thương gốc, hệ số Công (r1 80 → 175 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| r3 | 10% | R: phần Máu tối đa mục tiêu gốc |
| r4 | 0,5% | R: phần Máu tối đa mục tiêu thêm mỗi Đói |
| r5 | 3 | R: Đói nhận khi hạ gục (X,Y) |

Khi code, các số này vào `BALANCE.krillmaw` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Số đầu lấy theo file balance của Kog'Maw cũ (`kogmaw.data.ts`): p1, p2, p6, p3 (0,4% lên 0,5%), p4, hệ số Chí mạng (p7 cũ thành p5),
r0, r1, r4 cũ thành r5. Đổi: Giáp 25 lên 28 và Kháng 27 lên 28 (dải V3); Q cũ 70 + 1,2 × Công hạ xuống để Q yếu hơn E; E bỏ +60% Tốc
Đánh (Súng Ráp của Pyrra đã giữ kiểu đó) và thêm sát thương lan {e3} thay vì đủ đòn lên mọi địch (không còn giới hạn 3 đòn mỗi lượt);
R bỏ % Máu đã mất, thay bằng % Máu tối đa tăng theo Đói (AUDIT mục C).

Q yếu hơn E: Q 116 lên một người kèm Rã Giáp. E là 2 lượt mọi đòn đánh trúng cả đội địch: một lá Đánh thường lúc 12 Đói gây hơn 350
lên 3 địch (xem Ví dụ). Buff Q thì giữ Q dưới tổng sát thương một đòn E.

## Ví dụ (Công 77, chưa đồ, chưa tính Giáp)

Đòn đánh thường = 150% × 77 = 115,5. Q = 70 + 0,6 × 77 = 116,2.

**Đói theo vòng** (Krillmaw ra sân vòng 1, không chết, mỗi 2 vòng có khoảng 1 tướng chết):

| Vòng | Đói | Phần Đói mỗi phát lên tank 500 Máu | lên xạ thủ 340 Máu |
|---|---|---|---|
| 4 | 6 | 6 × 0,5% × 500 + 6 × 2 = 15 + 12 = 27 | 10,2 + 12 = 22,2 |
| 8 | 12 | 30 + 24 = 54 | 20,4 + 24 = 44,4 |
| 12 | 18 | 45 + 36 = 81 | 30,6 + 36 = 66,6 |

Một đòn đánh thường vòng 12 lên tank 500 Máu: 115,5 + 81 = **196,5**. Có 1 món Chí mạng (33,3%): mỗi 1 Đói thành 1 + 2 × 0,333 =
1,67 Đói (1 chắc, 67% có thêm 1), nên Đói lớn nhanh hơn khoảng 67%.

**E lúc 12 Đói**, chọn tank 500 Máu, còn 2 xạ thủ 340 Máu:
- Tank: 115,5 + 4% × 500 (20) + 54 = **189,5**.
- Mỗi xạ thủ: 20% × 115,5 (23,1) + 4% × 340 (13,6) + 44,4 = **81,1**.
- Một lá Đánh thường: 189,5 + 2 × 81,1 = **351,7** cả bàn. Hai lượt E thường là 3 đến 4 đòn.

**R:** 175 + 0,8 × 77 = 236,6, cộng (10% + 0,5% × Đói) Máu tối đa.
- 0 Đói, địch 400 Máu: 236,6 + 40 = **276,6** (69%).
- 18 Đói, tank 500 Máu: 19% × 500 = 95, tổng **331,6**; xạ thủ 340 Máu: 64,6, tổng **301,2** (89%).
- 30 Đói, tank 500 Máu: 25% × 500 = 125, tổng **361,6**. Hạ gục: +3 Đói của R và +1 Đói của nội tại (một tướng khác chết).

**Rã Giáp:** tank Giáp 39 bị Q thì Giáp tính như 27,3: đòn vật lý sau đó đau thêm khoảng 139 / 127,3 = **+9%**, cho cả đội.

## Khi bị copy hoặc bị cướp

- **Đói là nội tại của Krillmaw, nằm trên Krillmaw.** Chiêu mượn không cộng phần Đói, không tạo Đói cho ai.
- **Mirri copy Depth Charge** (R của kẻ đối diện): Mirri trả 60 + 20 mana; sát thương {r1 + r2 × max(Công, Phép)} + {r3} Máu tối đa,
  phần {r4} mỗi Đói đọc Đói **của Mirri** (0); hạ gục không nhận Đói; sát thương thành phép (luật mượn 2), nhân 1,2 của Copycat.
- **Clasp cướp Q:** Q chạy đủ, Rã Giáp là trạng thái chung. **Clasp cướp E:** Clasp nhận Torrent Barrage {e1} lượt của phe Clasp:
  đòn đánh trúng mọi địch, mỗi địch khác {e3}, thêm {e2} Máu tối đa; không có phần Đói.
- **Cinderclaw dùng lại Q/E trong mộ:** Rã Giáp không phải khống chế (`crowdControl` không bật) nên vẫn giữ; E vẫn chạy như Clasp cướp.

## Vì sao chọn Krillmaw (why pick me)

1. **Khắc chế tank.** Mỗi phát đòn đánh cộng % Máu tối đa theo Đói: tank 550 Máu đau hơn xạ thủ 340 Máu.
2. **Chết không mất gì.** Đói không mất khi bị hạ, còn được thêm {p6}. Không trần: vòng 15 trở đi mỗi đòn đánh gần gấp đôi.
3. **Chí mạng thành Đói.** Đồ Chí mạng không phí: 3 món là gấp 3 lượng Đói mỗi lần nhận.
4. **E đánh cả bàn.** Hai lượt mọi đòn trúng mọi địch, kèm Rã Giáp của Q thì cả đội cùng ăn sát thương vật lý thêm.
5. **R lớn theo ván, không cần địch yếu máu.** Khác Pyrra R (kết liễu theo Máu đã mất, theo súng): Depth Charge đau nhất lên địch đầy máu, máu trâu.

## Điểm yếu và cách khắc chế

- **Đầu ván yếu:** vòng 1 đến 4 chỉ vài Đói, Máu 340, Giáp 28. Dồn sớm bằng chiêu nhắm 1 địch bất kỳ (Pyrra R, Aurelle R).
- **Phải ở trên sân mới ăn:** 3 vòng chờ hồi sinh là 3 lượt mất Đói đầu lượt; {p6} Đói khi bị hạ chỉ bù một phần.
- **E dựa vào đòn đánh:** Choáng trong 2 lượt E là mất cả hai lượt buff. Hết lá Đánh thường thì E gần như vô dụng.
- **R tốn 60 mana** từ bể chung, và kém lên mục tiêu ít Máu tối đa (xạ thủ, pháp sư).

## Code

Đã code (`packages/shared/src/content/heroes/krillmaw.ts`, số ở `BALANCE.krillmaw`, test ở `krillmaw.test.ts`), đúng bảng tham số:
- Stack `krillmaw.hunger` trên Krillmaw: `turnStart` của phe mình +{p1}, `unitDied` của tướng khác (phe nào cũng được) +{p2}; mọi lượng
  nhân `1 + p5 × crit` (`unit.base.crit ?? 0`, chưa đồ nào cho Chí mạng) rồi `rollCount`. `onDeath` cộng {p6}, **không** xoá stack.
  Krillmaw không chí mạng: engine chưa áp chí mạng vào đòn nào nên không cần chặn.
- Phần Đói: `beforeHitDealt` cộng `Đói × (p3 × Máu tối đa mục tiêu + p4)` vào mỗi phát đòn đánh (skillId null) và mỗi phát lan của
  E, không vào Q/R. Chỉ tướng có `heroId` `krillmaw` mới được Đói (chiêu mượn không tạo Đói).
- E: trạng thái `krillmaw.torrent` trên người tung, {e1} lượt (lượt tung là lượt 1). Mỗi **phát** đòn đánh trúng (sự kiện
  `damageDealt`, nên Tốc Đánh nhiều phát thì lan nhiều lần) lan lên mọi địch sống khác với {e3} × đòn đánh gốc (hệ số vai × Công),
  mỗi phát trên mỗi địch cộng {e2} × Máu tối đa của địch đó. Clasp cướp E thì chạy y vậy trên Clasp, không có phần Đói.
- Q dùng `shred` có sẵn. R dùng term `targetMaxHp` với hệ số `r3 + r4 × Đói của ctx.caster` (người mượn đọc ra 0); hạ gục +{r5}
  (cộng thêm {p2} của nội tại).

Lệch nhỏ so với thẻ: phần lan {e3} tính trên đòn đánh gốc trước Giáp (150% × Công, như Ví dụ), nên không theo hệ số `damageScale`
khi đòn bị một Quick trả lời làm yếu đi.

## Art

Màu: cam san hô, đồng, nước xanh ngọc. Card: `art/krillmaw/final/card.jpg`.
