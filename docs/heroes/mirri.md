# Mirri, the Looking-Glass Witch

Mèo phù thủy cầm gương. **Lối chơi (thầy chốt 29/11/2026):** pháp sư copy chiêu cuối diện rộng của địch để dồn sát thương vào gương,
rồi xả lượng đã dồn qua Q hoặc E. Q để cấu rỉa, E đánh kẻ trước mặt như đấu sĩ và hồi máu, R copy. Chọn đúng R gây nhiều sát
thương nhất để copy là kỹ năng của người chơi Mirri.

Vai: **Pháp sư** · Máu 340 · Công 62 · Phép 0 · Giáp 30 · Kháng 34 (số đang có trong `content/heroes/mirri.ts`).
Lá trong bộ: 8 Q, 8 E, 2 R (như mọi tướng). Mana trả từ **bể chung của phe** (tối đa 200, khởi đầu 80, +20 mỗi lượt).
Luật chung thầy chốt: **Q luôn yếu hơn E** (ở mọi bậc).

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Afterimage | | | | Mỗi chiêu Mirri tung (cả chiêu copy) **nạp tổng sát thương nó gây ra** (cộng mọi mục tiêu) vào Gương. Lá **Q hoặc E kế tiếp** xả Gương: gây thêm **25% lượng trong Gương** lên mục tiêu của nó (phép), rồi Gương về 0. Lượng xả thêm không nạp lại vào Gương; sát thương gốc của Q/E đó thì có. Gương mất khi Mirri chết |
| Q | Hex Palm | thường | 15 | **1 địch bất kỳ** | Cấu rỉa: sát thương phép {70 + 50% Phép} |
| E | Mirror Feast | thường | 30 | **kẻ đối diện** | Đánh như đấu sĩ: sát thương phép {70 + 60% Phép} + **8% Máu tối đa** mục tiêu, Mirri hồi **40%** sát thương gây ra |
| R | Copycat | **Quick** (thầy chốt) | **giá R bị copy + 20** (thầy chốt) | kẻ đối diện | Copy chiêu R của kẻ đối diện và thi hành ngay như của Mirri |

Q và E chỉ đọc Phép (AP gốc của Mirri là 0, lên từ đồ), để Q không bao giờ vượt E: cùng mức cơ bản, E có tỉ lệ Phép cao hơn
và thêm % Máu tối đa.

## Bậc chiêu (q0, q1, q2)

Q và E lên bậc theo số lần Mirri **tự tung** (3 lần mỗi bậc). R chỉ có 2 lá nên lên bậc sau 1 lần dùng: lá R thứ hai luôn mạnh hơn lá đầu.
Chiêu copy, chiêu cướp không cộng điểm bậc cho ai (luật mượn 3).

| Chiêu | q0 | q1 | q2 |
|---|---|---|---|
| Q Hex Palm (3 điểm/bậc) | {70 + 50% Phép} | {80 + 55% Phép} | {90 + 60% Phép} |
| E Mirror Feast (3 điểm/bậc) | {70 + 60% Phép} + 8% Máu tối đa, hồi 40% | {85 + 65% Phép} + 9%, hồi 50% | {100 + 70% Phép} + 10%, hồi 60%; phần hồi thừa thành **Khiên** tới hết lượt đối thủ |
| R Copycat (1 điểm/bậc) | Copy R của **kẻ đối diện**, chạy ở bậc người giữ R gốc đang có | Copy R của **bất kỳ địch nào trên sân** (Mirri chọn), mọi con số của chiêu copy **+20%** | (không có: chỉ 2 lá R) |

Ở mọi bậc, E ≥ Q kể cả khi E đánh mục tiêu máu thấp: cơ bản và tỉ lệ Phép của E luôn bằng hoặc cao hơn Q, cộng thêm % Máu.

Ví dụ không đồ (Phép 0):
- Q q0 = 70 (khoảng 1/5 máu một pháp sư). E q0 lên Valbrand đầy máu (450) = 70 + 36 = 106, hồi 42.
- Copycat copy Lirien Shardfall trúng 4 địch, mỗi địch 130 = 520 vào Gương. Q kế tiếp lên pháp sư địch đã bị thương = 70 + 130 = 200.
- Copycat copy Vanguard's Verdict (1 mục tiêu) = 228 vào Gương; E kế tiếp = 106 + 57.

Copy R đánh cả bàn nạp Gương nhiều nhất: đó là lối chơi. Bot tự đấu cần đo tỉ lệ 25%.

## Luật của Copycat

