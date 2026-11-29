# Mirri, the Looking-Glass Witch

Mèo phù thủy cầm gương. Lấy chiêu của địch làm chiêu của mình, rồi đánh thêm bằng dư ảnh của chiêu đó:
chọn đúng chiêu gây nhiều sát thương nhất để copy là kỹ năng của người chơi Mirri.

| Ô | Tên | Hiệu ứng |
|---|---|---|
| Passive | Afterimage | Sau khi Mirri tung một chiêu, đòn đánh thường kế tiếp của Mirri gây thêm sát thương bằng 30% sát thương chiêu đó vừa gây ra (tính cả chiêu copy bằng R). Chiêu mới đè chiêu cũ; hiệu ứng giữ tới khi Mirri đánh |
| Q | Hex Palm | Chưởng phép vào 1 tướng địch, gây sát thương |
| E | Mirror Feast | Gây sát thương theo % máu lên tướng đối diện, hút máu |
| R | Copycat | Copy chiêu R của tướng đối diện và thi hành ngay, luôn ở tốc độ Quick dù chiêu gốc có là Quick hay không |

## Còn chờ chốt

- Passive: con số 30% là điểm khởi đầu, chỉnh sau khi bot tự đấu.
- E: % máu tối đa hay máu hiện tại của mục tiêu.
- R: chiêu copy cần mục tiêu thì ai chọn mục tiêu.

## Bài học từ bản cũ

Sylas cũ có danh sách `OWNER_BOUND`: các chiêu không đoạt được vì tác dụng nằm trong hook của tướng gốc. Bản mới viết mọi chiêu
thành module tự chứa (tác dụng nằm trong chính chiêu, đi qua API của engine), nên R Copycat copy được mọi R mà không cần danh sách loại trừ.
