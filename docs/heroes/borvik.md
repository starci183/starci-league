# Borvik, the Glacier Bear

**Thầy duyệt 02/12/2026 — thuần bảo kê.** Gấu trắng chiến binh mang khiên sông băng khổng lồ, vai **Đỡ đòn**.

**USP: lá chắn của cả đội — tank duy nhất nhận đòn thay đồng minh ở bất kỳ đường nào; mỗi đòn nhận khiến hắn cứng hơn.**
Borvik không gây Choáng, không đặt Dấu Băng, không tăng Giáp cho cả đội. Choáng thuộc Solenne; tăng Giáp đội thuộc tank đá.

## Lối chơi

Ngay cả lượt không tung chiêu, **Song Giáp** nhận thay **20%** mỗi hit địch vào đồng minh ở hai đường kề Borvik.
Phần nhận thay đi qua Giáp/Kháng và Khiên của hắn, rồi cho 1,0 Song Giáp; đồng minh đường xa không được nội tại bảo vệ.
Dựng **Tường Băng** lên một đồng minh khác, ở bất kỳ đường nào, trước lượt địch: người đó nhận **Khiên Băng** dày theo số Song Giáp của Borvik,
và mỗi hit địch Khiên Băng đỡ cũng cho Borvik Song Giáp như thể hắn tự nhận. Khi một đồng minh ở bất kỳ
đường nào bị nhắm riêng, nối **Đứng Sau Tôi** để kéo cả mắt xích sang mình ở 60% và nhận Khiên trước đòn. **Pháo Đài Băng** bảo vệ
mọi đồng minh khác trước mọi hit của địch, nhận thay ở 50% và giữ Borvik ít nhất 1 Máu tới lượt sau. Không chiêu nào gây sát thương.
Mỗi hit thực sự tới Borvik, kể cả hit Khiên đỡ hết hay hit nhận thay, cho 1,0 Song Giáp. Đội cần giữ mana chung cho E;
Q dựng sẵn một lá khiên cho một người, E cứu một người đúng lúc, R chống một lượt dồn lực.

Máu 500 · Công 64 · Phép 0 · Giáp 35 · Kháng 34. Đặc quyền tank giữ nguyên: câu chiêu `oneEnemy` nhắm đồng minh đường kề
một lần mỗi lượt, và xạ thủ địch phải đánh thường tank sống, nhắm được. Lá chiêu đến từ luật rút, không nằm sẵn trong bộ bài.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Song Giáp · Twin Armor | liên tục | — | bản thân và đồng minh hai đường kề | Đồng minh ở hai đường kề chịu ít hơn **{p1}** từ mỗi hit địch; phần đó chuyển sang Borvik, qua phòng thủ và Khiên của hắn. Mỗi hit nhận, trực tiếp hoặc nhận thay: thêm **{p3} đơn vị Song Giáp**, không trần; mỗi đơn vị **+{p4} Giáp và +{p4} Kháng** cho riêng Borvik. Khi bị hạ, mất {p5} số tầng, làm tròn xuống phần mất; không nhận thay khi đang bị hạ. |
| Q | Tường Băng | thường | {q0} | một đồng minh khác, mọi đường; không phải Borvik, không phải token | Đồng minh đó nhận **Khiên Băng {q1 + q2 × Song Giáp của người tung lúc tung}**, tới đầu lượt kế tiếp của người tung. Mỗi hit địch mà Khiên Băng đỡ, một phần hay trọn vẹn: người tung nhận thêm **{p3} Song Giáp**. Không sát thương, không khống chế. |
| E | Đứng Sau Tôi · Bulwark | Quick khi địch chọn đúng một đồng minh khác | {e0} | bản thân, đáp mắt xích địch | Chuyển đòn đánh thường hoặc chiêu đơn mục tiêu đó sang người tung ở **{e1}** sát thương; trước khi đòn tới, nhận **{e2 + e3 × Máu tối đa + e4 × Giáp} Khiên**. Không thêm tầng khi chỉ tung E. |
| R | Pháo Đài Băng | thường | {r0} | bản thân, bảo vệ đồng minh khác mọi đường | Tới đầu lượt kế tiếp của người tung, mọi hit địch vào đồng minh khác chuyển hoàn toàn sang người tung ở **{r1}** sát thương; sát thương không thể đưa người tung xuống dưới **1 Máu**. |

