# Zephyra, the Gale Sylph

Tinh linh gió, trợ thủ che Khiên và tăng Tốc Đánh cả đội. Thay Janna của source cũ (`starci-league-2`, hero `janna`): giữ cơ chế
Gió Thuận, Q đổi Khiên thành sát thương, E Mắt Bão và R che cả đội; tên, hình và chiêu là của mình. Vũ khí: gậy lông vũ và gió.

**Lối chơi (bám kit cũ, cân bằng sau): gió nuôi Khiên, Khiên nuôi gió.** Mỗi Khiên phe Zephyra nhận (của nàng hay của đồng đội) đều
góp vào **Gió Thuận** (không trần). Gió Thuận làm mọi Khiên sau **dày hơn**, và tướng mình nào còn Khiên thì **đánh nhanh hơn**. Zephyra
không đánh mạnh: nàng giữ mana để **trả lời**. Địch nhắm một đồng minh thì E che Khiên cho người đó và gắn **Mắt Bão**, biến Khiên thành
Công và Phép; địch dồn cả đội thì R che và hồi cả đội. Khi phe mình dày Khiên, Q **Gale Burst** gom tổng Khiên thành một cú gió đánh
và Choáng một địch, mà không tiêu Khiên. Khác Malus (Khiên nổ) và Seluna (hồi lớn): Zephyra biến Khiên thành sức đánh của cả đội.

Vai: **Trợ thủ** (đánh thường 100% Công, sát thương phép, đánh kẻ đối diện) · Máu 350 · Công 67 · Phép 0 · Giáp 28 · Kháng 29 ·
Tốc Đánh 100%. Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung.
Luật chung: Q luôn yếu hơn E; không có trần tích lũy; số đếm theo đơn vị X,Y. Một đơn vị Choáng = một lượt của bên bị Choáng.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Tailwind | | | | Mỗi **{p1} Khiên** các tướng phe Zephyra nhận (từ bất kỳ nguồn nào, tính cả phần Gió Thuận cộng thêm): **+1 Gió Thuận**. Mỗi Gió Thuận: Khiên mới của tướng mình **+{p2}**; tướng mình còn Khiên **+{p3} Tốc Đánh**. Không trần; Zephyra bị hạ mất **{p4}** số Gió Thuận |
| Q | Gale Burst | thường | {q0} | 1 địch | {q1 + q2 × Phép} + **{q3} tổng Khiên** đang có của phe mình thành sát thương phép, rồi **Choáng {q4 + q5 × Phép} đơn vị** (X,Y). **Không tiêu Khiên** |
| E | Eye of the Storm | **Quick khi đồng minh bị nhắm** | {e0} | đồng minh đang bị nhắm | Khi đòn đánh hoặc chiêu của địch nhắm một tướng mình (kể cả Zephyra): tướng đó nhận {e1 + e2 × Phép} Khiên và **Mắt Bão** |
| R | Sky Embrace | **Quick khi đồng minh bị nhắm** | {r0} | cả đội | Khi đòn đánh hoặc chiêu của địch nhắm ít nhất một tướng mình: mọi tướng mình nhận {r1 + r2 × Phép} Khiên, rồi hồi Máu bằng **{r3}** lượng Khiên đó |

**Mắt Bão (`zephyra.eye`, trạng thái mới).** Nằm trên tướng nhận E. Trong khi còn Khiên, tướng mang **+Công và +Phép bằng {e3} Khiên
đang có** (Khiên mòn thì phần cộng giảm theo, Khiên dày lên thì tăng theo). Khiên vỡ hoặc tướng mang bị hạ thì Mắt Bão hết. Không
phải khống chế. Ai tung E cũng gắn được (Zephyra, kẻ cướp lá E).

