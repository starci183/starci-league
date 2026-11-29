# Rà soát bộ chiêu 20 tướng (29/11/2026)

Đối chiếu 20 thẻ tướng trong `docs/heroes/` với luật V2/V3 của game cũ (`starci-league-2/docs/LUAT_THE_BAI.md`), luật thầy đổi
(hồi sinh sau 3 vòng), thiết kế engine (`docs/ENGINE.md`, nhất là luật mượn chiêu) và cơ chế tướng cũ (`heroGuides.ts`).
Tài liệu này chỉ đề xuất; chưa sửa thẻ tướng nào, chưa sửa code.

Kết luận: **0 ok, 16 fix, 4 cần thầy quyết** (Clasp, Mirri, Noctua, Ravessa).

## Thầy đã chốt (29/11/2026)

Các dòng dưới đây đè lên đề xuất ở các mục sau nếu khác.

| # | Câu hỏi | Thầy chốt | Hệ quả |
|---|---|---|---|
| 1 | Kiểu mana | **Bể mana chung cả đội** (như `heroGuides.ts`: tối đa 200, khởi đầu 80, +20 mỗi lượt, chờ chốt số) | A1 xong: Aurelle R "chi 40–120 từ bể chung", nội tại "mana phe mình tiêu", Borvik "chừa 25", Clasp "chừa 30", Valbrand và Sangrath "0 mana" đều **đúng**, giữ. A2 mở rộng: **mọi tướng** cần giá mana cho Q/E/R (0 là một giá hợp lệ). `ENGINE.md` phải đổi: `cost` không còn "mages only", lượt không còn "mages +10 mana", luật mượn 6 (kẻ cướp trả từ bể của phe mình) |
| 2 | Tốc Đánh | **Có.** Gốc 100% = chắc chắn đánh 1 phát. Mỗi 100% vượt thêm là chắc thêm 1 phát; phần lẻ là tỉ lệ đánh thêm 1 phát. Ví dụ 160% = 1 phát + 60% có phát thứ 2; 230% = 2 phát + 30% có phát thứ 3 | A5 xong: Pyrra Súng Ráp +60%, Rinka, Zephyra giữ "Tốc Đánh". Thầy chốt thêm (29/11): **bỏ hẳn giới hạn 3 đòn mỗi lượt** (dòng 8). Còn hỏi: Tốc Đánh dưới 100% (bị làm chậm) có thành tỉ lệ đánh hụt không |
| 3 | Mirri R | **Luôn Quick.** Giá = **giá mana R của tướng bị copy + 20** | Thay luật mượn 6 cho Copycat (chiêu copy không còn miễn phí). R gốc giá 0 thì Copycat tốn 20. Thiếu mana trong bể thì lá mờ, kể cả trong lượt đối thủ. Aurelle R khi bị copy: Mirri trả giá R của Aurelle + 20, lượng "đã chi" để tính sát thương = phần giá R của Aurelle (đề xuất mức thấp nhất 40) |
| 4 | Lá bị cướp | **Để như hiện tại** (theo `ENGINE.md`: lá giữ chiêu gốc) | Câu chữ "thành Q/E của tướng mình" ở thẻ Clasp tạm để nguyên, chưa sửa. Clasp E chưa giảm |
| 5 | Tên | **Clasp** | Thẻ Clasp đổi tiêu đề thành "Clasp, the Brass Golem". Tên chiêu (xích, móc trái ảnh) và "Soi" của Noctua chưa chốt |
| 6 | Owl Eyes | Tính sau, để phản biện thêm | Giữ mở |
| 7 | Ravessa dời đường | Tính sau | Giữ mở |
| 8 | Giới hạn 3 đòn mỗi lượt (luật V2 mục 6) | **Bỏ hẳn.** Số đòn mỗi lượt chỉ còn giới hạn bởi lá Đánh thường trên tay, nút Đánh không cần lá của Đấu sĩ (1 lần mỗi lượt) và Tốc Đánh | Mọi chỗ trong tài liệu này nhắc "giới hạn 3 đòn" không còn đúng. Cần theo dõi khi cân bằng: Tốc Đánh (Pyrra, Rinka, Zephyra) và lá Đánh thường tặng mỗi lượt giờ cộng thẳng vào sát thương; Owl Eyes của Noctua bớt nặng (đòn trượt không còn ăn mất suất); nhặt Dao của Ravessa và đòn trúng mọi địch của Krillmaw E không còn vướng giới hạn. `rules.ts` bỏ `attackLimit` | Phần lớn lỗi là lỗi chung (mục A), mỗi lỗi lặp ở nhiều tướng; sửa mục A trước thì
| 9 | Sức mạnh Q và E | **Q luôn yếu hơn E** (mọi tướng, mọi bậc) | Khi đặt số cho từng tướng: Q rẻ và nhẹ (cấu rỉa, tiện ích), E mạnh hơn. Kiểm lại mọi thẻ khi chốt số |
| 10 | Trần tích lũy | **Game không có trần tích lũy** (stack, dấu, Gương...) | Bỏ mọi đề xuất "đặt trần" trong tài liệu này (Seluna Thánh Quang, số Dao của Ravessa, Lăng Kính của Lirien). Cân bằng bằng con số mỗi tầng, cách mất tầng (chết, tiêu), không bằng trần |
phần riêng của từng tướng ngắn lại.

