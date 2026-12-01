# Cân bằng lượt 1 (29/11/2026)

Lượt cân bằng đầu tiên cho 20 tướng, làm bằng phân tích: chỉ đổi số trong `packages/shared/src/content/balance.ts`, không đổi cơ chế
hay code. Mỗi bảng tham số trong `docs/heroes/<id>.md` (kèm ví dụ) và các số kỳ vọng trong test đã theo số mới. Bot chưa tự chơi để
kiểm: cuối tài liệu có danh sách cần kiểm.

## Cách làm

Script `scripts/balance-report.ts` (chạy `npx tsx scripts/balance-report.ts`, thêm `--json` để lấy số thô) dựng từng tướng bằng engine
thật (`content/index.ts`, `engine/`), dùng chỉ số gốc của tướng, chưa có đồ. Script đẩy từng lá lên chuỗi rồi giải quyết như trong
trận (`pass` hai lần): Q, E, R và một lá Đánh thường.

- **Mục tiêu chuẩn:** một tướng thử Máu 420, Giáp 32, Kháng 32, không Khiên, đứng ở đường đối diện. Phép của mọi tướng là 0 (chỉ đồ mới
  cho Phép), nên số đo là phần gốc của chiêu.
- **1 địch và 3 địch:** mỗi chiêu được đo khi bàn địch chỉ có mục tiêu chuẩn, rồi khi có thêm hai mục tiêu chuẩn ở đường 1 và 3. Phe
  mình có thêm một tướng thử ở đường 1 (thêm một ở đường 3 khi đo 3 địch), dùng cho chiêu cần đồng minh.
- **Trung bình 60 seed:** số X,Y, Tốc Đánh lẻ và mục tiêu ngẫu nhiên được lăn lại theo từng seed.
- **Chiêu Quick đáp trả:** địch tung một chiêu chuẩn gây **140 sát thương chuẩn** (cỡ một E sau lượt này) vào tướng hoặc vào đồng
  minh, rồi chiêu Quick trả lời nó.

Giá trị chính của từng chiêu (đọc theo thẻ tướng):

| Loại | Đo gì |
|---|---|
| Sát thương | Máu mất của một địch (lấy số lớn hơn giữa lúc 1 địch và lúc 3 địch) |
| Chiêu rải (Q/E đánh tối đa 3 địch, tia tách) | Tổng trên 3 địch, dùng cùng dải 20-40% (Cinderclaw Q, Velothur Q và E) |
| R toàn bàn | Tổng trên 3 địch, dải 50-150% |
| Khiên | Khiên lớn nhất trao cho một người, cộng sát thương chiêu đó gây ra (bỏng, nổ khi khiên vỡ) |
| Hồi máu | Đo khi phe mình còn 50% Máu. R hồi cả đội lấy tổng trên 3 người, dải 50-150% |
| Đáp trả | Máu cứu được + sát thương đánh hoặc phản về + Khiên còn lại sau đòn |
| Theo sau | Sát thương thêm của các hành động sau chiêu, so với khi không có chiêu: Krillmaw E (2 đòn đánh), Noctua E (Q rồi 2 đòn), Malus R (3 đầu lượt) |
| Tiện ích | Choáng, cướp, né, biến hình: có ghi trong báo cáo, không ép vào dải sát thương |

Các dải phải đạt: Q và E 20-40% của 420 (84-168), R một mục tiêu 50-70% (210-294), **Q luôn yếu hơn E** (so giá trị chính). Chỉ số
theo V3: Máu Đỡ đòn 500-550, Đấu sĩ 400-500, còn lại 300-400; Công 60-90; Giáp 28-39; Kháng 28-38. Mana: Q 15-25, E 25-35, R 50-70.
Ngoại lệ do kit đặt: Lirien E 80, Aurelle R chi 40-120, Mirri Copycat = giá R bị copy + 20 (cả ba do thầy chốt); Valbrand mọi chiêu
0 mana, Sangrath trả bằng Máu.

Với các chiêu "kết liễu" (Pyrra R ăn theo Máu đã mất), số chính vẫn đo trên mục tiêu đầy máu. Báo cáo ghi thêm trường hợp mục tiêu còn
60% Máu. Giá trị của Aurelle R đo ở mức chi 80 (giữa 40 và 120); mức 40 và 120 được ghi kèm.

### Số tầng giữa trận

Tướng tích lũy được đo hai lần: chưa có tầng nào, và ở mức giữa trận dưới đây.

