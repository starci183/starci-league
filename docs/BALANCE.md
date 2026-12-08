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
| Theo sau | Sát thương thêm của các hành động sau chiêu, so với khi không có chiêu: Krillmaw E (2 đòn đánh) |
| Tiện ích | Choáng, cướp, né, biến hình: có ghi trong báo cáo, không ép vào dải sát thương |

Các dải phải đạt: Q và E 20-40% của 420 (84-168), R một mục tiêu 50-70% (210-294), **Q và E ngang sức** (thầy, 02/12/2026: thay luật cũ "Q luôn yếu hơn E"; so giá trị chính). Chỉ số
theo V3: Máu Đỡ đòn 500-550, Đấu sĩ 400-500, còn lại 300-400; Công 60-90; Giáp 28-39; Kháng 28-38. Mana: Q 15-25, E 25-35, R 50-70.
Ngoại lệ do kit đặt: Aurelle R nút 120 mana (v2), Mirri Copycat = giá R bị copy + 20 (do thầy chốt); Valbrand mọi chiêu
0 mana, Sangrath trả bằng Máu.

Với các chiêu "kết liễu" (Pyrra R ăn theo Máu đã mất), số chính vẫn đo trên mục tiêu đầy máu. Báo cáo ghi thêm trường hợp mục tiêu còn
60% Máu.

### Số tầng giữa trận

Tướng tích lũy được đo hai lần: chưa có tầng nào, và ở mức giữa trận dưới đây.

| Tướng | Tầng | Vì sao chọn mức này |
|---|---|---|
| Mordrek | 25 Hồn | Mốc lá R thứ 3 (mỗi Q đốt 3 lá, khoảng 4-5 Hồn) |
| Lirien | 6 Lăng Kính trên mỗi địch | Hai lần Q (mỗi Q 3 mảnh) |
| Cinderclaw | 12 lá chiêu trong mộ | Khoảng 5 lượt, mỗi lượt phe ra 2-3 lá chiêu |
| Aurelle | 60 Phép đã học | 150 mana phe đã tiêu (khởi đầu 80, +5 mỗi lượt) |
| Krillmaw | 8 Đói | 8 lượt trên sân, hoặc ít lượt hơn mà có người chết |
| Pyrra | 10 Cuồng Nộ | Vài phát vào kẻ dưới 50% Máu và một mạng hạ |
| Velothur | 1 Phân Rã trên mỗi địch | Giữa 0 và 2 (tới 3 thì nổ) |
| Rinka (để tham khảo, không trong danh sách) | 1 Hồ Ly Lướt (một cờ, không cộng dồn; Tinh Hoa bỏ 05/12/2026) | Có sau mỗi lần đổi đường |

Tướng tích lũy cần nằm trong dải ở cả hai mức. Vì vậy chiêu ăn tầng được đặt sát mép dưới khi chưa có tầng và vẫn dưới mép trên ở
giữa trận.

## Bảng sau lượt cân bằng

Số đo trên mục tiêu chuẩn 420 Máu (phần trăm là của 420). "Tiện ích" là chiêu không xét theo dải sát thương.

