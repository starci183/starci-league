# StarCi League · Nghiên cứu hồ sơ tướng

13/12/2026 · Bản thử trong trận · Đề xuất cho lần thử kế tiếp

**Thử D với ba nhóm cố định và đưa lý do bị chặn lên trước.** Người chơi chạm Lirien khi đang bị Câm Lặng cần biết ngay vì sao chưa dùng được Q, ai gây ra và còn mấy lượt. Mẫu D đang mở Shard Bolt mặc định. Việc bỏ viền vàng đã làm giao diện dịu hơn nhưng chưa giải quyết câu hỏi này.

[Thử trực tiếp bốn bố cục](https://league-dev.starci.org/ux-v4/inspect.html?ux=d&open=1) · [Số đo gốc](du-lieu.csv) · [Kịch bản thử với người chơi](06-thu-voi-nguoi-choi.md)

## Ba việc nên làm trước khi chốt

| Thứ tự | Vấn đề | Sửa thử và dấu hiệu đạt |
|---|---|---|
| 1 · Đúng thông tin | Một tên trạng thái có thể có nhiều người gây. Khi đổi chỗ, thẻ và ô có thể thuộc hai đối tượng khác nhau. | Lưu riêng nơi nhận, nguồn và thời hạn. Thử hai chủ Duskveil trên cùng mục tiêu. Sau đổi chỗ, Tro Tàn theo tướng, Dấu Tên theo vị trí và Mountain Core theo phe. |
| 2 · Đúng thao tác | Ở 320 × 640, C có 36 cặp nút nhỏ cách tâm dưới 24 px. Ở Full HD, B có 20 cặp vùng bấm giao nhau. Trên D, chữ mô tả dài còn 10,28 px ở 390 × 844. | Đo vùng nhận chạm độc lập với hình. Đổi cách xếp trước khi thu chữ. Kiểm tra lại sáu khung nhìn, không có vùng bấm chồng và không mất mô tả khi chọn món dài nhất. |
| 3 · Đúng điểm nhìn | Lúc mở hồ sơ, tranh, vệt sáng và nội dung cùng chuyển động. Khi bấm nguồn Giáp, dấu chọn biến mất. | Thử nhịp 220 ms, giữ chữ đứng yên và đánh dấu đúng một mục đang đọc. Khống chế có nét riêng ngay cả khi đang đọc mục khác. Kiểm tra tắt chuyển động. |

Các con số về kích thước và va chạm là [kết quả đo trên trang dev](05-do-tren-ban-dev.md). Mốc 220 ms và phương án chọn nội dung là giả thuyết cần thử. Chưa có kết quả chứng minh người chơi nhanh hơn với một mẫu cụ thể.

## Một lần chạm sẽ thấy gì?

- **Từ thẻ tướng.** Sân tối, giữ nguyên vị trí. Một hồ sơ giữa màn hình có chân dung, máu và khiên, bảy chỉ số, ba món đang đeo, P/Q/E/R và ba nhóm Tướng, Ô, Sân. Dùng vùng mô tả sẵn có để giải thích trạng thái thực sự cản hành động. Nếu mọi thao tác đều khả dụng thì hiện Q.
- **Từ một dấu.** Mở đúng hồ sơ ấy và chọn dấu vừa chạm, kể cả khi có khống chế khác. Với +8, chọn mục ẩn đầu tiên. Các biểu tượng còn lại vẫn hiện. Không cần dải tổng kết ở đáy.
- **Khi nhắm mục tiêu.** Thẻ hợp lệ xác nhận đích. Tách hành động này khỏi thao tác xem. Nếu cửa sổ phản hồi xuất hiện giữa lúc xem, cần bảo toàn thời hạn máy chủ và quyền ra quyết định của người chơi.
- **Khi chọn một món đồ.** Hiện thông tin trước. Xác nhận đeo hoặc tháo là một thao tác riêng. Trang so sánh bốn mẫu đang phục vụ việc đọc. [Trang thử đeo đồ](https://league-dev.starci.org/ux-v4/hero.html#triple) là một tình huống khác.

## Nên học gì từ từng game?

| Game và tài liệu gốc | Điều đáng học | Giới hạn áp dụng |
|---|---|---|
| [Teamfight Tactics 13.12](https://teamfighttactics.leagueoflegends.com/en-gb/news/game-updates/teamfight-tactics-patch-13-12-notes/) | Một nơi chứa kỹ năng, chỉ số và đồ, nhiều cách mở. | StarCi giữ hồ sơ giữa màn hình vì cần đọc sâu trong một lần chạm. |
| [MTG Arena trên điện thoại](https://magic.wizards.com/en/news/mtg-arena/mtg-arena-state-game-january-2021-01-21) | Phân biệt ý định xem với ý định đánh. | Giữ một chạm cho tướng khi sân tự do. |
| [Marvel Snap](https://marvelsnap.com/patch-notes-mar-12-2024/) | Cho phép tìm lại bài bị bỏ và bài bị phá hủy từ một điểm vào quen thuộc. | Tác động đang làm khóa chiêu cần hiện ngay, tránh giấu trong lịch sử. |
| [Final Fantasy XIV](https://na.finalfantasyxiv.com/uiguide/battle/battle-buff/battle_buff_separate.html) | Tách cụm khi có quá nhiều dấu cạnh nhau. | Chia theo nơi bám để giải thích đổi chỗ, giữ vị trí cụm khi giảm lượt. |
| [Destiny 2](https://www.bungie.net/7/en/News/article/twid-04-11-2024) | Ưu tiên tín hiệu ảnh hưởng tới hành động và dùng nét hình để phân biệt. | Chỉ rút gọn trên sân. Hồ sơ vẫn hiện đủ 10 dấu mỗi nhóm trong ca thử. |
| [League of Legends](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) | Giữ thứ bậc thị giác, giảm cạnh tranh giữa các tín hiệu. | Thử bỏ hiệu ứng sáng thường trực, giữ một điểm sáng ở lựa chọn hiện tại. |

## Đọc theo công việc

1. [Xem tướng và chuyển trạng thái thao tác](01-xem-tuong.md)
2. [Cách hiển thị 30 hiệu ứng và đối chiếu logic trận](02-hieu-ung.md)
3. [Mỹ thuật, biểu tượng và chuyển động](03-my-thuat-chuyen-dong.md)
4. [Cảm ứng, bàn phím và chế độ giảm chuyển động](04-cam-ung-va-ban-phim.md)
5. [Số đo sáu khung nhìn, cách lặp lại và giới hạn](05-do-tren-ban-dev.md)
6. [Quy trình thử với người chơi và tiêu chí quyết định](06-thu-voi-nguoi-choi.md)
7. [Mười mặt úp, avatar và nhịp thi triển](07-mat-up.md)

## Phạm vi

Nghiên cứu này kết hợp tài liệu nhà phát triển, mã trong kho và quan sát trình duyệt. Ba mươi hiệu ứng là dữ liệu thử mật độ giao diện. Ví dụ Câm Lặng trong danh sách không tự thay đổi quyền dùng Q của engine. Trước khi tích hợp phải tra trạng thái và quyền hành động hợp lệ từ dữ liệu trận. Những mô tả từ game khác gắn với phiên bản được dẫn nguồn. Chưa thay đổi bản chơi online hoặc chọn thiết kế cuối cùng.
