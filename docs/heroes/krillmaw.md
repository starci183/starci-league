# Krillmaw, the Bubble Gunner

**thầy duyệt 02/12/2026** — tôm hùm mặc giáp vác pháo nước, vai **Xạ thủ (MARKSMAN)**.
Hình mẫu: `art/krillmaw/ref-owner.jpg`. Thay Kog'Maw của source cũ (`starci-league-2`, hero `kogmaw`).

**USP:** xạ thủ duy nhất lớn theo thời gian trận: mỗi lượt trên sân và mỗi cái chết trên sân nuôi Đói; mỗi Đói làm từng phát
đòn đánh xé thêm % Máu tối đa mục tiêu. Đầu trận yếu, cuối trận xuyên thủng tank. Không trần, không mất Đói khi bị hạ.

## Lối chơi

Giữ Krillmaw sống trên sân để nhận Đói trong Standby của phe mình. Tướng khác chết ở bất kỳ phe nào đều nuôi Đói;
Krillmaw bị hạ nhận thêm Đói nhưng phải chờ hồi sinh 3 vòng, mất cơ hội ăn Đói trên sân. Chí mạng nhân lượng Đói nhận,
không làm đòn đánh chí mạng. Mỗi phát của lá Đánh thường, kể cả **lá tạm xạ thủ nhận mỗi lượt**, đều hưởng Đói.

Q bắn bong bóng axit gây sát thương rồi **Rã Giáp**, mở tank cho các đòn % Máu tối đa của cả đội. E biến từng phát đòn đánh
thành pháo nước lan tới **mọi tướng địch sống khác**, mỗi người chịu phần Đói theo Máu tối đa của chính họ. R dội cột nước vào
một địch bất kỳ, lớn theo Đói và **Máu tối đa**, khác Pyrra R kết liễu theo **Máu đã mất**.

Máu 340 · Công 77 · Phép 0 · Giáp 28 · Kháng 28 · Tốc Đánh 100%. Đòn đánh xạ thủ = 150% Công; tuân thủ Khiêu Khích của tank.
Mana từ bể chung. Q và E ngang sức ở mốc 8 Đói; số đếm theo X,Y (phần nguyên chắc chắn, phần lẻ là xác suất thêm 1).
Thời gian trạng thái đếm theo lượt phe mang nó: lượt tung E là lượt thứ nhất; Rã Giáp đếm cuối lượt của mục tiêu.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Đói Vô Tận | liên tục | — | bản thân | Standby phe mình trên sân: +{p1} Đói; tướng khác bị hạ: +{p2}; bản thân bị hạ: +{p6}, giữ toàn bộ Đói. Mọi lượng nhận nhân (1 + {p5} × Chí mạng), lăn X,Y. Mỗi phát đòn đánh cộng Đói × ({p3} × Máu tối đa mục tiêu + {p4}). Không chí mạng. |
| Q | Bọt Ăn Mòn | thường | {q0} | 1 tướng địch | Gây {q1 + q2 × Công} sát thương vật lý, rồi Rã Giáp (`shred`) {q3} lượt. |
| E | Mưa Thác | thường | {e0} | bản thân | Trong {e1} lượt phe mình, mỗi phát đòn đánh cộng {e2} × Máu tối đa mục tiêu và lan tới mọi tướng địch sống khác. Mỗi phát lan = {e3} × đòn đánh gốc + {e2} × Máu tối đa người bị lan + phần Đói của chính người đó. Lá Đánh thường tạm cũng hưởng đầy đủ. |
| R | Bom Đáy Sâu | thường | {r0} | 1 tướng địch bất kỳ | Gây {r1 + r2 × Công} + ({r3} + {r4} × Đói) × Máu tối đa mục tiêu sát thương vật lý. Hạ gục: +{r5} Đói, ngoài +{p2} từ nội tại. |

## Tham số

Nguồn số duy nhất: `BALANCE.krillmaw` trong `packages/shared/src/content/balance.ts`.

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 340 / 77 / 0 / 28 / 28 | Chỉ số gốc |
| Tốc Đánh | 100% | 1 phát mỗi đòn khi chưa có đồ |
| p1 | 1 | Đói trong Standby phe mình, khi còn sống trên sân |
| p2 | 1 | Đói mỗi tướng khác bị hạ, cả hai phe |
| p3 | 0,5% | Phần Máu tối đa mỗi Đói, mỗi phát |
| p4 | 2 | Sát thương cố định mỗi Đói, mỗi phát |
| p5 | 2 | Hệ số Chí mạng nhân lượng Đói nhận |
| p6 | 3 | Đói khi bản thân bị hạ, giữ tầng cũ |
| q0 | 25 | Mana Q |
| q1, q2 | 150, 0,6 | Sát thương gốc và hệ số Công Q |
| q3 | 2 | Lượt Rã Giáp, trạng thái chung giảm 30% Giáp |
| e0 | 30 | Mana E |
| e1 | 2 | Lượt phe mình, gồm lượt tung |
| e2 | 1% | Máu tối đa thêm trên mục tiêu chính và từng người bị lan |
| e3 | 10% | Phần đòn đánh gốc trên từng người bị lan |
| r0 | 60 | Mana R |
| r1, r2 | 175, 0,8 | Sát thương gốc và hệ số Công R |
| r3 | 10% | Phần Máu tối đa gốc R |
| r4 | 0,5% | Phần Máu tối đa R thêm mỗi Đói |
| r5 | 3 | Đói nhận thêm khi R hạ gục |