## Tham số

Mọi số cân bằng nằm trong `BALANCE.borvik`, `packages/shared/src/content/balance.ts`.

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 20% | Phần hit địch nhận thay đồng minh ở hai đường kề, luôn hoạt động khi Borvik còn sống |
| p3 | 1,0 | Song Giáp mỗi hit tới Borvik; số đếm dùng X,Y |
| p4 | 1,5 | Giáp và Kháng riêng Borvik mỗi tầng |
| p5 | 50% | Tầng mất khi bị hạ, giữ luật cũ; không mất khi R giữ 1 Máu |
| q0 | 25 | Mana Q |
| q1, q2 | 100; 4 | Khiên Băng = q1 + q2 × số Song Giáp của người tung lúc tung (chụp một lần, lúc Q giải quyết) |
| e0, e1 | 25; 60% | Mana E; sát thương mắt xích chuyển sang người tung |
| e2, e3, e4 | 40; 0,06; 0,5 | Khiên E: gốc + hệ số Máu tối đa + hệ số Giáp |
| r0, r1 | 55; 50% | Mana R; sát thương hit nhận thay |

**Q/E ngang giá trị bảo vệ mục tiêu (Q = E, lượt cân bằng đầu, bắt đầu từ 1):** theo cách đo đáp trả của `docs/BALANCE.md`, E đáp một
hit 140 chuẩn: cứu **140 Máu đồng minh** và còn **4 Khiên**, tổng **144** cho 25 mana. Q cũng 25 mana và cho Khiên Băng
**100 + 4 × Song Giáp**. Giả định giữa trận Borvik có **10 Song Giáp** (khoảng 10 hit đã nhận, thấy được sau vài lượt): 100 + 4 × 10 = **140**,
lệch E **2,8%**. Không tầng thì Khiên Băng chỉ 100; 25 tầng thì 200. Số tầng không trần nên Khiên Băng cũng không trần, đúng luật không đặt trần; mỗi tầng thêm 4 Khiên. Đây là giá trị cứu đồng minh,
chưa tính Song Giáp Q cho thêm khi đỡ hit. Khiên Băng không xóa hit như E (E còn xóa 40% hit), nên một đòn to hơn Khiên Băng vẫn xuyên qua phần dư.
Số này là lượt đầu, sẽ chỉnh qua `balance`; không đặt trần để ép bằng nhau.

## Ví dụ (chưa đồ)

- **Không tung chiêu:** Borvik đứng đường 2, đồng minh ở đường 1 và 3 mỗi người bị đánh 140 vật lý. Mỗi đồng minh Giáp 32
  nhận 112 trước Giáp, mất **85 Máu** thay vì 106. Borvik nhận hai phần 28 qua Giáp 35 rồi 36,5, mỗi phần mất **21 Máu**:
  từ 500 còn **458 Máu**, được **2,0 Song Giáp**, thành Giáp **38**, Kháng **37**. Chỉ mất 8,4% Máu tối đa để che hai hit này;
  không tăng chỉ số đội, không tốn mana, không cần lá chiêu. Đồng minh đường 0 và 4 chịu nguyên hit. Nội tại vẫn có thể khiến
  Borvik bị hạ khi nhận quá nhiều hit; ngay sau đó các hit khác không còn được chia.
- **Q:** Borvik có **10 Song Giáp**, tung Tường Băng lên đồng minh đường 4. Khiên Băng = 100 + 4 × 10 = **140**, mana 25. Địch đánh
  đồng minh đó 100 chuẩn: Khiên đỡ hết, đồng minh **không mất Máu**, Khiên Băng còn **40**, Borvik nhận **1,0 Song Giáp** (11, Giáp +1,5 và Kháng +1,5).
  Borvik không mất Máu, không nhận hit. Q không gây sát thương và không khống chế.
- **Q, Khiên bị đòn lớn phá:** cùng Khiên Băng 140, địch đánh 200 vật lý vào đồng minh Giáp 32: 200 × 100/132 = 151,5, làm tròn **152**.
  Khiên Băng đỡ **140**, 12 còn lại vào Máu: đồng minh mất **12 Máu**. Hit này được đỡ một phần nên vẫn cho Borvik **1,0 Song Giáp**.
  Khiên Băng hết; hit sau không còn gì để đỡ nên không cho thêm Song Giáp.
