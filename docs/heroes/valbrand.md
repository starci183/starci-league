# Valbrand, the Iron Vanguard

**Thầy duyệt 02/12/2026** (USP và bộ chiêu như dưới đây).

**Đấu sĩ · hiệp sĩ thép · bỏ cộng dồn, thầy 02/12/2026.** Thay Garen của source cũ (`garen`).

**USP: mạnh không cần đồ, không cần chiêu.** Ô đồ trống cho Máu và Công ngay khi ra sân; không tung chiêu trong lượt mình để đòn đánh thường kế tiếp mạnh hơn 10%. Đánh thường, Q, E và R chỉ đánh tướng đối diện; ô triệu hồi không có đối diện.

## Lối chơi

Ra sân với 3 ô đồ trống: **495 Máu, 105 Công**, đủ sức đấu tay đôi bằng đánh thường. Nếu lượt mình trước đó không tung chiêu, **đòn đánh thường kế tiếp tăng 10% sát thương**, áp cho mọi hit của đòn đó rồi tiêu. Không còn dấu Thép hay lượng cộng dồn: chờ nhiều lượt vẫn chỉ có một đòn được tăng 10%. Mới vào sân chưa có lượt trước nên chưa có thưởng đánh; chết xóa trạng thái sẵn sàng, lượt đang chết không cấp thưởng.

Q đổi thưởng đánh của lượt kế tiếp lấy sát thương và Câm Lặng. E đổi cơ hội đó lấy hồi phục tức thời, có thể đáp khi bị nhắm; E dùng ở lượt địch không làm mất thưởng đã có hay điều kiện của lượt mình tiếp theo. R kết liễu kẻ đối diện bằng phần sức mạnh từ ô đồ còn trống. Đeo đồ mất 15 Máu/10 Công thưởng của mỗi ô vừa lấp, đổi lấy chỉ số và hiệu ứng thật của đồ; không coi đồ luôn là lựa chọn tốt hơn.

## Bộ chiêu

| Ô | Tên | Hiệu ứng |
|---|---|---|
| Passive | Kiên Định | Mỗi ô đồ trống cho thêm {p1} Máu tối đa và {p2} Công. Nếu lượt mình trước đó còn sống và không tung bất kỳ chiêu nào, đòn đánh thường kế tiếp tăng {p3} sát thương. Thưởng cố định, tiêu sau cả đòn, không cộng dồn |
| Q | Đòn Câm Lặng | Tối đa {q4} lần mỗi lượt; chọn tướng đối diện. Gây {q1 + q2 × Công} sát thương vật lý, rồi Câm Lặng {q3} lượt của bên chịu hiệu ứng |
| E | Lốc Thép | Nhanh: khi bị đòn đánh hoặc chiêu địch nhắm, hoặc chuỗi trống trong lượt của bạn; tối đa {e6} lần mỗi lượt. Chọn tướng đối diện; gây {e1 + e2 × Công} vật lý cho riêng nó, rồi hồi {e3} Máu thực mất do hit đó nếu người tung còn sống |
| R | Phán Quyết Tiên Phong | Tối đa {r4} lần mỗi lượt; chọn tướng đối diện. Gây {r1 + r2 × Máu thưởng từ ô đồ trống + r3 × Công thưởng từ ô đồ trống} sát thương chuẩn. Chỉ đọc phần thưởng Kiên Định trên chính người tung |

Mọi chiêu giá **0 mana**. Giới hạn Q/E/R áp cho Valbrand, đếm lần giải quyết, reset mỗi lượt của **một trong hai bên**; đây là bộ đếm dùng chiêu trong lượt, không phải sức mạnh cộng dồn. Điều kiện mất thưởng đánh ở lượt kế tiếp tính ngay cả lá đã tung nhưng sau đó bị hụt/vô hiệu; không phụ thuộc bộ đếm giải quyết chiêu.

