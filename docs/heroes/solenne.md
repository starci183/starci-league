# Solenne, the Dawn Shield

**Thầy duyệt 02/12/2026 — Đỡ đòn «full stun».** Nữ hiệp sĩ bình minh, khiên tròn mặt trời mọc và kiếm ngắn; vai Leona của StarCi League.

**USP: Đỡ đòn biến MỌI hit của đội thành cơ hội Choáng.** Choáng là cơ chế riêng của Solenne; Borvik chuyên hứng đòn cho đồng minh,
tank đá mới chuyên tăng Giáp cả đội. Solenne không tăng sát thương chiêu theo Giáp, Công hay Phép.

**Lối chơi.** Q là Quick: Choáng chắc chắn kẻ đối diện, kể cả trong lượt địch. E giữ để đáp một đòn đánh hoặc chiêu đơn mục tiêu
nhắm mình: ba nhát đâm vào người tung, mỗi nhát thử Choáng; một nhát trúng là mắt xích của họ hụt nếu họ vẫn Choáng khi giải quyết.
R phủ **cả bàn**: hai đợt bình minh, mỗi đợt một hit lên mọi tướng địch. Đội nhiều hit (mảnh Lirien, lan E Krillmaw, sóng Sylvaren)
hợp với nội tại; sát thương trực tiếp của Solenne chỉ là cấu nhẹ, tăng theo Máu tối đa.


**Thầy chốt lại 05/12/2026** ("P nội tại choáng random áp dụng cả solenne, E là quick đâm 3 nhát, [Q] là quick làm choáng
luôn và x2 dame nội tại, R cả map, scale theo máu"). Mọi số tăng theo **Máu tối đa của Solenne** (luật tank: scale Máu/Giáp
để gắn đồ). Thiết kế dựa vào nội tại: càng nhiều hit càng nhiều lần thử Choáng. E = 3 hit dồn 1 tướng (~66% Choáng),
R = 2 hit lên mọi tướng (~51% mỗi tướng), Q = Choáng chắc chắn 1 tướng. Bảng dưới là bản mới; số cụ thể do lượt cân bằng đặt.

| Ô | Tên | Tốc độ | Hiệu ứng mới |
|---|---|---|---|
| P | Ánh Bình Minh | Liên tục | Mỗi hit của bất kỳ tướng phe mình lên tướng địch có xác suất gây Choáng; **hit của chính Solenne có xác suất x2** (thầy: "solenne dame dc x2 tỉ lệ choáng"). Tướng địch đang Choáng nhận thêm sát thương, tăng theo Máu tối đa của Solenne |
| Q | Đập Bình Minh | **Quick** | Choáng ngay kẻ đối diện (không thử xác suất) |
| E | Phản Đòn Rạng Đông | **Quick** | Đâm **3 nhát** vào người tung mắt xích đang nhắm mình; mỗi nhát là một hit (mỗi nhát được nội tại thử Choáng), sát thương mỗi nhát tăng theo Máu tối đa |
| P (giới hạn thử) | | | Giới hạn {p5} = 3 hit đầu **trên MỖI mục tiêu** của mỗi chiêu/đòn đánh (để R 2 hit x 5 tướng đều được thử; E 3 nhát đều được thử) |
| R | Rạng Đông | Thường | **Cả bàn**: gây sát thương **2 lần** lên mọi tướng địch (thầy: "R gây dame mọi tướng địch 2 lần để trigger choáng"); mỗi lần là một hit của Solenne nên được nội tại thử Choáng với tỉ lệ x2. Sát thương mỗi hit tăng theo Máu tối đa. Không Choáng chắc chắn |

