# Valbrand, the Iron Vanguard

Hiệp sĩ đấu sĩ trơn, mạnh nhất khi đấu tay đôi đầu trận. Thay Garen của source cũ (`garen`).

| Ô | Tên | Hiệu ứng |
|---|---|---|
| Passive | Steadfast | (chưa code) +3% Máu tối đa, thêm 2% cho mỗi ô đồ trống. Q và E gây thêm 3% cho mỗi đường địch không có tướng |
| Q | Silencing Strike | Tốn {q0} mana. Chém kẻ đối diện {q1 + q2 × Công}, Câm Lặng {q3} lượt |
| E | Iron Whirl | Tốn {e0} mana. Quick khi bị nhắm: xoay kiếm chém kẻ đối diện {e1 + e2 × Công}, hồi {e3} sát thương gây ra |
| R | Vanguard's Verdict | Tốn {r0} mana. Sát thương chuẩn {r1 + r2 × Máu tối đa mục tiêu}, × {r3} nếu là kẻ đối diện |

## Tham số (balance)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu | 450 | Máu tối đa |
| Công | 75 | Sức mạnh công kích |
| Phép | 0 | Sức mạnh phép |
| Giáp | 36 | Giáp |
| Kháng | 30 | Kháng phép |
| q0 | 0 | Mana của Q, trừ vào kho mana chung |
| q1 | 20 | Sát thương gốc của Q |
| q2 | 0.9 | Hệ số Công của Q |
| q3 | 1 | Số lượt Câm Lặng |
| e0 | 0 | Mana của E, trừ vào kho mana chung |
| e1 | 15 | Sát thương gốc của E |
| e2 | 0.8 | Hệ số Công của E |
| e3 | 0.4 | Tỉ lệ hồi máu theo sát thương E gây ra |
| r0 | 0 | Mana của R, trừ vào kho mana chung |
| r1 | 60 | Sát thương chuẩn gốc của R |
| r2 | 0.12 | Hệ số Máu tối đa mục tiêu |
| r3 | 2 | Hệ số nhân khi mục tiêu là kẻ đối diện |

Buff/nerf: chỉ sửa số trong `packages/shared/src/content/balance.ts`.

## Code

Code đọc số từ `BALANCE.valbrand`. Passive chưa code. E của kit cũ còn chém 2 đường kề. Phần này chưa code, vì hình học đường đã bỏ.

## Art

Màu: xanh lam, bạc, vàng. Giáp hiệp sĩ, áo choàng lam, cầm đại kiếm. Card: `art/valbrand/final/card.jpg`.