## Tham số (balance)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu | 450 | Máu gốc trước thưởng ô đồ trống |
| Công | 75 | Công gốc trước thưởng ô đồ trống |
| Phép | 0 | Phép gốc |
| Giáp | 36 | Giáp gốc |
| Kháng | 30 | Kháng phép gốc |
| p1 | 15 | Máu tối đa mỗi ô đồ trống |
| p2 | 10 | Công mỗi ô đồ trống |
| p3 | 0,10 | Tăng 10% sát thương đòn đánh thường kế tiếp sau lượt mình không tung chiêu; không cộng dồn |
| q0 | 0 | Mana Q |
| q1 | 56 | Sát thương gốc Q |
| q2 | 1,4 | Hệ số Công Q (140%) |
| q3 | 1 | Lượt Câm Lặng của bên chịu hiệu ứng |
| q4 | 2 | Số lần Q tối đa mỗi lượt |
| e0 | 0 | Mana E |
| e1 | 40 | Sát thương gốc E |
| e2 | 1 | Hệ số Công E (100%) |
| e3 | 0,40 | Hồi 40% Máu thực mất do E |
| e6 | 1 | Số lần E tối đa mỗi lượt |
| r0 | 0 | Mana R |
| r1 | 120 | Sát thương chuẩn gốc R |
| r2 | 0,80 | Hệ số Máu được Kiên Định cấp từ ô trống |
| r3 | 3 | Hệ số Công được Kiên Định cấp từ ô trống (300%) |
| r4 | 1 | Số lần R tối đa mỗi lượt |

Số ô đồ lấy từ `RULES.itemSlots` (hiện 3), không có tham số riêng chép lại. `p4` đã bỏ cùng dấu Thép; `e4/e5` đã bỏ cùng phần chém thêm địch. Buff/nerf sửa số trong `packages/shared/src/content/balance.ts`.

## Ví dụ và cân bằng

Chuẩn: mục tiêu 420 Máu, Giáp/Kháng 32, không Khiên; Valbrand không đồ, đủ thiếu Máu để nhận trọn hồi phục. Làm tròn ở từng hit và lần hồi.

| Hành động | Tính | Kết quả |
|---|---|---|
| Chỉ số không đồ | 450 + 3 × 15; 75 + 3 × 10 | 495 Máu, 105 Công |
| Q | (56 + 1,4 × 105) / 1,32 | 154 sát thương + Câm Lặng 1 lượt |
| E | (40 + 105) / 1,32 = 110; 110 × 40% = 44 | 110 sát thương + hồi 44 = **154** giá trị |
| R, 3 ô trống | 120 + 0,8 × 45 + 3 × 30 | **246 chuẩn**, 58,6% Máu chuẩn |
| R, 2 / 1 / 0 ô trống | 120 + số ô trống × (0,8 × 15 + 3 × 10) | 204 / 162 / 120 chuẩn |
| Đánh thường, không / có thưởng | 105 × (1 hoặc 1,1) / 1,32 | 80 / 88 mỗi hit; chỉ đòn kế tiếp nhận thưởng |
| Đánh không lá, không / có thưởng | Cùng phép tính × 0,66 | 53 / 58 mỗi hit |

**Q và E ngang giá trị mỗi lần tung: lệch 0% ở chuẩn.** Trước làm tròn, `56 + 1,4 × Công = (40 + Công) × 1,4`, nên quan hệ giữ khi Công đổi. Q có Câm Lặng và nhiều sát thương ngay hơn, E có Quick và hồi; không quy đổi Câm Lặng thành sát thương cố định. Khi đã đầy Máu, bị Vết Thương Sâu, mục tiêu có Khiên hoặc chỉ còn ít Máu, giá trị hồi E giảm. Không cộng hai lần Q để so với một lần E.

Địch có 420 hay 4200 Máu, R không đồ vẫn là 246 chuẩn trước Khiên; không đọc % Máu tối đa địch. Trang bị cho thêm 100 Máu/20 Công ở ô đầu: Valbrand có 580 Máu/115 Công, nhưng R chỉ dùng 30 Máu/20 Công còn được P cấp, gây 204. Thưởng đánh thường không tăng Q/E/R.

