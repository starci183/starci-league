# Đo trực tiếp trên bản dev

Ngày 13/12/2026 · StarCi League · 4 mẫu × 6 kích thước × 30 nút

**Cần sửa hai tình huống trước khi so tốc độ.** Ở 320 × 640, mẫu C đặt 36 cặp nút nhỏ cách tâm dưới 24 px. Ở 1920 × 1080, mẫu B có 20 cặp vùng bấm chồng nhau khoảng 3,6 px theo chiều dọc. Màn hình lớn vẫn gặp lỗi vì ảnh tăng theo chiều cao cửa sổ trong khi khung có trần chiều cao.

## Bảng số đo

Mỗi ô ghi **cạnh nhỏ nhất của nút / khoảng cách ngắn nhất giữa hai tâm**, tính bằng pixel CSS. Đây là hai giá trị nhỏ nhất trong cùng màn hình. Chúng có thể thuộc hai cặp nút khác nhau. [Bảng CSV gồm 24 lần đo](du-lieu.csv).

| Khung nhìn | A · Ba cột | B · Tướng giữa | C · Theo lượt | D · Ánh trăng |
|---|---:|---:|---:|---:|
| 320 × 640 | 22,1 / 24,2 | 22,1 / 24,2 | 19,9 / 22,0 | 21,4 / 24,1 |
| 390 × 844 | 28,2 / 30,3 | 28,2 / 30,3 | 25,5 / 27,6 | 26,8 / 29,7 |
| 506 × 790 | 37,3 / 39,8 | 37,3 / 39,8 | 33,7 / 36,2 | 33,0 / 37,7 |
| 844 × 390 | 33,8 / 35,8 | 31,6 / 40,8 | 24,6 / 28,7 | 21,8 / 29,3 |
| 1280 × 720 | 62,3 / 67,0 | 58,3 / 67,1 | 43,9 / 49,9 | 40,2 / 48,9 |
| 1920 × 1080 | 78,7 / 84,7 | 87,5 / 83,9 | 65,9 / 73,7 | 52,0 / 58,2 |

Cả 24 lần đều có 30 nút và 30 tâm nằm trong khung hồ sơ. Điều này không chứng minh mọi hình vẽ nguyên vẹn hoặc thao tác chính xác.

- **320 × 640.** Cả bốn mẫu có 30 nút dưới 24 px. Mẫu C có 36 cặp dưới ngưỡng khoảng cách, A/B/D không có cặp nào như vậy trong nhóm 30 nút. Mẫu D chỉ dư khoảng 0,1 px. Cần đo cả các điều khiển khác trước khi xét ngoại lệ.
- **390 × 844.** Mẫu D đạt 26,8 px. Khi xoay ngang sang 844 × 390, nút chỉ còn 21,8 px. [Mã D](../art/ui/match-v4/moon.css) giới hạn chiều rộng theo 5,58% chiều cao khung nhìn. Nên cho nút chiếm ô lớn hơn hình vẽ.
- **1920 × 1080.** Đo riêng giao hình chữ nhật giữa mọi cặp nút cho cả bốn mẫu. A, C, D có 0 cặp giao. B có 20, mỗi cặp khoảng 87,5 × 3,6 px. So sánh với [giới hạn hàng và kích thước nút B](../art/ui/match-v4/inspect-v8.css). Nên giới hạn kích thước theo chiều cao còn lại của hàng. Chưa chạy phép giao này cho năm khung khác, các ô CSV tương ứng để trống.

Mốc [24 px theo WCAG 2.2, mức AA](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) có ngoại lệ về khoảng cách và các trường hợp khác. Mốc [44 px mức AAA](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) là mục tiêu cao hơn. Cạnh hình chữ nhật chưa đủ để kết luận toàn bộ trang đạt hay trượt chuẩn.

## Những gì phép đếm icon bỏ sót

Trên D ở 390 × 844, vùng mô tả cao 108 px. Đo thuộc tính cỡ chữ tính toán của cùng thẻ đoạn văn sau khi chọn các mục sau.

| Mục đang xem | Cỡ chữ CSS | Số nút đang đánh dấu chọn |
|---|---:|---:|
| Shard Bolt | 11,68 px | 1 |
| Duskveil | 10,28 px | 1 |
| Prism Shatter | 10,28 px | 1 |
| +41 giáp từ Orrund | 11,68 px | 0 |

Chữ co lại để giữ nguyên chiều cao. Khi chạm nguồn Giáp, dòng giải thích xuất hiện đúng nhưng không có nút nào giữ trạng thái chọn. Sau Esc, cây trợ năng của trang thử trả tiêu điểm về vùng trang. Trường hợp này mở sẵn từ URL, không có nút gọi ban đầu. Cần thử riêng việc trả tiêu điểm sau khi dùng bàn phím vào tướng từ sân.

## Cách tái hiện

1. Mở [bản thử Lirien](https://league-dev.starci.org/ux-v4/inspect.html?ux=d&open=1) với 3 món và 30 dấu. Không đổi ô hoặc giảm thời hạn.
2. Điều chỉnh khung nhìn và ghi lại `innerWidth`, `innerHeight` thực. Lần yêu cầu 505 × 790, trình duyệt ghi nhận 506 × 790. Bảng dùng giá trị thực.
3. Bấm phím A, B, C, D trong cùng hộp thoại. Sau khi ổn định, đối chiếu `data-mode`. Với mỗi nút trong `dialog[open] section.xr-bank button`, đọc `getBoundingClientRect()` và lấy cạnh nhỏ hơn. Tính khoảng cách Euclid giữa các tâm, xét mỗi cặp một lần. Đếm trên số chưa làm tròn. Số trình bày làm tròn đến 0,1 px.
4. Với phép giao, lấy phần chung của hai khoảng trên mỗi trục. Đếm khi cả chiều rộng và chiều cao giao lớn hơn 0,1 px. Với chữ, đọc `getComputedStyle(p).fontSize` và đếm `button[aria-pressed=true]` sau mỗi thao tác.
5. Kiểm tra chức năng độc lập bằng `node --import tsx effect-index-test.mjs` và `node --import tsx hero-test.mjs` trong `art/ui/match-v4` sau khi có dữ liệu dựng sẵn. Hai bộ này đã qua. Chúng không đo bố cục hay khả năng đọc.

**Phạm vi.** Trình duyệt trong ứng dụng, thay đổi kích thước cửa sổ. Không dùng điện thoại thật, chưa có người chơi tham gia. Bản dựng cục bộ `cocos/build/web-desktop/ux-v4/inspect.html` trùng SHA-256 với `art/ui/match-v4/_work/effects.html` tại lúc nghiên cứu. Dấu vân tay bản dựng là `A8E719AEDF49687371913592E0726FDBEA24766DC3A96CB87690CA230FBA3CFD`. Tên miền dev có thể thay đổi sau này. Các số trong ảnh ImageGen không được dùng làm số đo.