## A. Lỗi chung (áp cho nhiều tướng)

| # | Lỗi | Tướng dính | Đề xuất |
|---|---|---|---|
| A1 | **Hai kiểu mana lẫn nhau.** Luật V2 và `ENGINE.md`: chỉ Pháp sư có mana, mỗi người tối đa 100, +10 mỗi lượt. `heroGuides.ts` (bản cũ muộn hơn) dùng **bể mana chung 200, khởi đầu 80, +20/lượt** cho mọi tướng. Thẻ mới chép theo bể chung | Aurelle (R chi 40–120 "từ bể chung", nội tại "mana phe mình tiêu"), Borvik ("chừa 25 mana"), Clasp ("chừa 30 mana"), Valbrand ("mọi chiêu 0 mana"), Sangrath ("không tốn mana") | Thầy chọn một kiểu (Q1). Nếu giữ kiểu của `ENGINE.md`: xoá câu "chừa mana" và "0 mana" ở tướng không phải pháp sư; R của Aurelle thành "chi 30 đến 100 mana của Aurelle" |
| A2 | **Pháp sư chưa có giá mana.** `SkillModule.cost` cần số cho mọi chiêu của pháp sư | Aurelle, Cinderclaw, Lirien, Mirri, Rinka, Velothur | Điểm khởi đầu theo dải cũ: Q 10–20, E 20–30, R 40–60; Copycat của Mirri vẫn phải ghi giá (lá R tốn mana, chiêu copy thì miễn phí) |
| A3 | **Hiệu ứng theo hình học đường.** Luật V3: chọn mục tiêu kiểu Yu-Gi-Oh, "không có hiệu ứng vùng", đường chỉ dùng cho đánh thường theo vai và kéo/đổi chỗ. `TargetSpec` chỉ có `opposite · oneEnemy · upTo(n) · allEnemies · oneAlly · allAllies · self`: không có "đường kề", "3 đường trước mặt", "1 đường" | Aurelle E, Cinderclaw Q, Kaszhra nội tại + E, Malus R, Noctua E, Pyrra E, Ravessa nội tại + E + R, Rinka R, Valbrand E + R, Velothur E | Đổi sang `upTo(3)` (thường kèm "kẻ đối diện chịu thêm"), `oneEnemy`, hoặc hiệu ứng đặt lên tướng. Chi tiết ở từng tướng |
| A4 | **Đơn vị thời gian không rõ.** "2 đơn vị", "Choáng" không ghi bao lâu | Valbrand Q, Krillmaw E, Sangrath R, Lirien E, mọi chiêu Choáng (Borvik, Solenne, Malus, Zephyra, Aurelle, Clasp) | Một đơn vị = **một lượt của bên chịu hiệu ứng** (hết ở cuối lượt đó, như `ENGINE.md` "end of turn: statuses tick"). Choáng mặc định 1 đơn vị trừ khi ghi khác |
| A5 | **"Tốc Đánh" không có nghĩa trong engine.** Không có chỉ số tốc đánh, và luật cấm mọi chiêu nâng quá 3 đòn | Pyrra E (Súng Ráp +60%), Rinka nội tại, Zephyra nội tại | Thầy quyết (Q2). Trò đề xuất: thay "Tốc Đánh +X%" bằng "đòn đánh thường +X% sát thương" |
| A6 | **"Quick khi bị nhắm" lặp ở 7 tướng**, đa số cùng một kiểu "chém lại + Khiên" | Aurelle Q, Cinderclaw E, Lirien E, Sangrath E, Mordrek E, Valbrand E, Solenne E (thêm Ravessa E, Kaszhra R kiểu né) | Giữ, nhưng tách điều kiện và phần thưởng: xem mục C. Và ghi rõ đòn phản nhắm **kẻ đang nhắm** (nguồn của mắt xích), không phải "kẻ đối diện": kẻ nhắm có thể là xạ thủ đường khác |
| A7 | **Quick không có điều kiện phản ứng.** Luật V3: "Quick chỉ cho chiêu phản ứng" | Lirien E, Zephyra E, Zephyra R, Mirri R | Thêm điều kiện "khi (đồng minh) bị nhắm". Riêng Mirri R là thầy đã chốt (Q3) |
| A8 | **Trạng thái mới chưa có trong danh sách chung** (Choáng, Câm Lặng, Vết Thương Sâu, Buốt, Mù, Khiêu Khích) | Rã Giáp (Krillmaw, Mordrek), Tàng Hình (Kaszhra), Say Mê (Rinka), Cô Lập (Kaszhra), Soi (Noctua), "trượt" (Noctua) | Thêm Rã Giáp, Tàng Hình, Say Mê, Cô Lập vào `combat.ts` như trạng thái chung có nguồn (`sourceUnitId`). "Đòn kế tiếp trượt" chính là **Mù**: dùng Mù. Đổi tên "Soi" (xem Noctua) |
| A9 | **Chiêu viết theo tên tướng thay vì người dùng.** "Aurelle nhận Khiên", "40 Máu của Seluna" | Gần như mọi thẻ | Khi viết module: mọi chữ "<tên tướng>" trong Q/E/R là `ctx.caster`. Chỉ nội tại mới gắn với tướng gốc (luật mượn 4) |
| A10 | **Trợ thủ nhận Q + E khi ra sân lần đầu** là luật vai (V2 mục 4), không phải nội tại | Zephyra (ghi trong nội tại), Seluna (ghi trong phần Art), Malus (không ghi) | Bỏ khỏi thẻ, để `rules.ts` lo cho mọi Trợ thủ. Lưu ý mục "CHỐT MỚI" cũ ghi "rút 1 lá": V2 thắng, nên là Q + E |
| A11 | **Thẻ thiếu dòng Vai và chỉ số.** Vai quyết định đánh thường, mana, nút Đánh không cần lá; chỉ 3/20 thẻ có Máu | 17 thẻ | Thêm một dòng `Vai · Máu · Công · Giáp · Kháng` cho mỗi thẻ, theo dải V3 (Đỡ đòn 500–550, Đấu sĩ 400–500, còn lại 300–400; Công 60–90) |
| A12 | **Lá bị cướp và lá tái chế chưa có luật đủ.** `ENGINE.md` có `origin: stolen` (kẻ cướp tung đúng chiêu gốc). Thẻ Clasp lại ghi "lá cướp thành Q/E của tướng mình"; mục "CHỐT MỚI" cũ ghi "thành 1 lá Đánh thường". Chưa có: giá mana khi kẻ cướp là pháp sư mà chiêu gốc không có giá; lá thường (Vàng, Đồ) bị cướp; lá tạm bị cướp | Clasp, Cinderclaw | Thầy quyết (Q4). Trò đề xuất: giữ đúng `ENGINE.md` (lá giữ chiêu gốc). Giá cho kẻ cướp pháp sư = giá gốc, chiêu gốc không có giá thì theo ô (Q 15, E 25, R 50). Lá thường thì vào tay kẻ cướp như lá thường. Lá tạm thì biến mất (như luật cũ) |

