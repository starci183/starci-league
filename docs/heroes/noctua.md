# Noctua, the Moth Lantern

Cô gái bướm đêm cầm kiếm kim và đèn lồng, đấu sĩ sống nhờ bị đánh. Tướng mới, không thay ai. Kit mới của thầy duyệt 02/12/2026
(thay kit "phản công cầu may" ngày 01/12/2026: bỏ Lantern Lure và Moth Swarm cũ).

**Lối chơi: để địch đánh mình, né rồi đâm trả.** Mắt cú (nội tại) tung xúc xắc cho **từng đòn đánh thường** nhắm vào Noctua ngay lúc
nó lên Chuỗi: né với xác suất {p1} + {p2} × Công (Công càng cao càng khó đánh trúng, không trần). Né được thì cô **đâm trả ngay**
kẻ đang đứng đối diện. Mỗi lần xúc xắc tung, cô còn có thể nhận lá Q tạm và lá E tạm. Kết quả xúc xắc hiện ra **trước khi đòn rơi**,
nên hai chiêu Nhanh của cô là hai câu trả lời cho hai kết quả: **né được thì Q** (đâm trả nặng thêm), **không né được thì E**
(lướt đi, thành né chắc chắn). R **Vũ Hội Trăng** bắt kẻ đối diện đánh thường Noctua bằng **mọi lá Đánh thường trên tay**, từng đòn
một: mỗi đòn đều là một lần tung xúc xắc, mỗi đòn trúng lại làm các đòn sau khó trúng hơn. Khác Kaszhra (né cả mắt xích) và Pyrra
(phản theo đòn trúng): Noctua không bao giờ chủ động gây sát thương, cô chờ bị đánh.

Vai: **Đấu sĩ** (đánh thường 100% Công, nút Đánh không cần lá 66% mỗi lượt; đòn đánh và mọi chiêu chỉ đụng kẻ đối diện) · Máu 440 ·
Công 72 · Phép 0 · Giáp 32 · Kháng 30 · sát thương vật lý. Lá trong bộ: 8 Q, 8 E, 2 R (cộng lá Q, E tạm từ nội tại). Mana trả từ
bể chung. Không có trần tích lũy. Luật chung: Q và E ngang sức (thầy, 02/12/2026); số đếm theo đơn vị X,Y.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Mắt Cú | | | | Mỗi đòn đánh thường của tướng địch nhắm vào tướng này, ngay khi nó lên Chuỗi, bị tung xúc xắc: tướng này né với xác suất {p1 + p2 × Công} (không trần). Đòn bị né không gây sát thương (mọi phát của đòn). Khi né, nếu kẻ đánh đang đứng đối diện: tướng này đâm trả nó ngay {p3 + p4 × Công} sát thương vật lý (không phải đòn đánh). Mỗi lần tung xúc xắc (né hay không): phe bạn nhận {p5} lá Q tạm và {p6} lá E tạm của tướng này (X,Y) |
| Q | Mũi Kim | **Nhanh, chỉ ngay sau khi Mắt Cú né một đòn của kẻ đối diện** | {q0} | bản thân | Đòn đâm trả của lần né đó nặng thêm {q1 + q2 × Công} sát thương vật lý lên kẻ đánh. Mỗi đòn đánh chỉ dùng một Q |
| E | Lướt Đêm | **Nhanh, chỉ khi Mắt Cú không né được một đòn của kẻ đối diện (đòn sắp rơi)** | {e0} | bản thân | Với xác suất {e1}, đòn đó thành né chắc chắn (trượt), rồi đòn đâm trả diễn ra như một lần né thường |
| R | Vũ Hội Trăng | thường | {r0} | kẻ đối diện | Tướng địch đối diện dùng hết mọi lá Đánh thường trên tay (xuống Mộ), và lần lượt đánh thường tướng này bằng từng lá, mỗi đòn là một mắt xích riêng (Mắt Cú tung xúc xắc, Q và E tạm dùng được như thường). Mỗi đòn **trúng** tướng này cộng {r1} xác suất né cho các đòn còn lại của R này. Tướng này đã bị hạ hay Tàng Hình: các lá chỉ bị đốt |

Lá Q và E tạm vào tay phe bạn ngay lúc xúc xắc tung, nên dùng được trong chính cửa sổ đó. Chúng biến mất ở cuối lượt kế tiếp của
phe địch và không tính vào giới hạn lá trên tay (như lá tạm của pháp sư và xạ thủ).

