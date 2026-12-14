# Nhận diện người chơi trên sân Ánh trăng

13/12/2026 · [Bộ mẫu](../art/ui/match-v4/assets/moon/sfumato-review.jpg) · [Ảnh gốc](../art/ui/match-v4/assets/moon/sfumato/) · [Mẫu Malus](../art/refs/icon-concept/board.jpg)

## Tham khảo

[MTG Arena, Sleeve Up](https://magic.wizards.com/en/news/mtg-arena/mtg-arena-state-game-march-2020-03-05) trình bày các mặt úp dọc theo nhiều hàng và cho chọn mặc định. Ở StarCi, mười lựa chọn vừa hai hàng trên màn hình ngang. Mỗi khách chọn một mẫu cho cả bộ bài. Mẫu đang dùng có bốn góc sáng, tên và trạng thái chọn.

[Hearthstone, quy trình làm mặt úp](https://hearthstone.blizzard.com/en-us/news/23408967/decouvrez-la-creation-d-un-dos-de-carte-en-direct-a-partir-du-18-mai) tách phác thảo, dựng mảng màu và hoàn thiện. Với StarCi, thử nhận diện ở kích thước chồng bài trước khi duyệt chi tiết. Loại hướng kính màu viền vàng vì nhiều cạnh cứng tranh nhau ở cỡ nhỏ.

## Đối chiếu mỹ thuật

- Hình dáng. Giữ một chủ thể. Thạch anh có các mảnh tinh thể cùng chất liệu. Lông vũ sáng tạo thêm một hình thứ hai.
- Chiều sâu. Vệt sáng đi ra sau vật thể rồi vòng ra trước. Hạ tương phản mép ngoài theo sfumato của Malus P và E.
- Sáng tối. Dồn điểm sáng vào chủ thể, giữ góc tối để tách lá khi xòe.
- Kích thước. So cả trong bảng chọn và khi bộ bài chỉ rộng khoảng 48 px trên khung 1280 ngang.
- Nhận diện. Trăng, mầm, tinh thể, bướm và cá vẫn khác hình khi bỏ màu. Không dùng màu mặt úp làm tín hiệu phe.
- Hoàn thiện. Đặt khung chín lát lên hình, để số lá phía dưới. Tách avatar khỏi đội hình. Ảnh riêng căn trong vòng tròn trước khi lưu.
- Điểm yếu. Sen và Băng tinh cùng tỏa sáng từ tâm. Cần cho người chơi thử phân biệt khi xòe nhanh. Đây là nhận xét thiết kế, chưa có dữ liệu người chơi.

## Nhịp cần thử

Kéo ba món vào Lirien, gỡ món giữa, kiểm tra vật phẩm đi từ đúng ô về tay. Trong Nối chuỗi, chọn Phá Phép trước khi hết 5 giây. Khi lá bị xé, chỉ còn lá đó trên sân sáng. Làm lại với Lá Chắn để thấy khiên xuất hiện trước hiệu ứng kế tiếp. Mỗi lượt giới thiệu mắt xích dài 1 giây. Moon dành 1,28 giây cho đòn thường, 1,46 giây cho phép, 1,84 giây cho kỹ năng, 1,86 giây cho ngắt và 1,95 giây cho gắn hoặc gỡ đồ.
