# Malus, the Orchard Warden

Người cây táo hiền lành, hỗ trợ. Không có trong source cũ: bộ chiêu mới, thay vai Ivern. Bộ chiêu dưới đây theo thẻ cũ của Malus và
đề xuất trong `AUDIT.md` (Táo hồi nhỏ và gỡ hiệu ứng, Khiên hoa nổ vào kẻ làm vỡ, cây non là trạng thái trên Malus).

**Lối chơi (bám kit cũ, cân bằng sau): người làm vườn nuôi đội bằng Táo.** Mỗi lượt Malus kết **Táo** (không trần). Mỗi lượt chàng
trao 1 Táo cho một đồng minh: hồi ít Máu nhưng **gỡ 1 hiệu ứng xấu**, kể cả Choáng. Táo giữ lại thì làm rễ Q trói chắc hơn. Vậy mỗi
lượt là một lựa chọn: cho Táo để cứu đồng đội, hay giữ Táo để khóa địch. Khi địch nhắm đồng minh, E bọc người đó trong **Khiên hoa**:
kẻ nào làm vỡ Khiên thì ăn trọn vụ nổ hoa. R trồng **Cây Hộ Vệ**: cây đánh kẻ đối diện Malus ở đầu các lượt sau. Khác Seluna (hồi
lớn, trả bằng Máu) và Zephyra (Khiên nuôi Gió Thuận): Malus hồi nhỏ, gỡ khống chế và phạt kẻ đánh đồng đội.

Vai: **Trợ thủ** (đánh thường 100% Công, sát thương phép, đánh kẻ đối diện) · Máu 380 · Công 62 · Phép 0 · Giáp 32 · Kháng 33.
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung.
Luật chung: Q luôn yếu hơn E; không có trần tích lũy; số đếm theo đơn vị X,Y. Một đơn vị thời gian = một lượt của bên chịu hiệu ứng.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Harvest | | | | Trong Standby Phase của bạn: đặt {p1} dấu Táo lên tướng này (không giới hạn). Một lần mỗi lượt, trong Main Phase của bạn: bỏ 1 dấu Táo; chọn 1 tướng đồng minh khác còn sống (không bị Cô Lập); nó hồi {p2} + {p3} × Máu tối đa của nó, rồi gỡ 1 hiệu ứng xấu khỏi nó (khống chế trước). Khi tướng này bị hạ: mất {p4} số dấu Táo |
| Q | Rootgrasp | thường | {q0} | 1 địch | Chọn 1 tướng địch; gây {q1 + q2 × Phép} sát thương phép cho nó, rồi nó bị Choáng {q3 + q4 × số dấu Táo trên tướng này} lượt nếu còn sống (không bỏ dấu Táo) |
| E | Blossom Ward | **Quick khi đồng minh bị nhắm** | {e0} | đồng minh đang bị nhắm | Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chọn một tướng đồng minh làm mục tiêu: chọn tướng đồng minh đó; nó nhận Khiên hoa {e1 + e2 × Phép} (thay Khiên hoa cũ, chịu đòn trước các Khiên khác, còn tới khi vỡ). Khi Khiên hoa vỡ vì đòn của một tướng địch: gây {e3 + e4 × Phép} sát thương phép cho tướng địch đó |
| R | Orchard Guardian | thường | {r0} | bản thân | Trồng Cây Hộ Vệ ({r4} Máu, không Giáp, không Kháng) vào ô triệu hồi phụ của phe bạn, thay vật triệu hồi đang có. Trong Standby Phase của bạn, {r1} lần: cây gây {r2 + r3 × Phép} sát thương phép cho tướng đối diện tướng này (không có thì 1 tướng địch ngẫu nhiên không Tàng Hình); hết lần thì cây tàn |

