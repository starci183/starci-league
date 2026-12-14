# Hồ sơ tướng trên màn hình nhỏ và cách dùng bàn phím

Ngày 13/12/2026 · Đối chiếu [mẫu D](https://league-dev.starci.org/ux-v4/inspect.html?ux=d&open=1) với [quy ước xem tướng §17](../.claude/concepts/ui/match-ux-lock.md). Phân tích mã và [số đo của nhóm trên trình duyệt](05-do-tren-ban-dev.md) giúp xác định rủi ro. Cần kiểm tra thêm trên thiết bị thật trước khi kết luận đạt chuẩn.

**Giữ một lần chạm, một hồ sơ giữa màn hình và ba nhóm Tướng, Ô, Sân cùng hiện.** Người chơi có thể nhận biết đủ 30 hiệu ứng ngay khi mở. Để chọn chính xác một trong mười biểu tượng liền nhau, cần tách kích thước hình vẽ khỏi vùng nhận chạm.

## Mốc tham chiếu

- [WCAG 2.2, 2.5.8 mức AA](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) đặt ngưỡng 24 × 24 px CSS cho vùng nhận thao tác con trỏ, có ngoại lệ. Khi xét ngoại lệ khoảng cách, đặt vòng tròn đường kính 24 px tại tâm khung bao từng đích nhỏ. Vòng tròn không được lấn sang đích khác hoặc vòng tròn của đích nhỏ khác. Kiểm tra cả hàng trên và dưới. [44 × 44 px thuộc mức AAA](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html), phù hợp làm mục tiêu cho nút đóng và thao tác đổi đồ.
- [WCAG 2.1.1 mức A](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html) yêu cầu đường thao tác tương đương bằng bàn phím. [Mẫu hộp thoại của W3C](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) và [kỹ thuật H102](https://www.w3.org/WAI/WCAG22/Techniques/html/H102) hướng dẫn quản lý tiêu điểm, giới hạn điều hướng trong hộp và trả tiêu điểm khi đóng.
- [Xbox XAG 112](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-112-ui-navigation) khuyến nghị thứ tự di chuyển khớp bố cục sau khi đổi độ phân giải. [XAG 117](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-117-visual-distractions-motion) khuyến nghị cho phép giảm chuyển động gây phân tâm. Đây là hướng dẫn thiết kế game.

## Điểm cần sửa trước khi chốt D

**1. Chọn đúng biểu tượng.** Theo [moon.css](../art/ui/match-v4/moon.css), ở 320 × 640, trừ viền, đệm và cột nhãn còn khoảng 238 px cho mười nút. [Nhóm đo được](05-do-tren-ban-dev.md) mỗi nút D rộng 21,4 px, hai tâm cách nhau 24,1 px. Biên an toàn rất nhỏ. Cùng khung nhìn, mẫu C chỉ cách tâm 22 px, nên các cặp này không đủ khoảng cách để dùng ngoại lệ. Ở 390 × 844, cạnh nút D đạt 26,8 px. Khi xoay ngang 844 × 390, giới hạn `5.58dvh` chỉ còn 21,8 px.

Đề xuất cho nút chiếm trọn ô lưới, hình vẽ nhỏ hơn nằm giữa. Nếu phần lưới hẹp hơn 240 px, đưa nhãn lên đầu nhóm hoặc xếp 2 × 5. Cho phép mở rộng hàng đang đọc ngay trong hồ sơ, giữ hai nhóm kia hiện diện. Chạm sai chỉ đổi mô tả. Tuyệt đối tách thao tác tháo đồ khỏi chọn biểu tượng.

**2. Vào và thoát đúng chỗ.** [inspect-v8.js](../art/ui/match-v4/inspect-v8.js) đã dùng `showModal()`, đặt tiêu điểm vào tên tướng và có nút đóng. Tuy nhiên, [sân canvas](../art/ui/match-v4/effects.template.html) dùng [tọa độ nhấp](../art/ui/match-v4/effects-main.js) để chọn từng tướng. Bổ sung nút tương đương theo tướng có tên, phe và ô. Đóng bằng Escape trả tiêu điểm về đúng tướng. Khi chọn mục tiêu, Enter xác nhận mục tiêu.

**3. Tránh 30 lần Tab.** Áp dụng [mẫu lưới W3C](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) với một điểm Tab cho lưới, mũi tên theo vị trí, Enter hoặc Space để đọc. Giữ khung tiêu điểm riêng với viền chọn. Đưa nhãn nhìn thấy “+41 giáp từ Orrund” vào đầu tên truy cập của nút theo [WCAG 2.5.3](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html). Chỉ dùng A–D để so sánh mẫu.

**4. Giảm chuyển động.** Giữ điều kiện `prefers-reduced-motion: no-preference` của [inspect-v8.css](../art/ui/match-v4/inspect-v8.css). Khi bật giảm chuyển động, hiện ngay nền tối, nội dung và dấu chọn, bỏ phóng to và quét sáng theo [WCAG 2.3.3 mức AAA](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html).

## Ca kiểm thử đề xuất

| Khung nhìn | Thao tác và dấu hiệu đạt |
|---|---|
| 320 × 640 và 390 × 844 | Đo nút thật và khoảng cách tâm. Chạm nút 1, 5, 6, 10 mỗi hàng. Mô tả đúng nguồn, không kích hoạt ô bên cạnh. |
| 844 × 390 | Xoay khi đang đọc Tro Tàn. Giữ đúng lựa chọn, đủ ba nhóm, nút đóng và toàn văn có thể đọc được. |
| 1280 × 720 | Chỉ dùng bàn phím mở từng tướng, đổi nhóm, đóng, mở lại. Không lọt thao tác xuống sân. Thử thêm giảm chuyển động và trình đọc màn hình. |
