# Mirri, the Looking-Glass Witch

Mèo phù thủy cầm gương. **Lối chơi (thầy chốt 30/11/2026, thay bản Gương 29/11):** Q/E rẻ, sát thương nhỏ, chủ yếu để câu R.
Mirri tung liên tục Q (5 mana) và E (10 mana); mỗi lá Q hoặc E chính nàng tung xong có 25% cơ hội mang 1 lá Copycat lên tay
(Wishing Glass). Copycat mới là đòn chính: copy chiêu cuối của kẻ đối diện và tung ngay. Câu đủ R rồi chọn đúng lúc copy R mạnh
nhất của địch là kỹ năng của người chơi Mirri.

Vai: **Pháp sư** · chỉ số ở bảng Tham số bên dưới.
Lá trong bộ: 8 Q, 8 E, 2 R (như mọi tướng). Mana trả từ **bể chung của phe** (tối đa 200, khởi đầu 80, +5 mỗi lượt).
Luật chung thầy chốt: **Q luôn yếu hơn E**.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Wishing Glass | | | | Khi tướng này tung xong một lá Q hoặc E của chính nó (chiêu mượn hoặc chiêu copy không tính): với xác suất {p1}, thêm lên tay 1 lá R của tướng này (lấy từ bộ bài nếu còn, không thì tạo lá mới) |
| Q | Hex Palm | thường | {q0} | **1 địch bất kỳ** | Chọn 1 tướng địch; gây {q1 + q2 × Phép} sát thương phép cho nó |
| E | Mirror Feast | thường | {e0} | **kẻ đối diện** | Chọn tướng đối diện tướng này; gây {e1 + e2 × Phép + e3 × Máu tối đa của nó} sát thương phép cho nó, rồi tướng này hồi {e4} số sát thương đã gây ra |
| R | Copycat | **Quick** (thầy chốt) | **giá R bị copy + {r0}** (thầy chốt) | kẻ đối diện | Nhanh: chọn tướng đối diện tướng này (không dùng được nếu không có tướng đó hoặc chiêu R của nó là Copycat); thi hành chiêu R của tướng đó ngay như chiêu của tướng này, chọn mục tiêu theo kiểu mục tiêu của chiêu gốc |

## Tham số (balance)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu | 340 | Máu tối đa |
| Công | 62 | Công gốc |
| Phép | 0 | Phép gốc, lên từ đồ |
| Giáp | 30 | Giáp gốc |
| Kháng | 34 | Kháng phép gốc |
| p1 | 0.25 | Số lá R nhận mỗi lần tung xong Q hoặc E, kiểu X,Y: 25% cơ hội nhận 1 lá |
| q0 | 5 | Mana của Q (15 → 5 ngày 30/11: Q/E là lá câu R) |
| q1 | 60 | Sát thương cơ bản của Q (125 → 60 ngày 30/11) |
| q2 | 0.25 | Tỉ lệ Phép của Q (25%; 50% → 25% ngày 30/11) |
| e0 | 10 | Mana của E (30 → 10 ngày 30/11) |
| e1 | 70 | Sát thương cơ bản của E (140 → 70 ngày 30/11) |
| e2 | 0.3 | Tỉ lệ Phép của E (30%; 60% → 30% ngày 30/11) |
| e3 | 0.04 | Sát thương thêm theo Máu tối đa mục tiêu (4%; 8% → 4% ngày 30/11) |
| e4 | 0.4 | Phần sát thương E gây ra mà Mirri hồi (40%, giữ nguyên: hồi theo tỉ lệ nên nhỏ đi cùng sát thương) |
| r0 | 20 | Mana cộng thêm vào giá R bị copy |

Buff/nerf: chỉ sửa số trong `packages/shared/src/content/balance.ts`.

Q và E chỉ đọc Phép (Phép gốc của Mirri là 0, lên từ đồ), để Q không bao giờ vượt E: E có mức cơ bản cao hơn (e1 > q1), tỉ lệ Phép
cao hơn (e2 > q2) và thêm % Máu tối đa (e3). E ≥ Q kể cả khi E đánh mục tiêu máu thấp.

Ví dụ không đồ (Phép 0):
- Q = 60. E lên Valbrand đầy máu (450) = 70 + 18 = 88, hồi 35. Cả hai chỉ cấu nhẹ: giá trị thật là lần quay 25% ra lá Copycat.
- 4 lá Q (20 mana) cho trung bình 1 lá Copycat. Q rẻ hơn E nên là lá câu chính; E dùng khi cần hồi máu trước mặt.
- Copycat copy Lirien Shardfall trúng 4 địch không có Lăng Kính. Chiêu mượn đọc max(Công, Phép) = 62: mỗi địch 95 + 0.6 × 62 = 132.

Lá Copycat câu được lấy từ bộ bài trước (bộ mỏng đi, không phình tay vô hạn); bộ hết lá R thì tạo lá mới, để lần quay trúng không
bao giờ trắng tay. Bot tự đấu cần đo tỉ lệ p1.

## Luật của Copycat

