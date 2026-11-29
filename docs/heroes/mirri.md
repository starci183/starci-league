# Mirri, the Looking-Glass Witch

Mèo phù thủy cầm gương. Lấy chiêu của địch làm chiêu của mình, rồi đánh thêm bằng dư ảnh của chiêu đó:
chọn đúng chiêu gây nhiều sát thương nhất để copy là kỹ năng của người chơi Mirri.

Vai: **Pháp sư** · Máu 340 · Công 62 · Phép 0 · Giáp 30 · Kháng 34 (số đang có trong `content/heroes/mirri.ts`).
Lá trong bộ: 8 Q, 8 E, 2 R (như mọi tướng). Mana trả từ **bể chung của phe** (tối đa 200, khởi đầu 80, +20 mỗi lượt).

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Afterimage | | | | Sau khi Mirri tung một chiêu (cả chiêu copy), đòn đánh thường kế tiếp của Mirri gây thêm **30% sát thương lớn nhất chiêu đó gây lên một mục tiêu**, dạng phép. Chiêu mới đè chiêu cũ; giữ tới khi Mirri đánh, mất khi Mirri chết |
| Q | Hex Palm | thường | 20 | 1 địch | Sát thương phép theo bậc (bảng dưới) |
| E | Mirror Feast | thường | 30 | kẻ đối diện | Sát thương phép theo **% Máu hiện tại** của mục tiêu, Mirri hồi một phần sát thương gây ra |
| R | Copycat | **Quick** (thầy chốt) | **giá R bị copy + 20** (thầy chốt) | kẻ đối diện | Copy chiêu R của kẻ đối diện và thi hành ngay như của Mirri |

## Bậc chiêu (q0, q1, q2)

Q và E lên bậc theo số lần Mirri **tự tung** (3 lần mỗi bậc, như Viktor cũ). R chỉ có 2 lá nên lên bậc sau 1 lần dùng: lá R thứ hai luôn mạnh hơn lá đầu.
Chiêu copy, chiêu cướp không cộng điểm bậc cho ai (luật mượn 3).

| Chiêu | q0 | q1 | q2 |
|---|---|---|---|
| Q Hex Palm (3 điểm/bậc) | {60 + 90% Công + 60% Phép} | {80 + 100% Công + 70% Phép} | {100 + 110% Công + 80% Phép}, và **nảy sang 1 địch khác** 50% |
| E Mirror Feast (3 điểm/bậc) | {30 + 30% Công + 40% Phép} + **10%** Máu hiện tại, hồi **40%** | + **12%**, hồi **50%** | + **14%**, hồi **60%**; phần hồi thừa thành **Khiên** tới hết lượt đối thủ |
| R Copycat (1 điểm/bậc) | Copy R của **kẻ đối diện**, chạy ở bậc người giữ R gốc đang có | Copy R của **bất kỳ địch nào trên sân** (Mirri chọn), và mọi con số của chiêu copy (sát thương, hồi, Khiên) **+20%** | (không có: chỉ có 2 lá R) |

Ví dụ với Công 62, không đồ: Q q0 = 116 (khoảng 1/3 máu một pháp sư); E q0 lên Valbrand đầy máu (450) = 49 + 45 = 94, hồi 38.
Copycat q0 copy Vanguard's Verdict của Valbrand = 228 sát thương chuẩn; Copycat q1 = 274. Dải mục tiêu của luật: 1 chiêu 20–40% máu, chiêu cuối 50–70%.

## Luật của Copycat

- **Giá** = giá R của tướng bị copy lúc đó + 20, trả từ bể chung. R gốc giá 0 (Valbrand) thì tốn 20. R có giá tự chọn (Aurelle Sunbeam chi 40–120): Mirri chọn mức chi như Aurelle và trả mức đó + 20.
- **Không dùng được** (lá mờ, không tốn lá): không có địch đối diện (đường trống hoặc tướng chết); hoặc chiêu bị copy là Copycat (Mirri gặp Mirri: chặn đệ quy, không phải danh sách loại trừ). Ở q1, điều kiện là "không có địch nào trên sân có R copy được".
- **Mục tiêu của chiêu copy:** người chơi Mirri chọn lúc tung lá, theo đúng kiểu mục tiêu của chiêu gốc (1 địch, tối đa N, mọi địch...). "Kẻ đối diện" trong chiêu gốc là kẻ đối diện **Mirri**; "phe mình" là phe Mirri.
- **Luật mượn** (`docs/ENGINE.md`): Công/Phép đọc max(Công, Phép) của Mirri; sát thương vật lý và phép thành phép, chuẩn giữ chuẩn; nội tại của tướng gốc không chạy; dấu trên mục tiêu (Lăng Kính, Phân Rã, Cô Lập) đọc được.
- **Từng R khi bị copy** (các R còn lại chạy thẳng):

