# Cách ghi hiệu ứng trên lá bài (kiểu Yu-Gi-Oh)

Thầy chốt 30/11/2026: hiệu ứng của chiêu, nội tại và đồ ghi **như câu luật trên lá bài Yu-Gi-Oh**: nói rõ **khi nào**, **chọn ai**,
rồi **làm gì**, theo đúng thứ tự engine chạy. Không kể chuyện, không mô tả hình ảnh ("bổ xẻng", "sóng âm" chỉ nằm ở tên và hình).
Số luôn là tham số ({q1}, {p2}...).

## Khuôn câu

`[Thời điểm / tốc độ]: [điều kiện, chi phí]; [chọn mục tiêu]. [Hiệu ứng 1], rồi [hiệu ứng 2]...`

Dấu `;` tách phần **chọn** (xảy ra khi đánh lá) với phần **giải quyết** (xảy ra khi mắt xích giải quyết), như Yu-Gi-Oh.

| Loại | Mở đầu câu | Ví dụ |
|---|---|---|
| Chiêu thường | (không có tiền tố) | `Chọn 1 tướng địch; gây {q1 + q2 × Phép} sát thương phép cho nó.` |
| Chiêu Nhanh | `Nhanh: khi <điều kiện>:` | `Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chọn tướng này làm mục tiêu: giảm {e1} sát thương của nó, rồi tướng này phản {e2} sát thương đó về người dùng.` |
| Nội tại liên tục | `Liên tục:` | `Liên tục: đòn đánh của tướng này gây thêm {p2} sát thương cho mỗi dấu Vết Khía trên mục tiêu.` |
| Nội tại kích hoạt | `Khi <sự kiện>:` | `Khi tướng này gây sát thương cho một tướng địch: đặt {p1} dấu Vết Khía lên tướng đó (không giới hạn).` |
| Đầu lượt | `Trong Standby Phase của bạn:` | `Trong Standby Phase của bạn: đặt 1 dấu Táo lên tướng này (bỏ Táo cũ chưa dùng).` |
| Hành động của tướng | `Một lần mỗi lượt, trong Main Phase của bạn:` | `Một lần mỗi lượt, trong Main Phase của bạn: trả {r0} mana, tung chiêu cuối của tướng này mà không cần lá.` |
| Thay lá chiêu rút được | `Trong Draw Phase của bạn, khi chồng CHIÊU cho bạn 1 lá chiêu của tướng này:` | `Trong Draw Phase của bạn, khi chồng CHIÊU cho bạn 1 lá chiêu của tướng này: thay vì nhận 1 lá chiêu mới, thêm lá chiêu Q hoặc E đắt nhất trong Mộ của bạn lên tay thành lá Vỏ.` |

## Từ dùng thống nhất

- **Mục tiêu:** `chọn 1 tướng địch` · `chọn tối đa N tướng địch` · `tướng đối diện tướng này` · `mọi tướng địch` ·
  `chọn 1 tướng đồng minh khác` · `mọi tướng đồng minh` · `tướng này` (chính tướng có chiêu). Không viết tên tướng trong hiệu ứng:
  viết `tướng này`.
- **Dấu (counter):** `đặt N dấu <Tên> lên <ai>` · `(không giới hạn)` khi không có trần · `mỗi dấu <Tên> trên <ai>: ...` ·
  `bỏ N dấu <Tên>` · `khi <ai> bị hạ: bỏ mọi dấu <Tên> trên nó` / `mất {p3} số dấu`.
- **Sát thương và hồi:** `gây X sát thương vật lý / phép / chuẩn cho <ai>` · `<ai> hồi X Máu` · `<ai> nhận X Khiên`.
- **Trạng thái:** `<ai> bị Choáng N lượt` · `Câm Lặng` · `Xích Chân` · `Rã Giáp` · `Mù` · `Tàng Hình` · `Cô Lập` · `Say Mê`.
  `N lượt` = N lượt của bên bị dính, hết ở cuối lượt đó.
- **Chuỗi:** `vô hiệu mắt xích đó` · `giảm {x} sát thương của nó` · `chuyển mục tiêu của nó sang tướng này` · `né mắt xích đó`.
- **Bài:** `rút N lá` · `đốt N lá trên cùng Bộ bài của đối thủ xuống Mộ của họ` · `thêm lá đó lên tay` · `xáo lá đó vào N lá trên cùng
  Bộ bài` · `bỏ N lá trên tay xuống Mộ`.
- **Số đếm X,Y:** ghi `{q1}` như mọi số; đơn vị X,Y được giải thích một lần trong bảng tham số.
- **Mana:** không ghi trong câu hiệu ứng (đã có cột Mana).

## Thứ tự trong câu = thứ tự engine chạy

Viết đúng trình tự code: gây sát thương trước rồi mới đặt dấu, hay đặt dấu trước rồi mới tính; điều kiện "nếu ..." đặt ngay trước
hiệu ứng nó bật. Chiêu nhiều nhát: `gây X sát thương cho nó {q1} lần`.
