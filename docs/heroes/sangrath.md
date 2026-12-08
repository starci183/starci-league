# Sangrath, the Blood Blade

**thầy duyệt 02/12/2026** · Đấu sĩ, quỷ kiếm máu (Aatrox của StarCi). Đại kiếm sống màu đỏ thẫm.

**USP — đổi máu lấy máu:** Sangrath là tướng duy nhất trả mọi chiêu và mỗi phát đánh thường bằng **Máu hiện tại của chính mình**, không tiêu mana. Máu càng thấp, Công và hút máu càng cao. Đấu sĩ chỉ đánh **tướng địch đối diện**; E và R không gây sát thương.

## Lối chơi

Dùng Q hoặc đánh thường để trả Máu trước, tăng Công ngay rồi hút lại Máu từ kẻ đối diện. Khi bị nhắm, E đổi Máu thành Khiên: vẫn hạ Máu thật để nuôi nội tại, nhưng tạo lớp đệm cho đòn sắp tới. E không đánh trả, không hút máu và không cần kẻ đối diện còn sống. R trả nửa Máu để vào Dạng Quỷ, thêm Công và thoát một lần sát thương chí tử.

Chọn Q để gây áp lực và hồi Máu; chọn E để sống qua một đòn nhắm đơn. Đừng chờ sát 1 Máu mới dùng E: hệ số Khiên tăng khi mất Máu, nhưng lượng Máu có thể trả giảm. Bể mana chung dành cho đồng đội.

Vai: **Đấu sĩ** · đánh thường 100% Công, nút Đánh không cần lá 66% Công một lần mỗi lượt · Máu 420 · Công 74 · Phép 0 · Giáp 30 · Kháng 29. Q/E/R đều **0 mana**. Lá chiêu được tạo theo luật rút bài hiện hành, không nằm trong bộ bài. Q và E ngang giá trị chính ở chuẩn cân bằng; không có trần tích lũy, số đếm theo đơn vị X,Y.

**Trả Máu** là hiệu ứng lúc giải quyết mắt xích, không phải giá mana lúc đặt lá. Người tung trả % **Máu hiện tại của mình**, làm tròn, tối thiểu 1 Máu nếu còn trên 1; luôn chừa ít nhất **1 Máu**. Không qua Khiên, không phát sự kiện sát thương, không kích hoạt hứng đòn hoặc thoát chết. Còn 1 Máu thì Q/E/R không chơi được; một mắt xích đã chờ mà người tung xuống 1 Máu cũng không thực hiện hiệu ứng. Đánh thường ở 1 Máu không gây hit miễn phí.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Giá Máu | liên tục | 0 | bản thân / kẻ đối diện | +{p1} × Công gốc × tỉ lệ Máu đã mất (tới +100%). Mỗi phát đánh thường trả {p2} Máu hiện tại trước khi tính Công; hút {p3} → {p4} phần Máu địch thực mất, tuyến tính theo Máu đã mất của mình |
| Q | Chém Huyết | thường | {q0} | tướng địch đối diện | Trả {q1} Máu hiện tại; gây {q2 + q3 × Công} + {q4} × Máu vừa trả sát thương vật lý; hút máu theo đường cong nội tại |
| E | Huyết Thuẫn | **Quick khi bị nhắm bởi đánh thường hoặc chiêu đơn mục tiêu của địch** | {e0} | bản thân | Trả {e1} Máu hiện tại; nhận Khiên = Máu vừa trả × hệ số e5 hiệu lực. Hệ số tăng tuyến tính từ {e5} tới {e6} theo Máu đã mất **sau khi trả**, cùng đường cong nội tại hút máu. Không sát thương, không đánh trả |
| R | Quỷ Tái Sinh | thường | {r0} | bản thân | Chưa ở Dạng Quỷ: trả {r1} Máu hiện tại, vào Dạng Quỷ {r2} lượt; +{r3} Công theo Công ngay sau trả Máu, cố định tới hết dạng. Lần đầu sắp chết trong dạng: còn {r4} Máu tối đa, kết thúc dạng; không chết, không mất mạng, không tính hạ gục |

R kéo dài **2,0 lượt của phe người tung**, giảm ở cuối lượt phe đó. R tung trong lượt mình hết ở cuối lượt kế tiếp của phe mình. Không chồng R khi còn dạng; hết hạn hoặc bị gỡ đều xoá Công quỷ.

## Tham số