- **Q qua Kháng:** 140 phép vào đồng minh Kháng 32 còn 106 sau Kháng; Khiên Băng đỡ **106**, còn **34**. Khiên Băng đỡ sát thương sau phòng thủ của đồng minh, như mọi Khiên.
- **Q, tung lại:** đồng minh còn Khiên Băng 34, Borvik đã có 12 Song Giáp, tung Q lên chính người đó: Khiên Băng cũ mất cả phần dư, Khiên mới
  = 100 + 4 × 12 = **148**, không phải 34 + 148. Tung lên đồng minh khác thì người cũ giữ Khiên Băng của mình; mỗi đồng minh chỉ giữ một.
- **E:** một hit 140 chuẩn nhắm đồng minh đường xa. Khiên tới trước: 40 + 0,06 × 500 + 0,5 × 35 = 87,5, làm tròn **88**.
  Borvik chịu 140 × 60% = **84**, còn **4 Khiên**, không mất Máu; đồng minh không mất gì. Hit cho **1,0 Song Giáp** sau khi tới,
  Giáp **36,5**, Kháng **35,5**. Hit bị vô hiệu trước khi tới không cho tầng.
- **R:** Borvik còn 20 Máu, một đồng minh bị đánh 200 chuẩn: Borvik nhận 100 nhưng chỉ mất **19**, còn **1 Máu**. Hit tiếp theo
  vẫn được nhận thay ở 50%, vẫn cho Song Giáp kể cả không mất thêm Máu. Đồng minh không mất Máu. Hết hiệu lực, hit sau có thể hạ hắn.
- **Tích lũy:** 30,0 hit tới = 30,0 Song Giáp: Giáp **80**, Kháng **79**; không tăng phòng thủ đồng đội. Nếu bị hạ, mất 15,0 tầng,
  còn Giáp **57,5**, Kháng **56,5**. R không gây sát thương, không đặt Choáng.

## Chain, Quick và câu chiêu tank

- Q/R là chiêu thường: tung ở Main Phase của mình khi chuỗi rỗng; đối thủ được đáp Quick trước khi hiệu lực bắt đầu.
  Q chọn đúng một đồng minh khác còn sống (mọi đường, không chọn mình, không chọn token); chọn sai thì không tung được, không mất mana.
  Hiệu lực R còn qua End Phase và lượt đối thủ, gỡ ở `turnStart` của chính người tung, trước Standby; Khiên Băng của Q cũng gỡ lúc đó, cùng phần Khiên Băng chưa dùng
  (Khiên khác trên người đó giữ nguyên). R chết thì hiệu lực mất; Q thì Khiên Băng ở lại trên đồng minh nhưng không còn cho tầng.
- E chỉ đáp mắt xích trên cùng của địch: đánh thường, `oneEnemy` hoặc `opposite`, chọn đúng một **tướng đồng minh khác**.
  Không đáp spell, trigger, chiêu rải dù hiện chỉ còn một mục tiêu, hit nhắm mình, hit nhắm token hay mắt xích của phe mình.
  Không kiểm khoảng cách đường; không tiêu hoặc khôi phục quyền câu chiêu tank.
- Câu chiêu tank xảy ra ngay khi địch chơi lá `oneEnemy` vào đường kề. Nếu đã kéo sang Borvik, E không còn hợp lệ vì đòn đang
  nhắm hắn. Nếu quyền câu đã dùng hoặc đồng minh ở xa, E vẫn hoạt động. Chiêu `opposite` đã được engine giữ mục tiêu chuyển hướng.
- E đổi **cả mắt xích**: sát thương và trạng thái của nó tới người nhận thay; không xóa khống chế. Khiên giải trước hit do LIFO.
  Nếu người nhận thay chết trước mắt xích địch, engine dùng mục tiêu gốc với hệ số của E còn trên mắt xích.
- R chuyển **sát thương từng hit**, không đổi mục tiêu chiêu và không chuyển trạng thái. R nhận cả đánh thường,
  chiêu, hit phụ có nguồn địch và sát thương spell địch không có tướng nguồn. Không bảo vệ token ở ô triệu hồi.
- Khiên Băng là Khiên thường: nó đỡ mọi loại sát thương như Khiên khác, nhưng chỉ phần Khiên Băng chưa dùng mới cho tầng. Khiên khác trên đồng minh không cho tầng.
  Mỗi hit được đỡ cho một lần X,Y tầng, kể cả hit đỡ một phần; hit tới sau khi Khiên Băng đã hết không cho tầng.
