# StarCi League · Ánh trăng

Mẫu khung đã chọn nằm trong `reference.png`. Các bản phác `board-study.png` và `inspect-study.png` dùng để kiểm tra bố cục. Ảnh phác không quyết định số liệu hay kỹ năng.

## Bộ khung

Khung ngoài có góc lõm, màu champagne trên nền xanh tím than. Chỉ dùng bốn dấu góc sáng khi chọn. Mọi kích thước trong `slices.json` tính theo pixel của PNG gốc ở tỉ lệ 2×. Thứ tự bốn số là trên, phải, dưới, trái. Tỉ lệ hiển thị mặc định là 0,5. Không thu phóng riêng từng trục ở bốn góc.

| PNG | Cắt mỗi cạnh | Cách dùng |
| --- | ---: | --- |
| rim | 44 | Viền trong suốt phủ lên hồ sơ |
| panel | 44 | Nền đặc của bảng và mộ trống |
| label | 28 | Nhãn, vòng, gợi ý |
| action | 34 | Hành động chính |
| card | 30 | Khung hai nét cho thẻ tướng và lá trên tay |
| socket | 20 | Ô trang bị |
| selection | 38 | Bốn góc chọn, giữa trong suốt |

Trong Cocos dùng `skin(parent, "moon/rim", width, height)`. Giữ tranh ở lớp riêng bên dưới, chữ và thanh máu ở lớp riêng bên trên. Mặt lưng bài, dấu nhanh, khóa, huy hiệu, sao và bình mana là sprite nguyên khối. Mana tiếp tục dùng lớp sóng hiện có. Các PNG mặt thẻ xuất sẵn chỉ để duyệt. Khi chơi, số máu và chi phí dùng dữ liệu trận.

Các ô đồ và nút cộng là hình vuông có bốn góc thẳng. Viền 9-slice nằm bên trong cạnh ô và dùng cùng kích thước trước và sau khi đeo. Bấm đồ trên thẻ tướng để mở thẳng mô tả món đó. Mở `StarCi-Moon.html?inspect=sangrath` để kiểm tra hồ sơ ngay khi vào sân.

## Chữ

Alegreya cho tên và số, Alegreya Italic cho hệ và tiêu đề kỹ năng, Be Vietnam Pro cho mô tả. Tên dài ngắt dòng tại khoảng trắng. Kỹ năng dùng tên tiếng Anh. Chữ thao tác và luật chơi dùng tiếng Việt.

## Dựng lại từ art/ui/match-v4

1. Chạy `node moon-kit.cjs` để xuất hình học chính xác của khung và các lát.
2. Chạy `node effects-build.cjs` và `node book-build.cjs` để cập nhật dữ liệu và hình.
3. Chạy `node moon-build.cjs` rồi `node --import tsx moon-cards.cjs`. Hai bản HTML và thư mục mặt thẻ sẽ có trong `_work`.
4. Chạy `node moon-install.cjs` để đồng bộ tài nguyên Cocos. Giữ nguyên UUID khi chạy lại. Đối chiếu số lát với `skin/slices.json` và `ui/kit.ts`.

Chọn Trang bị, kéo lá đồ lên Lirien. Hồ sơ luôn có ba ô vuông. Chạm món đang đeo, chọn Gỡ đồ rồi Gỡ về tay. Hồ sơ có 30 hiệu ứng là ca thử riêng.

Mục Mặt úp dùng 10 bản trong `sfumato/`. Chạm chân dung người chơi để chọn avatar hoặc căn ảnh riêng. Bản web dùng hồ sơ khách, bản HTML mở bằng file lưu trên trình duyệt. Chạy `node --import tsx moon-preview.mjs 7459` sau khi đặt hai HTML trong `cocos/build/web-desktop/ux-v4/`. Máy chủ PostgreSQL cần migrations 0003 và 0004.

Chạy `node moon-build.cjs --film` với FFmpeg để xem cảnh trang bị, Phá Phép và Lá Chắn. Mỗi lần đến lượt một lá trong chuỗi, sân sáng lên trước khi hiệu ứng bắt đầu. Thời gian chọn phản hồi vẫn là 5 giây.