## B. Từng tướng

### Aurelle, the Light Scholar · pháp sư · **fix**
- R Sunbeam "chi 40–120 mana từ bể chung" không chạy được với mana 100/người (A1). Đổi: "chi 30 đến 100 mana của người dùng, mỗi 10 mana +X sát thương".
- Mirri copy R: chiêu copy miễn phí (luật mượn 6), vậy "chi bao nhiêu"? Đề xuất: chiêu copy tính như đã chi **mức thấp nhất (30)**, không trừ mana của Mirri. Ánh Sáng không cộng (nội tại của Aurelle).
- E Lucent Orb "vào 1 đường, địch trong đường" (A3): mỗi đường chỉ có 1 địch, nên đổi thành `oneEnemy`. Mốc Choáng 40 Ánh Sáng giữ.
- Q Light Bind: Quick khi bị nhắm là phản ứng, đúng luật. Nhưng trùng với Cinderclaw E và Lirien E (mục C).
- Nội tại: "mỗi 5 mana phe mình tiêu" với mana từng người: tính mana mọi pháp sư phe mình tiêu. Ánh Sáng "không giới hạn", mất nửa khi chết: ổn.
- Còn thiếu: giá Q/E/R (A2), lượng Khiên Q, sát thương.

### Borvik, the Glacier Bear · đỡ đòn · **fix**
- E Bulwark "luôn chừa 25 mana": đỡ đòn không có mana (A1), bỏ.
- E: ghi rõ chỉ nhắm **đúng một** đồng minh (chiêu `allEnemies` không bị chặn), và hiệu ứng không phải sát thương (Choáng, Câm Lặng) bị huỷ hẳn.
- Nội tại Frostmark đang tả lại Q. Nội tại nên là: "Đồng minh khác đánh trúng địch mang Dấu Băng thì nó bị Choáng 1 đơn vị, Dấu mất". Dấu Băng phải là trạng thái trên mục tiêu, ghi phe đặt dấu (luật mượn 5). Nếu không, kẻ cướp Glacier Toss sẽ đặt dấu mà đồng minh của Borvik được Choáng.
- R Avalanche: Mirri copy thì kẻ đối diện Mirri bị lâu nhất: ổn. Ghi số: mọi địch 1 đơn vị, kẻ đối diện 2.
- Trùng với Solenne R (Choáng cả bàn), xem mục C.

