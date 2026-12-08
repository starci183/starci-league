# Mirri, the Looking-Glass Witch

Mèo phù thủy cầm gương · **Pháp sư** · **thầy duyệt 02/12/2026**.

**USP:** tướng duy nhất có bộ chiêu riêng dùng **chiêu cuối của ĐỊCH**. Q/E rẻ để câu lá Bắt Chước; đòn quyết định là mượn R của kẻ đối diện đúng lúc.

## Lối chơi

Q Chưởng Bùa chọn một địch bất kỳ; E Tiệc Gương đánh kẻ đối diện rồi hồi máu theo sát thương thực gây. Cả hai cấu nhẹ,
ngang giá trị mỗi lá khi E hồi đủ; Q linh hoạt và rẻ hơn, E giúp sống lâu. Mỗi lá Q/E **của chính Mirri** tung xong quay
Gương Ước: 0,25 lá theo đơn vị X,Y, tức 25% nhận 1,0 lá Bắt Chước. Không có tầng hay trần tích lũy riêng.

Dành mana chung để tung Bắt Chước khi R đối diện có ích nhất: kết liễu, cứu đội hoặc dùng khống chế trước khi mắt xích địch giải.
Bắt Chước luôn Quick, nhưng vẫn theo quyền ưu tiên của Chuỗi. Không chọn một địch khác làm nguồn R.

Vai pháp sư theo luật thầy: mỗi lượt nhận một lá Q/E tạm, 0 mana, 70% sức mạnh; lá Q/E tạm của Mirri vẫn quay đủ 25%,
không giảm xác suất theo sức mạnh. Sát thương Q/E thấp hơn xạ thủ; sức mạnh chính nằm ở chiêu cuối mượn.
Mana từ bể chung: tối đa 200, đầu trận 80, hồi 5 mỗi lượt theo `RULES.mana`. Draw Phase có thể tạo lá chiêu của tướng;
không còn giả định bộ bài luôn chứa 8 Q, 8 E, 2 R. Lá Bắt Chước nhận được là lá thường, chịu luật bỏ bài ở End Phase.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Gương Ước | | | chính Mirri | Sau khi tung xong một lá Q/E của chính mình, kể cả lá tạm pháp sư: nhận {p1} lá R theo X,Y (25% nhận 1,0 lá). Lấy Bắt Chước thường từ bộ nếu còn, không thì tạo mới. Chiêu mượn, copy, cướp và tái chế không tính |
| Q | Chưởng Bùa | thường | {q0} | **1 địch bất kỳ** | Gây {q1 + q2 × Phép} sát thương phép |
| E | Tiệc Gương | thường | {e0} | **kẻ đối diện** | Gây {e1 + e2 × Phép} sát thương phép, rồi hồi cho bản thân {e4} phần Máu mục tiêu thực mất |
| R | Bắt Chước | **Quick** | **giá R bị copy + {r0}** | **nguồn: kẻ đối diện** | Khi mắt xích giải, thi hành ngay R của kẻ đối diện bằng Mirri. Người chơi chọn mục tiêu theo kiểu của R gốc. Không dùng được khi kẻ đối diện đang chờ hồi sinh hoặc R của nó là Bắt Chước |

## Tham số (balance)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu | 340 | Máu tối đa |
| Công | 62 | Công gốc |
| Phép | 0 | Phép gốc, tăng từ đồ |
| Giáp | 30 | Giáp gốc |
| Kháng | 34 | Kháng phép gốc |
| p1 | 0,25 | Số lá R theo X,Y sau mỗi Q/E của chính mình: 25% nhận 1,0 lá |
| q0 | 5 | Mana Q |
| q1 | 70 | Sát thương gốc Q |
| q2 | 0,28 | Hệ số Phép Q |
| e0 | 10 | Mana E |
| e1 | 50 | Sát thương gốc E |
| e2 | 0,20 | Hệ số Phép E |
| e4 | 0,40 | Hồi 40% Máu thực lấy đi |
| r0 | 20 | Mana cộng vào giá R gốc |

`e3` đã bỏ: Tiệc Gương không đọc Máu tối đa hoặc Máu hiện tại để tính sát thương. Sát thương theo % Máu tối đa thuộc Krillmaw.
Buff/nerf chỉ sửa số trong `packages/shared/src/content/balance.ts`; không có bậc chiêu.

## Cân bằng và ví dụ tính

So giá trị **mỗi lá**, không phải sát thương trên mỗi mana: Q = `70 + 0,28 × Phép`; E gồm sát thương và hồi đủ =
`(50 + 0,20 × Phép) × 1,40`, bằng Q trước làm tròn ở mọi mức Phép. Cùng nhận giá trị câu R 25%.
Khi Mirri đầy máu, bị giảm hồi, hoặc mục tiêu có Khiên/gần chết, E có thể kém hơn; hồi thừa không tính là giá trị thực.
Q giữ lợi thế chọn mục tiêu và giá 5 mana; E giá 10 mana đổi lấy khả năng tự hồi.

