# Ravessa, the Emerald Blade

Sát thủ song dao, tích Dao trên tay rồi xả một lượt. Thay cho tướng dao găm của source cũ (`starci-league-2`, hero `katarina`):
giữ cơ chế, tên, hình và chiêu là của mình. Thầy chưa chốt chuyện dời đường (AUDIT Q7, "tính sau"), nên thẻ này theo phương án
AUDIT không dời đường: **Dao là lá đặc biệt trên tay**, không rơi vào đường; E chỉ **đổi chỗ với đồng minh** (luật Tốc Biến V3).

**Lối chơi (bám kit cũ, cân bằng sau): gom Dao, chờ lúc, rồi múa một lượt.** Mỗi đầu lượt phe mình, Ravessa nhận một lá **Dao**.
Dao là lá 0 mana: tung ra là chém 1 địch bất kỳ, không tính là đòn đánh. Q Blade Toss chém một địch ở đâu cũng được và cho thêm
một Dao. Dao không có trần, nên Ravessa có thể giữ Dao qua nhiều lượt rồi xả hết trong một lượt, nhưng mỗi Dao chiếm một chỗ trên
tay (giới hạn 10). R Emerald Lotus chỉ mở khi lượt này nàng đã tung ít nhất một Dao: chém tối đa 3 địch, kẻ đối diện chịu 150%.
E Shadow Step là chiêu thoát: trong lượt mình thì đổi chỗ với đồng minh để đứng trước con mồi; khi bị nhắm thì đổi chỗ để **né** cả
mắt xích, rồi chém kẻ đối diện đường mới.

