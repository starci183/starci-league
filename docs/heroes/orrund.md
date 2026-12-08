# Orrund, the Living Mountain

Khổng lồ đá sống, vai **Đỡ đòn**. Thiết kế riêng: một ngọn núi biết bước đi, làm cả đội cứng hơn ngay khi đứng trên sân.
Bộ chiêu được duyệt 02/12/2026: **tăng mạnh giáp cho team**. Không gây sát thương bằng nội tại hoặc Q/E/R, không cộng dồn.
**Chốt lại 05/12/2026** (thầy: "chốt design concept cho orrund"): mọi chiêu tăng theo **Giáp gốc của Orrund** (luật tank: scale theo Máu/Giáp để gắn đồ);
nội tại làm mới mỗi Standby của phe Orrund; Q, E, R đều **Quick** (luật: chiêu phòng ngự mặc định Quick). **Giáp gốc** = Giáp của Orrund từ chỉ số và trang bị,
không tính phần Giáp do chính Lõi Núi/Núi Hút/Núi Lở cộng cho Orrund (tránh tự nhân).
**Vai trò cặp tank** (thầy 05/12: "orrund là giáp - kháng đánh thường, isveth là phép"): Orrund chỉ lo **Giáp, chống đòn vật lý và đánh thường**;
chống phép là việc của Isveth. Vì vậy Núi Lở chỉ cộng Giáp, không cộng Kháng.

**USP: chỉ cần Orrund còn sống, mọi tướng đồng minh được thêm Giáp; hai đường sát bên được gấp đôi. Muốn phá đội hình, hãy phá núi trước.**

**Lối chơi:** đặt Orrund giữa hai tướng cần bảo vệ. Nội tại chạy cả lượt không tung chiêu, kể cả lúc Orrund bị Choáng hay Câm Lặng.
Q tăng lớp Giáp chung để chống nhiều đòn; E dành cho một đòn vật lý lớn đang nhắm đồng minh. R biến cả đội thành thành lũy chống
cả sát thương vật lý lẫn phép, đồng thời giúp Orrund không bị Choáng. Giữ đặc quyền Đỡ đòn: tự câu 1,0 chiêu đơn mục tiêu đang nhắm
đồng minh ở đường kề mỗi lượt theo luật vai của engine.

Vai: **Đỡ đòn** · Máu 500 · Công 64 · Phép 0 · Giáp 35 · Kháng 34 · đánh thường vật lý theo luật vai.
Q/E/R dùng mana chung. Lá chiêu đến từ lựa chọn rút chiêu; không thêm lá vào bộ bài khởi đầu.
Luật chung: Q và E ngang sức trong sai số khoảng 10%; không có trần tích lũy; số đếm theo đơn vị X,Y.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| P | Lõi Núi (Mountain Core) | tự động | 0 | cả đội | Kích hoạt khi Orrund vào sân (kể cả hồi sinh) và ở mỗi Standby của phe Orrund (thầy 05/12: "P kích hoạt vào standby thôi", rồi "vào lun cũng có nhé"), nếu Orrund còn sống: mọi tướng đồng minh, kể cả Orrund, có Giáp cộng thêm {p1 + p3 × Giáp gốc của Orrund} đến Standby sau. Tướng ở hai đường kề Orrund nhận gấp {p2} lần. Orrund bị hạ thì mất ngay phần cộng này; hồi sinh thì có lại ngay khi vào sân |
| Q | Núi Hút | **Quick** | {q0} | 3 tướng địch trước mặt | Trong {q1} lượt: đánh thường của 3 tướng địch đối diện Orrund và hai đường kề của Orrund buộc phải nhắm Orrund (nếu Orrund còn sống và nhắm được). Orrund nhận thêm {q2 × Giáp gốc của Orrund} Giáp trong thời gian đó. Thầy chốt 05/12/2026: Q và R không còn cùng là hào quang cả đội |
| E | Vách Đá | **Quick** | {e0} | 1 đồng minh đang bị nhắm | Khi đòn đánh hoặc chiêu của tướng địch hệ vật lý đang nhắm đồng minh: chọn tướng đó; giảm 1,0 hit vật lý của đúng đòn/chiêu đang đáp lại đi {e1 + e2 × Giáp gốc của Orrund}, trước giảm trừ bởi Giáp |
| R | Núi Lở | **Quick** | {r0} | bản thân, hào quang cả đội | Trong {r1} lượt của phe mình, phần Giáp của nội tại được nhân {r2} trên mọi đồng minh. Orrund không thể nhận Choáng trong thời gian này |

