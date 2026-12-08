# Zephyra, the Gale Sylph

**Thầy duyệt 02/12/2026** (USP và bộ chiêu như dưới đây).

Trợ thủ · sát thương phép · tinh linh gió, gậy lông vũ, chuyên che Khiên.

**bỏ cộng dồn, thầy 02/12/2026**

**USP: chuyên Khiên; Khiên vỡ ở đường này truyền sang đồng minh ở đường kề.**
Không còn bể Gió, tăng Khiên theo tài nguyên hay tiêu tài nguyên khi tung chiêu. Zephyra ra sân muộn vẫn có ngay
đầy đủ sức mạnh. Bộ P/Q/E/R không gây sát thương, hồi Máu, Choáng hay cộng Công/Phép; đánh thường theo luật trợ thủ.

## Lối chơi

Mỗi Standby phe mình, che một lớp Khiên nhỏ cố định cho tướng còn sống có Máu hiện tại thấp nhất có thể nhận trợ giúp,
kể cả bản thân. Tướng phe mình đang có bất kỳ loại Khiên nào được cộng Tốc Đánh cố định. Khi một lớp Khiên vỡ,
truyền một phần kích thước lớp đó thành Khiên mới cho một đồng minh ở đường kề. Không cần tích lũy trước.

Q chủ động che Khiên lớn. E có cùng lượng Khiên và giá mana, nhưng là Quick đáp Đánh thường hoặc chiêu đơn mục tiêu
của địch đang nhắm đồng minh được chọn. R che toàn đội và tăng tỷ lệ truyền Khiên vỡ lên 100% trong 2,0 lượt phe mình.

Máu 350 · Công 67 · Phép 0 · Giáp 28 · Kháng 29 · Tốc Đánh gốc 100%. Mana dùng chung cả đội.
Số đếm theo X,Y. Không thêm trần tích lũy. Ô triệu hồi không phải đường, không có đối diện và không nhận các hiệu ứng này.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Tailwind — Gió Thuận | liên tục / Standby | — | tướng phe mình | Mỗi Standby phe mình: {p5} Khiên cố định cho tướng thấp Máu nhất nhận được trợ giúp. Khiên vỡ truyền {p4} kích thước sang một đồng minh đường kề. Tướng còn Khiên được +{p3} Tốc Đánh cố định. |
| Q | Gió Giật | thường | {q0} | 1,0 đồng minh, có thể tự chọn | Che {q1 + q2 × Phép} Khiên ngay, không cần tài nguyên tích lũy. |
| E | Mắt Bão | Quick có điều kiện | {e0} | đồng minh đang bị nhắm | Đáp Đánh thường hoặc chiêu đơn mục tiêu địch nhắm đúng người được chọn: che {e1 + e2 × Phép} Khiên trước đòn địch. |
| R | Bão Lốc | thường | {r0} | mọi tướng đồng minh còn sống | Mỗi người nhận {r1 + r2 × Phép} Khiên. Trong {r3} lượt phe mình, Khiên vỡ truyền 100% thay cho {p4}. |

## Tham số và cân bằng Q ≈ E

Chủ số: BALANCE.zephyra trong packages/shared/src/content/balance.ts.

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p3 | 8% | Tốc Đánh cộng cố định khi còn Khiên |
| p4 | 25% | Phần kích thước lớp Khiên vỡ truyền sang đường kề |
| p5 | 15 | Khiên Standby, không hệ số Phép |
| q0 / e0 | 25 / 25 | Mana Q / E |
| q1 / e1 | 120 / 120 | Khiên gốc Q / E |
| q2 / e2 | 0,6 / 0,6 | Hệ số Phép Q / E |
| r0 | 60 | Mana R |
| r1 / r2 | 70 / 0,6 | Khiên mỗi người và hệ số Phép |
| r3 | 2,0 lượt | Thời gian truyền 100%, đếm hai End Phase phe mình |

Q/E cùng công thức, cùng mana: chênh lệch **0%** ở mọi Phép và hệ số lá.
Phép 0 / 50 / 200 cho 120 / 150 / 240 Khiên. Lá 70% cho 84 / 105 / 168 Khiên, chỉ giảm một lần.
120 là 28,6% mốc 420, gần lượng 121 của lần tung đầu ở bộ cũ; không còn chờ tích Gió để đủ sức bảo vệ.
R ở 0 Phép cho ba tướng tổng 210 Khiên (50% mốc 420), cộng truyền 100% trong 2,0 lượt.

## Quy tắc truyền Khiên

- P chỉ hoạt động khi Zephyra còn sống. Chết tắt P; trở lại có ngay toàn bộ giá trị cố định, không phải tích lại.
- Engine gộp các lần che cùng loại thành một lớp. Kích thước lớp là tổng Khiên thực nhận từ khi dựng tới khi vỡ,
  gồm phần bổ sung, không chỉ phần còn trước hit cuối. Đây là sổ theo dõi lớp Khiên hiện tại, được xóa khi vỡ;
  không phải bể tài nguyên và không làm tăng hệ số Khiên, Tốc Đánh hay sức mạnh Q/E/R.