Vai: **Sát thủ** (đánh thường 200% Công, kẻ đối diện) · Máu 320 · Công 76 · Phép 0 · Giáp 28 · Kháng 28. Lá trong bộ: 8 Q, 8 E,
2 R (Dao không nằm trong bộ: chỉ sinh ra trên tay). Mana trả từ bể chung. Luật chung: Q luôn yếu hơn E; không có trần tích lũy;
số đếm theo đơn vị X,Y.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Fallen Blades | | | | Trong Standby Phase của bạn: thêm {p1} lá Dao lên tay (không giới hạn số lá nhận; tay đầy 10 lá thì lá Dao thừa xuống Mộ). Khi một lá Dao do chính tướng này tung giải quyết (không bị né): ghi nhận tướng này đã tung Dao trong lượt này |
| Dao | Dagger (lá đặc biệt) | thường | {p2} | 1 địch | Chém {p3 + p4 × Công} vật lý. **Không phải đòn đánh** (không theo Tốc Đánh, không kích hiệu ứng đòn đánh). Dùng xong vào mộ. Là lá chiêu: Choáng, Câm Lặng chặn được |
| Q | Blade Toss | thường | {q0} | 1 địch | Chọn 1 tướng địch (ở bất kỳ đường nào); gây {q1 + q2 × Công} sát thương vật lý cho nó, rồi thêm {q3} lá Dao lên tay (chỉ khi người tung là Ravessa) |
| E | Shadow Step | **Quick khi Ravessa bị nhắm** (trong lượt mình thì dùng như chiêu thường) | {e0} | 1 đồng minh khác | Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chọn tướng này làm mục tiêu (hoặc khi Chuỗi trống, như chiêu thường trong Main Phase của bạn); chọn 1 tướng đồng minh khác còn sống. Đổi chỗ tướng này với nó, rồi tướng này né mắt xích đó (chỉ tướng này rời khỏi mục tiêu; phần còn lại của mắt xích vẫn giải quyết), rồi gây {e1 + e2 × Công} sát thương vật lý cho tướng đối diện tướng này ở đường mới (không có thì thôi) |
| R | Emerald Lotus | thường | {r0} | tối đa {r1} địch | Chỉ dùng khi trong lượt này tướng này đã tung ít nhất 1 lá Dao; chọn tối đa {r1} tướng địch. Gây {r2 + r3 × Công} sát thương phép cho mỗi tướng đã chọn; riêng tướng đối diện tướng này (nếu được chọn) nhận {r4} lượng đó |

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 320 / 76 / 0 / 28 / 28 | Chỉ số gốc (Máu, Công, Kháng theo source cũ; Giáp 26 lên 28 cho vào dải V3) |
| p1 | 1 | Số lá Dao mỗi đầu lượt (X,Y) |
| p2 | 0 | Mana của lá Dao |
| p3 | 18 | Dao: sát thương gốc |
| p4 | 0,35 | Dao: hệ số Công |
| q0 | 20 | Mana của Q |
| q1 | 35 | Q: sát thương gốc (25 → 35 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| q2 | 0,55 | Q: hệ số Công |
| q3 | 1 | Q: số lá Dao nhận thêm (X,Y) |
| e0 | 25 | Mana của E |
| e1 | 70 | E: sát thương gốc lên kẻ đối diện đường mới (45 → 70 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| e2 | 0,9 | E: hệ số Công |
| r0 | 60 | Mana của R |
| r1 | 3 | R: số địch tối đa (số nguyên: số mục tiêu chọn tay không có phần lẻ) |
| r2 | 40 | R: sát thương gốc mỗi mục tiêu |
| r3 | 0,8 | R: hệ số Công |
| r4 | 150% | R: hệ số lên kẻ đối diện |

Khi code, các số này vào `BALANCE.ravessa` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Nguồn số: mana và Dao theo `katarina.data.ts` cũ (q0 20, e0 25, r0 60, Dao 18 + 35% Công, R 150%). Sát thương Q/E/R theo bản
cân bằng V2 của Katarina (Q 45 + 90%, E 25 + 60%, R 40 + 80% Công), nhưng **đổi số của Q và E cho nhau** để Q yếu hơn E, và hệ số
Q về 0,55 (đúng q2 của file cũ) để Q cộng cả Dao nó cho vẫn dưới E. Lượt cân bằng 29/11 nâng q1 25 → 35 và e1 45 → 70
(xem docs/BALANCE.md).

Q yếu hơn E: Q 77 sát thương và 1 Dao (45 nữa, phải tung thêm một lá: tổng 122); E 138 sát thương, đổi chỗ, và khi bị nhắm thì né cả
một chiêu (thường đáng 100 đến 250 sát thương). Sửa số thì giữ q1 + q2 × Công + (p3 + p4 × Công) × q3 không vượt e1 + e2 × Công.

## Ví dụ (Công 76, chưa đồ, chưa tính Giáp/Kháng)

- Dao: 18 + 0,35 × 76 = **45** vật lý, 0 mana.
- Q: 35 + 0,55 × 76 = **77**, rồi +1 Dao.
- E: 70 + 0,9 × 76 = **138** lên kẻ đối diện đường mới.
- R: 40 + 0,8 × 76 = **101** phép mỗi mục tiêu, kẻ đối diện 101 × 1,5 = **151**. Đủ 3 mục tiêu: 101 + 101 + 151 = **353**.
- Đánh thường: 200% × 76 = 152.

**Lượt xả (đầu lượt có 1 Dao, 80 mana):** Q Blade Toss lên pháp sư hàng sau (77, +1 Dao, 20 mana) → 2 Dao lên chính nó (45 + 45)
→ R chém nó, kẻ đối diện (151) và một địch nữa (101) (60 mana) → lá Đánh thường tặng lên kẻ đối diện (152). Pháp sư hàng sau ăn
77 + 90 + 101 = 268; kẻ đối diện ăn 151 + 152 = 303. Tổng 80 mana.

**Gom Dao:** giữ Dao 3 lượt không tung (3 Dao + 1 từ Q = 4 lá trên tay), lượt thứ tư tung 5 Dao lên một người: 225 sát thương,
0 mana, rồi R vẫn còn 60 mana để dọn.

**Né bằng E:** lượt đối thủ, Pyrra tung R Grand Finale (60 mana) nhắm Ravessa. Ravessa nối chuỗi Shadow Step (25 mana), chọn đồng
minh ở đường 1: hai người đổi chỗ, mắt xích của Pyrra bị huỷ, rồi Ravessa chém kẻ đối diện đường 1 (138).

## Khi bị copy hoặc bị cướp

- **Mirri copy Emerald Lotus** (kẻ đối diện Mirri là Ravessa): Mirri trả {r0} + 20 = 80 mana. **Chiêu mượn bỏ qua điều kiện "đã
  tung Dao"** (theo AUDIT: Mirri không bao giờ có Dao). Đọc max(Công, Phép) = 62: 40 + 0,8 × 62 = 90 phép mỗi mục tiêu, kẻ đối diện
  Mirri (Ravessa) chịu 134.
- **Clasp cướp lá Q/E:** Blade Toss chém 1 địch của Clasp theo luật mượn, **không cho Dao** (Dao là của nội tại Ravessa). Shadow
  Step: Clasp dùng được khi Clasp bị nhắm (hoặc trong lượt mình), đổi chỗ với đồng minh của Clasp, né, chém kẻ đối diện đường mới.
- **Clasp cướp lá Dao:** lá Dao là lá chiêu trên tay, nên cướp được. Clasp tung nó như lá cướp: chém 1 địch theo luật mượn. Dao
  Clasp tung không mở R cho ai.
- **Cinderclaw tái chế** (mộ phe mình): Dao đã tung nằm trong mộ phe Ravessa, nên Cinderclaw cùng phe tái chế được Dao, Q, E như lá
  khác; Q tái chế không cho Dao. Mỗi Dao trong mộ cũng là một lá Scrap của Cinderclaw.
- **Nội tại chỉ cho Ravessa:** Dao đầu lượt, Dao thêm từ Q, và điều kiện R chỉ đọc Dao do chính Ravessa tung.

## Vì sao chọn Ravessa (why pick me)

1. **Với tới mọi địch.** Q và Dao chọn địch ở bất kỳ đường nào: pháp sư, trợ thủ hàng sau không trốn được.
2. **Một lượt bùng nổ không báo trước.** Dao không trần và 0 mana: đối thủ thấy tay nàng dày lên mà không biết lượt nào nàng xả.
3. **Khó bắt.** E né cả một chiêu lớn, đối thủ mất mana và lá, Ravessa còn đổi sang đứng trước con mồi mới.
4. **R dọn ba người**, kẻ đối diện chịu 150%: kết thúc lượt xả.

## Điểm yếu và cách khắc chế

- **Máu 320, Giáp 28:** rất mỏng. Nhắm nàng bằng đòn rẻ (lá Đánh thường, Q rẻ) để mồi E, giữ chiêu lớn cho sau khi E đã dùng.
- **Dao chiếm tay.** Giữ nhiều Dao thì tay đầy, lá rút được và Dao mới bị đốt vào mộ.
- **R cần Dao trong lượt.** Câm Lặng hay Choáng nàng trước lượt xả là khoá cả Dao lẫn R.
- **E cần đồng minh còn sống.** Đứng một mình trên sân thì không né được.
- **Đè Dao trên tay:** Clasp cướp Dao về dùng; thẻ khoá lá trên tay làm nàng mất lượt xả.

## Code

Đã code: `packages/shared/src/content/heroes/ravessa.ts`, số ở `BALANCE.ravessa`, test ở `ravessa.test.ts`.

- **Dao** là skill ẩn `ravessa.dagger` (đăng ký qua `skills` của plugin `heroes`, không phải Q/E/R của tướng, nên không nằm trong
  bộ). Lá Dao = lá chiêu thường (`temp: false`, `heroId: "ravessa"`), dùng xong vào mộ. Module cần một `slot`, nên Dao mang
  `slot: "Q"` (client nên đọc id `ravessa.dagger` để vẽ lá Dao riêng).
- Nội tại: `turnStart` phe mình, `rollCount(p1)` lá Dao. Giới hạn tay theo `RULES.handLimit` (lá tạm không tính), tay đầy thì Dao
  vào mộ, giống `giveCard` của engine (hàm đó không export).
- R mở khi stack `ravessa.daggerTurn` bằng `turnsTaken` của phe: nội tại ghi stack khi một Dao do chính Ravessa tung **giải quyết**
  (`skillResolved`). Dao bị né thì không tính. Người mượn (Mirri copy) bỏ qua điều kiện.
- E: `speed: "quick"`, mục tiêu `oneAlly` (phải là đồng minh khác). Chuỗi trống thì dùng trong lượt mình; chuỗi đang mở thì chỉ khi
  người tung bị nhắm (`targetedNow`, mọi người tung, kể cả kẻ cướp). Đổi chỗ bằng `swapLanes`, né bằng
  `ctx.answer({ damageScale: 1, reflect: 0, exclude: [người tung] })`: **chỉ người tung rời khỏi mục tiêu**, phần còn lại của mắt xích
  vẫn giải quyết (chiêu "mọi tướng địch" vẫn trúng đồng minh), rồi chém `ctx.opposite`.
- Q cho Dao chỉ khi người tung là Ravessa.

Lệch so với sheet (giới hạn engine hiện tại):
- **Mục tiêu tính lại lúc giải quyết:** mục tiêu của mắt xích bị né được tính từ kiểu mục tiêu của nó **lúc giải quyết**, sau lần đổi
  chỗ. Một chiêu `opposite` nhắm Ravessa vì thế trúng đồng minh vừa vào đường của nàng (đồng minh đứng ra đỡ). Đòn đánh thường và chiêu
  chọn 1 địch thì chỉ trượt.
- **Số mục tiêu R là số nguyên** ({r1}): `upToEnemies` không có phần lẻ.

## Art

Màu: xanh ngọc và bạc. Theo hình mẫu của thầy (`art/ravessa/ref-owner.jpg`): tóc nâu xoăn dài, khuyên ngọc lục bảo, váy lụa xanh ngọc viền bạc, đai đùi cắm kunai, cầm một kunai lớn. Card chốt 2026-11-29: `art/ravessa/final/card.jpg` (dáng ngồi vắt chân giữ từ hình mẫu, kunai to, nền xanh ngọc sạch).