Nguồn số duy nhất: `BALANCE.sangrath` trong `packages/shared/src/content/balance.ts`.

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 420 / 74 / 0 / 30 / 29 | Chỉ số gốc |
| p1 | 1,0 | Công thêm = Công gốc × tỉ lệ Máu đã mất |
| p2 | 10% | Máu hiện tại trả mỗi phát đánh thường |
| p3 → p4 | 10% → 100% | Hút máu tuyến tính theo Máu đã mất |
| q0 / e0 / r0 | 0 / 0 / 0 | Mana |
| q1 | 20% | Máu hiện tại trả cho Q |
| q2 / q3 / q4 | 20 / 0,9 / 1,0 | Q: gốc / hệ số Công / hệ số Máu vừa trả |
| e1 | 20% | Máu hiện tại trả cho E |
| e5 → e6 | 1,0 → 4,2 | Hai đầu đường cong hệ số Khiên; e5 hiệu lực = e5 + (e6 − e5) × tỉ lệ Máu đã mất sau trả |
| r1 | 50% | Máu hiện tại trả cho R |
| r2 | 2,0 | Số lượt Dạng Quỷ |
| r3 | 50% | Công thêm theo Công ngay sau trả Máu |
| r4 | 30% | Máu tối đa còn lại khi thoát chết |

E bỏ các tham số sát thương e2/e3/e4. Cùng đường cong tuyến tính: với m = tỉ lệ Máu đã mất sau trả, hút máu = 0,1 + 0,9 × m; hệ số Khiên = 1 + 3,2 × m. E không đọc Công hay Phép.

## Ví dụ và cân bằng (chưa đồ)

Q tính Công sau trả Máu; sát thương làm tròn **sau** Giáp, Khiên làm tròn lúc nhận. Mục tiêu chuẩn Giáp 32 như `docs/BALANCE.md`. So **Khiên E với sát thương Q**; không cộng hút máu Q vào chuẩn này. Cả hai trả cùng lượng Máu.

| Máu trước | Máu trả Q/E | Máu sau trả | Công / hút máu sau trả | Q thô → sau Giáp 32 | Hệ số E → Khiên | Lệch E so Q |
|---|---|---|---|---|---|---|
| 420 | 84 | 336 | 88,8 / 28% | 183,92 → **139** | 1,64 → **138** | −0,7% |
| 315 | 63 | 252 | 103,6 / 46% | 176,24 → **134** | 2,28 → **144** | +7,5% |
| 210 | 42 | 168 | 118,4 / 64% | 168,56 → **128** | 2,92 → **123** | −3,9% |
| 84 | 17 | 67 | 136,2 / 85,6% | 159,58 → **121** | 3,6895 → **63** | −47,9% |

Test kiểm mọi mức Máu nguyên từ **210 tới 420**: Q/E lệch dưới 10%. Không tuyên bố ngang nhau ở mọi Máu/đồ/Giáp/Dạng Quỷ: E nhân Máu hiện tại đã trả với hệ số hữu hạn nên nhỏ dần sát chết, trong khi Q còn sát thương gốc và Công. Ở 84 Máu, Q hồi khoảng 104 sau khi gây 121, từ 67 lên 171; E chỉ đưa 63 Khiên lên 67 Máu. Đây là điểm yếu của việc trả Máu hiện tại, không bù bằng sát thương phụ hay % Máu tối đa của địch.

- **Đánh thường ở 420 Máu:** trả 42, còn 378; Công 81,4, hút 19%. Địch Giáp 32 mất 62, hồi 12, Sangrath còn 390 Máu.
- **E đáp chiêu 140 chuẩn ở đầy Máu:** trả 84, còn 336, nhận 138 Khiên; chiêu tới phá hết Khiên và mất thêm 2, còn **334 Máu**. Địch không mất Máu.
- **R ở 420 Máu:** trả 210, Công sau trả 111; thêm cố định **55,5 Công**. Q tiếp theo trả 42, Công 173,9, gây 218,51 thô → **166** qua Giáp 32. Chịu hit chí tử khi còn dạng: còn **126 Máu**, mất dạng nhưng không mất mạng.

## Chuỗi, Quick, copy, cướp và câu chiêu