## Tham số (đề xuất, số đầu)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 440 / 72 / 0 / 32 / 30 | Chỉ số gốc |
| p1 | 20% | Mắt Cú: xác suất né gốc |
| p2 | 0,001 | Mắt Cú: xác suất né cộng thêm mỗi điểm Công (72 Công = +7,2%, ra 27,2%) |
| p3 | 20 | Mắt Cú: sát thương gốc của đòn đâm trả |
| p4 | 0,3 | Mắt Cú: hệ số Công của đòn đâm trả (20 + 0,3 × 72 = 42) |
| p5 | 1 | Mắt Cú: số lá Q tạm mỗi lần tung xúc xắc (X,Y: 1 = chắc chắn; nerf thì hạ xuống 0,7, 0,5) |
| p6 | 1 | Mắt Cú: số lá E tạm mỗi lần tung xúc xắc (X,Y) |
| q0 | 20 | Mana của Q |
| q1, q2 | 50, 0,9 | Q: sát thương gốc cộng vào đòn đâm trả, hệ số Công (50 + 0,9 × 72 = 115) |
| e0 | 30 | Mana của E |
| e1 | 100% | E: xác suất thành né chắc chắn (hệ số 1; hạ xuống để nerf, không đổi cơ chế) |
| r0 | 50 | Mana của R (sàn dải R tiện ích 50-70, docs/BALANCE.md) |
| r1 | 10% | R: xác suất né cộng thêm cho các đòn còn lại sau mỗi đòn trúng |

Khi code, các số này vào `BALANCE.noctua` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.

**Cân bằng (đo như docs/BALANCE.md, mục tiêu thử 420 Máu, 32 Giáp, không đồ):**
- **Q ≈ 87** (21%): 115 sát thương vật lý thêm qua 32 Giáp (115 × 100/132). Đây là giá trị Q cộng vào, chưa tính đòn đâm trả vì
  đòn đâm trả có cả khi không dùng Q.
- **E ≈ 92** (22%): cứu một đòn của kẻ đối diện (80 Công cho 61 sau Giáp) cộng đòn đâm trả E mở ra (42 → 32) = 93. Q lệch E dưới 6%.
- **R:** tiện ích (đốt hết lá Đánh thường của địch, mỗi lá thành một lần tung xúc xắc); 50 mana.
Số đòn thật của R và tần suất cửa sổ Q/E cần bot đo (docs/BALANCE.md, mục đo bằng bot).

## Ví dụ (Công 72, chưa đồ)

- **Xác suất né:** 20% + 0,001 × 72 = 27,2%. Có đồ cộng 100 Công: 20% + 17,2% = 37,2%.
- **Đâm trả:** 42 vật lý. Qua Giáp 36 của Valbrand: 31.
- **Q sau khi né:** Valbrand đánh, xúc xắc ra né. Noctua tung Q (20 mana) từ lá Q tạm: đòn đâm trả thành 42 + 115 = 157, qua Giáp 36
  còn 115.
- **E khi không né được:** xúc xắc ra trúng, Valbrand sắp chém 80 sát thương. Noctua tung E (30 mana): đòn trượt, rồi đâm trả 42.
- **R:** địch cầm 3 lá Đánh thường. Vũ Hội Trăng: 3 lá xuống Mộ, 3 đòn lần lượt. Đòn 1 trúng: xác suất né của các đòn sau lên 37,2%.
  Đòn 2 bị né: đâm trả, không cộng. Đòn 3: tung với 37,2%. Mỗi đòn đều mở cửa sổ Q (nếu né) hoặc E (nếu không né).

## Chain và Quick

- Đòn đánh của kẻ đối diện lên Chuỗi: xúc xắc tung ngay, **trước** khi hai bên được ưu tiên. Phe Noctua có ưu tiên đầu và thấy kết quả.
- **Q** chỉ chơi được khi kết quả là né **và** kẻ đánh đứng đối diện (không đối diện thì không có đòn đâm trả để làm nặng).
  Q là mắt xích Nhanh; khi nó giải quyết, nó ghi phần sát thương thêm, đòn đánh bị né rồi đòn đâm trả dùng phần đó.
- **E** chỉ chơi được khi kết quả là không né **và** kẻ đánh đứng đối diện. Khi nó giải quyết, kết quả thành né; xác suất {e1} = 1.
- Xạ thủ đánh từ đường khác: Mắt Cú vẫn tung và vẫn né, nhưng không có đòn đâm trả, Q và E đóng.
- Đòn đánh không lên Chuỗi (một số hiệu ứng ép đánh trực tiếp bằng `strike`): xúc xắc tung từng phát lúc trúng, không có cửa sổ Q/E.
- Đòn đâm trả không phải đòn đánh, không lên Chuỗi, không thể bị đáp, và Mắt Cú hay gai của ai cũng không bắt nó: không có vòng lặp.
- **R:** mỗi đòn ép là một mắt xích đánh thường thật của kẻ đối diện; Chuỗi dừng chờ hai bên bỏ qua trước khi nó giải quyết, rồi đòn
  kế tiếp lên Chuỗi. Kẻ đánh bị Choáng hay Xích Chân thì đòn đó hụt và R dừng ở đó (các lá vẫn đã bị dùng hết).