### Cinderclaw, the Scrap Hermit · pháp sư · **fix**
- Q Flame Pipe "quét 3 đường trước mặt" (A3): đổi thành `upTo(3)`, kẻ đối diện chịu 100%, hai kẻ còn lại 60%.
- Nội tại Scrap Shell cần một kiểu mượn mới: lá lấy từ mộ "rẻ hơn 15 mana, không có khống chế". `ENGINE.md` chưa có `origin: recycled` và chưa có cách tắt khống chế trong một module. Đề xuất: thêm `origin: "recycled"`; `combat.ts` bỏ qua Choáng, Câm Lặng, Mù, Khiêu Khích khi `ctx.origin === "recycled"` (module không cần biết). Giá = giá gốc − 15, sàn 0; chiêu gốc không giá thì theo A12.
- E Magma Shell: Quick khi bị nhắm, Khiên + phản sát thương. Gần như trùng với Lirien E (khối pha lê phản đòn). Đổi một trong hai (mục C).
- R Eruption: ổn, Mirri copy được.
- Ảnh nằm ở `art/crab/`, còn id là `cinderclaw` (quy ước: id = tên kebab-case). Đổi thư mục thành `art/cinderclaw/` khi tiện.

### Clasp, the Brass Golem · đỡ đòn · **cần thầy quyết**
- ~~Tên lẫn lộn Gearhook / Clasp~~: thầy chốt **Clasp** (29/11), thẻ đã sửa.
- **Tên chiêu trái với ảnh:** phần Art ghi "Không xích, không móc", mà Q là "Chain Grab… phóng xích móc", E là "Overload Hook". Đề xuất theo ảnh (tay cẩu, kẹp nam châm): Q **Magnet Grab**, E **Overload Clamp**.
- Q: "lá cướp thành Q/E của tướng mình" trái `ENGINE.md` (A12, Q4). "Kéo nó về đối diện" là kéo/đổi chỗ, luật còn cho dùng đường: ghi rõ mục tiêu đổi chỗ với tướng đang đứng đối diện Clasp, không kéo được tướng chết.
- Q nhắm ai? "cướp 1 lá ngẫu nhiên trên tay đối thủ" mà còn "của chính mục tiêu": cần `oneEnemy` làm mục tiêu.
- Bỏ nội tại "chừa 30 mana" (A1). Cần nội tại mới, ví dụ: "Mỗi lá cướp được, Clasp nhận Khiên X".
- E Overload Hook: Quick, cướp + vô hiệu + Choáng, kể cả R và Copycat của Mirri. Đây là chiêu mạnh nhất bàn (huỷ R, lấy lá về dùng, Choáng). Đề xuất bỏ Choáng, hoặc không vô hiệu được R. Thầy chốt.
- R Static Burst: Mirri copy thì Câm Lặng địch của Mirri và đối thủ bỏ 2 lá: chạy được.

### Kaszhra, the Leaf Reaper · sát thủ · **fix**
- Thẻ chép bộ Kha'Zix **trước V3**. V3 thầy đã chốt: Cô Lập chỉ là trạng thái do Kha'Zix gắn (không theo đường), E chọn 1 địch bất kỳ, gắn Cô Lập + sát thương, **không đổi đường**, R gắn Cô Lập lên kẻ đối diện. Đề xuất theo V3:
  - Nội tại: đầu lượt, kẻ đối diện có tỉ lệ bị Cô Lập (bỏ "mỗi lần đổi đường").
  - E Pounce: `oneEnemy`, sát thương + gắn Cô Lập, 1 lần mỗi lượt, không dời đường.
- R Leaf Veil: Quick để né, đúng luật. "Nhận một Q miễn phí" khi Mirri copy: Q của ai? Đề xuất: người dùng nhận **1 lá Leaf Reap tạm** (chiêu gốc của Kaszhra, `origin: stolen`, biến mất cuối lượt). Vậy Mirri cũng được Leaf Reap; Cô Lập nằm trên mục tiêu nên vẫn được cộng.
- Q Leaf Reap: "kẻ đối diện" (`opposite`), sát thủ đánh cùng đường: ổn.

### Krillmaw, the Bubble Gunner · xạ thủ · **fix**
- E Torrent Barrage "trong 2 đơn vị" (A4) và "trúng mọi đường" thì ghi là `allEnemies`. Một đòn trúng mọi địch vẫn tính 1 đòn trong giới hạn 3.
- Q: Rã Giáp chưa có trong danh sách trạng thái (A8).
- R Depth Charge kết liễu theo Máu đã mất, **trùng Pyrra R** (mục C).
- Nội tại: hồi sinh 3 vòng thì ít tướng chết hơn mỗi vòng, Đói chậm hơn một chút; không cần sửa.
- Bản cũ có đòn tự động cuối lượt (không tính vào giới hạn 3); thẻ mới không có, tốt.

