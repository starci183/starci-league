# Lirien, the Crystal Queen

Nữ hoàng pha lê, pháp sư. Thay Mel của source cũ (`starci-league-2`, hero `mel`): giữ cơ chế (dấu cộng dồn trên địch, phản chiêu,
chiêu cuối đánh cả bàn theo dấu), tên, hình và chiêu là của mình.

**Lối chơi (thầy chốt 29/11/2026):** mỗi lần chiêu của Lirien gây sát thương lên một tướng địch là một lần tích Lăng Kính, và mỗi
Lăng Kính làm kẻ mang nó chịu thêm sát thương theo % Máu. Q bắn nhiều mảnh nên tích nhanh nhất. R đau theo Lăng Kính. E tốn nhiều
mana: phản lại đúng chiêu địch vừa tung. Không còn hạ gục theo ngưỡng.

Vai: **Pháp sư** · Máu 330 · Công 60 · Phép 0 · Giáp 29 · Kháng 36 (số nằm trong `content/balance.ts`, mục `lirien`).
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung của phe. Luật chung: **Q luôn yếu hơn E**.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Prism Shatter | | | | **Mỗi lần** chiêu của Lirien gây sát thương lên một tướng địch (mỗi mảnh, mỗi tia là một lần): lần đó gây thêm **{p1} Máu tối đa mỗi Lăng Kính** kẻ đó đang mang (sát thương phép), rồi kẻ đó nhận **1 Lăng Kính**. **Không có trần** (luật chung: game không có trần tích lũy). Kẻ mang chết thì mất hết |
| Q | Shard Bolt | thường | {q0} | 1 địch bất kỳ | Bắn **{q1} mảnh** pha lê vào mục tiêu, mỗi mảnh {q2 + q3 × Phép} sát thương phép. Mỗi mảnh là 1 lần trúng, 1 Lăng Kính |
| E | Crystal Ward | **Quick khi địch tung chiêu chọn đúng 1 tướng phe Lirien** (Lirien hoặc bất kỳ đồng minh nào) | **{e0}** | theo chiêu bị phản | **Cứu và phản:** chiêu gốc vẫn trúng nhưng **chỉ còn {e1} sát thương**; sau đó Lirien **phản {e2}** sát thương chiêu gốc (tính trước khi giảm) vào **chính tướng địch đã tung** |
| R | Shardfall | thường | {r0} | mọi địch | Mưa pha lê: {r1 + r2 × Phép} + **{r3} mỗi Lăng Kính** sát thương phép lên từng địch (mỗi địch là 1 lần trúng: cộng thêm % Máu theo Lăng Kính, rồi +1 Lăng Kính) |

Chiêu đọc Phép (AP gốc 0, lên từ đồ), như Mirri.

## Tham số (balance)

Buff/nerf: chỉ sửa số trong `packages/shared/src/content/balance.ts`.