E vào Khiên hấp thụ hết: hồi 0. E hạ mục tiêu chỉ còn 10 Máu: hồi 4. Mọi hit của đòn đánh được thưởng, kể cả chí mạng, đều nhân `1,1`; lượng đánh không lá và giảm sát thương của đáp trả vẫn giữ hệ số riêng. Sau cả đòn, thưởng bị tiêu kể cả khi đánh hụt do Mù hoặc bị Khiên hấp thụ hết.

## Chain, Quick, mượn chiêu và đỡ đòn

- **Thưởng đánh kế tiếp:** cuối lượt chính phe mình khi còn sống, cập nhật trạng thái theo đúng lượt vừa kết thúc. Đánh thường, phép của người chơi, đeo đồ và chiêu của đồng minh không phải chiêu Valbrand. Bất kỳ chiêu nào do Valbrand tung, kể cả lá cướp/tái chế, đều mất thưởng của lượt kế tiếp. Chiêu đã lên chuỗi dù bị negate, né, mất mục tiêu hoặc người tung bị Câm Lặng vẫn tính; thao tác bị engine từ chối không tính. Dùng chiêu trong lượt hiện tại không tiêu thưởng từ lượt trước ngay lập tức; nếu chưa đánh thì cuối lượt đó xóa thưởng cũ. Nhiều lượt không tung chiêu chỉ làm mới cùng một thưởng, không tăng số đòn hay phần trăm.
- **Thứ tự:** chuỗi giải quyết từ trên xuống. E hồi trước mắt xích đang được đáp; E không tự Khiên, không giảm sát thương hay vô hiệu đòn đó. Khi bên kia nhắm đồng minh khác, E không dùng được; khi họ nhắm Valbrand từ đường khác, E vẫn đánh kẻ đối diện Valbrand, không đánh người đang nhắm. Không được tự nối E vào chuỗi của phe mình nếu thiếu điều kiện bị nhắm.
- **Đối diện:** Q/E/R là `opposite`, không cần chọn địch tùy ý; lựa chọn ngoài đường không đổi mục tiêu tự động. **Khoá theo tướng (chủ game, 05/12/2026):** kẻ đứng đối diện lúc đặt lá là mục tiêu của mắt xích; nó đổi chỗ, bị kéo hay lướt đi thì vẫn ăn đòn ở đường mới, người mới vào đối diện không bị đánh thay. Nếu nó chết/không thể bị chọn/đã né thì không chém bù người khác. Đánh thường đã nhắm một người mà người đó rời đường vẫn trúng người đó. Ô triệu hồi không bao giờ là đối diện.
- **Tank pull:** đặc quyền câu chiêu của vai đỡ đòn chỉ áp chiêu `oneEnemy`, không kéo Q/E/R của Valbrand. Nếu một chiêu Quick redirect sang người không đối diện, kit Valbrand không gây sát thương hay Câm Lặng lên người đó và không quay lại đánh mục tiêu cũ. Borvik nhận phần sát thương thay bằng nội tại là phản ứng riêng trên hit đối diện, không phải Valbrand tự chọn thêm mục tiêu.
- **Copy/steal:** Q/E đọc Công của người tung qua quy tắc adaptive `max(Công, Phép)` khi mượn; sát thương vật lý đổi theo hệ của người mượn. Không nhận Kiên Định hay thưởng đánh kế tiếp. Pháp sư có 120 adaptive mượn Q gây 170 qua Kháng 32; E gây 121 và hồi 48 nếu thiếu đủ Máu. R giữ chuẩn, đọc phần thưởng ô trống trên chính người tung: Mirri không có P nên R copy gây **120**, không lấy 45 Máu/30 Công của Valbrand gốc. Bắt Chước trả giá R gốc + 20 = 20 mana; lá R cướp giá 0.
- **Tái chế và giảm lực:** tái chế Q bỏ Câm Lặng theo luật chung; không mang P. `amp` của lá/mượn chiêu áp đúng một lần lên sát thương; E hồi theo sát thương đã gây rồi qua `ctx.heal`, vì vậy hồi chịu `amp` lần nữa theo luật engine hiện tại. Không tự thêm lá tạm pháp sư cho Valbrand.
- **Chết/đồ:** chỉ cộng thưởng ô trống lúc vào sân và khi đeo đồ; hồi sinh giữ chỉ số/đồ, không cộng thưởng lần hai, không giữ thưởng đánh cũ. Khi lấp ô, giảm đúng phần Máu tối đa/Công P đã cấp; Máu hiện tại chỉ bị chặn ở trần mới, không bị trừ thêm như sát thương.