| Tướng | Tầng | Vì sao chọn mức này |
|---|---|---|
| Mordrek | 25 Hồn | Mốc lá R thứ 3 (mỗi Q đốt 3 lá, khoảng 4-5 Hồn) |
| Lirien | 6 Lăng Kính trên mỗi địch | Hai lần Q (mỗi Q 3 mảnh) |
| Cinderclaw | 12 lá chiêu trong mộ | Khoảng 5 lượt, mỗi lượt phe ra 2-3 lá chiêu |
| Aurelle | 30 Ánh Sáng | 150 mana phe đã tiêu (khởi đầu 80, +20 mỗi lượt); chưa tới mốc Choáng 40 |
| Krillmaw | 8 Đói | 8 lượt trên sân, hoặc ít lượt hơn mà có người chết |
| Pyrra | 10 Cuồng Nộ | Vài phát vào kẻ dưới 50% Máu và một mạng hạ |
| Velothur | 1 Phân Rã trên mỗi địch | Giữa 0 và 2 (tới 3 thì nổ) |
| Rinka (để tham khảo, không trong danh sách) | 10 Tinh Hoa | Khoảng 10 hành động |

Tướng tích lũy cần nằm trong dải ở cả hai mức. Vì vậy chiêu ăn tầng được đặt sát mép dưới khi chưa có tầng và vẫn dưới mép trên ở
giữa trận.

## Bảng sau lượt cân bằng

Số đo trên mục tiêu chuẩn 420 Máu (phần trăm là của 420). "Tiện ích" là chiêu không xét theo dải sát thương.

| Tướng | Q | E | R |
|---|---|---|---|
| Mirri | 46 (11%), lá câu R (30/11) | 66 (16%), hồi 26, lá câu R (30/11) | tiện ích (copy R địch) |
| Lirien | 86 (20%) | đáp: 106 (25%) | toàn bàn: 72 mỗi địch, 3 địch 216 (51%) |
| Lirien, 6 Lăng Kính | 115 (27%) | 116 (28%) | 3 địch 450 (107%) |
| Valbrand | 87 (21%) | 94 (22%), lan 2 địch, hồi | 221 (53%) |
| Cinderclaw | rải: 3 địch 90 (21%) | khiên 85 + bỏng = 104 (25%) | toàn bàn: 3 địch 210 (50%) |
| Cinderclaw, 12 Phế Liệu | 3 địch 117 (28%) | 163 (39%) | 3 địch 318 (76%) |
| Mordrek | 88 (21%) | 110 (26%) + khiên | 212 (50%) |
| Mordrek, 25 Hồn | 103 (25%) | 129 (31%) | 293 (70%) |
| Pyrra | 87 (21%) | đáp: 109 (26%) | 214 (51%) |
| Pyrra, 10 Cuồng Nộ | 105 (25%) | 120 (29%) | 257 (61%) |
| Aurelle | đáp: 88 (21%) | 102 (24%) | chi 80: 217 (52%); chi 40: 165, chi 120: 268 |
| Aurelle, 30 Ánh Sáng | 111 (26%) | 125 (30%) | chi 80: 239 (57%); chi 120: 291 (69%) |
| Velothur | rải: 3 địch 113 (27%) | rải: 3 địch 162 (39%) | toàn bàn: 3 địch 399 (95%) |
| Velothur, 1 Phân Rã | 113 (27%) | 3 địch 360 (86%) | 3 địch 490 (117%) |
| Krillmaw | 88 (21%) | theo sau: 3 địch 156 (37%) | 213 (51%) |
| Krillmaw, 8 Đói | 88 (21%) | 3 địch 246 (59%) | 224 (53%) |
| Rinka | 87 (21%) | 114 (27%) | 216 (51%) |
| Rinka, 10 Tinh Hoa | 103 (25%) | 129 (31%) | 231 (55%) |
| Kaszhra | 87 (21%), Cô Lập 114 | 121 (29%) | tiện ích: né trọn đòn 140 + Tàng Hình + Q miễn phí |
| Seluna | 58 + hồi 30 = 87 (21%) | hồi 100 (24%) | cả đội: hồi 210 (50%), dưới 40% Máu 424 |
| Solenne | tiện ích: Choáng 1,2 lượt, 42 | đáp: 186 (44%), Choáng làm đòn địch hụt | toàn bàn: 3 địch 249 (59%) |
| Zephyra | tiện ích: Choáng 0,6, 30 | khiên 90 (21%) + Mắt Bão | cả đội: khiên 180 + hồi 90 = 270 (64%) |
| Borvik | 87 (21%) + Dấu Băng | đáp: 145 (35%) | toàn bàn: 3 địch 204 (49%) + Choáng mọi địch |
| Sangrath | 139 (33%) | 154 (37%) + khiên | tiện ích: dạng quỷ (2 đòn +124) + thoát chết |
| Noctua | 87 (21%) | theo sau: 94 (22%) | tiện ích: Mù mọi địch |
| Malus | tiện ích: Choáng 0,4+, 30 | khiên hoa 80 + nổ 45 = 125 (30%) | cây: 2 lần đánh, 220 (52%) |
| Clasp | tiện ích: cướp 1 lá, 65 | đáp: chặn trọn 140 (33%) + cướp + Choáng | toàn bàn: 3 địch 204 (49%) + Câm Lặng mọi địch |
| Ravessa | 58 (14%), Nhanh: +50% rút 1 lá (30/11) | tiện ích: đổi chỗ, Nhanh: giảm 30% sát thương nhận đến hết lượt | mắt xích 3+: đối diện + 2 đường kề, 3 địch 228 (54%) |