| R bị copy | Khi Mirri copy |
|---|---|
| Aurelle Sunbeam | Mirri chọn mức chi 40–120, trả mức đó + 20. Không cộng Ánh Sáng |
| Kaszhra Leaf Veil | Mirri Tàng Hình, né đòn đang nhắm, nhận **1 lá Leaf Reap tạm** (chiêu gốc, biến mất cuối lượt) |
| Malus Orchard Guardian | Cây non vào ô triệu hồi phụ của phe Mirri, đánh kẻ đối diện Mirri |
| Mordrek Last Rites | Đốt 3 lá bộ đối thủ, sát thương chuẩn đọc Hồn **của Mirri** (0), lá đốt không thành Hồn |
| Ravessa Emerald Lotus | Bỏ qua điều kiện "lượt này đã nhặt Dao" |
| Sangrath Demon Rebirth | **Mirri trả 50% Máu hiện tại của mình**, hoá quỷ 2 lượt (+50% sức mạnh thích ứng) |

## Vì sao chọn Mirri (why pick me)

1. **Mọi R mạnh của địch cũng là R của bạn.** Đội địch càng dựa vào một chiêu cuối lớn (Lirien Shardfall, Velothur, Solenne Daybreak, Valbrand), Mirri càng đáng. Chọn Mirri là hình phạt cho đội hình xây quanh một R.
2. **Quick bất kể lúc nào.** Copycat đánh được trong lượt đối thủ, giữa Chuỗi: địch vừa dồn đòn thì Mirri copy Borvik Avalanche Choáng cả bàn (mắt xích của người bị Choáng sẽ hụt); đồng minh sắp chết thì copy Seluna hay Zephyra hồi cả đội. Không ai biết lá R nằm trên tay Mirri sẽ thành chiêu gì.
3. **Lá R thứ hai là của bạn chọn.** Dùng lá đầu xong, Copycat lên q1: chọn R của bất kỳ địch nào, mạnh hơn 20%. Gọi tướng úp mặt không còn là canh may rủi chỉ một lần.
4. **Afterimage đổi chiêu lớn thành đòn kế tiếp.** Không còn giới hạn 3 đòn và có lá Đánh thường tặng mỗi lượt, nên một Copycat 228 sát thương kéo thêm một đòn đánh thường +68.
5. **Q, E luôn có ích** khi chưa có R tốt để copy: Q đánh 1 địch bất kỳ, E ăn % Máu hiện tại và hồi máu, giữ Mirri sống tới lúc copy.

## Điểm yếu và cách khắc chế

- **Đắt:** R 40–60 + 20 là 3–4 lượt hồi mana của cả đội. Copy một R yếu là phí bể chung.
- **Phụ thuộc đối thủ:** kẻ đối diện chết hoặc đường trống thì lá R mờ (q0). Đối thủ có thể cố ý đặt tướng R yếu trước mặt Mirri.
- **Bị vô hiệu:** Clasp E cướp và vô hiệu được Copycat; Choáng hoặc Câm Lặng Mirri lúc Chuỗi đang giải thì chiêu copy hụt, mana không hoàn lại.
- **Máu 340, pháp sư:** sát thủ và xạ thủ đánh được Mirri từ đầu ván.

## Khác với code hiện tại (`packages/shared/src/content/heroes/mirri.ts`)

Bảng này là đề xuất; code chưa đổi theo:
- Q: code {50 + 100% Công}, đề xuất bậc q0 {60 + 90% Công + 60% Phép}, thêm bậc.
- E: code 8% **Máu tối đa** + 30% Công, hồi 50%; đề xuất % **Máu hiện tại**, thêm bậc.
- R: chưa có bậc q1 (chọn địch bất kỳ, +20%); cần engine cho chiêu copy một hệ số khuếch đại (ví dụ `ctx.amp`).
- Afterimage: code lấy tổng sát thương chiêu; đề xuất lấy sát thương **lớn nhất lên một mục tiêu**, để chiêu đánh cả bàn (Shardfall) không cho dư ảnh quá lớn.

## Bài học từ bản cũ

Sylas cũ có danh sách `OWNER_BOUND`: các chiêu không đoạt được vì tác dụng nằm trong hook của tướng gốc. Bản mới viết mọi chiêu
thành module tự chứa (tác dụng nằm trong chính chiêu, đi qua API của engine), nên R Copycat copy được mọi R mà không cần danh sách loại trừ.