| Tướng | Q | E | R |
|---|---|---|---|
| Velvette v2 (02/12/2026) | ép dùng ngay N = 1 + 0,001 × Phép lá Đánh thường trên tay địch vào đội chúng; tiện ích kỳ vọng N × 2D, không sát thương riêng | đổi đòn D: cứu D + gây D = 2D; cùng 25 mana; Q/E lệch 0–10% ở Phép 0–100 khi đủ lá và cùng D | mọi tướng địch đánh đồng đội M = 1 + 0,01 × Phép lần (X,Y), không cần dấu; P aura 15% đổi đòn thường; xem velvette.md |
| Sylvaren (02/12/2026) | trễ: 178 (42%), 25 mana | đổi đường, đồng minh nhận 60%; bẫy 121 + cứu 56 = 177 (42%), 25 mana; lệch Q 0,6%; không trói/khóa đường | loạt tên vào ba ô: 175 mỗi ô (525 tổng), không trói/khóa đường, địch có thể đổi chỗ né; dấu nổ nội tại → Q → R ở Standby sau |
| Mirri (thầy duyệt 02/12/2026) | 53 (13%), 5 mana, câu R 25% | 38 + hồi 15 = 53 (13%), 10 mana; ngang Q, không % Máu | Quick: copy R kẻ đối diện, giá R gốc + 20 |
| Lirien (P phẳng 2, 02/12) | 86 (20%), 25 mana | 87 = cứu 46 + 3 mảnh và P 41, 25 mana; giữ 67% sát thương | toàn bàn: 72 mỗi địch, 3 địch 216 (51%) |
| Lirien, 6 Lăng Kính | 113 (27%) | 114 = cứu 46 + 3 mảnh và P 68; lệch Q 0,9% | 3 địch 447 (106%) |
| Valbrand (thầy duyệt 02/12/2026) | 154 (37%) + Câm Lặng 1 lượt, 0 mana | 110 + hồi 44 = 154 (37%), lệch Q 0%; Quick, chỉ đối diện, 0 mana | 246 chuẩn (59%) = 120 + 80% × 45 Máu + 300% × 30 Công từ 3 ô đồ trống; chỉ đối diện |
| Cinderclaw (05/12/2026, mộ trống trước khi tung; chiêu tự tạo thêm lá chiêu vào mộ) | rải: 3 địch 70 (17%), 1 Phế Liệu | khiên 71 + bỏng 16 = 87 (21%), 2 Phế Liệu | toàn bàn: 3 địch 155 (37%), 3 Phế Liệu |
| Cinderclaw, 12 Phế Liệu lúc tính số | 3 địch 95 (23%) | 101 + bỏng 23 = 124 (30%) | 3 địch 216 (51%) |
| Cinderclaw, Vỏ | số của chiêu gốc × (1 + 0,02 × Phế Liệu): × 1,2 ở 10 Phế Liệu, × 1,4 ở 20; rẻ hơn 25 mana | | |
| Mordrek | 88 (21%) | 110 (26%) + khiên | 212 (50%) |
| Mordrek, 25 Hồn | 103 (25%) | 129 (31%) | 293 (70%) |
| Pyrra | 87 (21%) | đáp: 109 (26%) | 214 (51%) |
| Pyrra, 10 Cuồng Nộ | 105 (25%) | 120 (29%) | 257 (61%) |
| Aurelle (v2, 02/12/2026) | 83 (20%) + Xích Chân 1 lượt | 87 (21%) khi M = 25; 121 (29%) khi đội đã trả thêm 45 mana | nút 120 mana: 230 (55%), đã gồm 48 Phép học từ chính nó |
| Velothur | rải: 3 địch 113 (27%) | rải: 3 địch 162 (39%) | toàn bàn: 3 địch 399 (95%) |
| Velothur, 1 Phân Rã | 113 (27%) | 3 địch 360 (86%) | 3 địch 490 (117%) |
| Krillmaw (thầy duyệt 02/12/2026) | 149 (35%) + Rã Giáp 2 lượt | theo sau: 2 đòn, 3 địch +54 (13%), yếu đầu trận | 211 (50%) |
| Krillmaw, 8 Đói | 149 (35%) + Rã Giáp 2 lượt | 2 đòn, 3 địch +156 (37%); lệch Q 4,5% | 224 (53%) |
| Rinka | 87 (21%) | 114 (27%) | 216 (51%) |
| Rinka, có Hồ Ly Lướt (+35%, 05/12/2026) | 121 (29%) | 153 (36%), chỉ khi có từ trước lần đổi chỗ | 291 (69%) |
| Kaszhra | 87 (21%), Cô Lập 114 | 121 (29%) | tiện ích: né trọn đòn 140 + Tàng Hình + Q miễn phí |
| Seluna (bỏ cộng dồn, thầy 02/12/2026) | hồi 134 (32%) ở 210/420 Máu ngay khi ra sân; 25 mana | cùng công thức/cùng giá, lệch Q 0%; Quick dưới 30% hoặc chuỗi đang chờ đe dọa xuống dưới 30% | 3 người 210/420: hồi 432; 60 mana; hồi dư thành Máu Sao/2,0 lượt còn chờ phạm vi engine |
| Solenne (thầy duyệt 02/12/2026; P xác suất chờ engine) | 15 sát thương + Choáng 1 lượt; tiện ích chuẩn **155**, 25 mana | 0 sát thương, Choáng 1 lượt + 15 Giáp/2 lượt; tiện ích chuẩn **162**, lệch Q **4,5%**, 25 mana (xem solenne.md) | Chọn tâm bất kỳ đường: 15 mỗi địch; tâm Choáng 2 lượt, hai đường kề 1 lượt |
| Zephyra (bỏ cộng dồn, thầy 02/12/2026) | Khiên 120 + 0,6 Phép (29% ở 0 Phép); 25 mana | cùng Khiên/cùng 25 mana, lệch Q 0%; Quick khi đồng minh bị Đánh thường/chiêu đơn mục tiêu nhắm | 60 mana: 70 + 0,6 Phép Khiên mỗi người; 3 tướng ở 0 Phép nhận 210 (50%); truyền Khiên vỡ 100% trong 2,0 lượt |
| Borvik (thầy duyệt 02/12/2026) | Khiên Băng 100 + 4 × Song Giáp lên một đồng minh: 140 khi có 10 tầng (33%); 25 mana | cứu 140 + Khiên còn 4 = 144 (34%); 25 mana, lệch Q 2,8% | tiện ích: nhận mọi hit thay đồng minh ở 50%, sàn 1 Máu tới lượt sau; 55 mana |
| Sangrath (thầy duyệt 02/12/2026) | 139 (33%), trả 84 Máu, 0 mana | Khiên 138 (33%), trả 84 Máu, 0 mana; không đánh trả, lệch Q 0,7%. Nửa Máu: Q 128 / E 123; 50–100% Máu lệch dưới 10%, sát chết E yếu hơn (xem sangrath.md) | tiện ích: Dạng Quỷ 2,0 lượt, +50% Công sau trả Máu; thoát chết còn 30% Máu tối đa |
| Noctua (kit mới, thầy duyệt 02/12/2026) | Quick sau né: +115 sát thương đâm trả = 87 (21%); 20 mana | Quick khi không né: cứu đòn 80 Công (61) + đâm trả (32) = 93 (22%), lệch Q 6%; 30 mana | tiện ích: kẻ đối diện đánh bằng mọi lá Đánh thường, mỗi đòn trúng +10% né; 50 mana |
| Malus | 91 (22%), Câm Lặng 1 lượt nếu mục tiêu mang Phấn Hoa | tiêu Táo duy nhất của vòng: khiên hoa 90 + nổ 45 = 135; trừ cơ hội hồi 43 của Táo còn 92 (22%), lệch Q khoảng 2% | cây 150 Máu, 3 lượt, dội khống chế bị Táo ăn; mỗi Standby phe mình đặt lại đúng 1 Táo, hết vòng bỏ Táo dư (bỏ cộng dồn, thầy 02/12/2026) |
| Clasp | tiện ích: cướp 1 lá, 65 | đáp: chặn trọn 140 (33%) + cướp + Choáng | toàn bàn: 3 địch 204 (49%) + Câm Lặng mọi địch |
| Ravessa | 92 (22%) ở mắt xích 1, 114 (27%) ở 2, 137 (33%) ở 3; mốc 3 lệch E chuẩn khoảng 2% | đổi chỗ + Bóng chặn chiêu chuẩn 140 (33%); giá trị thực theo đòn địch | mắt xích 3+: đối diện + 2 đường kề, 3 địch 228 (54%); P: mỗi Chuỗi chạm 3 cho 1,0 Lưỡi Ngọc, +30 vật lý/dấu vào đòn kế tiếp; đánh thường 0/1/2 dấu: 115/138/161 (27/33/38%), trần 2 dấu (p5), giữ qua chết |
| Brannoch (thầy duyệt 02/12/2026) | 0/6/10 Đà: 114+1 / 134+7 / 148+11 = 115/141/159; 25 mana | 86/102/112 + 37 Máu cứu do Xích Chân chặn một Đánh không lá (74 Công, Giáp 32) = 123/139/149; 25 mana, lệch Q tối đa 7,0% ở 0–10 Đà; khóa đường 1 lượt chờ phạm vi engine | 209/289/350 chuẩn ở 0/6/10 Đà; chỉ đối diện, hạ trả lá; không % Máu tối đa/Máu mất |