## Khi bị copy hoặc bị cướp

- **Mắt Cú là nội tại:** chỉ Noctua có. Kẻ mượn Q hay E không có xúc xắc nào để trả lời, hai lá này không chơi được (chi phí null).
- **Mirri copy R hay Clasp cướp R:** kẻ đối diện **kẻ tung** dùng hết lá Đánh thường và đánh kẻ tung từng đòn. Không có Mắt Cú thì
  đó chỉ là chịu đòn.
- **Cinderclaw (Vỏ, không khống chế):** R vẫn chạy đủ; Q và E cần cửa sổ của Mắt Cú nên không có.

## Vì sao chọn Noctua (why pick me)

1. **Khắc đấu sĩ và kẻ đánh thường tay đôi.** Kẻ đối diện đánh Noctua là rước đòn đâm trả, và Công của chính cô là sức né.
2. **Đọc xúc xắc rồi chọn:** mỗi đòn cho một quyết định (Q thưởng cho may, E cứu khi xui), cả hai ngang sức.
3. **R phá bài và ép trận đấu tay đôi:** địch mất cả tay lá đánh, còn Noctua có một chuỗi lần né ngày càng dễ.
4. **Lá tạm miễn phí về số lượng:** mỗi lần bị đánh có lá Q và E để trả lời.

## Điểm yếu và cách khắc chế

- **Chiêu và pháp sư:** Mắt Cú chỉ né đòn đánh thường; Lirien, Velothur, Cinderclaw đánh bằng chiêu thì không né, không phản.
- **Ngẫu nhiên:** 27% né nghĩa là hơn 70% đòn vẫn trúng; E tốn 30 mana mới cứu được một đòn.
- **Đánh từ xa:** xạ thủ không đứng đối diện thì không bị đâm trả, Q và E đóng.
- **R tự hại:** trúng cả loạt đòn trong khi tay địch đầy lá là chịu sát thương lớn; dùng khi nhiều Máu hay khi địch là pháp sư.
- **Máu 440, không hồi máu, không Khiên.**

## Code

`packages/shared/src/content/heroes/noctua.ts`, mọi số đọc từ `BALANCE.noctua`, test trong `noctua.test.ts` (xác suất né theo Công;
đâm trả chỉ với kẻ đối diện; lá Q, E tạm; Q chỉ sau khi né và cộng sát thương; E chỉ khi không né và biến thành trượt; R dùng hết
lá, cộng r1 sau mỗi đòn trúng, Q/E trả lời đòn bị ép, R khi đã bị hạ).
- **Mắt Cú:** `onEvent` nghe `chainLinkAdded`: đòn đánh của địch nhắm Noctua thì tung `random` của state với `dodgeChance` =
  p1 + p2 × Công + r1 đã cộng; kết quả nằm ở stack ẩn `noctua.roll` (1 né, 2 không), rồi phát lá Q, E tạm (`countOf`: X,Y).
  `beforeHitTaken` đọc stack đó (không có thì tung từng phát, cho đòn không lên Chuỗi): né thì huỷ phát đó, đánh dấu `missed`;
  `onEvent` nghe `missed` đâm trả một lần (`dealDamage` gắn `noctua.p`), chỉ khi kẻ đánh là kẻ đối diện, cộng phần Q đã ghi.
  Dọn ở `basicAttack`, `chainResolved` và `turnEnd`.
- **Q, E:** `cost` trả null trừ khi `noctua.roll` đúng (1 cho Q, 2 cho E), một đòn đánh của kẻ đối diện đang trên Chuỗi; `resolve`
  chỉ sửa stack (Q ghi phần thêm, E đổi 2 thành 1). Không dùng `ctx.answer`.
- **R:** đốt lá, rồi `pushForcedAttack` (engine, xem docs/ENGINE.md) đẩy từng đòn đánh thật lên Chuỗi; sự kiện `basicAttack` của
  mỗi đòn cộng r1 (nếu trúng) và đẩy đòn kế tiếp.
- Bỏ trạng thái Đèn Dụ (`noctua.lantern`) và lá Lantern Lure.

Hình mẫu: `art/noctua/ref-owner.jpg`.

## Art

Màu: bạc xám, vàng, ánh đèn ấm. Card: `art/noctua/final/card.jpg`. Icon Q/E/R cũ (Mũi Kim, Lantern Lure, Moth Swarm) cần vẽ lại
cho Mũi Kim sau khi né, Lướt Đêm (lướt khỏi đòn), Vũ Hội Trăng (vũ hội dưới trăng): xem skill-gen.