- Nội tại nhận đánh thường, chiêu đơn/nhiều mục tiêu và hit spell địch như R, chỉ ở đường kề hiện tại (chênh chỉ số đường đúng 1).
  Không nhận hit cùng phe, khoản trả Máu hay hit vào token ở ô triệu hồi. Không mở hay tìm đường trống; ở mép chỉ có một đường kề.
- R ưu tiên hơn nội tại trên hit đồng minh: chỉ chia một lần, không cộng 20% vào 50%. Hết R, nội tại tiếp tục.
  Hit đã nhận thay không chuyển tiếp giữa các lá chắn. Nếu nhiều người mượn cùng bảo vệ,
  chọn người còn sống đầu tiên theo thứ tự đơn vị, ưu tiên R. Không có giới hạn số hit hoặc số tầng trong lượt.
- Mù, né, vô hiệu trọn hit không cho tầng; Khiên hấp thụ hết vẫn cho tầng. Song Giáp tăng **sau hit**, giúp hit kế tiếp.
  R bảo vệ trước sát thương; hiệu ứng hành quyết gọi thẳng `kill` không phải sát thương và không được chặn bởi sàn Máu.

## Copy, cướp và tái chế

- **Mirri copy R:** chính Mirri nhận hit thay đồng minh phe Mirri ở 50%, giữ 1 Máu tới đầu lượt kế tiếp của Mirri;
  không mượn Song Giáp. Bắt Chước giữ quy tắc Quick và giá R gốc + 20 = **75 mana**.
- **Cướp Q:** người cướp tung Khiên Băng lên một đồng minh khác của mình, theo Song Giáp của chính hắn, tức 0 cho người không phải Borvik: chỉ **q1 = 100**,
  và không ai nhận tầng khi Khiên Băng đỡ hit (Song Giáp chỉ thuộc nội tại Borvik). Bắt Chước, Vỏ tái chế giống vậy.
- **Cướp E:** kéo đòn sang chính kẻ cướp ở 60%, Khiên theo Máu tối đa và Giáp của kẻ cướp; không có tầng miễn phí.
- **Vỏ tái chế:** Q/E/R đều giữ bảo vệ vì không có khống chế. Giảm giá do luật Vỏ; các quy tắc nguồn, thời hạn và phe giống lá gốc.
- Chỉ nội tại Borvik mới tích Song Giáp. Người mượn nhận trạng thái kỹ năng, không nhận nội tại.

## Điểm yếu

Q chỉ che **một** đồng minh, phải dựng trước lượt địch, nên đòn dồn lực to hơn Khiên Băng vẫn xuyên qua, và địch tránh người được che
hoặc đánh người khác. Khiên Băng ban đầu mỏng khi chưa có Song Giáp. E cần đúng thời điểm và còn mana chung. Borvik bị Choáng/Câm Lặng thì không thể nối E;
R đã dựng và nội tại vẫn hoạt động. Nội tại có thể khiến hắn chết do nhận quá nhiều hit, và cả kit không giúp kết liễu địch.

## Code và kiểm chứng

`packages/shared/src/content/heroes/borvik.ts` sở hữu nội tại, Q/E/R và trạng thái Khiên Băng/Pháo Đài Băng. Engine chỉ thêm `shieldAbsorbed`
vào sự kiện `damageDealt` (phần Khiên thường đã đỡ), để Khiên Băng biết hit nào được đỡ. `borvik.test.ts` kiểm hit trực tiếp,
nhận thay không tung chiêu ở cả hai đường kề, đường xa không ảnh hưởng, dừng khi bị hạ, Khiên, miễn tử, thời hạn, ưu tiên R/nội tại,
Khiên Băng (lượng theo Song Giáp, tầng cho hit đỡ trọn và một phần, hết lượt Borvik, tung lại thay thế, cướp chỉ q1, không sát thương),
Q/E ngang giá trị, điều kiện Quick, đường xa, câu chiêu tank, copy/cướp/tái chế và không Choáng.

## Art

Màu: trắng, xanh băng, nâu da. Gấu trắng to lớn mặc giáp lông, cầm khiên sông băng khổng lồ. Card: `art/borvik/final/card.jpg`.