Chỉ số gốc và giá mana của cả 20 tướng đã nằm trong dải từ trước. Lượt này chỉ đổi hai giá mana cho đúng dải: Seluna E và Noctua R.

## Tham số đã đổi (35 số, 16 tướng)

| Tướng | Tham số | Cũ → mới | Vì sao |
|---|---|---|---|
| Mirri (02/12) | q1, q2 | 60 → 70; 0,25 → 0,28 | Q ngang sát thương + hồi của E ở mọi mức Phép trước làm tròn; vẫn cấu nhẹ để câu R |
| Mirri (02/12) | e1, e2, e3 | 70 → 50; 0,30 → 0,20; bỏ 0,04 × Máu tối đa | Giữ hồi e4 = 40%; giá trị E = (50 + 20% Phép) × 1,4, bằng Q; % Máu tối đa thuộc Krillmaw |
| Lirien | q0, q2, e0, e1, e2 | 25; 36; 25; 0,67; 3,0 mảnh | Q/E 86/87 ở 0 dấu, 113/114 ở 6 dấu; E trả phần chặn qua 3 mảnh, P phẳng 2 |
| Lirien | r1 | 80 → 95 | R toàn bàn 3 địch 44% → 51% |
| Valbrand (bỏ cộng dồn, thầy 02/12/2026) | p1, p2, p3 | 15 Máu + 10 Công/ô đồ trống; lượt mình trước không tung chiêu thì đòn đánh thường kế tiếp +10% sát thương | 3 ô trống: 495 Máu, 105 Công; thưởng cố định cho một đòn, mọi hit cùng hưởng rồi tiêu; nhiều lượt chờ không tăng thưởng, chết xóa trạng thái sẵn sàng |
| Valbrand (02/12) | Q/E/R | Q 56 + 140% Công; E 40 + 100% Công, hồi 40%; R 120 + 80% Máu thưởng + 300% Công thưởng từ ô trống | Q = E sát thương + hồi trước làm tròn ở mọi Công; tung chiêu trong lượt mình mất thưởng đánh của lượt kế tiếp. E không có địch phụ; R không đọc % Máu mục tiêu và chỉ đánh đối diện |
| Cinderclaw | q2 | 20 → 40 | Q rải 11% → 21% (12 Phế Liệu: 28%) |
| Cinderclaw | e1 | 60 → 85 | E 18% → 25%; 85 thay vì cao hơn để ở 12 Phế Liệu E không quá 40% |
| Cinderclaw (thầy 05/12/2026) | q2, e1, e3, r2, r4 | 40 → 30; 85 → 65; 4 → 3; 80 → 60; 4 → 3 | Giảm sát thương 3 chiêu để dồn sức cho nội tại (Vỏ); Q và E giờ cũng tự tạo 1 lá chiêu vào mộ nên Phế Liệu lên nhanh hơn |
| Cinderclaw (thầy 05/12/2026) | p1, p2, q5, e5 | 15 → 25; mới 0,02; mới 1; mới 1 | Vỏ lấy bằng lựa chọn rút chiêu ở Draw Phase thay cho lá mới; rẻ hơn 25 mana và mạnh thêm 2% mỗi Phế Liệu; Q, E tạo 1 lá chiêu (X,Y) của tướng phe mình thẳng vào mộ; R tạo r1 = 3 lá như vậy thay vì quăng từ bộ bài (bộ bài không còn lá chiêu từ 02/12) |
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
| Krillmaw (02/12) | q0, q1 | 15 → 25, 70 → 150 | Q 149 (35%) rồi Rã Giáp; ngang E ở 8 Đói |
| Krillmaw (02/12) | e2, e3 | 0,04 → 0,01; 0,2 → 0,1 | E giữ 2 lượt, mọi tướng địch khác vẫn nhận đủ phần Đói; 2 đòn ở 8 Đói thêm 156 (37%) |
| Krillmaw | r1 | 80 → 175 | R 34% → 51% |
| Rinka | q1 | 45 → 110 | Q 9% → 21% |
| Rinka | e1 | 80 → 150 | E 15% → 27% |
| Rinka | r1 | 180 → 285 | R 32% → 51% |
| Zephyra (02/12, bỏ cộng dồn) | P; Q/E/R | Bỏ bể Gió; +8% Tốc Đánh cố định khi còn Khiên; truyền 25%; Standby 15; Q/E 120 + 0,6 Phép; R 70 + 0,6 Phép mỗi người, truyền 100%/2,0 lượt | Q/E bằng nhau ở mọi AP/hệ số lá; đầy đủ sức mạnh ngay khi ra sân, không tích/tiêu tài nguyên |
| Seluna (02/12) | P; Q/E | Bỏ hoàn toàn bể Trăng; Standby hồi cố định 15; Q/E 60 + 35% Máu mất, cùng 25 mana | Hồi trực tiếp ngay khi ra sân, Q/E lệch 0%; không sát thương, không trả Máu |
| Seluna (02/12) | R | 70 + 35% Máu mất mỗi đồng minh; 60 mana; không tích/tiêu tài nguyên | Hồi cả đội; hồi dư thành Máu Sao 2,0 lượt cần plumbing engine |
| Borvik (02/12) | Q/E/R và P | bỏ sát thương, Dấu Băng, Choáng và tầng miễn phí của E; Q: một đồng minh nhận Khiên Băng 100 + 4 × Song Giáp (04/12 bỏ chia 50% hit rải), E giữ 60% + Khiên 88, R nhận 50% | Q/E ngang giá trị cứu đồng minh ở chuẩn 10 Song Giáp / 1 hit 140; Khiên Băng đỡ hit cũng cho Borvik 1,0 Song Giáp; mỗi hit nhận cho 1,0 Song Giáp |
| Noctua | q1 | 40 → 65 | Q 16% → 21% |
| Noctua | e1 | 0,2 → 0,3 | E (Q + 2 đòn sau khi soi) phải hơn Q: trước đó 67 ≤ 68, giờ 94 > 87 |
| Noctua | r0 | 40 → 50 | Mana R ngoài dải 50-70 |
| Malus | r2 | 110 → 145 | Cây 2 lần đánh 40% → 52% |
| Ravessa | q1, q2, q3 | 60; 0,8; 30 | Q ở mắt xích 3 gây 137 sau Giáp 32, ngang E chặn chiêu chuẩn 140; giá trị E theo chiêu bị chặn |
| Ravessa | p3, p4, p5 | 30; 1,0; 2 | Mọi Chuỗi chạm 3 cho 1,0 dấu, dù nàng không dùng chiêu; mỗi dấu thêm khoảng 23 sau Giáp 32. Đòn 200% Công với 1/2 dấu gây 138/161; tiêu hết dấu, trần 2 dấu (thầy chốt 05/12/2026, phần vượt bị mất), giữ qua chết |

