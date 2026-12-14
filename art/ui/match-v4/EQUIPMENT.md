# StarCi League · Trang bị và hiệu ứng

## Xem thử

- StarCi-Hieu-ung.html có các cảnh về ô, tướng, cả phe, lá phép và nội tại trang bị. **VFX đồ** phát liên tục ba thao tác. Nhấn Ghép, Đeo hoặc Tháo để xem từ động tác đó.
- **Ghép đồ 8×8** mở 64 cặp tạo 36 thành phẩm. Chấm xanh là cặp đủ mảnh. Thử cặp này thay đúng hai lá trên tay mẫu để thử nhanh. Khi cần hai mảnh giống nhau, mỗi mảnh phải có mã lá riêng.
- **Đang đeo** hiển thị từng tướng và ba ô. Chọn lá trên tay để đeo, chọn món trên tướng để xem chỉ số trước và sau khi tháo. Hủy giữ nguyên trang bị. Mỗi lần xác nhận tháo trả đúng một món, giữ thành phẩm nguyên vẹn. Có thể đeo lại cho tướng khác.
- StarCi-Skills.html cho phép tìm theo tướng hoặc tên chiêu. 25 tướng dùng 25 nội tại và 75 kỹ năng có tên tiếng Anh. Chi tiết hiệu lực viết bằng tiếng Việt, tách điều kiện và chọn mục tiêu ở dòng đầu khỏi phần giải quyết ở dưới. Các câu là bản biên tập đề xuất, có thể rút gọn ngoại lệ. Mã kỹ năng, chi phí gốc và tốc độ được đối chiếu khi xuất.

## Phạm vi

Bảng ghép và đeo gọi combineItems và equipItem của game. Màn hình minh họa dùng dữ liệu thử. Game hiện không cho tháo. Bản phác mô phỏng thao tác này bằng cách dựng lại đội ở đầy Máu với những món còn lại. Chỉ so sánh chỉ số của trang bị trong tình huống đó. Khi vượt 6 lá, bản thử cảnh báo cần bỏ bớt cuối lượt. Không mô phỏng toàn bộ lượt chơi.

Trước khi chuyển sang luật thật cần quyết định chi phí và thời điểm tháo, cách xử lý Máu đã mất, chỉ số tích lũy, lượt hồi và nội tại dùng một lần. Việc tháo rồi đeo lại không nên làm mới nội tại dùng một lần. Bản thử chỉ minh họa giao diện cho quyết định này, không ghi vào tài khoản.

## Bản Cocos ngày 13/12/2026

Mô tả dữ liệu mẫu ở trên chỉ áp dụng cho bản phác. Trong Cocos, bấm tướng và chọn ô đang đeo để xem chênh lệch chỉ số. Bấm Hủy để xem lại chiêu hoặc Gỡ về tay để nhận lại đúng lá, kể cả đồ đã ghép. Kéo lá lên tướng để đeo. Sân thử `?scenario=gear` có sẵn Deathbringer trên Sangrath.

Bản thử cho gỡ miễn phí trong lượt của mình khi được phép đeo. Đồ cộng Máu trừ cùng lượng Máu hiện tại và tối đa khi gỡ. Nếu còn dưới 1 Máu thì chặn thao tác. Giới hạn tay xử lý cuối lượt. Lượt hồi và nội tại đã tiêu hao đi theo lá. Máu vĩnh viễn đã tích vẫn thuộc tướng.

| Sự kiện | Nguồn | Đích | Thời gian | Vùng | Tài nguyên |
|---|---|---|---|---|---|
| itemUnequipped khi gỡ thành công | Ô trang bị của tướng | Đúng vị trí lá về tay | 0–0,37 giây tách ra, 0,37–1,02 giây bay về | 1 lá di chuyển | interaction-1-spritesheet 8×8, remove, cộng sáng |

## Động tác

| Thao tác | Nguồn | Điểm nhấn | Đích |
| --- | --- | --- | --- |
| Ghép | Hai vị trí thật trên tay | 0,70 giây, hai mảnh nhập vào vòng sáng | 1,60 giây, lá thành phẩm về tay |
| Đeo | Lá thành phẩm | 1,19 giây, lá lùi sau thẻ tướng rồi khớp ô | Một biểu tượng trên mép trái tướng |
| Tháo | Chính ô đang đeo | 0,69 giây, lá rời ô từ mặt sau thẻ tướng | 1,83 giây, lá nguyên vẹn vào tay |