E và R không dùng chủ động được: chỉ nối vào chuỗi khi mắt xích trên cùng là của địch và nhắm tướng mình (bỏ "dùng chủ động" của kit
cũ, theo luật V3 "Quick chỉ cho chiêu phản ứng"). Trợ thủ nhận Q và E khi ra sân lần đầu là luật vai (`rules.ts`), không ghi ở đây.

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 350 / 67 / 0 / 28 / 29 | Chỉ số gốc (Giáp cũ 26 nâng lên 28 cho đúng dải V3) |
| Tốc Đánh | 100% | Tốc Đánh gốc |
| p1 | 150 | Khiên phe nhận cho 1 Gió Thuận |
| p2 | 6% | Mỗi Gió Thuận: Khiên mới của tướng mình dày thêm |
| p3 | 8% | Mỗi Gió Thuận: Tốc Đánh cộng cho tướng mình còn Khiên |
| p4 | 50% | Phần Gió Thuận mất khi Zephyra bị hạ |
| q0 | 25 | Mana của Q |
| q1, q2 | 40, 0,4 | Q: sát thương gốc, hệ số Phép |
| q3 | 25% | Q: phần tổng Khiên của phe thành sát thương |
| q4, q5 | 0,6, 0,002 | Q: số đơn vị Choáng (X,Y), hệ số Phép |
| e0 | 25 | Mana của E |
| e1, e2 | 70, 0,6 | E: Khiên gốc, hệ số Phép |
| e3 | 30% | Mắt Bão: phần Khiên đang có thành Công và Phép |
| r0 | 60 | Mana của R |
| r1, r2 | 60, 0,6 | R: Khiên gốc mỗi tướng, hệ số Phép |
| r3 | 50% | R: phần Khiên thành Máu hồi |

Khi code, các số này vào `BALANCE.zephyra` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Mọi số lấy nguyên từ `janna.data.ts` (thầy dặn bám kit cũ, cân bằng sau). Riêng p4 (mất một nửa khi bị hạ) là luật cũ viết cứng, nay
thành tham số.

Q yếu hơn E: đầu ván Q chỉ 40 sát thương (phe chưa có Khiên) và Choáng 60% cơ hội, E là 70 Khiên cộng Mắt Bão, cùng giá 25. Q lớn dần
theo Khiên cả phe: phe có 300 Khiên thì Q 115, ngang một E. Cần xem lại khi cân bằng (xem cuối thẻ).

## Ví dụ (Phép 0, chưa tính Giáp và Kháng)

**Gió Thuận tích thế nào.** Đội 3 tướng. Lượt 1, địch đánh xạ thủ phe mình: Zephyra E, xạ thủ nhận 70 Khiên (70 vào bộ đếm). Lượt 2,
địch dồn cả đội: R, mỗi tướng 60 Khiên, 180 nữa: tổng 250, được **1 Gió Thuận**, dư 100. Mỗi lượt có một E hoặc R thì khoảng 1 Gió
Thuận mỗi lượt.

| Gió Thuận | E (Khiên / Mắt Bão) | R mỗi tướng (Khiên / hồi) | Tốc Đánh tướng còn Khiên | Một lá Đánh thường của xạ thủ Công 80 |
|---|---|---|---|---|
| 0 | 70 / +21 Công, +21 Phép | 60 / 30 | 100% | 1 phát × 120 = 120 |
| 5 | 91 / +27 | 78 / 30 | 140%: 1 phát chắc + 40% phát 2 | trung bình 168 |
| 10 | 112 / +34 | 96 / 30 | 180%: 1 phát chắc + 80% phát 2 | trung bình 216 (thêm Mắt Bão +34 Công: 171 mỗi phát, trung bình 308) |

R hồi theo Khiên gốc 60 (trước Gió Thuận), nên phần hồi không đổi.

- **Gale Burst sau một lượt che:** phe mình còn 96 × 3 = 288 Khiên sau R ở 10 Gió Thuận. Q gây 40 + 0,25 × 288 = 112 sát thương phép
  và 60% Choáng kẻ đó 1 lượt. Khiên vẫn còn nguyên để đỡ đòn và nuôi Tốc Đánh.