**Hiệu ứng xấu** (Táo gỡ được): trạng thái do địch đặt lên (Choáng, Câm Lặng, Vết Thương Sâu, Rã Giáp, Dấu Băng, Mê Hoặc...) hoặc
trạng thái chặn hành động, chặn chiêu, giảm hồi, Cô Lập. Có nhiều thì gỡ khống chế (Choáng, Câm Lặng) trước.
Tướng bị **Cô Lập** (Kaszhra) không nhận Táo và không nhận Khiên hoa từ đồng minh.

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 380 / 62 / 0 / 32 / 33 | Chỉ số gốc |
| p1 | 1 | Táo kết mỗi lượt của phe mình (X,Y) |
| p2 | 25 | Táo: hồi gốc |
| p3 | 4% | Táo: hồi thêm theo Máu tối đa của người nhận |
| p4 | 100% | Phần Táo mất khi Malus bị hạ (mất hết) |
| q0 | 20 | Mana của Q |
| q1, q2 | 40, 0,4 | Q: sát thương gốc, hệ số Phép |
| q3, q4 | 0,4, 0,1 | Q: Choáng gốc (lượt, X,Y), thêm mỗi Táo đang giữ |
| e0 | 25 | Mana của E |
| e1, e2 | 80, 0,6 | E: Khiên hoa gốc, hệ số Phép |
| e3, e4 | 60, 0,5 | E: sát thương nổ gốc, hệ số Phép |
| r0 | 60 | Mana của R |
| r1 | 2 | R: số lần cây đánh (X,Y) |
| r2, r3 | 145, 0,6 | R: sát thương mỗi lần gốc, hệ số Phép (r2 110 → 145 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| r4 | 120 | R: Máu của cây (đề xuất, chưa cân bằng) |

Khi code, các số này vào `BALANCE.malus` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.

Q yếu hơn E: Q gây 40 và 40% Choáng 1 lượt (6 Táo mới chắc Choáng). E chặn 80 sát thương cho đồng minh rồi trả 60 vào kẻ đánh, tổng
140. Giữ E đáng giá hơn Q khi sửa số. Táo hồi nhỏ (43 Máu cho tướng 450 Máu, so với E của Seluna hồi 100) để Seluna vẫn là người hồi chính.

## Ví dụ (số đề xuất, Phép 0, chưa đồ, chưa tính Giáp và Kháng)

- **Táo:** Valbrand (500 Máu) bị Choáng, còn 260 Máu. Malus trao 1 Táo: hồi 25 + 4% × 500 = 45, Choáng bị gỡ, Valbrand đánh được ngay lượt này.
- **Giữ Táo:** Malus giữ 4 Táo, tung Q lên Mirri: 40 sát thương, Choáng 0,4 + 0,1 × 4 = 0,8 lượt (80% Choáng 1 lượt). Giữ 6 Táo: 1,0, chắc chắn Choáng.
- **Khiên hoa:** Pyrra bắn Seluna. Malus Quick E: Seluna có Khiên hoa 80. Phát bắn 128 vỡ Khiên, Seluna mất 48 Máu, Pyrra ăn 60 sát thương nổ.
- **Cây Hộ Vệ:** Malus tung R (60 mana). Đầu hai lượt sau của phe Malus, cây đánh kẻ đối diện 145 mỗi lần: 290 tổng, khoảng 73% Máu một tướng 400.

## Khi bị copy hoặc bị cướp

- **Mirri copy R:** cây vào ô triệu hồi của phe Mirri, đánh kẻ đối diện Mirri ở đầu các lượt sau của phe Mirri. Sát thương theo sức mạnh
  thích ứng của Mirri. Phần tăng 1,2 của Copycat chưa áp vào cây (xem mục Code).
- **Clasp cướp Q:** rễ đọc Táo của **người dùng** (Clasp không có Táo): Choáng {q3} lượt. **Clasp cướp E:** Khiên hoa và vụ nổ như
  thường, nổ theo loại sát thương của Clasp.
- **Cinderclaw dùng Vỏ Q:** sát thương còn, Choáng thì không (chiêu tái chế bỏ khống chế). Vỏ E chạy như thường.
- **Táo là nội tại của Malus:** chỉ Malus kết và trao Táo. Chiêu mượn không tạo Táo.

## Vì sao chọn Malus (why pick me)

1. **Gỡ khống chế mỗi lượt, miễn phí.** Một Táo cứu đồng đội khỏi Choáng hay Câm Lặng mà không tốn lá, không tốn mana.
2. **Một quyết định mỗi lượt:** cho Táo (hồi, gỡ) hay giữ Táo (rễ Q trói chắc hơn). Không trần: giữ đủ lâu thì mỗi Q là một Choáng chắc.
3. **Phạt kẻ đánh đồng đội.** Khiên hoa vừa đỡ đòn vừa trả đòn vào đúng kẻ làm vỡ.
4. **R gây sát thương khi Malus không cần làm gì:** cây tự đánh ở đầu lượt, Malus rảnh tay cho Táo và Khiên.

## Điểm yếu và cách khắc chế

- **Hồi nhỏ:** Táo không cứu được đồng minh trước một đợt dồn lớn. Gặp đội dồn sát thương, Malus cần Seluna đi cùng.
- **Táo mất hết khi bị hạ:** sát thủ hạ Malus trước là xoá cả kho Táo, rễ Q quay về {q3}.
- **R chậm:** cây chỉ đánh từ đầu lượt sau, và có {r4} Máu: một đòn đánh thường hay chiêu "mọi tướng địch" chặt được nó trước. Đổi chỗ kẻ đối diện thì cây đánh người khác.
- **Câm Lặng và Choáng lên Malus:** Choáng chặn cả việc trao Táo (hành động của tướng).
- **Cô Lập** (Kaszhra) chặn cả Táo lẫn Khiên hoa lên người bị Cô Lập.

## Code

Đã code (29/11/2026) trong `packages/shared/src/content/heroes/malus.ts`, mọi số đọc từ `BALANCE.malus`; test ở
`packages/shared/src/content/heroes/malus.test.ts`.

- **Táo** là stack `malus.apples` trên Malus, +{p1} (X,Y) ở sự kiện `turnStart` của phe mình. Bị hạ mất {p4} (làm tròn xuống).
- **Trao Táo** là hành động của tướng `giveApple` (args: uid đồng minh), qua `heroAction`: chỉ trong lượt mình, chuỗi trống, Malus
  không bị Choáng. Một lần mỗi lượt (stack `malus.gaveOn` = `turnsTaken`). Không trao cho chính Malus, tướng chết, tướng bị Cô Lập.
  Hồi qua `healUnit` (nguồn là Malus; Vết Thương Sâu vẫn giảm). **Hiệu ứng xấu** = trạng thái có nhãn `harmful: true` của engine
  (mọi trạng thái của content đều ghi nhãn); gỡ cái có `crowdControl` trước, bằng `removeStatus`.
- **Q** đọc Táo của người dùng (`ctx.caster`), không tiêu.
- **E** dùng `cost` theo mục tiêu như Zephyra E (`aimedAtSide`). Khiên hoa là trạng thái `malus.bloom` (không hết hạn). Engine chỉ có
  một số Khiên, nên phần hoa giữ ở stack `malus.bloomHp`: trạng thái ghi Khiên trước mỗi đòn (`beforeHitTaken`), sau `damageDealt` trừ
  phần bị hút vào hoa trước. Hoa về 0 do một đòn của địch thì nổ {e3 + e4 × Phép} vào `source` của đòn đó, người gây là tướng đã bọc
  Khiên (loại sát thương của người đó). Khiên mất vì lý do khác (không phải đòn) thì hoa tàn, không nổ.
- **R** gọi `summonToken`: Cây Hộ Vệ là vật triệu hồi (`token: true`, `lane: TOKEN_LANE`, loại `malus.tree`) ở ô triệu hồi phụ của phe
  người tung, {r4} Máu, không Giáp/Kháng, thay vật triệu hồi đang có. Trạng thái `malus.guardian` trên cây (`sourceUid` = người trồng)
  đánh ở `turnStart` của phe mình, kẻ đối diện người trồng (đường của người trồng, kể cả khi người trồng đang chờ hồi sinh), không có thì
  1 địch ngẫu nhiên; đếm lần ở stack `malus.guardianStrikes` trên cây, hết lần thì `removeToken`. Sát thương mỗi lần tính một lần lúc
  tung (`ctx.power`, theo luật mượn), nguồn sát thương là cây (loại sát thương của người trồng). Cây không bao giờ tính mạng.

**Lệch so với thẻ (engine chưa có):** cây đánh qua `dealDamage` từ hook của trạng thái, ngoài `CastContext`, nên phần tăng `amp` 1,2 khi
Mirri copy không áp vào cây (`CastContext` không cho đọc `amp`). Cần engine đưa `amp` ra `ctx` nếu thầy muốn giữ.

Hình mẫu: `art/malus/ref-owner.jpg`.

## Art

Màu: xám vỏ cây, xanh lá, hồng hoa, đỏ táo. Card: `art/malus/final/card.jpg`.