- Khiên thường / vật lý / phép được theo dõi riêng. Một loại về 0 là vỡ dù còn loại khác. Hit chỉ mất Khiên vẫn kích hoạt.
  Khiên 100 bị đánh 60 rồi 40 truyền 25; thêm 50 trước hit cuối thì lớp có kích thước 150, truyền round(37,5) = 38.
  Lớp nhận 38 sau đó vỡ truyền round(9,5) = 10. Không truyền khi lớp chỉ bị mòn.
- Khoảng cách đường đúng 1 tại lúc vỡ, kể cả sau đổi chỗ. Không quấn đường 0 sang 4, không nhảy qua tướng đã chết,
  không vào ô triệu hồi. Hai người kề đều hợp lệ thì chọn Máu hiện tại thấp hơn, hòa chọn đường số nhỏ hơn.
  Không có người hợp lệ thì không truyền; không tạo tài nguyên để giữ lại.
- R đặt trạng thái zephyra.eye trên mọi người nhận. Chỉ một bộ xử lý truyền mỗi phe; không nhân theo số người mang R
  và không cộng 100% với 25%. Hai tướng nhận 70 / 70; lớp 70 đầu vỡ khiến người kề tăng từ 70 lên 140.
  Còn một tướng sống mang R thì hiệu ứng tiếp tục dù người tung chết. R mới làm mới thời hạn; hết hai End Phase phe mình
  trở về 25% nếu Zephyra còn sống. Khiên đã nhận vẫn còn.
- Khi cả P lẫn R đều tắt, bỏ sổ theo dõi lớp cũ. Khi hiệu ứng trở lại, chỉ theo dõi Khiên còn hiện hữu;
  không truyền nhầm lớp đã vỡ trong lúc Zephyra chết. Sổ theo dõi được lưu trong trạng thái để nối lại trận đúng.

## Chuỗi, chiêu mượn và tương tác

- Q/R tốc độ thường, mở Chuỗi trong Main Phase mình. E Quick trả mana lúc chơi và che Khiên lúc giải quyết,
  trước đòn địch do thứ tự sau-vào-trước. Bị vô hiệu hoặc mất mục tiêu hợp lệ thì không che.
- E không đáp vùng dù vùng chỉ còn một người, phép, trigger Standby, chiêu đồng minh hay Chuỗi trống.
  Sau khi chơi hợp lệ, E giữ người được chọn nếu đòn địch đổi mục tiêu hoặc hụt. E không negate, phản đòn hay hứng thay.
- Tank câu mục tiêu trước cửa Quick: E chỉ chọn tank đang thực sự bị nhắm. Q/R che đồng minh không bị tank địch câu.
- Mirri copy R giữ Quick và giá 60 + 20 = 80 mana. Dùng max(Công, Phép) người copy: Công 62 cho mỗi người
  round(70 + 0,6 × 62) = 107 Khiên. R vẫn truyền 100% khi không có Zephyra; không mượn aura Tốc Đánh.
- Cướp/tái chế Q/E dùng sức mạnh thích ứng và đúng phe người tung, giữ điều kiện Quick. Có hay không có Zephyra đồng minh
  đều cùng công thức Khiên; không đọc bể phe mình hoặc phe địch. Lá 70% nhân lượng Khiên đúng một lần.
- Cô Lập chặn Khiên đồng minh, aura Tốc Đánh và truyền; tự che vẫn được. Standby chọn người thấp Máu nhất trong số
  người nhận được trợ giúp. Vết Thương Sâu giảm Khiên thực nhận theo engine, nên giảm kích thước lớp đem truyền;
  không giảm hồi tố lớp đang có. Ví dụ nhận 50 thay vì 100 thì khi vỡ truyền round(12,5) = 13 trước hệ số người nhận.

## Code và kiểm thử

packages/shared/src/content/heroes/zephyra.ts giữ luật qua hook hiện có, không thêm luật vào engine.
zephyra.test.ts phủ giá trị phẳng khi ra sân muộn, không tích Gió sau nhiều lần che/vỡ, cân bằng Q/E, Standby,
Tốc Đánh, loại Khiên, kích thước lớp, kề/chết/đổi đường/token, Quick/Chuỗi/tank, vô hiệu, R hết hạn,
copy/cướp/tái chế/70%, giảm/chặn Khiên và nối lại trạng thái. Không sửa VFX hay màn hình trong lane này.
Mã TAILWIND chỉ còn là định danh tương thích với catalog dấu dùng chung; bộ chiêu không tạo, đọc hay tiêu giá trị đó.

## Art

Xanh trời, trắng, bạc; tóc như mây, tai nhọn, váy lụa bay, gậy lông vũ. Card: art/zephyra/final/card.jpg.