### Lirien, the Crystal Queen · pháp sư · **fix**
- E Crystal Ward "Quick" không có điều kiện (A7): đổi thành "Quick khi bị nhắm". Thiếu thời gian khối pha lê (A4) và phản bao nhiêu %.
- Trùng Cinderclaw E (mục C). Lirien là tướng pha lê, phản đòn hợp hơn; đề xuất giữ phản đòn ở Lirien, đổi Cinderclaw.
- Thẻ không ghi thay tướng cũ nào (18 thẻ khác có ghi). Nếu là tướng mới như Noctua thì ghi "Tướng mới, không thay ai".
- R Shardfall khi Mirri copy: Lăng Kính nằm trên mục tiêu, đọc được; hạ gục theo ngưỡng là nội tại của Lirien nên không chạy. Đúng như `ENGINE.md`.
- Còn chờ: ngưỡng hạ gục, sát thương R mỗi Lăng Kính, giá mana (A2).

### Malus, the Orchard Warden · trợ thủ · **fix**
- **Táo / Harvest (mới, không có bản cũ):** không rút bài, không đốt bài, nên **không đụng luật cạn bài**. Về nhịp: đây là lượng hồi miễn phí mỗi lượt, không tốn lá, không tính vào hành động nào. Nếu số nhỏ thì chấp nhận được. Đề xuất: hồi {30 + 5% Máu tối đa của người nhận}, Táo mất hết khi Malus chết, không trao cho tướng chết, không trao trong lượt đối thủ.
- Hồi máu trùng vai với Seluna (mục C): Táo nên khác Seluna, ví dụ Táo hồi ít nhưng **gỡ 1 hiệu ứng xấu**.
- R Orchard Guardian "trồng vào 1 đường trống phía mình" (A3): đường trống được giữ chỗ cho tướng, và luật đã có **ô triệu hồi phụ** (1 ô mỗi bên) cho vật triệu hồi. Đề xuất: cây non vào ô phụ, sống 2 lượt, mỗi lượt đánh kẻ đối diện Malus (không có thì 1 địch ngẫu nhiên). Ô phụ đã có vật thì thay. Mirri copy thì cây vào ô phụ của Mirri, đánh kẻ đối diện Mirri.
- E Blossom Ward "nổ sát thương kẻ đối diện": đối diện ai? Ghi "kẻ làm vỡ Khiên".
- Q Rootgrasp: Choáng bao lâu (A4).
- Trợ thủ nhận Q + E khi ra sân: luật vai (A10).

### Mirri, the Looking-Glass Witch · pháp sư · **cần thầy quyết**
- 29/11: thầy chốt lối chơi (copy R diện rộng nạp Gương, Q cấu rỉa, E đánh trước mặt + hồi). Bộ số, bậc và luật Copycat ở `mirri.md`.
- R Copycat luôn Quick mà không phải phản ứng (A7): trái luật V3 "Quick chỉ cho chiêu phản ứng". Thầy đã chốt tốc độ này, nên trò chỉ hỏi lại để chắc (Q3).
- Trường hợp biên phải ghi:
  - **Đối diện là Mirri** (mirror): Copycat copy Copycat thì lặp vô hạn. Đề xuất: Copycat gặp Copycat thì **thất bại** (không phải danh sách loại trừ, chỉ là chặn đệ quy).
  - Đối diện trống hoặc tướng chết: lá vẫn dùng được không? Đề xuất: không dùng được (lá mờ), không tốn lá.
  - Ai chọn mục tiêu cho chiêu copy (đang chờ chốt): đề xuất **người chơi Mirri chọn lúc tung**, đúng kiểu mục tiêu của chiêu gốc.
- Đã xét từng R khi Mirri copy (chi tiết ở từng tướng). Chiêu cần quyết riêng: Aurelle R (chi bao nhiêu mana), Ravessa R (điều kiện nhặt Dao), Sangrath R (ai trả Máu), Mordrek R (Hồn của ai), Kaszhra R (Q miễn phí của ai), Malus R (cây vào ô nào). Các R khác chạy sẵn theo luật mượn.
- E Mirror Feast: % máu tối đa hay hiện tại (đang chờ). Đề xuất % Máu **hiện tại** để không trùng R kết liễu của hai xạ thủ.
- Nội tại Afterimage 30%: ổn. Thiếu giá mana (A2).