Các số hiện tại: Lirien Q/E cùng 25 mana, E giữ 67% và trả phần chặn qua 3,0 mảnh; Mirri Copycat (giá R bị copy + 20), Aurelle R chi 40-120,
Mordrek Q đốt 3,0 lá. Không thêm trần tích lũy nào; mọi số đếm vẫn theo đơn vị X,Y.

## Đã xét và để nguyên

- **Kaszhra, Solenne, Clasp:** không đổi số nào. Q và E của Kaszhra đã nằm trong dải. Solenne Q và Clasp Q là chiêu
  tiện ích (Choáng 1,2 lượt; cướp lá).
- **Q tiện ích dưới dải sát thương:** Solenne Q (42, Choáng
  1,2 lượt), Clasp Q (65, cướp 1 lá). Giá trị chính là khống chế hoặc lá bài, nên không tăng sát thương.
- **R tiện ích:** Mirri (copy), Kaszhra (né + Tàng Hình + Q miễn phí, cộng lại khoảng 60%), Sangrath (dạng quỷ và thoát chết), Noctua
  (ép kẻ đối diện đánh bằng mọi lá Đánh thường).
- **Borvik R:** thuần bảo vệ, không sát thương/Choáng; mọi hit địch vào đồng minh khác được nhận thay ở 50%, người tung giữ ít nhất 1 Máu tới lượt sau. Q/E so Máu cứu cho đồng minh và Khiên còn, không phải tổng Máu cả đội tiết kiệm; Q mạnh theo số Song Giáp, không trần (số mới 100 + 4 × tầng, lượt đầu).
- **Clasp R:** tổng trên 3 địch 49%, ngay mép dưới; Câm Lặng mọi địch kèm bỏ 2 lá. Sát thương chỉ là phần phụ.
- **Solenne E 44%:** đòn phản Choáng kẻ nhắm nên mắt xích của nó hụt trọn. Giá trị đi theo cỡ đòn địch (ở đây 140).
- **Velothur E giữa trận (3 địch 86%):** phần vượt là các vụ nổ Phân Rã, sát thương chuẩn của nội tại mà các tia trước đã gieo. Mỗi kẻ
  chỉ mất khoảng 1/3 Máu.
