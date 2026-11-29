# Lirien, the Crystal Queen

Nữ hoàng pha lê, pháp sư. Thay Mel của source cũ (`starci-league-2`, hero `mel`): giữ cơ chế (dấu cộng dồn trên địch, hạ gục theo
ngưỡng, phản đòn, chiêu cuối thu hoạch cả bàn), tên, hình và chiêu là của mình.

**Lối chơi (đề xuất, chờ thầy chốt):** Q bắn mảnh pha lê để gắn Lăng Kính lên địch; mỗi Lăng Kính nâng ngưỡng hạ gục của kẻ mang nó.
E bọc Lirien trong pha lê khi bị nhắm: phản đòn và gắn thêm Lăng Kính lên kẻ đánh. R gọi mưa pha lê lên cả bàn, đau theo Lăng Kính,
hạ ai đã dưới ngưỡng rồi tiêu hết Lăng Kính. Lirien không cần đánh hết Máu: chỉ cần đẩy địch xuống dưới vạch.

Vai: **Pháp sư** · Máu 330 · Công 60 · Phép 0 · Giáp 29 · Kháng 36 (số đang có trong `content/heroes/lirien.ts`).
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung của phe. Luật chung: **Q luôn yếu hơn E**.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng (q0) |
|---|---|---|---|---|---|
| Passive | Prism Shatter | | | | Mỗi lần chiêu của Lirien gây sát thương lên một địch, địch đó nhận **1 Lăng Kính** (cộng dồn, nằm trên địch). Sau đó, nếu Máu hiện tại của nó **≤ 5% + 3% mỗi Lăng Kính** Máu tối đa (trần **35%**), nó bị **hạ ngay**. Kẻ mang chết thì mất hết Lăng Kính |
| Q | Shard Bolt | thường | 15 | 1 địch bất kỳ | Bắn 1 mảnh pha lê: {60 + 50% Phép} sát thương phép |
| E | Crystal Ward | **Quick khi Lirien bị nhắm** | 30 | kẻ đang nhắm | Mảnh pha lê bắn vào kẻ đang nhắm: {70 + 60% Phép} sát thương phép. Lirien hoá khối pha lê tới hết lượt đối thủ: mỗi đòn hoặc chiêu địch trúng Lirien, nàng chịu 50%, **phản 50%** dạng phép về kẻ đánh, và kẻ đánh nhận 1 Lăng Kính |
| R | Shardfall | thường | 60 | mọi địch | Mưa pha lê: {80 + 60% Phép} + **25 mỗi Lăng Kính** sát thương phép lên từng địch, xét ngưỡng hạ, rồi **tiêu hết Lăng Kính** |

Chiêu đọc Phép (AP gốc 0, lên từ đồ), như Mirri: code hiện tại đọc Công, đề xuất đổi.

## Bậc chiêu (q0, q1, q2)

Q và E lên bậc theo số lần Lirien tự tung (3 lần mỗi bậc). R chỉ có 2 lá nên lên q1 sau 1 lần dùng.

| Chiêu | q0 | q1 | q2 |
|---|---|---|---|
| Q Shard Bolt | {60 + 50% Phép} | {70 + 55% Phép} | {80 + 60% Phép}, **2 mảnh** vào cùng mục tiêu (mỗi mảnh nửa sát thương, mỗi mảnh 1 Lăng Kính) |
| E Crystal Ward | {70 + 60% Phép}, phản 50% | {85 + 65% Phép}, phản 60% | {100 + 70% Phép}, phản 70%, Lirien chỉ chịu 30% |
| R Shardfall | {80 + 60% Phép} + 25/Lăng Kính | {100 + 70% Phép} + 30/Lăng Kính | (không có) |

Q yếu hơn E ở mọi bậc: E có cơ bản và tỉ lệ Phép cao hơn, cộng phần phản đòn. Q q2 chia 2 mảnh nên tổng sát thương không đổi,
chỉ gắn gấp đôi Lăng Kính.