Không có trần Đói hoặc giới hạn số đòn mỗi lượt. E không tự tạo đòn; cần lá Đánh thường và có thể bị khống chế làm mất cơ hội.
E chỉ lan lên tướng, không lan vào ô triệu hồi phụ; ô đó không có đối diện.

## Ví dụ tính toán

Công 77, chưa đồ: đòn đánh gốc = 115,5; Q = 150 + 0,6 × 77 = **196,2** trước Giáp.

| Đói | Phần Đói mỗi phát lên tank 500 Máu | Lên xạ thủ 340 Máu |
|---|---|---|
| 0 | 0 | 0 |
| 8 | 8 × (0,5% × 500 + 2) = 36 | 29,6 |
| 18 | 81 | 66,6 |
| 30 | 135 | 111 |

**Tăng Đói:** 8 Standby trên sân không có mạng chết = 8 Đói; 5 Standby và 3 tướng khác chết cũng = 8 Đói.
Bị hạ lúc 8 Đói: còn **11**, không trở về 0. Có 50% Chí mạng: mọi lượng nhận nhân 2, nên Standby +2, tướng khác chết +2,
bản thân bị hạ +6; đòn đánh vẫn không chí mạng. Có 33,3% Chí mạng: +1 Đói thành 1,666, tức 1 chắc và 66,6% thêm 1.

**E ở 8 Đói**, mục tiêu chính tank 500 Máu, hai người khác 340 Máu (trước Giáp):
- Tank: 115,5 + 1% × 500 + 36 = **156,5**.
- Mỗi người khác: 10% × 115,5 + 1% × 340 + 29,6 = **44,55**.
- Tổng mỗi phát: **245,6**. Lá tạm đánh giống lá thường; Tốc Đánh 200% tạo 2 phát, mỗi phát đều lan, lan không tự lan tiếp.

**Q ≈ E tại 8 Đói:** dùng chuẩn `BALANCE.md` (3 địch, mỗi người 420 Máu, Giáp 32), 2 đòn trong thời gian E,
Đói cố định để so cùng trạng thái. Không E: mỗi đòn gây 112 lên mục tiêu chính. Có E: 116 lên người chính, 37 lên mỗi người khác.
Giá trị tăng thêm của E = 2 × (116 + 37 + 37 − 112) = **156** (37,1% của 420).
Q gây **149** (35,5%) rồi Rã Giáp 2 lượt, chưa cộng lợi ích cho đồng đội. Chênh sát thương chính **4,5%**.
Chưa có Đói, E chỉ thêm **54** (12,9%): đây là phần yếu đầu trận của kit tăng trưởng, dưới dải 20–40%; Q vẫn 149.
Đây là mốc hai đòn, không phải trần: thêm lá đánh, Tốc Đánh hoặc thêm tướng địch làm E mạnh hơn.

**R:** 236,6 + (10% + 0,5% × Đói) × Máu tối đa, trước Giáp.
- 0 Đói, mục tiêu 420 Máu: **278,6**, qua Giáp 32 còn **211** (50,2%).
- 8 Đói, cùng mục tiêu: **295,4**, qua Giáp còn **224** (53,3%).
- 18 Đói, tank 500 Máu: **331,6**; 30 Đói: **361,6**. Máu hiện tại không đổi công thức.
- R hạ gục khi chưa có Chí mạng: nhận +3 của R và +1 nội tại = **+4 Đói**.

**Rã Giáp:** tank Giáp 39 tính như 27,3, các đòn vật lý sau Q mạnh thêm khoảng 139 / 127,3 − 1 = **9,2%**.
Q gây sát thương trước khi đặt Rã Giáp nên không tự hưởng lần đầu.

## Khi bị copy hoặc bị cướp

Đói là nội tại trên Krillmaw: chiêu mượn không tạo Đói. Mirri copy R đọc Đói của Mirri (0), dùng max(Công, Phép), sát thương
thành phép và hưởng hệ số Bắt Chước; hạ gục không nhận Đói. Clasp cướp Q dùng `shred` chung; cướp E có lan và phần e2,
không có phần Đói. Cinderclaw tái chế Q vẫn giữ Rã Giáp vì đây không phải khống chế; E vẫn cấp trạng thái cho người tung.

## Điểm yếu và cách khắc chế

Đầu trận ít Đói, E yếu; giữ Krillmaw khỏi sân hoặc hạ sớm làm chậm tăng trưởng. Choáng/Xích Chân chặn đòn trong cửa sổ E.
Bị hạ giữ Đói nhưng mất 3 vòng trên sân. R cần 60 mana chung; ít Máu tối đa thì chịu phần % thấp hơn.

## Code và kiểm chứng

`packages/shared/src/content/heroes/krillmaw.ts`: `standby`, `unitDied`, `onDeath` nuôi Đói; `noCrit: true` ngăn chí mạng.
`beforeHitDealt` thêm Đói vào đòn đánh (skillId null) và lan E, không vào Q/R. E nghe `damageDealt` từng phát,
loại mục tiêu chính, đồng minh, người chết và token. Lan tính từ đòn gốc trước Giáp (hệ số vai × Công), chưa theo `damageScale`
của Quick giảm đòn chính. Q dùng `shred`; R dùng `targetMaxHp`. Test trong `krillmaw.test.ts` kiểm cả lá tạm do engine tạo,
thời gian E, các nguồn Đói, không chí mạng, mọi người bị lan, Q Rã Giáp, R hạ gục, chiêu mượn và Q≈E tại 8 Đói.

## Art

Màu: cam san hô, đồng, nước xanh ngọc. Card: `art/krillmaw/final/card.jpg`.