- **Không đồ, mục tiêu 420 Máu/32 Kháng:** Q lấy 53 Máu (12,6% của 420); E lấy 38 và hồi 15 = 53 (12,6%). Chênh 0%.
  Đây là ngoại lệ dưới dải sát thương chung để giữ lối chơi câu R, thấp hơn Q xạ thủ khoảng 87 trong bảng chuẩn.
- **100 Phép, 0 Kháng:** Q = 98; E = 70 + hồi 28 = 98. Địch 420 hay 4.200 Máu đều chịu 70 từ E.
- **Lá tạm 70%, không đồ, 0 Kháng:** Q = 49; E = 35 + hồi 14 = 49. Hồi tính từ sát thương đã giảm, không nhân 70% lần nữa.
- **Khiên và kết liễu:** E gốc 50 vào 0 Kháng/Khiên 30 lấy 20 Máu, hồi 8; Khiên chặn hết thì hồi 0.
  Địch còn 10 Máu chỉ mất 10 và Mirri hồi 4, không hồi theo phần sát thương thừa.
- **Câu lá:** 4,0 Q tốn 20 mana cho kỳ vọng 1,0 Bắt Chước; 4,0 E tốn 40 mana cho cùng kỳ vọng, không phải bảo đảm nhận lá.
  Bộ có Bắt Chước thường thì lấy đúng lá đó; hết thì tạo mới. Không có giới hạn số lần trúng trong lượt hay trần tay riêng của nội tại.
- **Copy R:** Valbrand R giá 0 nên Bắt Chước giá 20; Aurelle Tia Nắng hiện giá cố định 120 nên Bắt Chước giá 140.
  Mirri không có Học Ánh Sáng nên không học Phép khi trả mana. R mượn đọc sức mạnh thích ứng của Mirri, không lấy chỉ số địch.

## Chuỗi, Quick và luật mượn

- Q/E thường chỉ mở Chuỗi trong lượt mình. Gương Ước chạy sau `skillResolved`, không chạy lúc trả mana/đưa lá lên Chuỗi.
  Nếu Q/E bị vô hiệu, hoặc Mirri bị Choáng/Câm Lặng/hạ trước khi giải, không có lần quay. Chiêu đã giải mà gây 0 sát thương vẫn tính.
- Bắt Chước được đáp Quick trong lượt đối thủ khi có quyền ưu tiên; có thể nối vào Chuỗi của mình sau khi đối thủ nhường quyền.
  Hai phe pass thì giải từ mắt xích trên xuống. R mượn chạy **bên trong** mắt xích Bắt Chước, không thêm cửa đáp trả giữa Bắt Chước và R mượn.
- Giá trả lúc chơi = giá R của kẻ đối diện lúc đó + 20, không trả lần nữa khi R mượn thi hành. R có `spend` dùng mức tối thiểu
  theo API copy hiện tại; không có bộ chọn mức chi riêng cho Bắt Chước. Aurelle hiện dùng giá cố định.
- Mọi đường đều có tướng. Kẻ đối diện đang chờ hồi sinh làm Bắt Chước không dùng được: giữ lá, không trả mana.
  Nếu kẻ đó bị hạ sau khi đã trả mana, Bắt Chước hụt và không hoàn mana. Bắt Chước gặp Bắt Chước không dùng được để chặn đệ quy.
  Ô triệu hồi phụ không có “đối diện”, không bao giờ là nguồn R.
- Người chơi chọn mục tiêu của R mượn lúc chơi Bắt Chước: `oneEnemy` chọn địch, `oneAlly` chọn đồng minh, `upToEnemies` chọn theo số lượng;
  `self`, `opposite`, `allEnemies`, `allAllies`, `oppositeAndAdjacent` tự xét từ phía/vị trí Mirri. Mục tiêu chết hoặc không hợp lệ bị loại.
- Hệ số/số gốc lấy từ chiêu địch; Công/Phép đọc `max(Công, Phép)` của Mirri. Vật lý/phép thành phép; sát thương chuẩn vẫn chuẩn.
  Nội tại của chủ chiêu không chạy; tầng trên mục tiêu vẫn được chiêu đọc. Gương Ước không quay vì R hay bất kỳ chiêu mượn nào.
