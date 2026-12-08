# Seluna, the Starhealer

**Thầy duyệt 02/12/2026** (USP và bộ chiêu như dưới đây).

**bỏ cộng dồn, thầy 02/12/2026.** Trợ thủ hồi máu lớn, vũ khí gậy sao.

**USP:** người hồi trực tiếp lượng lớn duy nhất, mạnh ngay khi được triệu hồi dù vào sân muộn.
Bỏ hoàn toàn bể Trăng, tích từ sát thương, tiêu Trăng và hệ số tăng hồi theo tài nguyên.
Không sát thương chiêu, không Khiên, không trả Máu bản thân; không tăng hồi của nguồn khác.

**Vai:** Trợ thủ · Máu 375 · Công 66 · Phép 0 · Giáp 28 · Kháng 30.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| P | Trăng Lên | Nội tại | — | Phe mình | Mỗi Standby phe mình: hồi cố định {p3} cho tướng hợp lệ có Máu hiện tại thấp nhất, kể cả chính mình. |
| Q | Ánh Trăng | Thường | {q0} | 1 đồng minh, kể cả mình | Hồi {q1} + {q2} × Máu đã mất. |
| E | Trăng Chở Che | Quick | {e0} | 1 đồng minh, kể cả mình | Khi đã dưới 30% Máu hoặc chuỗi chờ giải quyết đe dọa đưa xuống dưới 30%: hồi {e1} + {e2} × Máu đã mất. |
| R | Trăng Tròn | Thường | {r0} | Mọi đồng minh | Mỗi người hồi {r1} + {r2} × Máu đã mất; hồi vượt Máu tối đa thành Máu Sao trong {r3} lượt phe nhận. Phần Máu Sao còn chờ phạm vi engine, xem dưới. |

## Tham số

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p3 | 15 | Hồi nền mỗi Standby; vẫn chịu Vết Thương Sâu |
| q0 / e0 | 25 / 25 | Giá bằng nhau |
| q1 / e1 | 60 / 60 | Hồi nền bằng nhau ngay khi ra sân |
| q2 / e2 | 35% / 35% | Hệ số Máu đã mất của người nhận |
| e3 | 30% | Đúng ngưỡng chưa đủ nếu không có đòn chờ đẩy xuống dưới |
| r0 | 60 | Giá R |
| r1, r2 | 70; 35% | Hồi nền và hệ số Máu đã mất mỗi người |
| r3 | 2,0 lượt | Thời hạn Máu Sao đã duyệt, đếm cuối lượt phe nhận |

Nguồn số: block `seluna` trong `packages/shared/src/content/balance.ts`. Bỏ tham số p1/p2 của bể cũ.

## Cân bằng và thứ tự tính

Q/E đọc Máu hiện tại lúc chiêu giải quyết: **60 + 0,35 × Máu đã mất**. Hệ số lá nhân một lần,
sau đó các hệ số nhận hồi như Vết Thương Sâu; engine làm tròn và giới hạn hồi thật theo Máu tối đa.
Q/E hồi dư không tạo Máu Sao. Sức mạnh không phụ thuộc lịch sử sát thương/hồi hay số lượt đã có mặt.

| Máu hiện tại / tối đa | Hồi Q | Hồi E | Ghi chú |
|---|---|---|---|
| 210 / 420 | 134 | 134 | 31,9% Máu tối đa; E hợp lệ nếu đòn chờ đe dọa xuống dưới 126 |
| 100 / 420 | 172 | 172 | E giải trước đòn 140 thì còn 132 Máu |
| 419 / 420 | 1 thật | 1 thật | Bỏ phần dư; không cần tích tài nguyên |

**Q/E lệch 0%**, cùng giá 25 mana ở mọi mức Máu và hệ số lá. R lên ba tướng 420 Máu còn 210:
mỗi người hồi round(70 + 0,35 × 210) = **144**, tổng **432**. Theo thiết kế, R lên người đầy Máu
tạo **70 Máu Sao**, R lên người còn 400/420 hồi 20 thật và tạo **57 Máu Sao**; code hiện chỉ hồi phần Máu thật.

## Tương tác

- **Standby:** chỉ ở Standby phe mình, không ở turnStart hay Standby địch. Chọn theo Máu hiện tại thấp nhất,
  không theo tỷ lệ. Không chọn người chết, ô triệu hồi hoặc đồng minh Cô Lập; tự hồi vẫn được.
  Seluna chết không phát nội tại. Các lần Standby không làm tăng lượng hồi nền.
- **Quick:** E kiểm tra cả người đã nguy cấp lẫn người sắp nguy cấp. Bản sao trạng thái giải chuỗi qua engine thật,
  ghi nhận việc người nhận xuống dưới ngưỡng sau sát thương. Vì vậy tính đủ Giáp/Kháng, Khiên thường/có loại,
  đổi mục tiêu, tank nhận thay, diện rộng, nhiều hit, vô hiệu và người tung bị khóa/chết.
  Dự báo không đổi trạng thái, log hay RNG của ván thật; chỉ xét chuỗi hiện có, không đoán lá đối thủ chưa chơi.
- **Chuỗi:** hồi đọc Máu lúc giải, không khóa lượng hồi lúc thêm lá. Chiêu bị vô hiệu, người tung chết/Câm Lặng,
  mục tiêu chết hoặc mới Cô Lập thì không hồi. Không có tài nguyên để tích hay tiêu.
- **Copy/steal/recycle:** người tung là `ctx.caster`; hồi phe người đó với công thức đầy đủ dù phe không có Seluna.
  Không mang nội tại sang; hệ số lá 70%/copy nhân hồi một lần. E vẫn phải đủ điều kiện khi chơi lá mượn.
- **Tank:** Q/E là `oneAlly`, R là `allAllies`, không bị đặc quyền câu chiêu địch kéo đi. R hồi riêng từng người
  hợp lệ, không chia một bể chung. Ô triệu hồi không nhận hồi của kit và không có đối diện.
- **Vết Thương Sâu/Cô Lập:** giảm hồi hoặc chặn đồng minh cứu; tự hồi không bị Cô Lập chặn. Khiên và các nguồn hồi
  khác không được nội tại Seluna nhân thêm.

## Code và phạm vi

`packages/shared/src/content/heroes/seluna.ts`, `seluna.test.ts` và block `BALANCE.seluna` đã bỏ cộng dồn.
Test thay các kiểm tra bể bằng hồi cố định, sức mạnh ngay khi ra sân muộn, Q/E ngang sức, nhiều lần tung không tăng lực,
Standby, nguồn hồi khác, Quick dự báo, không đổi trạng thái/RNG, Chuỗi, Cô Lập, tank và mượn chiêu.

**Còn thiếu:** engine chưa có lớp Máu tạm riêng nên R chưa chuyển hồi dư thành Máu Sao. Đã hỏi mở phạm vi tối thiểu
cho engine; chưa sửa ngoài lane và không mô phỏng Máu Sao bằng Khiên. Không coi phần R này đã hoàn thành.
Đăng ký mark/gallery nằm ngoài lane: export `LIGHT` giữ tương thích với mark cũ nhưng kit không tạo/đọc counter đó.
Không sửa VFX hay screens.

## Art

Tím nhạt, vàng, trắng; sừng hươu kết sao, váy thiên giới, gậy sao. Card: `art/seluna/final/card.jpg`.