### Mordrek, the Gravedigger · đấu sĩ · **fix**
- Đốt bộ bài đối thủ: có tiền lệ (Yorick, Teemo). Mỗi đòn đốt 1, E đốt 2, R đốt 3; bộ 170 lá thì không làm cạn bài sớm, nhưng phải đo bằng bot tự đấu.
- Số đã cũ: Hồn +2 Công +10 Máu là trước cân bằng V2 (V2 hạ Yorick xuống 0,5 Công + 2 Máu mỗi lá). Lấy số V2/V3 làm điểm khởi đầu.
- Mirri copy R Last Rites: "sát thương chuẩn theo số Hồn" mà Hồn nằm trên Mordrek, không nằm trên mục tiêu. Mirri có 0 Hồn thì chỉ đốt 3 lá + chém thường. Đề xuất ghi rõ: chiêu mượn đọc Hồn **của người dùng** (Mirri yếu hơn, chấp nhận được). Lá đốt thành Hồn là nội tại, chỉ cho Mordrek.
- E Bury: Quick khi bị nhắm, đúng luật; trùng kiểu "chém lại + Khiên" (mục C).
- R mốc 25/50/75 Hồn cho thêm lá R: luật cho R 1–3 lá, nên mốc 75 là lá thứ 4+. Ghi tối đa.

### Noctua, the Moth Lantern · đấu sĩ · **cần thầy quyết**
- **"Soi" trùng từ khoá bài.** Luật mục 6: "Soi N" = xem N lá trên cùng bộ bài. Dùng "Soi" làm trạng thái sẽ lẫn. Đề xuất đổi thành **"Bị Chiếu"** (hợp đèn lồng). Q5.
- **Owl Eyes (mới, không có bản cũ):** 25% trượt mọi đòn nhắm Noctua. Không đụng bài, không làm cạn bài. Về nhịp (trước khi bỏ giới hạn 3 đòn): đòn trượt ăn mất suất; nếu "đòn" gồm cả chiêu thì 1/4 chiêu cũng trượt. Cộng thêm R (mọi địch trượt đòn kế), Noctua né quá nhiều cho một đấu sĩ. Đề xuất: chỉ **đòn đánh thường**, 20%, chạy trên `rng.ts` có seed. Hoặc bỏ ngẫu nhiên: "đòn đánh thường đầu tiên nhắm Noctua mỗi lượt trượt". Thầy chọn (Q6).
- E Lantern Lure "treo đèn vào 1 đường" (A3): đổi thành `oneEnemy` gắn "Bị Chiếu" 2 đơn vị (chịu thêm 20% sát thương từ người gắn).
- R Moth Swarm "đòn đánh kế tiếp trượt" = **Mù** (trạng thái chung). Dùng Mù, ghi thời hạn: tới hết lượt kế của đối thủ.
- Tên tiếng Anh: "Owl Eyes" hợp với cánh bướm có mắt cú; giữ được.

### Pyrra, the Mad Gunner · xạ thủ · **fix**
- E Gun Swap "đổi ở Standby": engine mới không có bước Standby (rút → chính → cuối lượt). Đổi: E là lá tung trong lượt mình, đổi súng tới khi đổi lại. Súng là trạng thái trên người dùng, nên kẻ cướp lá này cũng có súng.
- Súng Ráp "+60% Tốc Đánh" (A5). Pháo Trống "lan 2 đường kề" (A3): đổi thành "đòn đánh trúng thêm tối đa 2 địch khác, 40% sát thương".
- Nội tại Frenzy "có cơ hội": ghi tỉ lệ.
- Q Loose Cannon "địch ở bất kỳ đường": xạ thủ vốn đã đánh được mọi địch, nên bỏ chữ "bất kỳ đường", chỉ là `oneEnemy`.
- R Grand Finale trùng Krillmaw R (mục C).

### Ravessa, the Emerald Blade · sát thủ · **cần thầy quyết**
- Cả bộ dựa trên dời đường: Dao rơi vào đường, vào đường có Dao thì nhặt, E dời tới đường có Dao không giới hạn, R chém 3 đường. Luật V3 (Tốc Biến) chỉ còn **đổi chỗ với tướng mình đang trên sân**, không dời vào đường trống; đường có tướng chết được giữ chỗ. Thầy quyết Ravessa có được ngoại lệ dời đường không (Q7).
- Nếu không: Dao thành **lá đặc biệt "Dao"** trên tay (luật có sẵn loại lá này): đầu lượt nhận 1 Dao (không trần, thầy chốt 10); tung Dao = chém 1 địch, không tính đòn đánh. E = đổi chỗ với đồng minh, Quick khi bị nhắm thì đổi chỗ để né. R dùng khi lượt này đã tung Dao, `upTo(3)`, kẻ đối diện 150%.
- Nếu có ngoại lệ: phải giới hạn số Dao trên sân (đang chờ), vì mỗi lần nhặt là một đòn ngoài giới hạn 3, và E không giới hạn lần.
- Mirri copy R Emerald Lotus: điều kiện "lượt này đã nhặt Dao" đọc người dùng, Mirri không bao giờ nhặt thì R vô dụng. Đề xuất: chiêu mượn bỏ qua điều kiện (`origin !== "own"`).