- **Cướp:** Clasp có thể vô hiệu và lấy đúng lá Bắt Chước từ mộ Mirri. Lá giữ `mirri.r` nhưng thuộc người cướp, đọc kẻ đối diện
  **người đang tung** và trả giá tương ứng. Nếu trước mặt người cướp là Mirri thì vẫn bị chặn Bắt Chước-vs-Bắt Chước.
  Chiêu Q/E cướp/tái chế không kích Gương Ước, kể cả người tung là Mirri.
- **Tank câu chiêu:** luật vai tank chỉ kéo lá `oneEnemy`, nên Q có thể bị tank cạnh mục tiêu kéo về.
  E và nguồn R là `opposite`, không bị cơ chế này đổi nguồn. Một redirect của Chuỗi cũng không cho Bắt Chước mượn R của người hứng thay.
  R mượn chạy nội bộ, không phải một lần `playSkill` mới nên hiện không tạo lần tank câu chiêu thứ hai; vẫn lọc mục tiêu theo kiểu R gốc.

## Điểm yếu và giới hạn tích hợp

Máu 340 và sát thương Q/E nhỏ: cần giữ mana cho R, chọn đúng đối diện và tránh bị khống chế/vô hiệu.
Không có cơ chế nạp Gương, phản sát thương thành mảnh hay dội khống chế trong bộ chiêu riêng của Mirri.

Engine chung giữ luật lá tạm chỉ Q/E, giữ tỉ lệ tương đối Q:E cũ là 2:1 và không rút R tạm.
`castCopied` truyền `answered` cho R mượn: hiệu ứng `ctx.answer` của R phản ứng (ví dụ phần né của Kaszhra R)
sửa đúng mắt xích bên dưới Bắt Chước. Test kiểm trực tiếp danh sách mục tiêu bị loại trên mắt xích đó.

## Code và kiểm chứng

`packages/shared/src/content/heroes/mirri.ts` đọc `BALANCE.mirri`; nội tại lọc đúng `caster`, `origin === "own"` và `mirri.q`/`mirri.e`.
`mirri.test.ts` kiểm Q/E ngang giá trị qua nhiều mức Phép và lá tạm; E không theo Máu, hồi theo sát thương thực; lấy/tạo R,
không trần riêng; borrowed/copy/steal/recycle; thời điểm giải/vô hiệu; giá và kiểu mục tiêu R; Quick, đối diện chết, Bắt Chước-vs-Bắt Chước,
ô triệu hồi, tank câu chiêu, redirect và Clasp cướp Bắt Chước.

- Khoá theo tướng (05/12/2026): Bắt Chước khoá kẻ đối diện lúc đặt lá; nguồn R được copy là `ctx.front`, tức chính kẻ đó dù nó đã đổi chỗ, không phải người mới đứng đối diện. Chiêu được copy chạy không có mắt xích riêng nên đọc bàn đấu lúc chạy.

## VFX handoff (2026-12-05)

Trạng thái: chưa seal, chưa commit. Clip ở `art/mirri/vfx/clips/`, mockup ở `art/mirri/vfx/mockup/`, bằng chứng hình học ở `art/mirri/vfx/geometry/`.

| Slot | Bản dùng | Còn thiếu |
|---|---|---|
| basic | `basic-v2.mp4` | Chỉ đánh làn đối diện, nên mục tiêu khác mockup. |
| P (wish) | `p-v6.mp4` | Đúng lúc đỉnh, hào quang tím vẫn che gần hết chân dung. Cần mỏng hơn nữa hoặc ngắn hơn. |
| Q (paw) | `q-v3.mp4` | v4, v5 và v6 đều lệch mockup: ngón tách nhưng còn hồng đặc. Mockup là tím nhạt gần trắng. |
| E (heal stream) | `e-v6.mp4` | Gương hơi nhỏ hơn mockup. Popup tên kỹ năng che khung đỉnh. |
| R (copycat) | `r-v6.mp4` | Lá bài đã nghiêng và có mắt phát sáng. Dải hình số 8 còn cứng hơn mockup. |

Code nằm ở `cocos/assets/scripts/vfx/variants/mirri-vc.ts` và `vfx/scenarios/mirri.ts`. Phần dùng chung trong `screens/match-fx.ts` gồm:
- `COPY_HUE`, đặt mirri là toward 285, pull 0.85, sat 1.6.
- `playRecoloured`.
- Đường chạy khi copy (`<hero>_copy` trước, rồi kỹ năng gốc đã đổi màu).
- Hook `<hero>_wish`, chạy một lần mỗi change và không đọc bài ẩn.

Quy trình ghi: `bash tmp/with-lock.sh mirri bash art/mirri/vfx/_work/cycle6.sh vN`. Lock chỉ giữ lúc build và copy. Phần ghi hình chạy ở `rec6.sh` từ bản copy `_work/site`.