- **Mắt Bão mòn dần:** xạ thủ có 112 Khiên (+34 Công). Địch đánh vào 50, còn 62 Khiên: phần cộng còn 19. Khiên vỡ thì hết.

## Khi bị copy hoặc bị cướp

- **Gió Thuận là nội tại của Zephyra:** chỉ đếm Khiên phe Zephyra nhận và chỉ cộng cho phe nàng. Chiêu mượn không làm dày Khiên phe
  kẻ mượn, không cho Tốc Đánh.
- **Mirri copy Sky Embrace** (Zephyra đứng đối diện Mirri): giá 60 + 20 = 80 mana, và chỉ dùng được đúng lúc R dùng được: khi địch
  đang nhắm một tướng phe Mirri. Chiêu đọc max(Công, Phép) của Mirri (62): mỗi tướng phe Mirri nhận (60 + 0,6 × 62) × 1,2 = 117 Khiên
  và hồi 58. Đây là một cú cứu cả đội cho phe Mirri.
- **Clasp cướp Q:** Gale Burst đọc tổng Khiên **phe Clasp**, trả từ bể phe Clasp. **Clasp cướp E:** chỉ dùng được khi địch (phe
  Zephyra) nhắm đồng minh của Clasp; người đó nhận Khiên và Mắt Bão (Mắt Bão chạy cho mọi người mang).
- **Cinderclaw tái chế Q** (đồng đội): Gale Burst gây đủ sát thương nhưng **không Choáng**. E và R tái chế vẫn phải chờ địch nhắm tướng
  mình; Mắt Bão không phải khống chế nên vẫn gắn.

## Vì sao chọn Zephyra (why pick me)

1. **Khiên thành sức đánh.** Mắt Bão cho Công và Phép theo Khiên; Gió Thuận cho tướng còn Khiên đánh nhanh dần, không trần. Ghép với
   xạ thủ (Pyrra, Krillmaw) là thêm phát bắn mỗi lá Đánh thường.
2. **Trả lời đúng lúc.** E chặn đòn dồn lên một đồng minh, R cứu cả đội khi địch tung chiêu lớn. Đối thủ luôn phải đoán Zephyra còn
   giữ mana không.
3. **Cả đội cùng tích.** Khiên của Malus, Aurelle hay bất kỳ ai phe mình cũng nuôi Gió Thuận: đội nhiều Khiên thì Zephyra càng mạnh.
4. **Q không tốn Khiên:** che xong vẫn đánh và Choáng được bằng chính lớp Khiên đó.

## Điểm yếu và cách khắc chế

- **Sát thương thấp ngoài Q**, và Q yếu khi phe mình chưa có Khiên.
- **Phải giữ mana:** E 25, R 60 chỉ dùng được khi địch nhắm tướng mình. Địch không đánh vào thì mana nằm im.
- **Mất nửa Gió Thuận khi bị hạ**, Máu 350: dồn Zephyra trước khi Gió Thuận lớn.
- **Vết Thương Sâu** làm Khiên nhận vào chỉ còn một nửa (Gió Thuận tích chậm hẳn). **Cô Lập** chặn Khiên từ đồng minh.
- **Phá Khiên** là phá luôn Mắt Bão và Tốc Đánh: dồn sát thương lớn một lần thay vì rải. Clasp cướp R thì không được (chỉ cướp Q, E),
  nhưng Mirri copy R thành cú cứu cho phe mình.

## Code