### Rinka, the Spirit Fox · pháp sư · **fix**
- R Enthrall "từ đó Q nhắm được kẻ Say Mê ở bất kỳ đường": trong V3 Q đã là `oneEnemy`, nhắm được mọi địch, nên phần thưởng này **không còn tác dụng** (A3). Đề xuất theo V3 của Ahri (Say Mê +70% sát thương E): "kẻ Say Mê chịu thêm X% sát thương chiêu từ người gắn". Say Mê là trạng thái có nguồn, nên Mirri copy R cũng được lợi.
- E Spirit Swap đổi chỗ với đồng minh: luật còn cho đổi chỗ, ổn. Nhưng E không gây sát thương, vậy chỉ Q đánh. Cân nhắc cho E chút sát thương lên kẻ đối diện mới.
- Nội tại: "Tốc Đánh" (A5). Thiếu giá mana (A2).

### Sangrath, the Blood Blade · đấu sĩ · **fix**
- "Chiêu không tốn mana" (A1): bỏ, đấu sĩ vốn không có mana.
- Trả Máu là một phần hiệu ứng hay là giá? Luật mượn 6 nói chiêu copy miễn phí. Đề xuất: **trả Máu là hiệu ứng**, nên Mirri copy R và kẻ cướp Q/E cũng trả Máu của mình. Không trả được xuống dưới 1 Máu.
- R Demon Rebirth: "hồi sinh với 30% Máu" khác hồi sinh 3 vòng. Ghi rõ: không chết, **không mất mạng**, không cho đối thủ lá thưởng. "2 đơn vị" (A4). "+50% Công" khi Mirri copy: đọc sức mạnh thích ứng max(Công, Phép) theo luật mượn 1.
- E Blood Guard trùng kiểu "chém lại + Khiên" (mục C).

### Seluna, the Starhealer · trợ thủ · **fix**
- "Ra sân lần đầu nhận Q và E" nằm lẫn trong phần Art: xoá (A10).
- Nội tại Thánh Quang +3% mỗi tầng: không trần (thầy chốt 10). Nếu quá mạnh thì giảm % mỗi tầng.
- E Life Exchange: Quick khi đồng minh bị nhắm, đúng luật. Là `ctx.caster` trả 40 Máu (A9). Không trả được xuống dưới 1 Máu.
- Trùng vai hồi máu với Malus, và trùng điều kiện "Quick khi đồng minh bị nhắm" với Borvik E, Malus E (mục C).
- R ổn.

### Solenne, the Dawn Shield · đỡ đòn · **fix**
- E Dawn Riposte Choáng kẻ đang đánh. Theo `ENGINE.md`, mắt xích có người tung bị Choáng lúc giải quyết thì **hụt**, nên E này thực ra là **vô hiệu đòn**. Ghi rõ để người chơi biết.
- Nội tại theo Giáp: Mirri copy R thì đọc Giáp của Mirri (thấp). Luật mượn 1 chỉ đổi Công/Phép, nên không cần sửa, chỉ ghi.
- R Daybreak (sát thương + Choáng mọi địch) trùng Borvik R (Choáng mọi địch). Đề xuất: Solenne R sát thương mọi địch, **chỉ Choáng kẻ đối diện** lâu; Borvik giữ Choáng cả bàn.
- Q, E, R đều Choáng: ghi thời gian từng chiêu (A4).

### Valbrand, the Iron Vanguard · đấu sĩ · **fix**
- "Mọi chiêu 0 mana" (A1): bỏ.
- Nội tại "+3% mỗi đường địch không có tướng": giữ (luật vẫn có đường), nhưng ghi rõ: tính cả đường chưa mở và đường có tướng chết. Với hồi sinh 3 vòng, đường chết lâu hơn, nên Valbrand mạnh hơn bản cũ; theo dõi khi cân bằng.
- Q "Câm Lặng 1 đơn vị (tối đa 2 lần mỗi lượt)": ổn sau A4.
- E Iron Whirl "2 đường kề nhận 30%" (A3): đổi thành "tối đa 2 địch khác nhận 30%". Đòn phản nhắm kẻ đang nhắm (A6).
- R "gấp đôi nếu cùng đường" thì ghi là "nếu mục tiêu là kẻ đối diện". Sát thương chuẩn giữ nguyên khi mượn: ổn.

### Velothur, the Abyss Gazer · pháp sư · **fix**
- E Abyss Rift "quét 3 đường trước mặt" (A3): đổi thành `upTo(3)`, tia trúng trước, nổ theo Máu đã mất sau.
- Q, R ngẫu nhiên: chạy trên `rng.ts` có seed. Ổn.
- Phân Rã: nội tại gắn tầng, nên Mirri copy R không gắn tầng nào, nhưng tầng có sẵn trên mục tiêu vẫn nằm đó. Ổn theo luật mượn 4, 5.
- Thiếu giá mana (A2).

