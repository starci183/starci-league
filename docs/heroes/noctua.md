# Noctua, the Moth Lantern

Cô gái bướm đêm cầm kiếm kim và đèn lồng, đấu sĩ đánh lừa. Tướng mới, không thay ai. Kit mới của thầy (01/12/2026): **phản công
cầu may**.

**Lối chơi: để địch đánh mình, đánh trượt thì ăn đòn trả.** Mắt cú (nội tại) làm đòn đánh thường nhắm Noctua có lúc trượt. Mỗi lần
trượt, Noctua **phản đòn ngay** kẻ vừa đánh, và phe cô nhận **1 lá E tạm** (Lantern Lure). E là chiêu Nhanh: khi địch đánh thường vào
một đồng minh, Noctua treo đèn **dụ đòn đó về mình**, và với đòn ấy mắt cú trượt dễ hơn hẳn ({p1} + {e1}). R thả đàn bướm đốt sạch
lá Đánh thường trên tay địch, và **mỗi lá bị đốt thành một đòn đánh lùa vào Noctua**: một cơn mưa lần tung xúc xắc, lần nào trượt
là một lần phản đòn. Khác Kaszhra (né cả mắt xích) và Pyrra (phản theo đòn trúng): Noctua không né chắc chắn, cô sống bằng việc
**bị đánh trượt** và trả đòn mỗi lần như thế.

Vai: **Đấu sĩ** (đánh thường 100% Công, nút Đánh không cần lá 66% mỗi lượt, đánh kẻ đối diện) · Máu 440 · Công 72 · Phép 0 · Giáp 32 ·
Kháng 30 · sát thương vật lý. Lá trong bộ: 8 Q, 8 E, 2 R (cộng lá E tạm từ nội tại). Mana trả từ bể chung. Không có trần tích lũy.

Trạng thái mới:
- **Đèn Dụ** (id `noctua.lantern`, không xấu): chỉ nằm trên Noctua khi cô vừa dụ một đòn đánh về mình bằng E. Mắt cú đọc nó: mỗi
  phát của đòn đó trượt với xác suất {p1} + {e1}. Mất ngay sau đòn đánh đó, hoặc ở cuối lượt.
- **Lá E tạm**: lá Lantern Lure biến mất ở cuối lượt hiện tại hoặc lượt tới của phe địch (đúng lúc địch có thể đánh đồng minh
  của cô), như lá miễn phí của đồ. Không tính vào giới hạn lá trên tay.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Owl Eyes | | | | Mỗi phát đòn đánh thường của tướng địch vào tướng này có xác suất {p1} trượt (chiêu không bao giờ trượt). Mỗi lần một phát đòn đánh thường của địch trượt tướng này (do Owl Eyes hay do kẻ đánh bị Mù): tướng này phản đòn ngay kẻ đánh {p3 + p4 × Công} sát thương vật lý (không phải đòn đánh), và phe bạn nhận 1 lá E tạm của tướng này. Nếu suốt {p2} lượt liền của phe địch không có đòn đánh thường nào của địch nhắm vào tướng này: đầu lượt của phe bạn nhận 1 lá E tạm. Tối đa 1 lá E tạm từ nội tại mỗi lượt (lượt của mỗi phe tính riêng) |