## Luật đi kèm

- **Toàn đội là tướng:** không buff vật triệu hồi. Ô triệu hồi không phải đường kề hay đường đối diện. Không tìm mục tiêu qua đường trống hoặc tướng đã bị hạ.
- **Vị trí:** người hưởng gấp đôi chốt theo vị trí lúc Standby hoặc lúc vào sân; di chuyển giữa lượt đổi người hưởng ở Standby sau. Orrund không tính là đường kề của chính mình.
- **Phần cộng cố định:** Q làm mới thời hạn, không cộng thêm mỗi lần dùng. R thay hệ số Q bằng hệ số R: 3 lần, không thành 6 lần.
  R hết trước Q thì Q còn lại tiếp tục có tác dụng. Không có tài nguyên tích lũy hay giới hạn stack.
- **Thời hạn:** 2,0 lượt là hai End Phase của phe người mang hào quang, kể cả lượt đang tung chiêu. End Phase đối thủ không trừ thời hạn.
- **Hạ núi:** Orrund chết thì Q/R cũng mất, không giữ lại khi hồi sinh. Phần Giáp/Kháng từ trang bị hoặc nguồn khác không bị trừ nhầm.
- **Vách Đá:** không đổi người nhận đòn, không tạo Khiên, không hồi Máu, không phản sát thương. Đòn nhỏ bị giảm về 0, không thành hồi Máu.
  Một đòn đánh nhiều hit chỉ được giảm hit vật lý đầu tiên hợp lệ. Với chiêu diện rộng, chỉ tướng đã chọn được giảm hit đó.
- **Đúng mắt xích:** đòn bị vô hiệu, né hoặc hụt không để lại Vách Đá cho một chiêu khác hay lượt sau. Nếu đổi sang sát thương phép/chuẩn lúc xử lý,
  Vách Đá không giảm. E không đáp phép bài, trigger nội tại, đòn của phe mình, hay một đồng minh không bị nhắm.
- **Giáp của E:** lấy Giáp gốc lúc E xử lý (chỉ số + trang bị), không tính phần từ nội tại, Q/R; không đọc Phép hay Máu tối đa.
- **Miễn Choáng:** chỉ người mang R, không miễn Câm Lặng hay mọi khống chế cho cả đội; không gỡ một Choáng đã có trước đó.
- **Cô Lập:** tướng bị chặn trợ giúp đồng minh không nhận hào quang/E từ người khác; Orrund vẫn hưởng phần của chính mình.

## Tham số

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 500 / 64 / 0 / 35 / 34 | Chỉ số gốc, cùng mức Đỡ đòn khác |
| p1, p3 | 10; 0,3 | Giáp toàn đội: gốc + hệ số Giáp gốc của Orrund (35 Giáp gốc → ~20) |
| p2 | 2 | Hệ số cho hai đường kề |
| q0 | 25 | Mana Q |
| q1, q2 | 1,0; 1,0 | Lượt Q (lượt của địch kế tiếp); hệ số Giáp gốc thêm cho Orrund |
| e0 | 25 | Mana E |
| e1, e2 | 80; 1,0 | Giảm hit gốc; hệ số Giáp gốc (35 → 115) |
| r0 | 60 | Mana R |
| r1, r2 | 2,0; 3 | Lượt R; hệ số phần nội tại chuyển thành Giáp và Kháng |

Nguồn số duy nhất là `BALANCE.orrund` trong `packages/shared/src/content/balance.ts`.