### Zephyra, the Gale Sylph · trợ thủ · **fix**
- E và R "Quick" không có điều kiện (A7): E thành "Quick khi đồng minh bị nhắm", R thành "Quick khi một đồng minh sắp bị hạ" hoặc bỏ Quick (R lớn tung trong lượt mình theo luật V3).
- Q Gale Burst: nhắm ai (`oneEnemy`?), có **tiêu Khiên** không, Choáng bao lâu. Kẻ cướp Q thì đọc Khiên phe kẻ cướp: ổn.
- Nội tại: "đánh nhanh hơn" (A5); "Ra sân lần đầu nhận Q và E" (A10).
- Mắt Bão ghi "Công/Phép" trong khi luật cũ ghi "AD/AP": chốt một cặp từ cho mọi thẻ (đề xuất Công/Phép cho người chơi).

## C. Trùng lặp giữa các tướng

| Kiểu | Tướng | Đề xuất phân vai |
|---|---|---|
| Quick khi bị nhắm: tự Khiên + đánh lại | Aurelle Q, Cinderclaw E, Lirien E, Sangrath E, Mordrek E, Valbrand E, Solenne E | Mỗi tướng một kiểu: Lirien **phản %** sát thương; Solenne **vô hiệu** (Choáng); Valbrand **hồi máu**; Sangrath **Khiên theo sát thương**; Mordrek **Rã Giáp + đốt bài**; Aurelle **Khiên** (bỏ phần đánh); Cinderclaw đổi E thành chiêu chủ động (ví dụ tự Khiên + đốt kẻ đối diện trong lượt mình) |
| Quick khi đồng minh bị nhắm | Borvik E (hứng thay), Malus E (Khiên hoa), Seluna E (hồi), Zephyra E (Khiên) | Malus và Zephyra cùng "Khiên cho đồng minh": Malus giữ Khiên nổ, Zephyra chuyển sang Mắt Bão (buff) + Khiên nhỏ |
| R kết liễu theo Máu đã mất | Krillmaw R, Pyrra R (2 xạ thủ duy nhất) | Pyrra R kết liễu; Krillmaw R đổi thành % Máu tối đa (hợp nội tại Đói) |
| R Choáng cả bàn | Borvik R, Solenne R | Xem Solenne |
| Hồi máu đội | Seluna, Malus (Táo), Zephyra R | Seluna hồi lớn; Táo hồi nhỏ + gỡ hiệu ứng; Zephyra thiên về Khiên |
| Choáng dày | 9 chiêu ở 6 tướng có Choáng | Ghi thời gian từng chiêu; cân nhắc cho tướng bị Choáng miễn Choáng 1 đơn vị sau đó |

## D. Tên gọi

- Clasp / Gearhook (Q5), tên chiêu Clasp trái ảnh (xích, móc).
- "Soi" của Noctua trùng từ khoá "Soi N" (Q5).
- `art/crab/` thay vì `art/cinderclaw/`.
- "Công/Phép" và "AD/AP" lẫn nhau giữa các thẻ; "đơn vị" chưa định nghĩa.
- Lirien không ghi thay tướng nào.
- Tên tướng và chiêu tiếng Anh, trạng thái tiếng Việt: nhất quán ở cả 20 thẻ. Khi viết code, trạng thái cần id tiếng Anh (`prism`, `frostmark`, `isolated`, `hunger`, `apple`, `lit`...) và bảng tên tiếng Việt cho người chơi.

## E. Câu hỏi chỉ thầy quyết được

Câu 1–5 thầy đã trả lời (xem "Thầy đã chốt" ở đầu). Còn mở: 6, 7, tên chiêu Clasp, "Soi" của Noctua, và Tốc Đánh dưới 100%.

1. **Mana:** chỉ pháp sư (100/người, +10/lượt, như `ENGINE.md`) hay bể chung cả đội (200, khởi đầu 80, +20, như `heroGuides.ts`)? Câu trả lời quyết định Aurelle R, nội tại Aurelle, Borvik, Clasp.
2. **Tốc Đánh:** bỏ hẳn (đổi thành % sát thương đòn đánh) hay định nghĩa lại? Dính Pyrra, Rinka, Zephyra.
3. **Mirri R luôn Quick** dù không phải phản ứng: giữ như thầy đã chốt? Và Copycat gặp Copycat thì thất bại, được không?
4. **Lá bị cướp:** giữ chiêu gốc (như `ENGINE.md`), thành Q/E của tướng cướp (như thẻ Clasp), hay thành Đánh thường (như luật cũ)? Và Clasp E (vô hiệu cả R + Choáng + lấy lá) có quá mạnh không?
5. **Tên:** Clasp hay Gearhook? Đổi tên chiêu Clasp theo ảnh (Magnet Grab, Overload Clamp)? Đổi "Soi" của Noctua thành "Bị Chiếu"?
6. **Owl Eyes của Noctua:** 20% chỉ đòn đánh thường, hay "đòn đầu tiên mỗi lượt trượt" (không ngẫu nhiên)?
7. **Ravessa dời đường:** cho Ravessa ngoại lệ dời vào đường trống, hay đổi Dao thành lá đặc biệt trên tay?
