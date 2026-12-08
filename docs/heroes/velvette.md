# Velvette, the Tavern Queen

Nữ chủ quán rượu sang trọng, quyến rũ; vai **Trợ thủ**, **con bài lật kèo** dùng sức mạnh của địch chống lại chính đội chúng.
Kit v2 được duyệt 02/12/2026: không còn Say, trạng thái, dấu hay yêu cầu tích lũy trước khi dùng R.
Velvette không hồi máu lớn, tạo Khiên, Choáng, phản mảnh, đọc mana đội hoặc gây sát thương theo phần trăm Máu tối đa.

Máu 360 · Công 60 · Phép 0 · Giáp 30 · Kháng 34 · sát thương phép.
Vai Trợ thủ nhận Q/E khi triệu hồi lần đầu theo luật chung; không nhận lá tạm mỗi lượt của Pháp sư.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Lật Kèo | hào quang | 0 | đòn đánh thường của địch | Khi Velvette còn sống trên bàn, mỗi đòn đánh thường của tướng địch có {p1} xác suất chuyển sang một đồng đội ngẫu nhiên của chính nó. Lăn khi đòn xử lý, một lần cho cả đòn nhiều hit; không ảnh hưởng chiêu |
| Q | Đổi Vận | thường | {q0} | bản thân, tác động tay đối thủ | Buộc đối thủ dùng ngay tối đa {q1 + q2 × Phép} lá Đánh thường trên tay (X,Y); thiếu thì dùng hết. Mỗi lá xuống Mộ, rồi một tướng địch còn sống ngẫu nhiên đánh thường vào đồng đội ngẫu nhiên của chính nó, không trả mana, có hiệu ứng đòn đánh. Tất cả xử lý ngay trong Q; Velvette không gây sát thương riêng |
| E | Đổi Hướng | Quick khi đồng minh bị nhắm | {e0} | đồng minh đang bị nhắm | Khi đòn đánh thường hoặc chiêu đơn mục tiêu của địch chọn một đồng minh, kể cả Velvette: chuyển mắt xích đó sang một đồng đội ngẫu nhiên của kẻ dùng, giữ nguyên sức mạnh. Cần còn người hợp lệ để chuyển tới |
| R | Chầu Cuối | thường | {r0} | mọi tướng địch | Mỗi tướng địch còn sống bị buộc đánh thường ngay {r1 + r2 × Phép} lần (X,Y), mỗi lần chọn lại đồng đội ngẫu nhiên của chính nó. Dùng chỉ số và hiệu ứng đòn đánh của kẻ bị ép, kể cả khi nó đang Choáng/Xích Chân; không tiêu lá, mana hay lượt đánh không lá |

## Tham số

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 15% | Xác suất chuyển mục tiêu mỗi đòn đánh thường địch khi Velvette còn sống |
| q0 | 25 | Mana Q |
| q1 | 1,0 | Số lá Đánh thường bị ép dùng cơ bản, X,Y |
| q2 | 0,001 | Mỗi 100 Phép thêm 0,1 lá bị ép dùng |
| e0 | 25 | Mana E |
| r0 | 60 | Mana R |
| r1 | 1,0 | Số lần đánh bắt buộc cơ bản cho từng tướng địch, X,Y |
| r2 | 0,01 | Mỗi 100 Phép thêm 1,0 lần đánh cho từng tướng địch |

Số đếm không có trần: phần nguyên chắc chắn, phần lẻ là xác suất thêm một. Q lăn một lần cho ngân sách lá;
R lăn riêng cho mỗi tướng. Nerf bằng hệ số X,Y hoặc giá mana, không thêm cơ chế tích dấu.

## Cân Q và E

Mốc so là cùng một đòn đánh gây D sát thương sau giảm trừ lên hai bên, có đủ lá trên tay và người nhận hợp lệ.
Q lấy mất một đòn tương lai trên tay địch và gây ngay một đòn lên đội địch: giá trị kỳ vọng **N × 2D**.
E ngăn một đòn đang tới và chuyển nó sang đội địch: **2D**. Ở Phép 0/50/100, Q đạt **100%/105%/110%** E;
cùng 25 mana. Với Công 70, Giáp 32, D = 53: Q đạt 106/111,3/116,6 so với E 106.
Đây là mốc tiện ích kỳ vọng, không phải sát thương thực: phần lấy mất lá chỉ đáng giá nếu địch định dùng lá đó.
Q yếu khi tay địch hết Đánh thường; E mạnh hơn khi bẻ chiêu đơn lớn. AP cao, chỉ số và người đánh khác nhau
cần đo bằng trận thật; không khẳng định cân bằng mọi trạng thái bàn.

