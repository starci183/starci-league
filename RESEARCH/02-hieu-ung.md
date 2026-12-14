# Đọc 30 hiệu ứng trên một hồ sơ tướng

Nghiên cứu ngày 13/12/2026 · Đề xuất để thử nghiệm

**Giữ ba nhóm Tướng, Ô và Sân ở vị trí cố định.** Người chơi cần biết dấu nào sẽ đi theo mình khi đổi chỗ. Đổi màu hay tăng độ sáng chỉ giúp tìm dấu quan trọng, chưa trả lời được câu hỏi đó.

## Bài học từ game khác

- [Final Fantasy XIV](https://na.finalfantasyxiv.com/uiguide/battle/battle-buff/battle_buff_separate.html) cho tách hiệu ứng có lợi, bất lợi và hiệu ứng khác, chỉnh kích thước và độ trong từng nhóm. StarCi nên học cách chia cụm nhưng dùng nơi hiệu ứng bám làm tiêu chí, vì đổi ô có thể đổi người chịu đòn.
- [Nhóm thiết kế League of Legends](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) ưu tiên tín hiệu quan trọng như khống chế và hạn chế nhiễu. Áp dụng vào StarCi bằng một dấu cảnh báo nhỏ cho hiệu ứng cản hành động, viền sáng dành cho lựa chọn hiện tại.

## So sánh bốn mẫu

| Mẫu | Điểm mạnh | Rủi ro cần kiểm tra |
|---|---|---|
| A | Ba cụm tách rõ, dễ dò trên màn ngang | Mỗi cụm xuống hai hàng, mắt phải tìm điểm nối |
| B | Nhìn rõ chủ thể, mỗi hàng cùng nơi bám | Dãy mười icon kéo mắt xa chân dung |
| C | Tìm nhanh thứ đang chặn hành động | Hiệu ứng đổi nhóm khi giảm lượt, khó nhớ vị trí |
| D | Giữ hàng cố định, ít viền cạnh tranh | Biểu tượng giảm bão hòa có thể giống nhau khi thu nhỏ |

Chọn [D để thử trước](https://league-dev.starci.org/ux-v4/inspect.html?ux=d&open=1), giữ đường viền cảnh báo và thêm ký hiệu nhận biết khi tắt màu. Trong [dữ liệu mẫu](../art/ui/match-v4/effect-index.js), C phân 30 mục thành 2/8/20. Sau một lần giảm lượt, ba nhóm thành 0/9/11. Đây là phép đếm, chưa đo tốc độ đọc của người chơi.

## Quy tắc hiển thị đề xuất

Một chạm vào tướng, dấu hoặc số dư mở cùng hồ sơ giữa màn hình. Giữ sân đứng yên. Chạm dấu thay nội dung vùng mô tả bằng tên, nguồn, nơi nhận, thời điểm kích hoạt và thời hạn. Để riêng ba món đang đeo. Ví dụ Duskveil thuộc người đeo, Tro Tàn thuộc người trúng.

| Số mục mỗi nhóm | Trên sân | Trong hồ sơ |
|---|---|---|
| 0 | Ẩn cụm | Giữ nhãn và dấu gạch ngang |
| 1–3 | Hiện từng icon | Hiện đủ |
| 4–10 | Hai ưu tiên cao nhất và số dư, 10 thành +8 | Hiện đủ đến 10 |
| Trên 10 | Hai icon và số dư | Giữ ba nhóm, phân trang riêng nhóm dài, ghi phạm vi như 1–10/13 |

Trên sân, ưu tiên cản hành động hiện tại, kế đến dấu sắp nổ, rồi hiệu ứng duy trì. Trong hồ sơ giữ thứ tự ổn định, chọn theo định danh. **×3** là tầng, **2 lượt** là thời hạn, **+8** là số mục ẩn. Với điện thoại, đo vùng chạm ở 320 và 390 px. Nếu không đủ 24 × 24 CSS px mỗi mục, thử hai hàng năm ô. [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) có ngoại lệ khoảng cách, nhưng cần thử chạm nhầm trên máy thật.

## Bằng chứng và ca kiểm thử

1. **Đổi chỗ.** [Mã xử lý dấu](../packages/shared/src/engine/combat.ts#L257-L305) lưu phe bắn ở `mark.side`. Khóa ô nhận là `otherSide(mark.side) + lane`. Thử trực tiếp Sylvaren phe A đặt dấu đường 2, tương ứng ô 3 phe B. Sau hoán đổi, Sangrath giữ 420 máu, Pyrra từ 340 xuống 324. Thử thêm ô trống, dấu phải tan khi nổ. Dấu trên tướng giữ theo `uid`, hiệu ứng sân giữ theo phe.
2. **Trùng nguồn.** [Tro Tàn](../packages/shared/src/content/items.ts#L133-L146) tách theo người gây. Gọi [applyStatus](../packages/shared/src/engine/combat.ts#L359-L375) với Sangrath 1 rồi 2 lượt, Pyrra 1 lượt, thu được hai bản ghi 2 và 1. [Bản mẫu](../art/ui/match-v4/effects-view.js#L143-L149) dùng `find` và ghi cứng Lirien nên mất nguồn thứ hai. Thử xóa riêng nguồn và kiểm tra mục kia còn nguyên.
3. **Hết lượt.** Mẫu giảm đồng loạt còn 7 trên tướng, 6 trên ô, 7 trên sân. [Trận thật](../packages/shared/src/engine/game.ts#L1082-L1094) chỉ giảm trạng thái hữu hạn của phe kết thúc lượt. Không áp bộ đếm mẫu vào trận.
4. **Tràn và chọn nhầm.** [Bộ kiểm tra](../art/ui/match-v4/effect-index-test.mjs) đã chạy qua 0–40 mục trên sân. Cần kiểm tra riêng bố cục 11/20/40 trong hồ sơ, mục đang đọc hết hạn và hai phe cùng đường. [Bản thử](../art/ui/match-v4/effects-main.js#L168-L176) đang mặc định Lirien khi bấm hiệu ứng sân. Phải chọn đúng phe kể cả khi không có Lirien.