Đã code: `packages/shared/src/content/heroes/zephyra.ts`, số trong `BALANCE.zephyra`, test ở `zephyra.test.ts` (5 test: Q đọc Khiên
không tiêu, Gió Thuận làm dày Khiên và tích tầng, E Quick với Mắt Bão mòn và hết khi Khiên vỡ, R Quick cứu cả đội, Tốc Đánh theo Gió
Thuận).
- **Gió Thuận** là stack `zephyra.tailwind` trên Zephyra, phần dư dưới {p1} ở `zephyra.shieldAcc`. Engine không có sự kiện "nhận Khiên",
  nên nội tại so Khiên mỗi đồng minh với lần nhìn trước (`zephyra.seen.<uid>` trên đồng minh) ở **mọi sự kiện**: Khiên tăng là Khiên
  nhận, được cộng ngay {p2} mỗi Gió Thuận rồi tính vào bộ đếm. Vì vậy phần dày thêm vào ngay sau chiêu (sự kiện `skillResolved`), không
  phải trong lúc chiêu chạy. Tướng mình đang Cô Lập không được phần dày thêm.
- **Tốc Đánh {p3} mỗi Gió Thuận:** engine đọc `base.attackSpeed`, mà Rinka và Pyrra ghi đè chỉ số này, nên phần thêm được tung
  **riêng** thành phát đánh thêm (X,Y) ngay sau đòn đánh của tướng mình còn Khiên (sự kiện `basicAttack`). Trung bình số phát như
  cộng thẳng vào Tốc Đánh, nhưng không gộp phần lẻ (130% gốc + 80% không thành 2 phát chắc + 10%). Mỗi phát thêm = Công × hệ số vai,
  không tính hệ số 66% của đòn không lá của Đấu sĩ và không tính `damageScale` của câu trả lời Quick trên đòn đó.
- Nội tại chỉ chạy khi Zephyra **còn sống** (engine chỉ gọi `onEvent` cho tướng sống): Khiên nhận lúc nàng chờ hồi sinh không tính,
  Tốc Đánh tạm tắt.
- **Q** `oneEnemy`: cộng Khiên mọi tướng sống phe người tung, không tiêu. Choáng `rollCount(q4 + q5 × Phép)` lượt; ra 0 thì không Choáng.
- **E** `oneAlly`, giá `null` (lá mờ) trừ khi đồng minh được chọn nằm trong `aimedAtSide`: mọi đòn đánh hoặc chiêu của địch nhắm nó
  (kit cũ chỉ cho "nhắm đúng 1 tướng"; nay chiêu nhắm nhiều tướng cũng được, mỗi lần một người).
- **Mắt Bão** là trạng thái `zephyra.eye` (đăng ký trong plugin `heroes`). Phần cộng Công/Phép = round({e3} × Khiên) nằm thẳng trên
  `base.ad`/`base.ap` dưới dạng phần chênh có ghi lại (`zephyra.eyeBonus`, như Linh Hồn của Mordrek), tính lại ở mọi sự kiện bởi Mắt
  Bão và nội tại. **Cần engine:** `kill` xoá trạng thái mà không gọi hook của chúng, nên nếu tướng mang Mắt Bão chết lúc không còn
  Zephyra sống và không còn ai mang Mắt Bão, phần cộng nằm lại tới khi một trong hai thấy nó (tướng hồi sinh có thể giữ Công thừa vài
  lượt). Một hook `onRemove` của trạng thái, hoặc chỉ số cộng thêm do engine tính (không ghi vào `base`), sẽ bỏ được chỗ hở này.
- **R** `allAllies`, giá `null` trừ khi `aimedAtSide` có ít nhất một tướng phe người tung. Hồi = {r3} × Khiên gốc (trước Gió Thuận và
  trước Vết Thương Sâu, như kit cũ). Mirri copy R cũng phải chờ điều kiện này (Copycat đọc giá R).
- Lệch kit cũ: Giáp 26 thành 28 (dải V3); E và R bỏ "dùng chủ động"; R đổi điều kiện Quick từ "chiêu nhắm nhiều tướng" thành "địch
  nhắm một đồng minh"; bỏ giới hạn 2 E mỗi lượt (V3 không có giới hạn lá). Không lệch số nào so với bảng.

## Art

Màu: xanh trời, trắng, bạc. Tóc như mây, tai nhọn, váy lụa bay, gậy lông vũ. Card: `art/zephyra/final/card.jpg`.
