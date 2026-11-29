# Mirri, the Looking-Glass Witch

Mèo phù thủy cầm gương. Lấy chiêu của địch làm chiêu của mình.

| Ô | Tên | Hiệu ứng |
|---|---|---|
| Passive | Silver Gaze | Chưa chốt |
| Q | Glass Claw | Gây sát thương lên 1 tướng địch |
| E | Mirror Feast | Gây sát thương theo % máu lên tướng đối diện, hút máu |
| R | Copycat | Copy chiêu R của tướng đối diện và thi hành ngay, luôn ở tốc độ Quick dù chiêu gốc có là Quick hay không |

## Còn chờ chốt

- Passive: chọn 1 trong 3 phương án (đề xuất Silver Gaze: tích Ảnh Gương từ chiêu của tướng đối diện, R tiêu để mạnh thêm).
- E: % máu tối đa hay máu hiện tại của mục tiêu.
- R: chiêu copy cần mục tiêu thì ai chọn mục tiêu.

## Bài học từ bản cũ

Sylas cũ có danh sách `OWNER_BOUND`: các chiêu không đoạt được vì tác dụng nằm trong hook của tướng gốc. Bản mới viết mọi chiêu
thành module tự chứa (tác dụng nằm trong chính chiêu, đi qua API của engine), nên R Copycat copy được mọi R mà không cần danh sách loại trừ.