- **Chuỗi:** E chỉ trả lời mắt xích trên cùng đang nhắm mình: đánh thường hoặc chiêu có kiểu `oneEnemy` / `opposite` của địch. Không trả lời đồng minh, chiêu vùng/kể cả vùng chỉ còn một mục tiêu, phép bổ trợ, hay trigger Standby. E không tự mở Chuỗi khi chưa bị nhắm.
- **Quick:** đặt E chưa trừ Máu. Khi giải quyết từ cuối Chuỗi lên, E trả Máu rồi cấp Khiên trước mắt xích địch. Nếu người tung chết/Choáng/Câm Lặng, E hụt và không trả Máu. Địch đã chết sau khi E được đặt thì E vẫn tạo Khiên, không cần nguồn địch hay kẻ đối diện sống. E không vô hiệu, không chuyển hướng, không phản sát thương.
- **Đấu sĩ:** đánh thường và Q chỉ hit tướng đối diện lúc giải quyết; không hit thêm ngẫu nhiên, không đánh ô triệu hồi (ô này không có đối diện). **Khoá theo tướng (chủ game, 05/12/2026):** mục tiêu đánh thường hay Q là tướng đứng đối diện lúc đặt lá; nó đổi sang đường khác thì vẫn ăn đòn ở đường mới (vẫn trả Máu như thường). Một redirect Q sang người không đối diện vẫn không được biến thành hit ở đó. Kẻ đối diện gục vẫn nằm trên đường, không phải đường trống; Q không có mục tiêu hợp lệ thì không trả Máu.
- **Tank pull:** chỉ kéo chiêu `oneEnemy`, nên Q `opposite` không bị tank cạnh bên câu. Chiêu địch nhắm Sangrath đã bị tank đồng minh câu thì mắt xích nhắm tank: Sangrath không dùng E đáp nó. E `self` không bị câu. Borvik hứng sát thương ở hook nhận đòn vẫn theo luật riêng của Borvik; Sangrath không chọn thêm mục tiêu.
- **Copy R:** Mirri trả **Máu của Mirri**; Bắt Chước giá 0 + 20 = **20 mana**. Công quỷ dùng max(Công, Phép) của Mirri, không có Công theo Máu đã mất của nội tại Sangrath; thoát chết còn 30% Máu tối đa **của Mirri**. Không mượn được R khi bản thân còn Dạng Quỷ.
- **Cướp Q/E:** người cướp trả Máu của mình, lá vẫn giá 0 mana và giữ điều kiện Quick/đối diện. Q mượn dùng sức mạnh thích ứng và loại sát thương của người tung, hút máu theo Máu đã mất của họ. E chỉ dùng Máu của người tung; không đọc Công/Phép, không mang nội tại Sangrath sang. Cinderclaw tái chế chiêu cũng trả Máu của Cinderclaw.
- **Sức mạnh 70%:** E mượn/tạm có `amp = 0,7` vẫn trả đầy đủ Máu, Khiên nhân 70% đúng một lần. Ví dụ người tung 340 Máu trả 68, còn 272: 68 × 1,64 × 0,7 → **78 Khiên**. E mượn không tạo hit để kích nội tại gây sát thương.
- **Hồi/Khiên:** Q và đánh thường hút theo Máu địch thực mất, không theo phần Khiên hấp thụ. E không hồi Máu. Vết Thương Sâu giảm hút máu và Khiên theo engine (còn 50%); không giảm Máu phải trả. Khiên cộng vào Khiên sẵn có, không có trần.

## Điểm yếu và cách khắc chế

Dồn sát thương trước khi hắn hút lại, dùng Vết Thương Sâu, hoặc ngăn hành động ở vùng Máu thấp. E không đáp chiêu vùng và không trừng phạt xạ thủ đường khác. Q mạnh hơn E khi Công cao hoặc đã gần chết; E mạnh hơn Q khi đối diện nhiều Giáp. Chờ hết 2,0 lượt Dạng Quỷ sẽ mất bảo hiểm thoát chết.

## Code và kiểm chứng

`packages/shared/src/content/heroes/sangrath.ts` giữ P/Q/R, thay E bằng tự Khiên và chặn hit sai đối diện trong hook nguồn. `payHp` trừ trực tiếp Máu, không qua `dealDamage`; Công nội tại/Quỷ được cộng khi tính hit/Q. Dạng Quỷ dùng `preventDeath`, gỡ bằng `removeStatus`; `onRemove` xoá Công đã lưu.

`sangrath.test.ts` kiểm tiền Máu, đường cong sau trả, Q/E toàn dải 50–100% Máu, Quick/Chuỗi, không đánh trả kể cả khác đường, copy/cướp/tái chế/70%, tank pull, mục tiêu di chuyển/redirect/token, Vết Thương Sâu, 1–2 Máu, và R hết hạn/thoát chết.

- Khoá theo tướng (05/12/2026): đánh thường và Q khoá tướng đối diện lúc đặt lá; hook `beforeHitDealt` và Q dùng `inFront` / `ctx.inFront`, nên mục tiêu bị đổi chỗ vẫn ăn đòn ở đường mới, còn redirect sang đường khác vẫn hụt. Test trong `sangrath.test.ts`.

## Art

Màu: đỏ thẫm, đen. Quỷ kinh dị kiểu Moloch (owner): gầy trơ xương, chân tay dài, mặt sọ, hốc mắt đỏ, hàm răng kim, sừng cừu cong, cánh dơi rách; kéo lê đại kiếm sống màu đỏ thẫm. Không đẹp trai, không cơ bắp. Card: `art/sangrath/final/card.jpg`.