- **Velothur R lên một địch duy nhất: 373 (89%).** Đây là R toàn bàn (3 địch 95%). Khi bàn địch chỉ còn một người, 10 tia dồn vào
  người đó đúng như thẻ mô tả, nên để nguyên.
- **Krillmaw (thầy duyệt 02/12/2026):** Q 149 và E thêm 156 ở 8 Đói, lệch 4,5% (chuẩn 3 địch, 2 đòn; gồm lá Đánh thường tạm).
  So E với cùng 2 đòn không E, không cộng lại phần Đói vốn có trên mục tiêu chính; cố định Đói trong phép đo. Rã Giáp của Q là tiện ích
  thêm cho cả đội, chưa quy thành sát thương. E chưa có Đói chỉ thêm 54 (13%), ngoại lệ dưới dải đầu trận để giữ USP yếu sớm, xé tank muộn.
  Một địch thì E chỉ thêm 1% Máu tối đa mỗi phát; thêm địch hoặc thêm phát làm E tăng, không có trần. R giữ hệ số để làm chiêu kết liễu muộn.
- **Sát lề, cần theo dõi:** Lirien Q ở 6 Lăng Kính (113) và E (114) ngang sức theo chuẩn 140 sát thương. Mordrek R ở 25 Hồn là 70%, đúng mép trên.
  Seluna R ở 50% Máu ngay khi ra sân: tổng 432 trên 3 người = 103% chuẩn 420, trong dải R toàn đội.

