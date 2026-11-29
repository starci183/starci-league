# Sangrath, the Blood Blade

Quỷ máu kinh dị, đấu sĩ. Thay Aatrox của source cũ (`starci-league-2`, hero `aatrox`): giữ cơ chế, tên, hình và chiêu là của mình.
Vũ khí: đại kiếm sống màu đỏ thẫm.

**Lối chơi (bám kit cũ, cân bằng sau): đổi máu lấy máu.** Sangrath không tiêu mana: mọi chiêu và mọi đòn đánh **trả bằng Máu hiện
tại** của chính hắn. Máu càng thấp, Công càng cao và hút máu càng nhiều. Người chơi tự hạ Máu mình xuống vùng nguy hiểm, rồi sống
bằng hút máu: mỗi lượt là một ván cược giữa "chém thêm một nhát" và "bị dồn chết". R hoá quỷ cho thêm Công và một lần thoát chết.
Khác Seluna (cắt Máu để hồi đồng minh): Sangrath trả Máu để gây sát thương, và cái giá tự lớn nhỏ theo Máu đang có.

Vai: **Đấu sĩ** (đánh thường 100% Công, nút Đánh không cần lá 66% mỗi lượt, đánh kẻ đối diện) · Máu 420 · Công 74 · Phép 0 · Giáp 30 ·
Kháng 29. Lá trong bộ: 8 Q, 8 E, 2 R. Mọi chiêu giá **0 mana** (bể chung để đồng đội dùng). Luật chung: Q luôn yếu hơn E; không có
trần tích lũy; số đếm theo đơn vị X,Y.

**Trả Máu** là một phần hiệu ứng, không phải giá: ai tung chiêu thì người đó trả Máu của mình (kể cả Mirri copy, Clasp cướp). Trả
theo % **Máu hiện tại**, làm tròn, không bao giờ xuống dưới **1 Máu**; còn 1 Máu thì lá mờ. Trả Máu không phải sát thương: không
qua Khiên, không kích hoạt hiệu ứng "khi chịu sát thương".

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Blood Price | | | | Liên tục: Công của tướng này tăng thêm {p1} × Công gốc × tỉ lệ Máu đã mất (tới +100%). Khi tướng này đánh thường một tướng địch: trả {p2} Máu hiện tại, rồi đòn đó dùng Công đã tăng; sau khi gây sát thương, tướng này hồi Máu bằng {p3} → {p4} sát thương đã gây (tăng dần theo Máu đã mất) |
| Q | Crimson Cleave | thường | {q0} | kẻ đối diện | Chọn tướng đối diện tướng này; trả {q1} Máu hiện tại, rồi gây {q2 + q3 × Công} + {q4} × số Máu vừa trả sát thương vật lý cho nó, rồi tướng này hồi Máu bằng {p3} → {p4} sát thương đã gây như nội tại |
| E | Blood Guard | **Quick khi bị nhắm** | {e0} | kẻ đang nhắm | Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chọn tướng này làm mục tiêu: chọn tướng địch đó (nếu nó không còn thì chọn tướng đối diện tướng này); trả {e1} Máu hiện tại, rồi gây {e2 + e3 × Công} + {e4} × số Máu vừa trả sát thương vật lý cho nó, rồi tướng này nhận Khiên bằng {e5} sát thương đã gây |
| R | Demon Rebirth | thường | {r0} | bản thân | Không dùng được khi tướng này đang ở Dạng Quỷ. Trả {r1} Máu hiện tại, rồi tướng này vào Dạng Quỷ {r2} lượt: +{r3} Công (tính theo Công ngay sau khi trả Máu, giữ nguyên tới hết dạng). Khi tướng này sắp bị hạ lúc đang ở Dạng Quỷ: thay vào đó nó còn {r4} Máu tối đa và hết Dạng Quỷ (không mất mạng, đối thủ không được tính hạ) |