- **Giá** = giá R của tướng bị copy lúc đó + r0, trả từ bể chung. R gốc giá 0 (Valbrand) thì tốn r0. R có giá tự chọn (Aurelle Sunbeam chi 40–120): Mirri chọn mức chi như Aurelle, trả mức đó + r0.
- **Chỉ copy kẻ đối diện.** Không chọn địch khác.
- **Không dùng được** (lá mờ, không tốn lá): không có địch đối diện (đường trống hoặc tướng chết); hoặc chiêu bị copy là Copycat (Mirri gặp Mirri: chặn đệ quy, không phải danh sách loại trừ).
- **Số của chiêu copy** đọc từ balance của tướng gốc, như khi tướng gốc tung.
- **Mục tiêu của chiêu copy:** người chơi Mirri chọn lúc tung lá, theo kiểu mục tiêu của chiêu gốc. "Kẻ đối diện" trong chiêu gốc là kẻ đối diện **Mirri**; "phe mình" là phe Mirri.
- **Luật mượn** (`docs/ENGINE.md`): Công/Phép đọc max(Công, Phép) của Mirri; vật lý và phép thành phép, chuẩn giữ chuẩn; nội tại của tướng gốc không chạy; dấu trên mục tiêu (Lăng Kính, Phân Rã, Cô Lập) đọc được.
- **R khó khi bị copy** (các R còn lại chạy thẳng):

| R bị copy | Khi Mirri copy |
|---|---|
| Aurelle Sunbeam | Mirri chọn mức chi 40–120, trả mức đó + r0. Không cộng Ánh Sáng |
| Kaszhra Leaf Veil | Mirri Tàng Hình, né đòn đang nhắm, nhận **1 lá Leaf Reap tạm** (chiêu gốc, biến mất cuối lượt) |
| Malus Orchard Guardian | Cây non vào ô triệu hồi phụ của phe Mirri, đánh kẻ đối diện Mirri |
| Mordrek Last Rites | Đốt lá bộ đối thủ theo số của Mordrek; sát thương chuẩn đọc Hồn **của Mirri** (0) |
| Ravessa Emerald Lotus | Bỏ qua điều kiện "lượt này đã nhặt Dao" |
| Sangrath Demon Rebirth | **Mirri trả 50% Máu hiện tại của mình**, hoá quỷ 2 lượt (+50% sức mạnh thích ứng) |

R không gây sát thương (Zephyra, Seluna, Clasp, Kaszhra) vẫn đáng copy: để cứu đội hoặc khống chế.

## Vì sao chọn Mirri (why pick me)

1. **Nhiều chiêu cuối hơn mọi tướng.** Mỗi lá Q 5 mana là một lần quay 25% ra Copycat: Mirri cầm R thường xuyên hơn ai hết, và mỗi lá R là chiêu cuối mạnh nhất của kẻ đối diện.
2. **Quick bất kể lúc nào.** Copycat đánh giữa Chuỗi, trong lượt đối thủ: copy Avalanche Choáng cả bàn để mắt xích của địch hụt, hoặc copy chiêu hồi cả đội để cứu đồng minh. Không ai biết lá R trên tay Mirri sẽ thành gì.
3. **Q/E rẻ, sát thương nhỏ, chủ yếu để câu R.** Q 5 mana đánh mọi mục tiêu, E 10 mana đánh kẻ trước mặt và hồi một ít máu, giữ Mirri sống tới lúc copy.

## Điểm yếu và cách khắc chế

- **Đắt:** R 40–60 + 20 là 3–4 lượt hồi mana của cả đội. Copy R yếu là phí bể chung.
- **Phụ thuộc đối thủ:** kẻ đối diện chết hoặc đường trống thì lá R mờ. Đối thủ có thể đặt tướng R yếu trước mặt Mirri, hoặc chọn đội ít R diện rộng.
- **Bị vô hiệu:** Clasp E cướp và vô hiệu được Copycat. Choáng hoặc Câm Lặng Mirri lúc Chuỗi đang giải thì chiêu copy hụt, mana không hoàn lại.
- **Máu 340, Q/E yếu theo thiết kế:** không câu ra R thì Mirri gần như không gây sát thương. Đối thủ hạ kẻ đối diện Mirri là lá R trên tay nàng mờ.

## Code

`packages/shared/src/content/heroes/mirri.ts` đọc mọi con số từ `BALANCE.mirri` (`packages/shared/src/content/balance.ts`). Không có bậc.
Wishing Glass nghe `skillResolved` của chính Mirri với `mirri.q`/`mirri.e` (bỏ `copied`), quay `rollCount(p1)`. Copycat chỉ copy kẻ đối diện. Test: `content/heroes/mirri.test.ts` (nội tại, Q yếu hơn E).

## Bài học từ bản cũ

Sylas cũ có danh sách `OWNER_BOUND`: các chiêu không đoạt được vì tác dụng nằm trong hook của tướng gốc. Bản mới viết mọi chiêu
thành module tự chứa (tác dụng nằm trong chính chiêu, đi qua API của engine), nên R Copycat copy được mọi R mà không cần danh sách loại trừ.