## Thời điểm và tương tác

- P kiểm tra Velvette còn sống trên bàn ngay khi đòn xử lý. Giết hoặc đưa nàng khỏi bàn trước đó tắt aura;
  Choáng/Câm Lặng trên nàng không tắt nội tại. Không đặt trạng thái lên địch, không thể Thanh Tẩy aura.
- P chỉ áp dụng đòn đánh thường địch, không áp dụng chiêu đơn, AoE, phép hoặc trigger. Đòn bị vô hiệu,
  người đánh chết/Choáng/Xích Chân không lăn. E được ưu tiên và không lăn thêm P trên cùng mắt xích.
- Q đọc tay đối thủ lúc xử lý, lấy tối đa N lá Đánh thường sẵn có lúc đó; lá được rút bởi on-hit không vào ngân sách.
  Mỗi lá, kể cả lá tạm, được chuyển xuống Mộ. Chọn lại người đánh từ tướng còn sống sau từng lá; giữ nguyên các lá khác.
  Nếu không có đồng đội hợp lệ, lá vẫn đã dùng nhưng không có đòn. Không mở chuỗi/Quick giữa từng đòn; có thể Quick vào Q.
- R không phụ thuộc tay bài, trạng thái hay dấu. Mọi tướng địch có mặt lúc R xử lý, kể cả Tàng Hình, đều tham gia;
  xác và vật triệu hồi không tham gia. Tướng chết trước lượt mình không đánh. Không mở chuỗi giữa các đòn.
- P/E/Q/R giữ bộ chọn chuyển hướng sẵn có: bỏ bản thân, xác, vật triệu hồi và tướng không thể bị chọn/Tàng Hình;
  ưu tiên Khiêu Khích, rồi tank nếu người đánh là Xạ thủ. Không có mục tiêu thì P/E giữ đích cũ, đòn ép không xảy ra.
  Ô triệu hồi không có đối diện. Không cần ô trống.
- Đòn Q/R dùng Công, Tốc Đánh, chí mạng và on-hit của chính kẻ bị ép; sự kiện ghi nó là nguồn, không đổi phe giả.
  Điều kiện on-hit chỉ áp dụng cho địch vẫn giữ điều kiện phe. Mỗi lần đánh có thể nhiều hit theo Tốc Đánh.
  Dừng khi người đánh chết, không còn người nhận hợp lệ hoặc trận kết thúc.
- Chuyển hướng cưỡng bức dùng helper hiện có, bao gồm Đấu sĩ. Hành động tự chọn của Đấu sĩ vẫn chỉ đánh kẻ đối diện;
  Velvette không mở thêm mục tiêu tự chọn cho attack/Q/E/R của họ.
- Chiêu mượn dùng Phép thích nghi của người dùng để tính N/M; chỉ số từng đòn vẫn thuộc kẻ bị ép.

## Điểm mạnh và khắc chế

Trừng phạt đội tích Công/Tốc Đánh/on-hit; R dùng được ngay để lật thế thua, E cứu đồng minh bằng chuyển hướng.
Hạ Velvette để tắt P, dùng AoE để tránh E, dùng bớt lá Đánh thường trước Q. Địch cuối cùng không tự đánh chính mình.

## Code

Kit: `packages/shared/src/content/heroes/velvette.ts`; số: `BALANCE.velvette`; test: `velvette.test.ts`.
P dùng hook aura chuyển hướng tại thời điểm xử lý; E dùng `redirectToOwnAlly`;
Q/R giữ `forceAttackOwnAlly` → `strike` và helper `engine/retarget.ts`. Không đăng ký trạng thái, dấu hay trigger riêng.
Art/VFX thuộc lane riêng.
