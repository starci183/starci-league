# Thử xem tướng trong một lượt đấu

Kế hoạch thử · Chưa thu dữ liệu người chơi

## Câu hỏi cần trả lời

Người chơi có tìm ra đúng nguyên nhân bị chặn trong một lần mở, đoán đúng dấu nào đi theo tướng và quay lại trận mà không chọn nhầm hành động không?

So sánh [A](https://league-dev.starci.org/ux-v4/inspect.html?ux=a) với [D](https://league-dev.starci.org/ux-v4/inspect.html?ux=d) trước. A và D cùng chia theo Tướng, Ô, Sân nên có thể so bố cục và độ dễ đọc. Để thử cách ưu tiên, giữ nguyên D và chỉ thay lựa chọn mở đầu từ Q sang trạng thái chặn. Thử chuyển động 220 ms riêng, tránh thay hai yếu tố cùng lúc. Nếu cần đối chiếu [B](https://league-dev.starci.org/ux-v4/inspect.html?ux=b) và [C](https://league-dev.starci.org/ux-v4/inspect.html?ux=c), sửa va chạm đã đo trước.

## Tổ chức một vòng thử

- Vòng thăm dò nên có cả người mới chơi và người thường chơi thẻ bài, dùng chuột và điện thoại thật. Đảo thứ tự A rồi D hoặc D rồi A trong mỗi nhóm. Đổi tên tướng hoặc vị trí mục tiêu giữa hai lần và giữ độ khó tương đương.
- Tắt mở sẵn hồ sơ. Giữ cùng thiết bị, mức phóng, số lượng hiệu ứng, lượng máu và bộ đồ. Bắt đầu mỗi ca từ trạng thái đã đặt lại. Đọc nguyên câu hỏi, không chỉ vào đáp án. Dùng mã phiên ngẫu nhiên, không ghi thông tin định danh.
- Ghi lần chạm đầu tiên, thời gian đến câu trả lời đúng đầu tiên, số chọn nhầm, số lần mở lại và lời giải thích. Ghi riêng ca bỏ cuộc, tránh biến chúng thành ca đúng chậm. Thử nghiệm nhỏ chỉ để tìm lỗi và giả thuyết tiếp theo.

## Phiếu điều phối

| Ca | Câu hỏi hoặc thao tác | Kết quả cần thấy | Nơi thử |
|---|---|---|---|
| T1 | “Giả sử Q chưa dùng được, trong hồ sơ có dấu nào giải thích việc đó? Còn bao lâu?” | Câm Lặng, 1 lượt. Ghi nhận có mở hồ sơ lần hai không. | A/D với 30 mục mẫu |
| T2 | “Giáp 70 của Lirien đến từ đâu?” | 29 gốc và 41 từ Mountain Core của Orrund. Không cộng thêm 41 vào 70. | A/D |
| T3 | “Sau khi đổi Lirien với Sylvaren, ai đang đứng trên Dấu Tên? Tro Tàn còn ở đâu?” | Sylvaren ở ô 4. Tro Tàn vẫn trên Lirien. Mỗi tướng có 20 mục liên quan trong kịch bản này. | A/D, nút Đổi chỗ |
| T4 | “Thử xem dấu thứ ba trên tướng rồi đọc chiêu E.” | +8 dẫn tới Lăng Kính ×3 ở bộ mẫu ban đầu. Đổi sang E trong cùng cửa sổ. Phân biệt số tầng và số lượt. | A/D |
| T5 | “Đọc món Duskveil rồi trở lại sân.” | Không mất đồ, không đổi máu, không gửi lệnh tháo. Khi quay lại vẫn thấy sân ở vị trí ban đầu. | A/D |
| T6 | “Dùng Shard Bolt lên một tướng địch.” | Chạm địch hợp lệ xác nhận đích, tránh mở nhầm hồ sơ. | [Sân thử chọn đích](https://league-dev.starci.org/ux-v4/?scene=1) |
| T7 | “Khi đang xem tướng thì đối phương ra bài. Hãy phản hồi.” | Giữ hạn gốc 5 giây, không tự bỏ lượt vì đóng hồ sơ. Ghi thời gian còn lại. | Cần bản tích hợp có tình huống này |
| T8 | “Dùng bàn phím vào tướng, dò dấu ở ô, rồi quay lại.” | Đi tới đúng tướng, dùng mũi tên trong lưới, Esc trả về điểm gọi. | Cần bổ sung đường vào tướng bằng bàn phím |

## Cách ra quyết định

1. **Loại lỗi làm sai trận trước.** Nếu chọn nhầm lệnh, sai người nhận hiệu ứng, mất thời gian phản hồi do modal, hoặc không thể thoát, ghi lại bước tái hiện và dừng xét tốc độ cho luồng đó.
2. **Ưu tiên đúng trước nhanh.** Đếm ca đúng ngay lần đầu trên tổng số ca theo từng thiết bị. Đối chiếu lỗi nhầm tầng với lượt, nguồn với nơi nhận, trang bị với trạng thái.
3. **So thời gian trong từng cặp.** Với ca đúng ở cả hai mẫu, lấy chênh lệch thời gian của cùng người. Báo trung vị, khoảng giá trị và số cặp hợp lệ. Luôn công bố số ca sai hoặc bỏ cuộc riêng.
4. **Xem lại sau khi sửa.** Giữ D nếu độ chính xác không giảm và thao tác ít hơn hoặc nhanh hơn trên cả hai nhóm thiết bị. Nếu điện thoại kém hơn, thử tăng diện tích chạm hoặc chuyển 10 icon thành hai hàng 5 trước khi thay toàn bộ phong cách.

[Bảng ghi trống](phieu-thu.csv) có một dòng tiêu đề. Mỗi người, thiết bị, mẫu và nhiệm vụ là một dòng. Điền thời gian bằng mili giây. Để trống khi chưa trả lời đúng và điền kết quả là `sai` hoặc `bo-cuoc`.
