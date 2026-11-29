# Lirien, the Crystal Queen

Nữ hoàng pha lê, pháp sư. Thay Mel của source cũ (`starci-league-2`, hero `mel`): giữ cơ chế (dấu cộng dồn trên địch, phản chiêu,
chiêu cuối đánh cả bàn theo dấu), tên, hình và chiêu là của mình.

**Lối chơi (thầy chốt 29/11/2026):** mỗi lần chiêu của Lirien gây sát thương lên một tướng địch là một lần tích Lăng Kính, và mỗi
Lăng Kính làm kẻ mang nó chịu thêm sát thương theo % Máu. Q bắn 3 mảnh nên tích nhanh nhất. R đau theo Lăng Kính. E tốn 80 mana:
phản lại đúng chiêu địch vừa tung. Không còn hạ gục theo ngưỡng.

Vai: **Pháp sư** · Máu 330 · Công 60 · Phép 0 · Giáp 29 · Kháng 36 (số đang có trong `content/heroes/lirien.ts`).
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung của phe. Luật chung: **Q luôn yếu hơn E**.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng (q0) |
|---|---|---|---|---|---|
| Passive | Prism Shatter | | | | **Mỗi lần** chiêu của Lirien gây sát thương lên một tướng địch (mỗi mảnh, mỗi tia là một lần): lần đó gây thêm **0,5% Máu tối đa mỗi Lăng Kính** kẻ đó đang mang (sát thương phép), rồi kẻ đó nhận **1 Lăng Kính**. **Không có trần** (luật chung: game không có trần tích lũy). Kẻ mang chết thì mất hết |
| Q | Shard Bolt | thường | 15 | 1 địch bất kỳ | Bắn **3 mảnh** pha lê vào mục tiêu, mỗi mảnh {20 + 15% Phép} sát thương phép: 3 lần trúng, 3 Lăng Kính |
| E | Crystal Ward | **Quick khi địch tung chiêu nhắm Lirien** (chiêu không nhắm Lirien thì không kích hoạt) | **80** | theo chiêu bị phản | **Phản lại chiêu đó:** Lirien tung lại đúng chiêu ấy về phe địch. Chiêu **1 mục tiêu**: trúng **chính tướng địch đã tung**. Chiêu **nhiều mục tiêu hoặc cả bàn**: phe địch **ăn trọn** (mọi mục tiêu tương ứng bên địch). Chiêu gốc bị vô hiệu |
| R | Shardfall | thường | 60 | mọi địch | Mưa pha lê: {80 + 60% Phép} + **15 mỗi Lăng Kính** sát thương phép lên từng địch (mỗi địch là 1 lần trúng: cộng thêm % Máu theo Lăng Kính, rồi +1 Lăng Kính) |

Chiêu đọc Phép (AP gốc 0, lên từ đồ), như Mirri.

## Bậc chiêu (q0, q1, q2)

Q lên bậc theo số lần Lirien tự tung (3 lần mỗi bậc). E đắt, nên không có bậc. R chỉ có 2 lá nên lên q1 sau 1 lần dùng.

| Chiêu | q0 | q1 | q2 |
|---|---|---|---|
| Q Shard Bolt | 3 × {20 + 15% Phép} | 3 × {25 + 18% Phép} | 3 × {30 + 20% Phép} |
| E Crystal Ward | phản nguyên chiêu, 80 mana | | |
| R Shardfall | {80 + 60% Phép} + 15/Lăng Kính | {100 + 70% Phép} + 20/Lăng Kính | (không có) |

Q yếu hơn E: Q là 3 mảnh nhỏ để tích dấu; E trả lại nguyên một chiêu của địch (kể cả R) và đắt gấp 5 lần.

## Ví dụ (không đồ, chưa tính Kháng phép)

Mục tiêu đấu sĩ 450 Máu (0,5% = 2,25 mỗi Lăng Kính mỗi lần trúng):
- Q đầu tiên: 3 mảnh × 20 = 60, cộng 0 + 2,25 + 4,5 = 67. Mục tiêu mang 3 Lăng Kính.
- Q thứ ba (đang mang 6): 60 + (6 + 7 + 8) × 2,25 = 107. Mục tiêu mang 9.
- Mang 10 Lăng Kính: Q = 60 + (10 + 11 + 12) × 2,25 = 134 (khoảng 30% Máu). R lên kẻ đó = 80 + 150 + 22,5 = 252 (khoảng 56%).
- Mang 20 Lăng Kính (khoảng 7 lá Q): Q = 60 + (20 + 21 + 22) × 2,25 = 202 (45%). R = 80 + 300 + 45 = 425: **một R hạ gọn** đấu sĩ đầy máu.

Không có trần nên sát thương mỗi lần trúng tăng đều theo số Lăng Kính, và mỗi lá Q tăng nhanh dần: đó là đồng hồ đếm ngược của
Lirien. Cách giải duy nhất của đối thủ là hạ Lirien sớm, hoặc để kẻ mang chết rồi hồi sinh sạch dấu. Số 0,5% cần đo bằng bot tự đấu.