## Code và phạm vi

`packages/shared/src/content/heroes/valbrand.ts` đọc `BALANCE.valbrand`. `valbrand.attackReady` là cờ 0/1 cho đòn kế tiếp, không phải dấu cộng dồn; `valbrand.emptyHp/emptyAd` giữ đúng phần chỉ số P cấp. `skillResolved` cùng `chainResolved` ghi lượt đã tung chiêu (kể cả hụt); `turnEnd` thay cờ theo lượt vừa qua, `basicAttack` tiêu sau mọi hit và `onDeath` xóa cờ. Test ở `valbrand.test.ts` chạy qua engine thật, gồm trang bị, hết lượt, hồi sinh, giới hạn chiêu, hit nhiều lần, Quick, di chuyển, copy/cướp và redirect.

**Chọn mục tiêu:** picker đánh thường chung từ chối token và đích ngoài đường cho mọi đấu sĩ, kể cả khi có đồ tăng tầm hay
Khiêu Khích; thao tác bị từ chối không tiêu hành động/lá. Hook Valbrand vẫn kiểm lại đối diện khi hit giải quyết sau di chuyển
hoặc redirect. Không còn huy hiệu Thép cần đăng ký; chữ thẻ Cocos lấy từ `art/gallery/skills.json`, thuộc lane nội dung giao diện, không từ trang này.

### Kiểm chứng 02/12/2026

- `node scripts/sync-cocos.mjs`: đạt sau khi dùng Python đã cài có Pillow trong PATH của tiến trình.
- `npm.cmd run typecheck`: dừng ở `packages/shared` do lane Velvette đang đổi export/tham số (`DRUNK`, `drunk`, `offeredDrink`, `q3`, `p2`); chưa chạy đến server/Cocos.
- `npm.cmd test`: runner `tsx` dừng trước khi nạp test vì sandbox `uv_os_get_passwd ENOMEM`.
- `node --experimental-strip-types --test packages/shared/src/content/heroes/valbrand.test.ts`: **27/27 đạt** sau rework, trước khi lane Velvette đổi export. Gồm thưởng cố định, nhiều lượt không cộng dồn, tiêu sau mọi hit/chí mạng/đánh không lá, Mù/Khiên, mất thưởng sau lượt tung chiêu, chết/hồi sinh và Q≈E.
- Chạy toàn bộ shared/server bằng cùng runner Node sau đó: **78 đạt, 26 file test lỗi nạp module**, gồm Valbrand, do import Velvette chưa đồng bộ. Đây là snapshot cây nhiều lane đang sửa; không sửa ngoài lane và không coi toàn bộ suite đã xanh.

- Khoá theo tướng (05/12/2026): Q/E/R `opposite` khoá kẻ đối diện lúc đặt lá (`ChainLink.targetUids`, `frontUid`). Kiểm tra "chỉ đánh trước mặt" trong Q/E/R và hook đánh thường dùng `ctx.inFront` / `inFront(world, unit, target)`: kẻ đối diện bây giờ hoặc kẻ đã bị khoá lúc đặt lá. Redirect sang người không đối diện vẫn hụt. Test trong `valbrand.test.ts`.

## Art

Màu xanh lam, bạc, vàng; giáp hiệp sĩ, áo choàng lam, đại kiếm. Card: `art/valbrand/final/card.jpg`.
