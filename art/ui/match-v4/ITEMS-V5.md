# StarCi League · Trang bị v5

## Thử trên sân

- Chọn Trang bị, chạm một mảnh trên tay hoặc bấm Ghép đồ 8×8. Hàng và cột chỉ hai mảnh cần dùng. Chấm xanh chỉ công thức đủ mảnh. Đọc kết quả rồi chọn Ghép vào tay. Đeo riêng cho phép dùng một mảnh mà không tiêu mảnh còn lại.
- Bấm thành phẩm trên tay rồi chọn tướng. Khi tháo thử, chạm trang bị ở cạnh tướng để xem trước thay đổi. Trả nguyên món về tay là đề xuất UX giới hạn trong demo.
- VFX đồ phát trình tự mở bảng, chọn mảnh, xác nhận, nhận lá, chọn tướng, gắn, xem trang bị rồi tháo. So sánh phát hai lượt độc lập trên Lirien để phân biệt mảnh và thành phẩm.

## Bàn giao

Thư mục assets/items-v5 có 44 bản PNG 1024 px, 44 bản PNG 256 px và atlas catalog.png. catalog.json ghi mã, tên, nhóm, màu nhấn và tọa độ ô 128 px. Nguyên liệu nằm ở hàng đầu. Kích thước atlas là 1024 × 768, bốn ô cuối để trống. Không đổi mã công thức.

Bộ review kèm 6 bảng. Mỗi cột là một món với dáng Blender, icon gốc và mẫu mới. Ở hai hàng 64 và 40 px, ảnh trái là gốc, ảnh phải là mới. Hình VFX ghép, đeo và tháo có atlas riêng. Các tia sáng không có hình khối cứng. Khung xưởng dùng thông số assets/forge-kit/slices.json.

## Kiểm tra mỹ thuật

1. Dáng. Đọc từng mảnh bằng hình lớn như nắm găng, khóa đai, giọt nước. Mũ và áo choàng đều có đỉnh nhọn nhưng vành rộng và nếp trùm vai tạo hai dáng khác nhau.
2. Chiều sâu. Chi tiết bên trong sáng hơn nền gần đen. Kim loại để lộ màu vật liệu, riêng mặt nạ có vết rạn và cánh hoa hồng, trái tim có lõi đỏ trên tím sẫm.
3. Màu và độ sáng. Mảnh cơ bản chỉ dùng viền và phản sáng cục bộ, không dùng cánh vàng hay quầng sáng dưới tướng. Thành phẩm có dải sáng theo đường cong chính. Astral Tear sáng ở tâm vì là giọt mana.
4. Kích thước. Các chi tiết khắc nhỏ dễ mất ở 40 px. Kiểm tra dáng và màu ở cỡ này, xem chi tiết trong ô thành phẩm lớn. Recurve Bow có đường dây mảnh nhất trong nhóm.
5. Nhận diện. Đối chiếu theo mẫu dựng của từng mã và cách hòa màu của Malus. Dùng lại hình dạng, tránh mang cảnh vật từ minh họa nền vào ô trang bị.
6. Điểm cần theo dõi. Nhóm vũ khí màu tím và xanh dễ lẫn hơn ở độ sáng màn hình thấp. Tên tiếng Anh và chi tiết công thức vẫn hiện rõ khi chọn.

## Mốc video

| Khoảng thời gian | Giao diện |
| --- | --- |
| 0,00–1,13 giây | Bàn chơi và nút ghép |
| 1,13–5,40 giây | Bảng 8×8, chọn cặp và xác nhận |
| 5,40–7,77 giây | Hai mảnh nhập thành lá Titanheart |
| 7,77–11,63 giây | Chọn Lirien và luồn lá sau thẻ tướng |
| 11,63–15,77 giây | Chạm ô, xem thay đổi và xác nhận tháo |
| 15,77–18,23 giây | Titanheart trở về tay |

Đây là bản xét duyệt dựng từ engine và tài nguyên mới. Hình dùng trong video lấy từ cùng bộ v5. Bản thử được tách khỏi multiplayer.

