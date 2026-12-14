# Một lần chạm để xem tướng trong trận

Ngày 13/12/2026 · StarCi League · Nghiên cứu tương tác cho bản thử A–D

**Đề xuất thử D với thứ tự đọc của A.** Khi người chơi chạm Lirien, câu hỏi cấp thiết có thể là “vì sao tôi không tung được Q?”. Họ cần thấy Câm Lặng, nguồn gây hiệu ứng và số lượt còn lại ngay cạnh bộ kỹ năng. Chạm thẳng vào dấu Câm Lặng cũng mở hồ sơ ấy, với dấu đã chọn sẵn. Trong cả hai trường hợp, sân giữ nguyên kích thước và vị trí.

## Bằng chứng từ game

Các tài liệu dưới đây mô tả tính năng ở từng phiên bản. Phần áp dụng là đề xuất cho StarCi. Chưa có dữ liệu đo tốc độ thao tác của người chơi.

| Nguồn chính thức | Hành vi được mô tả | Điều áp dụng và giới hạn |
|---|---|---|
| [Teamfight Tactics 13.12](https://teamfighttactics.leagueoflegends.com/en-gb/news/game-updates/teamfight-tactics-patch-13-12-notes/) | Bảng bên phải gom kỹ năng, tầm, vị trí gợi ý, đồ đang đeo và chỉ số. Ở vòng đi chợ, bấm biểu tượng trên tướng cũng mở bảng này. | Dùng chung điểm đến cho thẻ và biểu tượng. Bảng cạnh hữu ích khi cần nhìn nhiều đơn vị cùng lúc. Với StarCi, dành màn hình giữa cho một tướng và tạm khóa tương tác phía sau. |
| [TFT 11.11](https://teamfighttactics.leagueoflegends.com/en-au/news/game-updates/teamfight-tactics-patch-11-11-notes/) | Sau khi mở gợi ý ghép đồ, người chơi rê chuột hoặc chạm thành phẩm để đọc công dụng. | Đặt vùng đọc ngay trong hồ sơ. Rê chuột để xem nhanh. Một lần chạm hoặc nhấp sẽ ghim mô tả đến khi chọn mục khác. |
| [MTG Arena, bản di động tháng 1/2021](https://magic.wizards.com/en/news/mtg-arena/mtg-arena-state-game-january-2021-01-21) | Giữ lá trên tay để xem như khi rê chuột trên máy tính. Kéo lá ra sân để chơi. Khi chặn, có thể chạm lần lượt hai sinh vật hoặc kéo giữa chúng. | Phân biệt ý định xem và hành động theo trạng thái trận. StarCi đã dành một chạm cho xem tướng, nên tránh thêm thời gian nhấn giữ. |
| [Marvel Snap, 12/03/2024](https://marvelsnap.com/patch-notes-mar-12-2024/) | Trong trận, chạm avatar rồi chọn nhóm bài bị phá hủy hoặc bị bỏ. Một số lá đã trở lại cuộc chơi vắng mặt trong danh sách. | Hai bước phù hợp cho việc tra cứu ít dùng. Với trạng thái đang tác động lên tướng, cho thấy ngay cả ba nhóm. Sau đổi chỗ, lấy dữ liệu hiện hành của ô. |

## Một thao tác, một kết quả

Bảng này cụ thể hóa [quy ước trận đấu, mục 7, 12, 16 và 17](../.claude/concepts/ui/match-ux-lock.md). Phần bàn phím là đề xuất theo [W3C về hộp thoại](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

| Trạng thái trước thao tác | Người chơi làm gì | Kết quả cần kiểm tra |
|---|---|---|
| Sân tự do | Chạm tướng hoặc nhấn Enter trên thẻ được chọn | Nền tối. Một hồ sơ giữa màn hình hiện máu, khiên, chỉ số, đồ, P/Q/E/R và các nhóm Tướng, Ô, Sân. |
| Sân tự do | Chạm dấu hoặc +8 | Mở cùng hồ sơ. Dấu cụ thể được ưu tiên. Với +8, chọn dấu đầu tiên bị ẩn và chỉ rõ nguồn. |
| Đang chọn mục tiêu | Chạm tướng hợp lệ | Xác nhận mục tiêu. Chạm nền tối hủy chọn. Không mở hồ sơ. |
| Trong hồ sơ | Chọn kỹ năng, món đồ hoặc hiệu ứng | Chỉ vùng mô tả và viền chọn thay đổi. Xem đồ không gửi lệnh tháo. |
| Trong hồ sơ | Tab, Shift+Tab, Esc hoặc chạm ngoài | Tab ở trong hộp thoại. Esc hoặc chạm ngoài đóng và trả tiêu điểm về thẻ gốc, không kích hoạt thẻ phía dưới. |
| Có yêu cầu phản hồi mới | Đang đọc khi cửa sổ 5 giây bắt đầu | Đề xuất đóng hồ sơ, đưa tiêu điểm về lựa chọn hợp lệ và giữ hạn gốc. Đóng hồ sơ không đồng nghĩa bỏ lượt. |

## Điểm cần phản biện trong bản thử

**A** có vị trí cố định nên dễ đối chiếu, nhưng ba cột hẹp cạnh tranh với lời chiêu. **B** giúp nhận diện nhân vật, đổi lại mắt phải đi xa giữa chỉ số và kỹ năng. **C** đưa trạng thái cản trở lên đầu, nhưng vị trí biểu tượng dịch chuyển khi thời hạn thay đổi. **D** giữ vị trí nhóm và giảm viền sáng. Điểm yếu là khi chạm chân dung, D vẫn chọn Q mặc định dù có Câm Lặng. Trong [mã xem tướng](../art/ui/match-v4/inspect-v8.js), C mới ưu tiên nhóm cản trở. Nên thử thứ tự **mục vừa chạm → trạng thái chặn hành động → kỹ năng mặc định**. Dựa vào quyền hành động thật khi tích hợp, tránh suy luận từ tên ảnh.

Đối chiếu [luồng thử](../art/ui/match-v4/effects-main.js) với [luồng chọn mục tiêu](../art/ui/match-v4/main.js) bằng ba bài thử trên chuột và cảm ứng. Tìm lý do Q bị khóa. Đổi Lirien với Sylvaren rồi xác định ai chịu Dấu Tên ở ô 4. Cuối cùng nhắm một đòn đánh. Ghi số lần chạm, thời gian trả lời, sai nguồn và số lần bật nhầm hồ sơ. So sánh A–D với cùng dữ liệu, đảo thứ tự mẫu giữa người thử.