| Q | Needle Thrust | thường | {q0} | 1 địch | Chọn 1 tướng địch; gây {q1 + q2 × Công} sát thương vật lý cho nó |
| E | Lantern Lure | **Nhanh khi địch đánh thường vào đồng minh** (không phải vào chính tướng này) | {e0} | bản thân | Nhanh: khi một đòn đánh thường của địch chọn một tướng đồng minh khác làm mục tiêu: đòn đó đổi mục tiêu sang tướng này (đủ sát thương); với đòn đó, mỗi phát trượt tướng này với xác suất {p1} + {e1} |
| R | Moth Swarm | thường | {r0} | mọi địch | Đốt (bỏ xuống Mộ) mọi lá Đánh thường trên tay phe địch. Với mỗi lá bị đốt: một tướng địch còn đánh được (lần lượt theo đường, từ đường 0) đánh thường tướng này một lần. Tướng này đã bị hạ hay đang Tàng Hình: các lá chỉ bị đốt |

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 440 / 72 / 0 / 32 / 30 | Chỉ số gốc |
| p1 | 20% | Owl Eyes: tỉ lệ mỗi phát đòn đánh thường của địch trượt Noctua. **Số tạm: thầy nói "tính sau"** |
| p2 | 2 | Owl Eyes: số lượt liền của phe địch không đánh thường vào Noctua thì cô nhận 1 lá E tạm |
| p3 | 20 | Owl Eyes: sát thương gốc của đòn phản khi địch đánh trượt |
| p4 | 0,3 | Owl Eyes: hệ số Công của đòn phản (20 + 0,3 × 72 = 42, khoảng nửa một đòn đánh thường) |
| q0 | 15 | Mana của Q |
| q1 | 65 | Q: sát thương gốc |
| q2 | 0,7 | Q: hệ số Công |
| e0 | 20 | Mana của E |
| e1 | 40% | E: xác suất trượt cộng thêm cho đòn bị dụ (20% + 40% = 60% mỗi phát) |
| r0 | 50 | Mana của R (sàn của dải R tiện ích 50-70, docs/BALANCE.md) |

Khi code, các số này vào `BALANCE.noctua` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.

## Ví dụ (số đề xuất, Công 72, chưa đồ)

- **Q:** 65 + 0,7 × 72 = 115. Qua Giáp 36 của Valbrand (× 100/136): 85.
- **Đòn phản:** 20 + 0,3 × 72 = 42; qua Giáp 36: 31. Valbrand đánh Noctua 5 lần, trung bình 1 lần trượt: anh ta mất 31, Noctua có
  thêm 1 lá E.
- **E cứu đồng minh:** Kaszhra (sát thủ, 200% Công) đánh Pyrra. Noctua tung E (20 mana): đòn chuyển sang Noctua, mỗi phát 60% trượt.
  Trượt: Pyrra không mất gì, Noctua không mất gì, Kaszhra ăn 42 trước Giáp, Noctua có lá E mới (nếu lượt này chưa nhận) để dụ đòn
  kế tiếp.
- **R khi tay địch đầy lá đánh:** địch cầm 4 lá Đánh thường. Moth Swarm: 4 lá xuống Mộ, 4 đòn lùa vào Noctua (các tướng địch thay
  phiên). Trung bình 0,8 đòn trượt, mỗi đòn trượt một lần phản; tối đa 1 lá E. Đổi lại Noctua chịu khoảng 3 đòn đánh: dùng khi
  Máu còn nhiều, hay khi địch toàn pháp sư (đòn đánh yếu).

## Vì sao không có vòng lặp

- **Đòn phản không phải đòn đánh:** nó là sát thương thẳng của nội tại (gắn id `noctua.p`), không lên Chuỗi, không phải đòn đánh
  thường. Vì vậy Owl Eyes của một Noctua khác, giáp gai hay mọi thứ "khi bị đánh thường" đều không bắt nó, không có đòn trả của đòn trả.
- **E cần một đòn đánh của địch trên Chuỗi:** lá E tạm không tự làm gì; muốn dùng phải có địch đánh đồng minh.
- **Đòn đánh tốn lá:** địch chỉ đánh được bằng lá Đánh thường (hay nút không cần lá của đấu sĩ, một lần mỗi lượt). R đốt lá, nên số
  đòn bị lùa có hạn bằng số lá đã có trên tay.
- **Tối đa 1 lá E từ nội tại mỗi lượt:** dù trượt bao nhiêu lần (cả cơn mưa của R), mỗi lượt chỉ thêm một lá. Trượt quá trần vẫn phản.

## Khi bị copy hoặc bị cướp

- **Owl Eyes là nội tại:** chỉ Noctua có. Kẻ mượn E vẫn dụ được đòn về mình (đủ sát thương) nhưng không có tỉ lệ trượt nào, không phản.
- **Mirri copy R hay Clasp cướp R:** lá đánh trên tay đối thủ của kẻ tung vẫn bị đốt, và mỗi lá thành một đòn đánh vào **kẻ tung**
  (không phải Noctua). Không có Owl Eyes thì đó chỉ là chịu đòn.
- **Clasp cướp Q:** Q thường, đọc Công theo luật mượn 1 (max(Công, Phép) của người tung), đổi loại sát thương theo người tung.
- **Cinderclaw (Vỏ, không khống chế):** Q, E, R đều chạy đủ (không có khống chế nào).