- **Giá** = giá R của tướng bị copy lúc đó + 20, trả từ bể chung. R gốc giá 0 (Valbrand) thì tốn 20. R có giá tự chọn (Aurelle Sunbeam chi 40–120): Mirri chọn mức chi như Aurelle, trả mức đó + 20.
- **Không dùng được** (lá mờ, không tốn lá): không có địch đối diện (đường trống hoặc tướng chết); hoặc chiêu bị copy là Copycat (Mirri gặp Mirri: chặn đệ quy, không phải danh sách loại trừ). Ở q1: không có địch nào trên sân có R copy được.
- **Mục tiêu của chiêu copy:** người chơi Mirri chọn lúc tung lá, theo kiểu mục tiêu của chiêu gốc. "Kẻ đối diện" trong chiêu gốc là kẻ đối diện **Mirri**; "phe mình" là phe Mirri.
- **Luật mượn** (`docs/ENGINE.md`): Công/Phép đọc max(Công, Phép) của Mirri; vật lý và phép thành phép, chuẩn giữ chuẩn; nội tại của tướng gốc không chạy; dấu trên mục tiêu (Lăng Kính, Phân Rã, Cô Lập) đọc được.
- **R khó khi bị copy** (các R còn lại chạy thẳng):

| R bị copy | Khi Mirri copy |
|---|---|
| Aurelle Sunbeam | Mirri chọn mức chi 40–120, trả mức đó + 20. Không cộng Ánh Sáng |
| Kaszhra Leaf Veil | Mirri Tàng Hình, né đòn đang nhắm, nhận **1 lá Leaf Reap tạm** (chiêu gốc, biến mất cuối lượt) |
| Malus Orchard Guardian | Cây non vào ô triệu hồi phụ của phe Mirri, đánh kẻ đối diện Mirri |
| Mordrek Last Rites | Đốt 3 lá bộ đối thủ; sát thương chuẩn đọc Hồn **của Mirri** (0) |
| Ravessa Emerald Lotus | Bỏ qua điều kiện "lượt này đã nhặt Dao" |
| Sangrath Demon Rebirth | **Mirri trả 50% Máu hiện tại của mình**, hoá quỷ 2 lượt (+50% sức mạnh thích ứng) |

R không gây sát thương (Zephyra, Seluna, Clasp, Kaszhra) không nạp Gương: copy chúng là để cứu đội hoặc khống chế, không để dồn sát thương.

## Vì sao chọn Mirri (why pick me)

1. **Chiêu cuối diện rộng của địch thành đạn của bạn.** Đội địch có Lirien, Velothur, Solenne, Cinderclaw, Borvik: copy R đánh cả bàn, Gương nạp tổng sát thương lên mọi mục tiêu, rồi một lá Q 15 mana xả cả trăm sát thương vào đúng kẻ bạn muốn hạ.
2. **Quick bất kể lúc nào.** Copycat đánh giữa Chuỗi, trong lượt đối thủ: copy Avalanche Choáng cả bàn để mắt xích của địch hụt, hoặc copy chiêu hồi cả đội để cứu đồng minh. Không ai biết lá R trên tay Mirri sẽ thành gì.
3. **Lá R thứ hai do bạn chọn.** Copycat lên q1: chọn R của bất kỳ địch nào, mạnh hơn 20%. Gọi tướng úp mặt không còn là canh may rủi một lần.
4. **Q cấu rỉa, E đứng lane.** Chưa có R tốt để copy: Q 15 mana đánh mọi mục tiêu, E đánh kẻ trước mặt theo % Máu và hồi máu như đấu sĩ, giữ Mirri sống tới lúc copy.

## Điểm yếu và cách khắc chế

- **Đắt:** R 40–60 + 20 là 3–4 lượt hồi mana của cả đội. Copy R yếu là phí bể chung.
- **Phụ thuộc đối thủ:** kẻ đối diện chết hoặc đường trống thì lá R mờ (q0). Đối thủ có thể đặt tướng R yếu trước mặt Mirri, hoặc chọn đội ít R diện rộng.
- **Bị vô hiệu:** Clasp E cướp và vô hiệu được Copycat. Choáng hoặc Câm Lặng Mirri lúc Chuỗi đang giải thì chiêu copy hụt, mana không hoàn lại. Hạ Mirri trước khi nàng xả thì Gương mất.
- **Máu 340, không đồ thì Q/E yếu** (Phép 0): Mirri cần đồ Phép.

## Khác với code hiện tại (`packages/shared/src/content/heroes/mirri.ts`)

Chưa code; khi thầy duyệt thì session engine sửa:
- Afterimage: code nạp 30% sát thương chiêu vào **đòn đánh thường** kế tiếp. Bản chốt: nạp **tổng** sát thương vào Gương, **Q/E kế tiếp** xả 25%, lượng xả không nạp lại.
- Q: code 20 mana {50 + 100% Công}; bản chốt 15 mana {70 + 50% Phép}, có bậc.
- E: code 30 mana 8% Máu tối đa + 30% Công, hồi 50%; bản chốt {70 + 60% Phép} + 8% Máu tối đa, hồi 40%, có bậc.
- R: thêm bậc q1 (chọn địch bất kỳ, +20%); cần engine cho chiêu copy một hệ số khuếch đại (ví dụ `ctx.amp`).

## Bài học từ bản cũ

Sylas cũ có danh sách `OWNER_BOUND`: các chiêu không đoạt được vì tác dụng nằm trong hook của tướng gốc. Bản mới viết mọi chiêu
thành module tự chứa (tác dụng nằm trong chính chiêu, đi qua API của engine), nên R Copycat copy được mọi R mà không cần danh sách loại trừ.