"Lượt" là lượt của phe Sangrath: R tung trong lượt mình thì quỷ hết ở cuối lượt kế tiếp của phe mình. Sangrath đang là quỷ thì
không tung R được nữa.

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 420 / 74 / 0 / 30 / 29 | Chỉ số gốc |
| p1 | 1,0 | Công thêm = p1 × Công gốc × tỉ lệ Máu đã mất |
| p2 | 10% | Máu hiện tại mỗi đòn đánh thường trả |
| p3 | 10% | Hút máu khi đầy Máu |
| p4 | 100% | Hút máu khi cạn Máu (tuyến tính theo Máu đã mất) |
| q0 | 0 | Mana của Q |
| q1 | 20% | Q: Máu hiện tại phải trả |
| q2, q3 | 20, 0,9 | Q: sát thương gốc, hệ số Công |
| q4 | 1,0 | Q: hệ số Máu vừa trả |
| e0 | 0 | Mana của E |
| e1 | 20% | E: Máu hiện tại phải trả |
| e2, e3 | 30, 1,0 | E: sát thương gốc, hệ số Công |
| e4 | 1,0 | E: hệ số Máu vừa trả |
| e5 | 50% | E: Khiên theo sát thương gây ra |
| r0 | 0 | Mana của R |
| r1 | 50% | R: Máu hiện tại phải trả |
| r2 | 2 | R: số lượt dạng quỷ |
| r3 | 50% | R: Công thêm theo Công lúc tung |
| r4 | 30% | R: Máu tối đa còn lại khi thoát chết |

Khi code, các số này vào `BALANCE.sangrath` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Số đầu lấy theo `aatrox.data.ts` (bản thầy chốt 16/11) và V3 của `LUAT_THE_BAI.md`: nội tại hút gốc 10% ({p3}), Q **×1,0 Máu đã
trả** ({q4}). Q cũ ăn 8% Máu tối đa, E cũ 5% Máu tối đa; cả hai đổi thành "× Máu vừa trả" để Q không vượt E.

Q yếu hơn E: cùng trả 20% Máu ({q1} = {e1}), nên E − Q = ({e2} − {q2}) + ({e3} − {q3}) × Công = 10 + 0,1 × Công, luôn dương, và E còn
cho Khiên. Buff Q thì giữ q1 ≤ e1, q2 ≤ e2, q3 ≤ e3, q4 ≤ e4.

## Ví dụ (chưa đồ, chưa tính Giáp)

Công trong bảng là Công **sau khi trả Máu** (nội tại đọc Máu ngay sau khi trả).

| Máu trước | Đòn đánh thường | Q (trả 20%) | E (trả 20%) |
|---|---|---|---|
| 420 (đầy) | trả 42, Công 81,4, hút 19% | trả 84, Công 88,8: 20 + 79,9 + 84 = **184**, hút 28% | trả 84: 30 + 88,8 + 84 = **203**, Khiên ~100 |
| 210 (nửa) | trả 21, Công 114,7, hút 60% | trả 42, Công 118,4: 20 + 106,6 + 42 = **169**, hút 64% | 30 + 118,4 + 42 = **190** |
| 84 (thấp) | trả 8, Công 134,6, hút 84% | trả 17, Công 136,2: 20 + 122,6 + 17 = **160**, hút 86% | 30 + 136,2 + 17 = **183** |

Sát thương Q và E gần như đứng yên: Máu thấp thì phần "Máu vừa trả" nhỏ đi nhưng Công tăng bù. Thứ thay đổi là **hút máu**: ở 84 Máu,
một Q gây 160 (khoảng 123 sau 30 Giáp) hồi lại khoảng 105 Máu.

R ở 420 Máu: trả 210, còn 210 (Công 111). Công quỷ +50% × 111 = **+55,5**, giữ nguyên tới hết dạng quỷ; ở 210 Máu Công thành 166,5.
Q kế tiếp (trả 42, còn 168): Công 74 + 44,4 + 55,5 = 173,9, Q = 20 + 156,5 + 42 = **219**. Bị dồn chết trong 2 lượt đó: còn 126 Máu
(30% của 420), không mất mạng.

## Khi bị copy hoặc bị cướp

- **Trả Máu là hiệu ứng:** Mirri copy R thì **Mirri trả 50% Máu của Mirri**, hoá quỷ và được thoát chết với 30% Máu tối đa của Mirri.
  Clasp cướp Q/E thì Clasp trả Máu của Clasp. Cinderclaw dùng lại Q/E/R từ mộ cũng trả Máu của Cinderclaw.