Các nét sáng là hình vẽ riêng trong gear-lights-1-spritesheet, dùng pha trộn cộng. Không có khối cứng mới trong hiệu ứng. Hình vật phẩm nằm trong mặt nạ của lá, thời gian và quỹ đạo do mã điều khiển. Video 18,23 giây, 1080p 30 hình/giây, không tiếng.

## Dựng giao diện

forge-sheet.png là bộ phần tử vẽ cùng một lượt. forge-atlas.cjs cắt theo tọa độ gốc và ghi assets/forge-kit/slices.json. Sáu thành phần có insets theo pixel gốc cho Cocos Sprite.Type.SLICED hoặc CSS border-image. Khung, nút vàng, nút tím, bảng tên, ô thường và ô chọn dùng 9-slice. Huy hiệu cánh, đá ở đáy, khung tròn và quầng sáng giữ tỉ lệ. Mốc đặt huy hiệu ở giữa cạnh trên. Hai hình phác dùng để chốt bố cục. Dữ liệu ô trong giao diện lấy từ engine vì hình phác có thể lệch nét hoặc ký tự.

Trên màn ngang, hai cột giữ nguyên vị trí khi chuyển tab. Trên màn dọc nhỏ, cuộn theo chiều dọc trong khung. Icon phía trên bám tướng, icon vuông dưới chân bám ô. Khi có từ bốn hiệu ứng trở lên, hai biểu tượng đầu đi kèm +N. Chạm để ghim mô tả.

## Đối chiếu hình

- Dáng và bố cục. Khóa vuông trên đai, lõi đỏ của trái tim và hai cánh mặt dây đọc được ở 64 px. Xem các bảng comparison để đối chiếu dáng Blender, mẫu cũ và bản mới.
- Chiều sâu. Quầng sáng nằm dưới thành phẩm. Khi lá đeo tới ô, tia cánh thu về và nhường vị trí cho biểu tượng.
- Màu. Đai da nâu có ngọc lục bảo, trái tim tím sẫm có hồng ngọc, mặt dây cánh ngà có pha lê bạc hà. Bản v5 vẽ mới 8 mảnh cơ bản và 36 thành phẩm. Đồ cơ bản có sáng viền nhẹ. Đồ ghép có dải màu và quầng sáng.
- Tỉ lệ. Ở 40 px, đường chỉ da và chuỗi đá nhỏ mất chi tiết trước. Giữ những mảng sáng chính tách nhau. Trên điện thoại dọc, dùng hình lớn bên dưới để xem món.
- Nhận diện. Giữ góc nhìn của ba vật thể từ mẫu Blender. Không sửa chân dung, hình P/Q/E/R hay hình trang bị đã khóa trong Cocos.
- Hoàn thiện. Khung so với mẫu sân số 5 giữ nhung tím, viền vàng, thạch anh. Rủi ro rõ nhất là quầng vàng che chân dung. Đã thu nhỏ vệt sáng đeo và đưa chữ HP tối đa ra trên đầu tướng.

## Tái tạo

Đặt mã nguồn tại art/ui/match-v4 trong repo. Cần bộ tài nguyên Cocos và Node như README. Chạy node effects-build.cjs, node effects-page.cjs, node book-build.cjs rồi node effects-page.cjs --test. node gear-reel.cjs cần FFmpeg. PNG và JSON được đóng gói sẵn, không cần tạo lại ảnh để dựng trang. Tệp nguồn phụ cho atlas ánh sáng nằm trong _work/light0.png đến light2.png. Mẫu đối chiếu của nhóm đồ dùng thư mục art/style-test/items trong repo. Bản v5 nằm trong assets/items-v5. Kịch bản cảm ứng chạy từ gear-panel.js với cùng hình, thông số 9-slice và công thức của bảng ghép. Thẻ So sánh cho Lirien đeo lần lượt Giant’s Belt và Titanheart ở hai trạng thái khởi đầu giống nhau.

