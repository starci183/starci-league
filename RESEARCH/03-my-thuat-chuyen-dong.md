# Mỹ thuật và chuyển động khi xem tướng

**13/12/2026 · Đề xuất để thử với người chơi**

**Chọn D làm nền, giữ cách chia nhóm của A và mượn cách báo khống chế của C.** Khi mở Lirien, người chơi cần nhận ra tướng, thấy lượng máu và biết ngay điều gì đang cản mình tung chiêu. Cảm giác “AI quá” trong phản hồi có thể đến từ việc chân dung, khung, chữ và hàng chục ô đều được tô sáng như phần thưởng. Đây là giả thuyết mỹ thuật cần kiểm chứng.

## Đối chiếu bốn bản

Ảnh phác cho thấy ý đồ bố cục. Hành vi và số liệu dưới đây dựa trên [CSS chung](../art/ui/match-v4/inspect-v8.css), [CSS mẫu D](../art/ui/match-v4/moon.css) và [mã chọn nội dung](../art/ui/match-v4/inspect-v8.js).

| Mẫu | Nên giữ | Rủi ro khi chơi |
|---|---|---|
| [A · Ba cột](../art/ui/match-v4/inspect-concept-a.png) | Ba nhóm Tướng, Ô, Sân có vị trí dễ nhớ. | Khung vàng quanh từng ô cạnh tranh với dấu chọn Q. |
| [B · Tướng ở giữa](../art/ui/match-v4/inspect-concept-b.png) | Nhận diện nhân vật nhanh. | Hai bên tách chỉ số khỏi chiêu. Tên chồng lên tranh dễ che mặt khi đổi tướng. |
| [C · Theo lượt](../art/ui/match-v4/inspect-concept-c.png) | “Câm Lặng · 1 lượt” giải thích ngay vì sao chiêu bị chặn. | Biểu tượng đổi nhóm khi còn một lượt. Bản dọc ẩn nhãn nguồn trên từng ô. |
| [D · Ánh trăng](../art/ui/match-v4/inspect-concept-d.png) | Khoảng tối cạnh mặt Lirien chứa tên và máu. Viền mảnh dành chỗ cho tranh. | Biểu tượng nhỏ vẫn là tranh nhiều chi tiết. Giảm bão hòa đồng loạt làm chúng khó phân biệt. |

## Quyết định cho lần thử kế tiếp

1. **Dành ánh sáng cho lựa chọn.** Riot [ưu tiên tín hiệu có tác động lớn](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/). Giữ nền tối, khung ngoài mảnh và hai góc vàng ở đúng ô được chọn. Khi bấm “+41 giáp từ Orrund”, đánh dấu chính nút đó. Hiện nút nằm ngoài danh sách `controls`, khiến dấu chọn biến mất.
2. **Tách trạng thái khẩn khỏi trạng thái đang xem.** Bungie [phân vùng thông tin và thay đổi nét trên hoặc dưới biểu tượng](https://www.bungie.net/7/en/News/article/twid-04-11-2024) để người chơi phân biệt cả khi khó nhận màu. Đề xuất cho StarCi là một nét san hô dày ở đáy ô khống chế, giữ nguyên vị trí. Nếu Câm Lặng chặn Q, ghi lý do ngay trong vùng mô tả Q. Bỏ dải tổng kết dưới cùng.
3. **Vẽ cho kích thước nhỏ.** Riot [kiểm tra hình dáng và màu nhận diện khi thu nhỏ](https://www.leagueoflegends.com/en-us/news/dev/preseason-item-shop-update/). Thử biểu tượng ở 24, 32 và 48 px. Dùng một hình chính cho mỗi trạng thái, như bong bóng thoại gạch chéo cho Câm Lặng, mắt khép cho Mù Lòa. Giữ P/Q/E/R vuông. Đặt số tầng cùng một góc, kiểm tra cả bản xám.
4. **Giữ chữ đọc được.** [Xbox XAG 101](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-101-text-display) hướng dẫn kiểm tra cỡ, khoảng cách và khả năng phóng chữ. Ở 390 × 844, [bản đo trên dev](05-do-tren-ban-dev.md) ghi nhận mô tả Q khoảng 11,7 px và Duskveil khoảng 10,3 px. Mức co cuối của `fit()` có thể đưa chữ xuống 9 px theo CSS. Thử thân bài 14 px, giãn dòng 1,4, rút gọn câu và giảm chiều cao tranh trước khi thu chữ. [Quy chuẩn dự án §2](../.claude/concepts/ui/match-ux-lock.md) dùng Spectral, Be Vietnam Pro và Saira Condensed. Alegreya ở D vẫn là thử nghiệm.

## Nhịp mở đề xuất

D còn kế thừa chuyển động phóng 58% → 101,3% → 100% trong 310 ms và quét sáng 480 ms. Thử thay bằng một nhịp ngắn, tính từ lúc chạm.

| Thời gian | Hành vi |
|---|---|
| 0–90 ms | Tối sân, giữ nguyên tọa độ thẻ. Nhận thao tác đóng ngay. |
| 30–190 ms | Đưa khung về giữa từ phía thẻ, dịch tối đa 24 px, tăng từ 96% lên 100%, dừng êm. |
| 90–220 ms | Một vệt phản sáng trên tinh thể, tránh chữ. Khi chọn icon khác, chỉ đổi mô tả. |

Giữ chế độ giảm chuyển động, bỏ phóng và quét sáng, để chữ đứng yên theo tinh thần [Xbox XAG 117](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-117-visual-distractions-motion). Các mốc trên là đề xuất nội bộ.

**Kiểm chứng.** Thử D cũ và bản sửa theo thứ tự đảo giữa người chơi với cùng 30 dấu. Đo thời gian tìm nguyên nhân khóa Q, số lần chạm nhầm và khả năng nhận đúng nguồn +41 Giáp. Quay chậm đến 500 ms để kiểm tra vị trí thẻ, chữ bị che và thao tác đóng sớm. Chưa có kết quả thử người chơi.