Chỉ số gốc và giá mana của cả 20 tướng đã nằm trong dải từ trước. Lượt này chỉ đổi hai giá mana cho đúng dải: Seluna E và Noctua R.

## Tham số đã đổi (35 số, 16 tướng)

| Tướng | Tham số | Cũ → mới | Vì sao |
|---|---|---|---|
| Mirri | q1 | 70 → 125 | Q 13% → 23% |
| Mirri | e1 | 70 → 140 | E 19% → 31%, giữ E > Q |
| Lirien | q2 | 20 → 36 | Q 12% → 20%; ở 6 Lăng Kính Q 115 vẫn dưới E 116 |
| Lirien | r1 | 80 → 95 | R toàn bàn 3 địch 44% → 51% |
| Valbrand | q1 | 20 → 35 | Q 18% → 21% |
| Valbrand | e1 | 25 → 40 | E 20% → 22%, giữ E > Q |
| Cinderclaw | q2 | 20 → 40 | Q rải 11% → 21% (12 Phế Liệu: 28%) |
| Cinderclaw | e1 | 60 → 85 | E 18% → 25%; 85 thay vì cao hơn để ở 12 Phế Liệu E không quá 40% |
| Mordrek | q2 | 30 → 60 | Q 15% → 21% |
| Mordrek | e2 | 40 → 75 | E 20% → 26%, giữ E > Q |
| Mordrek | r2 | 80 → 185 | R 32% → 50% khi chưa có Hồn |
| Mordrek | r4 | 3 → 2,5 | Thu hẹp khoảng cách 0 Hồn và 25 Hồn để cả hai nằm trong 50-70% (25 Hồn: 70%) |
| Pyrra | q1 | 40 → 65 | Q 16% → 21% |
| Pyrra | r1 | 100 → 215 | R 30% → 51% trên mục tiêu đầy máu |
| Aurelle | q1 | 40 → 50 | Q đáp trả 19% → 21% |
| Aurelle | e1 | 80 → 135 | E 15% → 24%; trước đó Q > E |
| Aurelle | r2 | 70 → 150 | R chi 80: 36% → 52% |
| Aurelle | r4 | 1,6 → 1,7 | Chi 120 có 30 Ánh Sáng vẫn dưới 70% (69%), chi 40 thì 39% |
| Velothur | e2 | 70 → 60 | E rải 3 địch 45% → 39% |
| Krillmaw | q1 | 40 → 70 | Q 15% → 21% |
| Krillmaw | e3 | 0,4 → 0,2 | E (2 đòn, 3 địch) 54% → 37% |
| Krillmaw | r1 | 80 → 175 | R 34% → 51% |
| Rinka | q1 | 45 → 110 | Q 9% → 21% |
| Rinka | e1 | 80 → 150 | E 15% → 27% |
| Rinka | r1 | 180 → 285 | R 32% → 51% |
| Zephyra | e1 | 70 → 90 | Khiên E 17% → 21% |
| Seluna | q1 | 45 → 75 | Q (sát thương + hồi) 15% → 21% |
| Seluna | e0 | 20 → 25 | Mana E ngoài dải 25-35 |
| Borvik | q1 | 60 → 65 | Q 19,8% → 21% |
| Noctua | q1 | 40 → 65 | Q 16% → 21% |
| Noctua | e1 | 0,2 → 0,3 | E (Q + 2 đòn sau khi soi) phải hơn Q: trước đó 67 ≤ 68, giờ 94 > 87 |
| Noctua | r0 | 40 → 50 | Mana R ngoài dải 50-70 |
| Malus | r2 | 110 → 145 | Cây 2 lần đánh 40% → 52% |
| Ravessa | q1 | 25 → 35 | Q + lá Dao 20% → 22% |
| Ravessa | e1 | 45 → 70 | E 20% → 25%, giữ E > Q + lá Dao |

