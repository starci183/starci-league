# Lirien, the Crystal Queen

Nữ hoàng pha lê, pháp sư. Thay Mel của source cũ (`starci-league-2`, hero `mel`): giữ cơ chế (dấu cộng dồn trên địch, phản chiêu,
chiêu cuối đánh cả bàn theo dấu), tên, hình và chiêu là của mình.

**USP — thầy duyệt 02/12/2026:** pháp sư nhiều hit nhỏ; mỗi mảnh gây sát thương đặt một Lăng Kính, mỗi dấu làm mọi hit sau của nàng mạnh hơn.

**Lối chơi:** Q và lá pháp sư tạm tích dấu, R thu hoạch. P cộng sát thương phép phẳng theo dấu, không theo Máu tối đa.
E được duyệt là trả phần sát thương bị chặn thành nhiều mảnh pha lê, từng mảnh kích hoạt P; không sao chép chiêu hay dội khống chế.
**Trạng thái code:** P phẳng và E nhiều mảnh đã triển khai. E tính phần chặn trước Kháng/Giáp, Khiên và giới hạn Máu còn lại;
lá tạm giảm phần chặn còn 70%, giữ số mảnh và kích hoạt P từng mảnh.

Vai: **Pháp sư** · Máu 330 · Công 60 · Phép 0 · Giáp 29 · Kháng 36 (số nằm trong `content/balance.ts`, mục `lirien`).
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung của phe. Luật chung: **Q và E ngang sức** (thầy, 02/12/2026; trước đó Q luôn yếu hơn E).

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Lăng Kính Vỡ | | | | Khi một chiêu của tướng này gây sát thương cho một tướng địch (mỗi mảnh, mỗi tia là một lần): nếu tướng đó có dấu Lăng Kính và còn sống, gây thêm {p1 × số dấu Lăng Kính} sát thương phép; rồi nếu còn sống, đặt 1 dấu (không giới hạn). Sát thương thêm không tự kích hoạt lại P |
| Q | Mũi Pha Lê | thường | {q0} | 1 địch bất kỳ | Chọn 1 tướng địch; gây {q2 + q3 × Phép} sát thương phép cho nó {q1} lần (dừng khi nó bị hạ) |
| E | Khiên Pha Lê | **Quick khi địch tung chiêu chọn đúng 1 tướng phe Lirien** (Lirien hoặc bất kỳ đồng minh nào) | **{e0}** | tướng tung chiêu | Chiêu đó chỉ gây {e1} sát thương; sau khi chiêu giải quyết, phần bị chặn chia đều thành {e2} mảnh pha lê bắn về người tung. Mỗi mảnh gây sát thương phép, kích hoạt P và đặt 1 Lăng Kính; dừng khi người tung bị hạ |
| R | Mưa Pha Lê | thường | {r0} | mọi địch | Chọn mọi tướng địch; gây {r1 + r3 × số dấu Lăng Kính trên nó + r2 × Phép} sát thương phép cho từng tướng |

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
| p1 | 2 | Sát thương phép phẳng mỗi Lăng Kính mỗi hit; không phụ thuộc Máu tối đa |
| q0 | 25 | Mana của Q |
| q1 | 3 | Số mảnh Q bắn (X,Y) |
| q2 | 36 | Sát thương gốc mỗi mảnh (20 → 36 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| q3 | 0,15 | Tỉ lệ Phép mỗi mảnh |
| e0 | 25 | Mana của E |
| e1 | 0,67 | Phần sát thương chiêu gốc còn gây (giảm 33%) |
| e2 | 3,0 | Số mảnh chia đều phần sát thương bị chặn (X,Y) |
| r0 | 60 | Mana của R |
| r1 | 95 | Sát thương gốc lên mỗi địch (80 → 95 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| r2 | 0,6 | Tỉ lệ Phép |
| r3 | 15 | Sát thương thêm mỗi Lăng Kính kẻ đó mang |

Q/E cùng 25 mana; E giữ 67% sát thương, phần chặn 33% chia 3,0 mảnh (e2 là số mảnh X,Y).
Chuẩn 140 sát thương chuẩn, 32 Kháng: Q 86 / E 87 ở 0 dấu; Q 113 / E 114 ở 6 dấu, lệch 1,2% / 0,9%.
E cứu 46 Máu, trả 46,2 chia 3 mảnh, mỗi mảnh qua Kháng còn 12; P thêm 5 hoặc 32. Test kiểm tra cả hai mốc Q/E.

## Ví dụ (số hiện tại, không đồ, chưa tính Kháng phép)

Mục tiêu không Kháng, Phép 0; đổi Máu tối đa không đổi sát thương:
- Q đầu: 108 + 2 × (0 + 1 + 2) = 114, còn 3 dấu.
- Q từ 6 dấu: 108 + 2 × (6 + 7 + 8) = 150, còn 9 dấu.
- Từ 10 dấu: Q = 174; R = 95 + 150 + 20 = 265.
- Từ 20 dấu: Q = 234; R = 95 + 300 + 40 = 435.
- Qua 32 Kháng, làm tròn từng hit: Q 86 ở 0 dấu, 113 ở 6 dấu. Lá tạm Q 0 mana, 70% sát thương từng mảnh, vẫn kích hoạt P: 62 ở 0 dấu.

Không có trần nên sát thương mỗi lần trúng tăng đều theo số Lăng Kính, và mỗi lá Q tăng nhanh dần: đó là đồng hồ đếm ngược của
Lirien. Cách giải duy nhất của đối thủ là hạ Lirien sớm, hoặc để kẻ mang chết rồi hồi sinh sạch dấu. Số p1 cần đo bằng bot tự đấu.

Chiêu càng nhiều hit gây sát thương càng tích nhanh. Hit bị Khiên hấp thụ trọn, đòn đánh thường, sát thương vật phẩm và hit vào vật triệu hồi không đặt dấu.

## Luật của E Khiên Pha Lê

- **Khi dùng:** Quick, chỉ nối Chuỗi, khi một tướng địch tung lá chiêu chọn đúng 1 tướng phe Lirien: `oneEnemy`, `opposite`,
  hoặc `upToEnemies` thực sự chọn đúng 1 tướng. Không dùng với nhiều mục tiêu, chiêu diện rộng dù chỉ còn 1 địch, đòn đánh thường,
  phép, trigger, mục tiêu là vật triệu hồi hoặc Chuỗi trống.
- **Cứu đồng minh:** chiêu gốc giữ {e1} (67%) sát thương. Hồi máu, Khiên và khống chế của chiêu không đổi. Phần sát thương bị
  chặn trước giảm trừ/Khiên được cộng lại rồi chia đều thành {e2} (3,0) mảnh sau khi chiêu xong. Mỗi mảnh qua Kháng riêng, kích
  hoạt P rồi đặt dấu nếu gây mất Máu và địch còn sống. Không phản khống chế. Chiêu không gây sát thương không tạo mảnh.
- **Mục tiêu khi phản:** luôn là tướng địch đã tung chiêu theo UID, kể cả đã đổi đường; không đánh người mới đứng ở đường cũ.
  Dừng khi người tung hoặc người phản bị hạ.
- **Chiêu copy lồng bên trong:** giữ giảm sát thương và đóng góp vào phần chặn; chỉ tạo một loạt mảnh sau chiêu ngoài.
- **Lá tạm:** 0 mana, chặn 33% × 70% = 23,1%; chiêu gốc giữ 76,9%. Phần trả cũng còn 70%, không nhân đôi hệ số; vẫn 3 mảnh,
  P phẳng giữ nguyên. Chuẩn 140 sát thương/32 Kháng: cứu 32 Máu + trả 29 = 61, gần Q tạm 62.
- **Mana:** {e0} (25), không hoàn nếu Lirien bị Choáng hoặc Câm Lặng trước khi E giải quyết.

## Khi bị copy hoặc bị cướp

- **Mirri copy Mưa Pha Lê:** đọc Lăng Kính trên phe Lirien (thường là 0), không tích thêm và không cộng sát thương P của Lirien.
  Mưa Pha Lê vẫn đánh cả bàn nên nạp Gương nhiều.
- **Clasp cướp Q hoặc E:** Q vẫn bắn {q1} mảnh nhưng không tích Lăng Kính. E trong tay Clasp phản chiêu như thường, Clasp trả {e0} mana từ bể phe mình.

## Vì sao chọn Lirien (why pick me)

1. **Càng đánh lâu càng đau.** Mỗi hit cộng sát thương phẳng theo dấu; Máu tối đa không làm P mạnh hơn.
2. **E cứu đồng đội và trả đòn về kẻ tung.** Địch chọn 1 tướng phe Lirien để dồn (R của Krillmaw, R kết liễu của Pyrra, R của Valbrand,
   Q của sát thủ): sát thương giảm 33%, phần chặn trở lại thành 3 mảnh và tích dấu. Đối thủ phải đếm mana của phe Lirien
   trước khi dồn ai.
3. **R thu hoạch.** Sau vài lá Q, Mưa Pha Lê đánh cả bàn, mỗi địch đau theo số Lăng Kính nó mang.
4. **Q 25 mana nhắm ai cũng được:** 3 lần trúng, là chiêu tích dấu chính; cùng giá E.

## Điểm yếu và cách khắc chế

- **Chậm:** cần nhiều lá Q để tích đủ dấu.
- **E chỉ trước chiêu chọn đúng 1 tướng:** chiêu diện rộng hoặc chọn nhiều tướng không bị phản.
- **E phụ thuộc chiêu địch:** đối thủ có thể tung chiêu nhỏ để dụ E; phần chặn nhỏ cho loạt mảnh yếu hơn.
- **Máu 330:** pháp sư mỏng, không tự bảo vệ trước đòn đánh thường.
- **Choáng hoặc Câm Lặng Lirien** trước khi E giải quyết. Clasp E vô hiệu được chính lá E.
- **Kẻ mang chết thì mất Lăng Kính:** đội địch hồi sinh sau 3 vòng với 0 dấu.

## Code

Đã code trong `packages/shared/src/content/heroes/lirien.ts`. Mọi số đọc từ `BALANCE.lirien` (`content/balance.ts`), không có bậc chiêu.
Lăng Kính là stack `lirien.prism` trên địch, không trần, mất khi kẻ mang chết. Q bắn {q1} mảnh qua `rollCount` (đơn vị X,Y). E dùng
`ctx.answer({ damageScale: e1, reflect: 0, reflectShards: rollCount(e2) })`: `resolveSkill` cộng phần chặn, `reflectBack` chia mảnh
theo UID người tung và gắn `lirien.e`, để mỗi mảnh kích hoạt P. Test P/Q/E/R trong `content/heroes/lirien.test.ts`;
`engine/engine.test.ts` dùng kỳ vọng P phẳng và E nhiều mảnh.

Tank câu Q lúc chơi lá: mọi mảnh và dấu vào tank, không quay lại người được chọn ban đầu. E đáp mục tiêu thực của chuỗi sau câu chiêu;
phần trả vẫn nhắm người tung. Ô triệu hồi không có đối diện. Chuỗi giải quyết ngược; E bị vô hiệu hoặc người dùng không hành động được thì hụt.
Lirien dùng chiêu mượn vẫn kích hoạt P của chính nàng; người khác cướp chiêu không mượn P.
Giới hạn hiện có: dọn dấu khi địch chết dựa vào Lirien đang sống nghe `unitDied`; nàng đã chết trước đó thì dấu chưa được dọn.

- Khoá theo tướng (05/12/2026): Khiên Pha Lê đọc mục tiêu đã khoá của mắt xích địch (`pickTargets(..., locked = true)`), nên chiêu `opposite` nhắm đồng minh đã đổi chỗ vẫn tính là nhắm đồng minh đó.

## Art

Màu: xanh pha lê, bạc và trắng. Nữ hoàng pha lê (owner 2026-11-29): vương miện gai pha lê, váy pha lê dài, áo choàng bạc trắng, cầm quyền trượng pha lê (một trục thẳng, viên pha lê ở đầu trượng); tay kia điều khiển vài mảnh pha lê. Card và 4 icon vẽ bằng `gpt-image-2.5-sunburst`: `art/lirien/final/`.