Vai: **Đỡ đòn** · Máu 500 · Công 64 · Phép 0 · Giáp 35 · Kháng 33. Mana từ bể chung.
Giới hạn 3 lần thử nội tại tính **trên mỗi mục tiêu** trong một lần tung chiêu/đánh thường, không phải trần tầng hay
hạn mức mỗi lượt. Mọi số đếm theo X,Y: phần nguyên chắc chắn, phần lẻ là xác suất thêm một; Choáng tính theo lượt của bên chịu hiệu ứng.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| P | Ánh Bình Minh | Liên tục | — | Đội mình → tướng địch | Khi một tướng phe mình gây sát thương lên tướng địch: xác suất {p1} gây **Choáng {p2} lượt**; hit của chính Solenne thử với xác suất gấp {p4} lần. Chỉ thử trên {p5} hit đầu **trên mỗi mục tiêu** của mỗi chiêu/đòn đánh. Tướng địch đang Choáng nhận thêm {p3} × Máu tối đa của Solenne từ mọi hit. |
| Q | Đập Bình Minh | **Quick** | {q0} | Kẻ đối diện | **Choáng {q1} lượt**, chắc chắn, không gây sát thương. |
| E | Phản Đòn Rạng Đông | **Quick** khi bị đòn đánh hoặc chiêu đơn mục tiêu nhắm | {e0} | Người tung mắt xích đang nhắm mình | Đâm **{e1} nhát**, mỗi nhát {e2 × Máu tối đa} sát thương vật lý; mỗi nhát là một hit nội tại được thử Choáng. |
| R | Rạng Đông | Thường | {r0} | Mọi tướng địch | **{r1} đợt**, mỗi đợt gây {r2 × Máu tối đa} sát thương phép lên mọi tướng địch; mỗi hit được nội tại thử Choáng. Không Choáng chắc chắn. |

## Tham số

Nguồn số duy nhất: `BALANCE.solenne` trong `packages/shared/src/content/balance.ts`.

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 500 / 64 / 0 / 35 / 33 | Không còn Giáp nội tại Dawnplate |
| p1 / p2 | 15% / 1,0 | Xác suất mỗi lần thử của đồng minh / số lượt Choáng |
| p3 | 2% | Sát thương thêm lên địch đang Choáng, theo Máu tối đa của Solenne (500 Máu: +10 mỗi hit) |
| p4 | 2,0 | Hệ số xác suất cho hit của chính Solenne (15% × 2 = 30%) |
| p5 | 3,0 | Số hit đầu được thử trên mỗi mục tiêu trong mỗi lần tung chiêu hoặc đánh thường |
| q0 / q1 | 25 / 1,0 | Mana / lượt Choáng |
| e0 / e1 / e2 | 25 / 3,0 / 3% | Mana / số nhát / sát thương mỗi nhát theo Máu tối đa (500 Máu: 15) |
| r0 / r1 / r2 | 60 / 2,0 / 4% | Mana / số đợt / sát thương phép mỗi hit theo Máu tối đa (500 Máu: 20) |

## Ví dụ và cân bằng Q/E

Mục tiêu chuẩn: Giáp 32, Kháng 32, chưa Choáng. Solenne chưa đồ, Giáp 35.

| Tình huống | Kết quả |
|---|---|
| Q lên kẻ đối diện | **0** sát thương, Choáng 1 lượt chắc chắn, không thử xác suất |
| E trả lời đòn đánh | 3 nhát × làm tròn 15 × 100 / 132 = **11** vật lý; mỗi nhát thử 30%: ít nhất một Choáng 1 − 0,7³ = **65,7%**; Choáng thì đòn đánh hụt |
| R lên năm tướng địch | Mỗi tướng địch: 2 × làm tròn 20 × 100 / 132 = **30** phép; ít nhất một Choáng 1 − 0,7² = **51%** mỗi tướng; Choáng ở đợt 1 thì hit đợt 2 nhận thêm 10 |
| Hit chuẩn 100 vào địch đã Choáng | Từ bất kỳ nguồn nào: **110** (Solenne 500 Máu) |

**Q và E ngang giá 25 mana theo giá trị tiện ích**: Q chắc chắn chặn một hành động của kẻ đối diện, E có 65,7% chặn đúng mắt xích
đang nhắm mình và thêm 33 sát thương. Cần theo dõi bằng trận thực.

Một đồng minh có ba lần thử 15% trên một mục tiêu: ít nhất một lần Choáng là 1 − 0,85³ = **38,6%**; hit thứ tư trở đi trên cùng mục
tiêu không thử nữa trong cùng chiêu/đòn đánh. Hit kích Choáng chưa hưởng sát thương thêm nếu địch chưa Choáng trước hit đó. Địch đã Choáng vẫn có thể
bị thử lại; thời hạn dùng luật làm mới của engine (lấy thời hạn lớn hơn), không cộng vô hạn số lượt.

## Chuỗi, Quick và đặc quyền tank