## Cần bot tự chơi để kiểm

1. **Mặt bằng sát thương tăng chung.** Q, E, R hầu hết tăng 30-110%, nên ván đấu sẽ nhanh hơn. Cần đo số lượt mỗi ván, số mạng mỗi
   vòng và tỉ lệ thắng theo tướng. Có thể phải chỉnh lại mana (bể 200, +20 mỗi lượt), mạng (7) hoặc Máu.
2. **Valbrand:** Q 0 mana tối đa 2 lần mỗi lượt; Q 154, E 110 + hồi 44, R 246 ở chuẩn 420 Máu/Giáp 32 với 3 ô đồ trống. Tung chiêu trong lượt mình mất thưởng +10% cho đòn đánh kế tiếp; không còn dấu Thép cộng dồn.
3. **Pyrra R:** chiêu kết liễu, 215 gốc cộng 40% Máu đã mất (Súng Ráp). Lên kẻ còn 60% Máu nó đã gây 60%. Pháo Trống còn lan 50% lên
   mọi địch khác (3 địch tổng 102%).
4. **Tướng tích lũy:** Mordrek (Hồn), Lirien (Lăng Kính), Cinderclaw (Phế Liệu), Aurelle (Phép đã học), Krillmaw (Đói), Pyrra (Cuồng Nộ),
   Velothur (Phân Rã). Rinka (Tinh Hoa) và Tiffany (Hâm Mộ) đã bỏ tích tầng (thầy, 05/12/2026): Rinka có Hồ Ly Lướt một lượt, R của
   Tiffany đếm đồng minh sống lúc giải quyết; bot cần đo tần suất Rinka có Hồ Ly Lướt khi tung chiêu. Bot cần ghi số tầng thật ở từng vòng để đối chiếu với mức giữa trận đã giả định ở trên.