Chiêu càng nhiều lần trúng (Q 3 mảnh, chiêu nhiều tia của Velothur khi Lirien phản lại) càng tích nhanh và càng ăn nhiều % Máu.

## Luật của E Crystal Ward

- **Khi dùng:** Quick, chỉ nối Chuỗi, khi một tướng địch tung **lá chiêu có Lirien trong mục tiêu** (thầy chốt 29/11): chiêu nhắm
  riêng Lirien, chiêu tối đa N có Lirien, hoặc chiêu cả bàn. Chiêu nhắm đồng minh khác mà không có Lirien thì **không** kích hoạt.
  Không phản đòn đánh thường.
- **Vô hiệu chiêu gốc**, rồi Lirien tung lại chiêu đó như chiêu copy (luật mượn của `docs/ENGINE.md`): đọc max(Công, Phép) của Lirien,
  sát thương thành phép (chuẩn giữ chuẩn), chạy ở bậc người giữ chiêu đó đang có. Mọi lần trúng của chiêu phản đều tích Lăng Kính
  (nội tại nghe chiêu do Lirien tung).
- **Mục tiêu khi phản:** chiêu 1 mục tiêu trúng tướng đã tung; chiêu tối đa N mục tiêu trúng tướng đã tung trước rồi tới N − 1 địch
  khác do Lirien chọn; chiêu cả bàn trúng cả phe địch.
- **Phản Copycat của Mirri:** phản chiêu R mà Copycat vừa copy (Lirien tung chiêu đó về phe Mirri), không phản chính Copycat.
- **Mana:** 80, không hoàn nếu Lirien bị Choáng hoặc Câm Lặng trước khi E giải quyết.

## Khi bị copy hoặc bị cướp

- **Mirri copy Shardfall:** đọc Lăng Kính trên phe Lirien (thường là 0), không tích thêm và không cộng % Máu (nội tại của Lirien).
  Shardfall vẫn đánh cả bàn nên nạp Gương nhiều.
- **Clasp cướp Q hoặc E:** Q vẫn bắn 3 mảnh nhưng không tích Lăng Kính. E trong tay Clasp phản chiêu như thường, Clasp trả 80 mana từ bể phe mình.

## Vì sao chọn Lirien (why pick me)

1. **Càng đánh lâu càng đau.** Mỗi lần trúng cộng % Máu theo Lăng Kính: tướng đỡ đòn máu dày chịu nhiều nhất.
2. **E trả lại chiêu nhắm Lirien.** Chiêu nhắm riêng Lirien quay về chính kẻ tung; chiêu cả bàn (có Lirien) quay về cả phe địch,
   phe địch ăn trọn. Đối thủ muốn tung chiêu lớn cả bàn phải đếm mana của phe Lirien trước.
3. **R thu hoạch.** Sau vài lá Q, Shardfall đánh cả bàn, mỗi địch đau theo số Lăng Kính nó mang.
4. **Q 15 mana nhắm ai cũng được:** rẻ, 3 lần trúng, là chiêu tích dấu chính.

## Điểm yếu và cách khắc chế

- **Chậm:** cần nhiều lá Q để tích đủ dấu.
- **E chỉ bảo vệ chính Lirien:** đánh đồng đội của Lirien thì E không kích hoạt.
- **E 80 mana:** gần nửa bể chung; giữ mana cho E là để đồng đội nhịn chiêu. Đối thủ có thể tung chiêu nhỏ để dụ E.
- **Máu 330:** pháp sư mỏng, không tự bảo vệ trước đòn đánh thường.
- **Choáng hoặc Câm Lặng Lirien** trước khi E giải quyết. Clasp E vô hiệu được chính lá E.
- **Kẻ mang chết thì mất Lăng Kính:** đội địch hồi sinh sau 3 vòng với 0 dấu.

## Code

Chưa code bản này. Khác với `packages/shared/src/content/heroes/lirien.ts`:
- Nội tại: bỏ hạ theo ngưỡng; thêm 0,5% Máu tối đa mỗi Lăng Kính mỗi lần trúng, không trần, mất khi chết.
- Q: 3 mảnh, 15 mana, đọc Phép, có bậc.
- E: 80 mana, Quick khi địch tung chiêu có Lirien trong mục tiêu, vô hiệu và phản lại. **Engine cần thêm:** cho chiêu Quick biết mắt xích nó đang
  trả lời (chiêu, người tung, mục tiêu) và vô hiệu được mắt xích đó.
- R: đọc Phép, +15 mỗi Lăng Kính, có q1.

## Art

Màu: xanh pha lê, bạc và trắng. Nữ hoàng pha lê (owner 2026-11-29): vương miện gai pha lê, váy pha lê dài, áo choàng bạc trắng, cầm quyền trượng pha lê (một trục thẳng, viên pha lê ở đầu trượng); tay kia điều khiển vài mảnh pha lê. Card và 4 icon vẽ bằng `gpt-image-2.5-sunburst`: `art/lirien/final/`.