- **E không phải negate riêng.** Một nhát đâm kích Choáng trước khi mắt xích địch giải quyết thì mắt xích đó hụt. Nếu kháng Choáng,
  Táo Malus ăn Choáng hoặc hiệu ứng gỡ Choáng trước lúc đó, mắt xích vẫn chạy. Câm Lặng/Choáng trên người tung E cũng có thể khiến E hụt.
- **Điều kiện E:** đòn đánh hoặc chiêu `oneEnemy`/`opposite` đang nhắm người tung; không đáp chiêu toàn bàn, phép không có tướng
  tung hay mắt xích trigger. Đánh đồng minh khác không tự mở E.
- **Câu chiêu của tank giữ nguyên:** một chiêu `oneEnemy` nhắm đồng minh đường kề bị kéo về tank đủ điều kiện một lần mỗi lượt;
  mục tiêu trên Chuỗi đổi ngay, nên E được đáp. Đòn đánh và chiêu vùng không bị đặc quyền này kéo.
- **Q và E là Quick**, dùng được trong lượt địch. R là chiêu thường, không chọn mục tiêu (`allEnemies`): hai đợt, đợt hai bỏ qua
  tướng đã bị hạ ở đợt một; token không nhận hit.

## Copy, cướp và tái chế

- **Mirri copy R:** trả 60 + 20 = **80** mana; hai đợt lên mọi tướng địch, sát thương theo Máu tối đa **của Mirri**.
  Copy không mang theo nội tại Solenne, nên không có lần thử Choáng nào từ copy.
- **Cướp Q/E/R:** dùng người tung hiện tại; Q Choáng kẻ đối diện người đó, E đâm người tung mắt xích đang nhắm người đó.
  Sát thương mượn tính theo Máu tối đa của người tung.
- **Tái chế:** `ctx.status` bỏ khống chế: Q tái chế không làm gì; E và R giữ sát thương.
  Nếu đội người tung có Solenne thật thì nội tại của nàng là nguồn riêng, không phải nội tại được copy theo lá.
- **Nội tại là aura của Solenne sống:** khuếch đại mọi nguồn, kể cả sát thương chuẩn và phép không có tướng tung, lên tướng địch
  đang Choáng. Không khuếch đại sát thương vào đồng minh hay token. Solenne chết thì aura dừng.

## Điểm yếu

E cần có mắt xích hợp lệ nhắm mình; chiêu vùng và phép không mở phản ứng này. Gỡ/kháng Choáng phá được cả khoá hành động lẫn
sát thương thêm. Sát thương chiêu thấp, cần đồng đội tận dụng khoảng khoá.

## Code và kiểm chứng

`content/heroes/solenne.ts`, `content/heroes/solenne.test.ts`, số trong `content/balance.ts`.
Test bao phủ Q Quick Choáng chắc chắn, E ba nhát (mỗi nhát thử Choáng, nhát Choáng làm đòn đánh hụt, điều kiện, câu chiêu),
R hai đợt lên cả năm tướng địch và thử Choáng trên cả năm, xác suất x2 của Solenne, sát thương thêm, giới hạn theo mục tiêu,
chiêu lồng, Mirri copy, cướp và tái chế.

**P gây Choáng:** engine cấp `actionId` và `hitIndex` trên `damageDealt`, đếm riêng các hit gây mất Máu **trên mỗi tướng địch**
trong mỗi lần tung chiêu/đánh thường. P thử đúng ba hit đầu trên mỗi mục tiêu, kể cả lần thử thất bại; Khiên chặn hết, token và phép không có
tướng nguồn không tính. Chiêu lồng có định danh riêng rồi khôi phục bộ đếm ngoài; loạt mảnh phản cùng một định danh, gồm cả
sát thương nội tại lồng trong loạt đó. Mỗi đợt dấu tên trễ là một hành động riêng. Test kiểm giới hạn, RNG, chiêu lồng và tương tác
với Lirien/Sylvaren. Không có trần tầng hay hạn mức mỗi lượt.

## Art

Màu: hồng cam bình minh, vàng hồng, trắng. Giáp hiệp sĩ vàng hồng, khiên tròn mặt trời mọc, kiếm ngắn. Khác tông vàng trắng của Aurelle.
Card: `art/solenne/final/card.jpg`.