5. **Chiêu đáp trả và tiện ích:** giá trị phụ thuộc đòn địch và thời điểm (Lirien E, Pyrra E, Aurelle Q, Solenne E, Borvik E, Clasp E,
   Kaszhra R). Cần đo tần suất dùng và lượng sát thương chặn được trong trận thật.
6. **Krillmaw E:** đo theo giả định 2 đòn đánh trong thời gian hiệu lực. Bot sẽ cho biết số đòn thật. **Noctua (kit 02/12/2026):** Q và E đo theo một đòn bị né / một đòn bị cứu; cần bot đo tần suất cửa sổ và số lá Đánh thường trên tay địch khi R.
7. **Malus (bỏ cộng dồn, thầy 02/12/2026):** mỗi vòng chỉ có 1 Táo, nội tại và E tranh cùng Táo; nội tại ăn khống chế và R dội khống chế không có số sát thương; giá trị theo lượng khống chế của đội địch.
   Cần bot đo số Táo ăn mỗi trận, số khống chế dội về và thời gian cây (150 Máu) sống.

## Nerf bằng xác suất (thầy chốt, 02/12/2026)

Mọi hiệu ứng có số lần, số lượt hay "có xảy ra hay không" đều ghi theo đơn vị X,Y: phần nguyên chắc chắn, phần lẻ là xác suất
được thêm 1. Ví dụ Choáng 0,5 lượt = 50% bị Choáng 1 lượt; Choáng 1,3 lượt = chắc 1 lượt, 30% thêm 1 lượt.
**Bắt đầu ở 1 (chắc chắn).** Chơi thử thấy mạnh quá thì nerf, không đổi cơ chế, theo một trong hai cách: (1) hạ hệ số xuống số lẻ (1 → 0,7 → 0,5...); (2) tăng giá mana của chiêu. Tạm thời dùng hai cách này.
Áp cho mọi chiêu: thời gian khống chế, số đòn, số dấu, và cả việc một hiệu ứng có kích hay không (ví dụ E Đổi Hướng của
Velvette bẻ đòn với hệ số 1 = luôn bẻ; quá mạnh thì 0,7 = 70% bẻ).