**Mốc Q ≈ E:** đủ năm tướng, Orrund giữa đội, bốn đồng minh có Giáp gốc 30. Mỗi tướng nhận hai hit vật lý 100 khi Q còn hiệu lực:
Q ngăn thêm khoảng **90,9 Máu** so với chỉ có P. E trên Orrund Giáp 55 giảm 142,5 sát thương thô, tương đương **91,9 Máu** nếu hit đủ lớn,
chênh khoảng **1,1%**, cùng 25 mana. Đây là mốc tải sát thương cố định, không phải cam kết ngang nhau trong mọi tình huống:
Q phụ thuộc số đồng minh và số hit, E mạnh ở một hit lớn và tăng theo trang bị Giáp. Chưa tính giá trị thời điểm Quick hay miễn Choáng.

## Ví dụ

- **Chưa dùng lá nào:** Orrund có Giáp 55; đồng minh Giáp gốc 30 ở đường kề có 70, ở xa có 50.
- **Núi Hút:** (ví dụ cần viết lại sau khi code xong số mới).
- **Vách Đá:** Orrund Giáp 55 bị hit vật lý 200. E giảm 115 + 0,5 × 55 = 142,5; 57,5 còn lại qua Giáp 55, mất 37 Máu sau làm tròn.
- **Núi Lở:** Orrund nhận thêm 60 Giáp và 60 Kháng. Đồng minh kề nhận thêm 120 mỗi loại; đồng minh xa thêm 60 mỗi loại.
- **Núi ngã:** toàn bộ phần cộng của Orrund biến mất ngay; đối thủ có thể đánh vào đội đã mềm hơn trong cùng chuỗi.

## Khi bị copy hoặc bị cướp

- **Mirri copy R:** chính Mirri mang hào quang và miễn Choáng; dùng vị trí của Mirri, bảo vệ phe Mirri, hết khi Mirri chết hoặc hết thời hạn.
- **Q mượn / cướp / tái chế:** người dùng tạo hào quang Q trong thời hạn đó; hết Q không tự có nội tại Orrund.
- **E mượn:** giữ điều kiện Quick và chỉ giảm đúng hit vật lý đang đáp lại; hệ số đọc Giáp người dùng.
- **Nhiều nguồn núi:** mỗi tướng lấy phần cộng mạnh nhất của hiệu ứng Orrund đang phủ lên nó, không cộng chồng một R copy với P/Q/R gốc.

## Vì sao chọn Orrund

1. Cả đội có Giáp ngay lúc Orrund ra sân, không cần lượt tích lũy, lá chiêu hay mana.
2. Vị trí giữa đội tạo hai điểm được bảo vệ mạnh hơn; địch phải cân nhắc hạ núi trước.
3. Q chống nhiều đòn, E cắt một hit lớn, R giúp cả đội vượt qua đợt sát thương hỗn hợp.

## Điểm yếu và cách khắc chế

- Hạ Orrund trước để gỡ toàn bộ hào quang của hắn.
- Sát thương phép vượt qua P/Q; sát thương chuẩn vượt qua cả Giáp lẫn Kháng của R.
- E chỉ giảm một hit vật lý; chuỗi nhiều hit hoặc đòn nhỏ làm giảm giá trị của E.
- Di chuyển đội hình hoặc Cô Lập tướng cần bảo vệ làm yếu lớp Giáp chung.
- Không có hồi lớn, Khiên, sát thương chiêu hay khống chế để tự kết liễu địch.

## Code

`packages/shared/src/content/heroes/orrund.ts`; test ở `orrund.test.ts`; đăng ký hero và ba status trong `content/index.ts`.
Hào quang đồng bộ phần Giáp/Kháng đang cấp qua sự kiện engine, trước hit và lúc nguồn chết/status rời đi. Hai số
`orrund.auraArmor` / `orrund.auraMr` là bookkeeping đã tuần tự hóa, không phải stack sức mạnh; chỉ phần chênh lệch được áp vào chỉ số.
E lưu mức giảm theo vị trí mắt xích, người đánh và chiêu; tiêu một lần, dọn khi chuỗi kết thúc. Bot dùng bộ liệt kê hành động chung.
Không cần đổi bộ bài khởi đầu. Art và VFX thuộc lane riêng.