Số đếm (mảnh) tính theo đơn vị X,Y: phần nguyên là chắc chắn, phần lẻ là cơ hội thêm 1. Tỉ lệ ghi dạng phân số: 0,6 = 60%.

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu | 330 | Máu tối đa |
| Công | 60 | Sát thương đòn đánh thường |
| Phép | 0 | Phép gốc, lên từ đồ |
| Giáp | 29 | Giảm sát thương vật lý |
| Kháng | 36 | Giảm sát thương phép |
| p1 | 0,005 | Sát thương thêm mỗi Lăng Kính mỗi lần trúng, tính theo Máu tối đa của kẻ mang (0,5%) |
| q0 | 15 | Mana của Q |
| q1 | 3 | Số mảnh Q bắn (X,Y) |
| q2 | 36 | Sát thương gốc mỗi mảnh (20 → 36 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| q3 | 0,15 | Tỉ lệ Phép mỗi mảnh |
| e0 | 80 | Mana của E |
| e1 | 0,7 | Phần sát thương chiêu gốc còn gây (giảm 30%) |
| e2 | 0,6 | Phần sát thương chiêu gốc Lirien phản về kẻ tung (60%) |
| r0 | 60 | Mana của R |
| r1 | 95 | Sát thương gốc lên mỗi địch (80 → 95 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| r2 | 0,6 | Tỉ lệ Phép |
| r3 | 15 | Sát thương thêm mỗi Lăng Kính kẻ đó mang |

Q yếu hơn E: Q là vài mảnh nhỏ để tích dấu; E trả lại nguyên một chiêu của địch (kể cả R) và đắt gấp 5 lần.

## Ví dụ (số hiện tại, không đồ, chưa tính Kháng phép)

Mục tiêu đấu sĩ 450 Máu (0,5% = 2,25 mỗi Lăng Kính mỗi lần trúng):
- Q đầu tiên: 3 mảnh × 36 = 108, cộng 0 + 2,25 + 4,5 = 115. Mục tiêu mang 3 Lăng Kính.
- Q thứ ba (đang mang 6): 108 + (6 + 7 + 8) × 2,25 = 155. Mục tiêu mang 9.
- Mang 10 Lăng Kính: Q = 108 + (10 + 11 + 12) × 2,25 = 182 (khoảng 40% Máu). R lên kẻ đó = 95 + 150 + 22,5 = 268 (khoảng 60%).
- Mang 20 Lăng Kính (khoảng 7 lá Q): Q = 108 + (20 + 21 + 22) × 2,25 = 250 (56%). R = 95 + 300 + 45 = 440 (98%): **một R gần hạ gọn** đấu sĩ đầy máu.

Không có trần nên sát thương mỗi lần trúng tăng đều theo số Lăng Kính, và mỗi lá Q tăng nhanh dần: đó là đồng hồ đếm ngược của
Lirien. Cách giải duy nhất của đối thủ là hạ Lirien sớm, hoặc để kẻ mang chết rồi hồi sinh sạch dấu. Số p1 cần đo bằng bot tự đấu.

Chiêu càng nhiều lần trúng (Q nhiều mảnh, chiêu nhiều nhát khi Lirien phản lại) càng tích nhanh và càng ăn nhiều % Máu.

## Luật của E Crystal Ward

- **Khi dùng (thầy chốt 29/11):** Quick, chỉ nối Chuỗi, khi một tướng địch tung **lá chiêu kiểu chọn 1 tướng** (`oneEnemy`
  hoặc `opposite`) nhắm **bất kỳ tướng nào phe Lirien**, kể cả Lirien. Không kích hoạt với chiêu tối đa N, chiêu cả bàn hay đòn
  đánh thường.
- **Cứu đồng minh (thầy chốt 29/11):** chiêu gốc vẫn giải quyết, nhưng mọi sát thương nó gây ra chỉ còn {e1} (hiện 70%, tức giảm
  30%). Hồi máu, Khiên, khống chế của nó không đổi. Sau khi chiêu gốc xong, Lirien gây lên kẻ tung **{e2} sát thương chiêu gốc**
  (hiện 60%, tính trên lượng chiêu gốc lẽ ra gây nếu không bị giảm), dạng phép. Cú phản là một lần chiêu của Lirien trúng địch:
  cộng % Máu theo Lăng Kính và tích 1 Lăng Kính. Khống chế không bị phản.
- **Mục tiêu khi phản:** luôn là tướng địch đã tung chiêu.
- **Copycat của Mirri** là chiêu chọn 1 tướng (kẻ để copy), nên E trả lời được: sát thương của cả chiêu copy giảm 30%, Mirri ăn 60%.
- **Mana:** {e0} (hiện 80), không hoàn nếu Lirien bị Choáng hoặc Câm Lặng trước khi E giải quyết.

## Khi bị copy hoặc bị cướp

- **Mirri copy Shardfall:** đọc Lăng Kính trên phe Lirien (thường là 0), không tích thêm và không cộng % Máu (nội tại của Lirien).
  Shardfall vẫn đánh cả bàn nên nạp Gương nhiều.
- **Clasp cướp Q hoặc E:** Q vẫn bắn {q1} mảnh nhưng không tích Lăng Kính. E trong tay Clasp phản chiêu như thường, Clasp trả {e0} mana từ bể phe mình.

## Vì sao chọn Lirien (why pick me)

1. **Càng đánh lâu càng đau.** Mỗi lần trúng cộng % Máu theo Lăng Kính: tướng đỡ đòn máu dày chịu nhiều nhất.
2. **E cứu đồng đội và trả đòn về kẻ tung.** Địch chọn 1 tướng phe Lirien để dồn (R của Krillmaw, R kết liễu của Pyrra, R của Valbrand,
   Q của sát thủ): sát thương giảm 30% nên đồng đội thường sống, và kẻ tung ăn 60% chính chiêu của mình. Đối thủ phải đếm mana của phe Lirien
   trước khi dồn ai.
3. **R thu hoạch.** Sau vài lá Q, Shardfall đánh cả bàn, mỗi địch đau theo số Lăng Kính nó mang.
4. **Q 15 mana nhắm ai cũng được:** rẻ, 3 lần trúng, là chiêu tích dấu chính.

## Điểm yếu và cách khắc chế

- **Chậm:** cần nhiều lá Q để tích đủ dấu.
- **E chỉ trước chiêu chọn 1 tướng:** chiêu cả bàn và chiêu tối đa N không bị phản; đối thủ có thể dồn bằng chiêu diện rộng.
- **E 80 mana:** gần nửa bể chung; giữ mana cho E là để đồng đội nhịn chiêu. Đối thủ có thể tung chiêu nhỏ để dụ E.
- **Máu 330:** pháp sư mỏng, không tự bảo vệ trước đòn đánh thường.
- **Choáng hoặc Câm Lặng Lirien** trước khi E giải quyết. Clasp E vô hiệu được chính lá E.
- **Kẻ mang chết thì mất Lăng Kính:** đội địch hồi sinh sau 3 vòng với 0 dấu.

## Code

Đã code trong `packages/shared/src/content/heroes/lirien.ts`. Mọi số đọc từ `BALANCE.lirien` (`content/balance.ts`), không có bậc chiêu.
Lăng Kính là stack `lirien.prism` trên địch, không trần, mất khi kẻ mang chết. Q bắn {q1} mảnh qua `rollCount` (đơn vị X,Y). E dùng
`ctx.answer` của engine: mắt xích nó trả lời chỉ còn {e1} sát thương, Lirien phản {e2}. Test trong `engine/engine.test.ts`.

## Art

Màu: xanh pha lê, bạc và trắng. Nữ hoàng pha lê (owner 2026-11-29): vương miện gai pha lê, váy pha lê dài, áo choàng bạc trắng, cầm quyền trượng pha lê (một trục thẳng, viên pha lê ở đầu trượng); tay kia điều khiển vài mảnh pha lê. Card và 4 icon vẽ bằng `gpt-image-2.5-sunburst`: `art/lirien/final/`.