Ví dụ không đồ (Phép 0), mục tiêu pháp sư 340 Máu, chưa tính Kháng phép:
- 3 lá Q (45 mana) = 3 × 60 = 180 sát thương, 3 Lăng Kính: ngưỡng hạ = 14% = 48 Máu. Địch còn 160.
- R lên địch đó: 80 + 75 = 155, còn 5 Máu; R gắn Lăng Kính thứ 4 (ngưỡng 17% = 58) → bị hạ. Cả bàn cũng chịu 80 + 25 × Lăng Kính của từng người.

## Khi bị copy hoặc bị cướp

- **Mirri copy Shardfall:** đọc Lăng Kính trên phe Lirien (thường là 0, vì Lăng Kính do Lirien gắn lên phe Mirri), không gắn thêm,
  không hạ theo ngưỡng (nội tại của Lirien). Copy Shardfall vẫn có giá trị vì đánh cả bàn: nạp Gương nhiều.
- **Clasp cướp Q hoặc E:** gây sát thương, phản đòn bình thường; không gắn Lăng Kính, không hạ theo ngưỡng.
- **Lirien tự tung chiêu mượn:** vẫn gắn Lăng Kính (nội tại nghe chiêu do Lirien tung, bất kể chiêu của ai).

## Vì sao chọn Lirien (why pick me)

1. **Hạ gục không cần hết Máu.** Đồng đội đánh địch xuống một nửa, Lirien gắn vài Lăng Kính là địch đã nằm trong vạch.
2. **R thu hoạch cả bàn.** Sau vài lượt Q, một Shardfall vừa đánh mọi địch vừa hạ những kẻ dưới ngưỡng.
3. **E trừng phạt kẻ lao vào.** Sát thủ hay đấu sĩ nhắm Lirien: E đánh lại ngay, phản một nửa mọi đòn tới hết lượt, và mỗi đòn
   đó còn gắn Lăng Kính lên chính kẻ đánh.
4. **Q 15 mana, nhắm ai cũng được:** rẻ, đều, là chiêu tích dấu chính.

## Điểm yếu và cách khắc chế

- **Chậm:** cần nhiều lá Q để tích dấu; R tiêu hết Lăng Kính nên phải tích lại.
- **Máu 330:** pháp sư mỏng; E chỉ bật khi chính Lirien bị nhắm, không bảo vệ đồng minh.
- **Hồi máu và Khiên của địch** đẩy Máu lên khỏi vạch (Seluna, Zephyra, Malus).
- **Choáng hoặc Câm Lặng Lirien** trước lượt R. Clasp E vô hiệu được Shardfall.
- **Đánh lan** (chiêu trúng cả phe) vẫn bị phản, nhưng chỉ phản phần trúng Lirien.

## Khác với code hiện tại (`packages/shared/src/content/heroes/lirien.ts`)

- Ngưỡng: code 5% + 3%/Lăng Kính, **không trần**; đề xuất trần 35%, và kẻ mang chết thì mất Lăng Kính.
- Q: code 20 mana {60 + 80% Công}; đề xuất 15 mana {60 + 50% Phép}, có bậc.
- E: code Quick không điều kiện, chỉ phản 50% trong 1 lượt; đề xuất Quick **khi Lirien bị nhắm**, thêm sát thương lên kẻ đang nhắm và
  Lăng Kính lên kẻ đánh, có bậc. Đây cũng là cách tách Lirien khỏi Cinderclaw E (Khiên + phản), xem `AUDIT.md` mục C.
- R: code {80 + 25/Lăng Kính + 60% Công}, không tiêu Lăng Kính; đề xuất đọc Phép, **tiêu hết Lăng Kính**, có q1.

## Art

Màu: xanh pha lê, bạc và trắng. Nữ hoàng pha lê (owner 2026-11-29): vương miện gai pha lê, váy pha lê dài, áo choàng bạc trắng, cầm quyền trượng pha lê (một trục thẳng, viên pha lê ở đầu trượng); tay kia điều khiển vài mảnh pha lê. Card và 4 icon vẽ bằng `gpt-image-2.5-sunburst`: `art/lirien/final/`.