- **Công quỷ khi mượn:** +{r3} đọc **sức mạnh thích ứng** max(Công, Phép) của người tung (luật mượn 1). Công thêm này cộng vào đòn
  đánh thường của người đó và vào phần Công của chiêu Sangrath; không cộng vào chiêu riêng của người khác.
- **Nội tại chỉ của Sangrath:** Công theo Máu đã mất và việc trả Máu, hút máu của đòn đánh thường không theo chiêu mượn. Phần hút
  máu nằm trong chữ của Q thì theo Q: Clasp tung Q cướp được vẫn hút {p3} → {p4} theo Máu đã mất **của Clasp**.
- Copycat (R giá 0) tốn 20 mana theo luật Mirri.

## Vì sao chọn Sangrath (why pick me)

1. **Không đụng bể mana.** Cả đội dùng hết 200 mana; Sangrath vẫn chém mọi lượt.
2. **Càng gần chết càng nguy hiểm.** Ở vùng Máu thấp, mỗi đòn hút gần hết sát thương gây ra: đối thủ không dồn đủ trong một lượt là
   hắn hồi lại.
3. **Hai mạng trong một.** R cho thêm Công và một lần thoát chết không mất mạng: đối thủ phải hạ hắn hai lần.
4. **E đánh trả bất kỳ ai nhắm mình**, kể cả xạ thủ ở đường khác, và nhận Khiên lớn.

## Điểm yếu và cách khắc chế

- **Tự trừ Máu mọi lúc:** bị dồn sát thương lớn một lượt (Pyrra R, Kaszhra) là chết trước khi kịp hút.
- **Vết Thương Sâu** giảm nửa hút máu và Khiên: cả lối chơi sụp.
- **Khống chế:** Choáng, Câm Lặng giữ hắn ở Máu thấp mà không cho hút lại.
- **Chỉ chém kẻ đối diện** (đòn đánh và Q): đối thủ đổi chỗ (Rinka) là hụt nhịp. Đường đối diện trống thì Q mờ.
- R đã dùng thì chờ hết 2 lượt dạng quỷ rồi hạ: thoát chết chỉ có trong dạng quỷ.

## Code

Đã code (29/11/2026) trong `packages/shared/src/content/heroes/sangrath.ts`, mọi số đọc từ `BALANCE.sangrath`; test trong
`sangrath.test.ts`.

- **Trả Máu** trừ thẳng Máu (không qua `dealDamage`, nên không qua Khiên, không có sự kiện sát thương), làm tròn, giữ ít nhất 1 Máu.
  Giá Q/E/R là hàm: còn 1 Máu thì `null` (lá mờ); Q cần có kẻ đối diện; R mờ khi đang là quỷ; E chỉ khi `targetedNow`.
- **Công thêm** (nội tại và quỷ): engine chưa có chỉ số Công tạm, nên đòn đánh thường được nhân theo Công hiệu lực / Công gốc trong
  `beforeHitDealt`, còn Q/E cộng thẳng hệ số Công × Công thêm vào công thức.
- **Đòn đánh thường** trả Máu ở `beforeHitDealt` (mỗi phát trúng trả một lần: với Tốc Đánh 100% là một lần mỗi đòn) và hút máu ở
  sự kiện `damageDealt` có `skillId === null`. Hút máu tính trên Máu mất của mục tiêu, không tính phần Khiên đỡ.
- **Dạng quỷ** là trạng thái `sangrath.demon` (2 lượt) trên người tung, Công thêm lưu ở stack `sangrath.demonAd`; thoát chết dùng
  `preventDeath`, đặt Máu {r4} Máu tối đa và gỡ trạng thái (`removeStatus`). Trạng thái rời đi kiểu gì (hết hạn, thoát chết, bị gỡ)
  thì `onRemove` cũng xoá stack Công thêm.
- **E** chém kẻ của mắt xích nó trả lời (`ctx.answered`), không có thì kẻ đối diện (theo AUDIT A6, thay "kẻ đối diện" của kit cũ).

## Art

Màu: đỏ thẫm, đen. Quỷ kinh dị kiểu Moloch (owner): gầy trơ xương, chân tay dài, mặt sọ, hốc mắt đỏ, hàm răng kim, sừng cừu cong, cánh dơi rách; kéo lê đại kiếm sống màu đỏ thẫm. Không đẹp trai, không cơ bắp. Card: `art/sangrath/final/card.jpg`.