Giữ nguyên các số thầy đã chốt: Lirien E (80 mana, -30%, phản 60%), Mirri Copycat (giá R bị copy + 20), Aurelle R chi 40-120,
Mordrek Q đốt 3,0 lá. Không thêm trần tích lũy nào; mọi số đếm vẫn theo đơn vị X,Y.

## Đã xét và để nguyên

- **Kaszhra, Sangrath, Solenne, Clasp:** không đổi số nào. Q và E của Kaszhra, Sangrath đã nằm trong dải. Solenne Q và Clasp Q là chiêu
  tiện ích (Choáng 1,2 lượt; cướp lá).
- **Q tiện ích dưới dải sát thương:** Zephyra Q (30, Choáng 0,6 lượt), Malus Q (30, Choáng 0,4 + 0,1 mỗi Táo), Solenne Q (42, Choáng
  1,2 lượt), Clasp Q (65, cướp 1 lá). Giá trị chính là khống chế hoặc lá bài, nên không tăng sát thương.
- **R tiện ích:** Mirri (copy), Kaszhra (né + Tàng Hình + Q miễn phí, cộng lại khoảng 60%), Sangrath (dạng quỷ và thoát chết), Noctua
  (Mù mọi địch).
- **Borvik R, Clasp R:** tổng trên 3 địch 49%, ngay mép dưới. Đây là chiêu cuối khống chế: Choáng mọi địch (kẻ đối diện 2 lượt), hoặc
  Câm Lặng mọi địch kèm bỏ 2 lá. Sát thương chỉ là phần phụ.
- **Solenne E 44%:** đòn phản Choáng kẻ nhắm nên mắt xích của nó hụt trọn. Giá trị đi theo cỡ đòn địch (ở đây 140).
- **Velothur E giữa trận (3 địch 86%):** phần vượt là các vụ nổ Phân Rã, sát thương chuẩn của nội tại mà các tia trước đã gieo. Mỗi kẻ
  chỉ mất khoảng 1/3 Máu.
- **Velothur R lên một địch duy nhất: 373 (89%).** Đây là R toàn bàn (3 địch 95%). Khi bàn địch chỉ còn một người, 10 tia dồn vào
  người đó đúng như thẻ mô tả, nên để nguyên.
- **Krillmaw E giữa trận (3 địch 59%):** Đói cộng vào mọi đòn lan, đúng bản sắc "càng đói càng xé". Khi chỉ có một địch, E chỉ thêm
  khoảng 6%.
- **Sát lề, cần theo dõi:** Lirien Q ở 6 Lăng Kính (115) chỉ thấp hơn E (116) một chút. Mordrek R ở 25 Hồn là 70%, đúng mép trên.
  Seluna R ở 50% Máu là 50%, đúng mép dưới.

## Cần bot tự chơi để kiểm

1. **Mặt bằng sát thương tăng chung.** Q, E, R hầu hết tăng 30-110%, nên ván đấu sẽ nhanh hơn. Cần đo số lượt mỗi ván, số mạng mỗi
   vòng và tỉ lệ thắng theo tướng. Có thể phải chỉnh lại mana (bể 200, +20 mỗi lượt), mạng (7) hoặc Máu.
2. **Valbrand:** Q 0 mana đánh 2 lần mỗi lượt. Tổng mỗi lượt giờ là 2 × 21% + E 22% + R 53%.
3. **Pyrra R:** chiêu kết liễu, 215 gốc cộng 40% Máu đã mất (Súng Ráp). Lên kẻ còn 60% Máu nó đã gây 60%. Pháo Trống còn lan 50% lên
   mọi địch khác (3 địch tổng 102%).
4. **Tướng tích lũy:** Mordrek (Hồn), Lirien (Lăng Kính), Cinderclaw (Phế Liệu), Aurelle (Ánh Sáng), Krillmaw (Đói), Pyrra (Cuồng Nộ),
   Velothur (Phân Rã), Rinka (Tinh Hoa). Bot cần ghi số tầng thật ở từng vòng để đối chiếu với mức giữa trận đã giả định ở trên.
5. **Chiêu đáp trả và tiện ích:** giá trị phụ thuộc đòn địch và thời điểm (Lirien E, Pyrra E, Aurelle Q, Solenne E, Borvik E, Clasp E,
   Kaszhra R). Cần đo tần suất dùng và lượng sát thương chặn được trong trận thật.
6. **Krillmaw E và Noctua E:** đo theo giả định 2 đòn đánh trong thời gian hiệu lực. Bot sẽ cho biết số đòn thật.
7. **Malus R:** cây có 120 Máu và có thể bị chặt trước lần đánh thứ hai.