## Vì sao chọn Noctua (why pick me)

1. **Khắc đội đánh thường.** Đấu sĩ, sát thủ, xạ thủ đánh Noctua là tự rước đòn phản, và mỗi lần trượt cho cô thêm lá E.
2. **Vệ sĩ may rủi:** E kéo đòn đánh của sát thủ ra khỏi tướng giấy (Pyrra, Aurelle) về một đấu sĩ 440 Máu với 60% trượt.
3. **R vừa phá bài vừa phản đòn:** địch mất cả tay lá đánh, còn Noctua có một chuỗi lần tung để phản.
4. **Bị bỏ mặc cũng có lợi:** địch không đánh cô {p2} lượt liền thì cô vẫn nhận lá E.

## Điểm yếu và cách khắc chế

- **Pháp sư và chiêu:** Owl Eyes chỉ làm trượt đòn đánh thường; Lirien, Velothur, Cinderclaw đánh bằng chiêu thì không trượt, không
  bị phản, và E không dụ được chiêu.
- **Ngẫu nhiên:** 20% là xác suất; R có thể biến thành 4 đòn trúng thẳng vào mặt.
- **Lá E tạm ngắn hạn:** hết ở cuối lượt hiện tại hoặc lượt tới của địch; không có đòn đánh nào nhắm đồng minh thì lá phí.
- **Máu 440, không hồi máu, không Khiên:** bị dồn bằng chiêu là chết như một đấu sĩ thường.

## Code

Đã code (01/12/2026) trong `packages/shared/src/content/heroes/noctua.ts`, mọi số đọc từ `BALANCE.noctua`, test trong
`noctua.test.ts` (Q; trượt thì phản và cho lá E; trượt lần hai cùng lượt chỉ phản; tỉ lệ trượt thường và dưới Đèn Dụ; {p2} lượt
yên thì có lá; bị đánh thì đếm lại; E chỉ Nhanh khi địch đánh đồng minh và đổi mục tiêu; R đốt lá, lùa đòn, tối đa 1 lá E; R khi
Noctua đã bị hạ).
- **Owl Eyes:** `beforeHitTaken` trên Noctua: mỗi phát không có id chiêu từ địch, tung `random` của state < p1 (+ e1 khi có Đèn
  Dụ) thì huỷ phát đó và đánh dấu `missed`. Engine gửi sự kiện `missed` cho mọi phát bị huỷ vì trượt (Owl Eyes và Mù), nên trượt
  vì Mù cũng được tính. `onEvent` nghe `missed`: phản đòn bằng `dealDamage` gắn `noctua.p`, rồi phát lá E tạm (`tempUntil` = phe
  địch). Trần 1 lá mỗi lượt: stack ẩn giữ số của lượt (`round × 2 + phe`) đã phát lá. Đếm lượt yên: cờ ẩn khi có đòn đánh thường
  của địch vào cô trong lượt địch, cộng/đặt lại ở `turnEnd` của phe địch, phát lá ở `turnStart` của phe cô.
- **E:** `cost` trả null trừ khi mắt xích trên đỉnh Chuỗi là đòn đánh của địch nhắm một tướng đồng minh khác; `resolve` dùng
  `ctx.answer({ redirect: true, redirectTo: caster })` (cùng cơ chế với Leafstep của Sylvaren) và gắn Đèn Dụ.
- **R:** đốt lá Đánh thường của tay địch, rồi với mỗi lá gọi `strike` của engine (phần thân của một đòn đánh khi mắt xích giải
  quyết, tách ra từ `resolveLink`): mọi phát chạy đủ hook (trượt, chí mạng, nội tại), nhưng không lên Chuỗi.
- Engine thêm (chung, không riêng Noctua): `Hit.missed`, sự kiện `missed`, và hàm `strike`. Mù (`content/base.ts`) đánh dấu
  `missed` khi huỷ phát đánh. Bỏ trạng thái Bị Chiếu (`lit`) của kit cũ.

Hình mẫu: `art/noctua/ref-owner.jpg`.

## Art

Màu: bạc xám, vàng, ánh đèn ấm. Card: `art/noctua/final/card.jpg`.
