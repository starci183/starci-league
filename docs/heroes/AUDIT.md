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
| 9 | Sức mạnh Q và E | **Q và E ngang sức** (thầy đổi 02/12/2026) | So giá trị chính theo `BALANCE.md`; với Krillmaw, Q 149 và E thêm 156 ở 8 Đói (3 địch, 2 đòn). |
| 10 | Trần tích lũy | **Game không có trần tích lũy** (stack, dấu, Gương...) | Bỏ mọi đề xuất "đặt trần" trong tài liệu này (Seluna Thánh Quang, số Dao của Ravessa, Lăng Kính của Lirien). Cân bằng bằng con số mỗi tầng, cách mất tầng (chết, tiêu), không bằng trần. Ngoại lệ (thầy, 05/12/2026): Lưỡi Ngọc của Ravessa có trần 2 dấu; Tinh Hoa (Rinka) và Hâm Mộ (Tiffany) đã bỏ hẳn |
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
- **Đã thay (02/12/2026):** kit v2 thầy duyệt ở `aurelle.md` (Q Light Bind Nhanh + Xích Chân, E đọc mana phe tiêu trong lượt, R nút 120 mana gốc 260). Các dòng dưới là rà soát cũ.
- R Sunbeam "chi 40–120 mana từ bể chung" không chạy được với mana 100/người (A1). Đổi: "chi 30 đến 100 mana của người dùng, mỗi 10 mana +X sát thương".
- Mirri copy R: chiêu copy miễn phí (luật mượn 6), vậy "chi bao nhiêu"? Đề xuất: chiêu copy tính như đã chi **mức thấp nhất (30)**, không trừ mana của Mirri. Ánh Sáng không cộng (nội tại của Aurelle).
- E Lucent Orb "vào 1 đường, địch trong đường" (A3): mỗi đường chỉ có 1 địch, nên đổi thành `oneEnemy`. Mốc Choáng 40 Ánh Sáng giữ.
- Q Light Bind: Quick khi bị nhắm là phản ứng, đúng luật. Nhưng trùng với Cinderclaw E và Lirien E (mục C).
- Nội tại: "mỗi 5 mana phe mình tiêu" với mana từng người: tính mana mọi pháp sư phe mình tiêu. Ánh Sáng "không giới hạn", mất nửa khi chết: ổn.
- Còn thiếu: giá Q/E/R (A2), lượng Khiên Q, sát thương.

### Borvik, the Glacier Bear · đỡ đòn · **thầy duyệt 02/12/2026**
- **USP:** lá chắn của cả đội, nhận đòn thay ở mọi đường; mỗi hit nhận cho 1,0 Song Giáp (+1,5 Giáp và Kháng riêng mình), không trần. Bỏ hoàn toàn Dấu Băng và Choáng; không tăng Giáp đội.
- **Q Tường Băng (thầy duyệt 04/12/2026, phương án A):** 25 mana, một đồng minh khác ở mọi đường nhận Khiên Băng 100 + 4 × Song Giáp tới đầu lượt sau của Borvik; mỗi hit Khiên Băng đỡ cho Borvik 1,0 Song Giáp. Chiêu thường, không sát thương, không khống chế. Tung lại thay Khiên cũ.
- **E Đứng Sau Tôi:** 25 mana, Quick đáp đúng một tướng đồng minh khác bị địch nhắm bằng đánh thường/chiêu đơn mục tiêu, mọi đường; chuyển cả mắt xích ở 60%, Khiên 40 + 6% Máu tối đa + 50% Giáp tới trước. Khống chế chuyển theo, không bị xóa. Không cho tầng khi chỉ tung E; hit tới mới cho tầng.
- **Q/E ngang sức bảo vệ:** E chuẩn cứu 140 + còn 4 Khiên = 144, lệch Q 2,8% (Q 140 ở 10 Song Giáp). Đo cứu đồng minh, không đồng nhất với tổng Máu cả đội; Q che mọi hit tới khi hết Khiên.
- **R Pháo Đài Băng:** 55 mana, mọi hit địch vào đồng minh khác chuyển sang người tung ở 50%; sát thương không đưa hắn dưới 1 Máu tới đầu lượt sau. Không sát thương, không Choáng; R ưu tiên hơn nội tại, hit nhận thay không chuyển tiếp vô hạn.
- **Chain/mượn:** R gắn lên người tung, Khiên Băng của Q gắn lên đồng minh, cả hai hết ở lượt chính người tung; cướp/copy Q chỉ cho q1 và không cho tầng; Mirri copy R tự nhận thay cho phe Mirri, không có Song Giáp. Cướp/tái chế giữ bảo vệ. Tank pull đường kề một lần/lượt vẫn giữ, E không dùng lượt pull và không đáp khi pull đã đưa mục tiêu về Borvik. Xem `borvik.md` cho ví dụ và kiểm chứng.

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

### Krillmaw, the Bubble Gunner · xạ thủ · **đã sửa, thầy duyệt 02/12/2026**
- E là buff bản thân 2 lượt phe mình, gồm lượt tung; mỗi phát đòn đánh (cả lá tạm xạ thủ) lan tới mọi tướng địch sống khác,
  mỗi người nhận phần % Máu tối đa và Đói riêng. Không lan vào token, không dùng đối diện của ô triệu hồi, không lan đệ quy; không giới hạn số đòn.
- Q gây sát thương rồi dùng Rã Giáp chung `shred` (giảm 30% Giáp) 2 lượt mục tiêu.
- R dùng **Máu tối đa** và Đói, khác Pyrra R dùng Máu đã mất; hạ gục +3 Đói ngoài +1 của nội tại.
- Nội tại nghe Standby phe mình, tướng khác bị hạ, bản thân bị hạ; giữ Đói không trần, Chí mạng nhân lượng nhận, không chí mạng.
- Q 149 và E thêm 156 tại 8 Đói (chuẩn 3 địch, 2 đòn), lệch 4,5%; xem `krillmaw.md`, `BALANCE.md` và `krillmaw.test.ts`.

### Lirien, the Crystal Queen · pháp sư · **thầy duyệt 02/12/2026 — P phẳng và E nhiều mảnh đã code**
- USP: nhiều hit nhỏ tích Lăng Kính; P đã đổi thành 2 sát thương phép phẳng mỗi dấu mỗi hit, không trần, không theo Máu tối đa.
- Test riêng đã phủ P, không đệ quy, loại trừ đòn đánh/vật phẩm/vật triệu hồi/hit không mất Máu, Q dừng khi chết, lá tạm 70%, R và chiêu mượn.
- E đã duyệt: Quick trước chiêu chọn đúng một tướng phe mình, trả phần bị chặn thành mảnh, không copy chiêu và không dội khống chế.
- E dùng `LinkMod.reflectShards`: cộng phần bị chặn trước giảm trừ/Khiên, chia đều sau khi chiêu giải quyết; mỗi mảnh mang `lirien.e`, kích hoạt P và đặt dấu riêng. Phản phần trăm cũ và chuyển mục tiêu vẫn giữ đường riêng.
- Số đã áp dụng: Q/E 25 mana, E giữ 67% sát thương, trả phần chặn 33% bằng 3,0 mảnh. Chuẩn 140: Q/E 86/87 ở 0 dấu và 113/114 ở 6 dấu, lệch dưới 2%.
- Copy/cướp giữ công thức và dấu trên mục tiêu, không mượn P. Tank câu Q nhận cả loạt mảnh; E trả về UID người tung kể cả đã đổi đường. Test phủ số mảnh, từng P, Khiên, nhiều hit, chiêu copy lồng, lá tạm 70%, mục tiêu hợp lệ và dừng khi chết; test Lirien cũ đã đổi sang P phẳng/E mảnh.
- Giới hạn cũ: địch chết sau khi Lirien đã chết chưa được dọn dấu bởi hook của nàng. Thay Mel, không phải tướng mới.

### Malus, the Orchard Warden · trợ thủ · **bỏ cộng dồn, thầy 02/12/2026**
- Mỗi Standby phe mình đặt lại đúng 1 Táo cho vòng đó; Táo dư mất cuối vòng, không tích qua lượt hay hồi sinh. Khống chế đầu tiên lên một đồng minh mỗi lượt ăn Táo nếu còn, gỡ khống chế, hồi nhỏ 25 + 4% Máu tối đa và rắc Phấn Hoa lên kẻ gây.
- E Khiên Hoa dùng chính Táo đó: chọn đỡ sát thương hoặc giữ để tự gỡ khống chế. Khiên 90 + 0,6 Phép, nổ 60 + 0,5 Phép vào kẻ làm vỡ. Q 120 + 1,3 Phép; mục tiêu có Phấn Hoa thì bỏ dấu và Câm Lặng 1 lượt. Giá trị Máu ròng Q/E lệch dưới 2% ở Phép 0/100 sau chi phí cơ hội hồi 43 của Táo.
- R giữ cây 150 Máu trong ô triệu hồi phụ, 3 lượt phe mình; cây không đánh, không có đối diện. Táo ăn khống chế thì dội về kẻ gây, không dội lặp. Phấn Hoa, Q và R giữ nguyên.
- Test phủ đặt lại/tiêu/hết vòng theo cả hai thứ tự lượt, tranh Táo giữa E và nội tại, Q/E và dội khống chế. Trợ thủ vẫn nhận Q + E khi ra sân theo luật vai.

### Mirri, the Looking-Glass Witch · pháp sư · **thầy duyệt 02/12/2026**
- **USP:** dùng R của ĐỊCH đối diện. Q/E rẻ câu Copycat, không còn nạp Gương/Afterimage. Chi tiết: `mirri.md`.
- Wishing Glass: sau Q/E của chính Mirri (kể cả lá pháp sư tạm), 0,25 lá theo X,Y = 25% nhận 1,0 Copycat; lấy từ bộ nếu còn, không thì tạo. Không trần riêng; copy/cướp/tái chế không quay.
- Q 5 mana: 70 + 28% Phép; E 10 mana: 50 + 20% Phép, hồi 40% Máu thực lấy đi. Bỏ hoàn toàn % Máu tối đa (thuộc Krillmaw). Chuẩn 32 Kháng: Q 53, E 38 + hồi 15 = 53; lệch 0%, thấp để câu R. Lá tạm không giảm hồi hai lần.
- Copycat **Quick**, giá R gốc + 20; nguồn chỉ là kẻ đối diện còn sống, người chơi chọn mục tiêu theo R gốc. Copycat-vs-Copycat bị chặn, không tiêu lá/mana. Đối diện chết sau lúc chơi thì hụt, không hoàn mana. Ô triệu hồi không có đối diện.
- R mượn giải ngay trong mắt xích Copycat theo luật mượn; Q có thể bị tank câu, E/nguồn R không bị tank câu đổi. Redirect không thay nguồn R. Clasp vẫn vô hiệu/cướp được Copycat; lá cướp đọc đối diện người tung.
- Test `mirri.test.ts` phủ số, hồi thực, lá tạm, nội tại/nguồn lá, chain/Quick, giá/kiểu mục tiêu, chết/đệ quy, token, tank/redirect và cướp.
- Ngoài lane: engine còn 10% R trong lá tạm pháp sư; `castCopied` chưa truyền `answered` cho phần đáp trả của R mượn. Hai giới hạn ghi rõ trong `mirri.md`, cần chủ lane engine xử lý.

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
- R Grand Finale dùng Máu đã mất; Krillmaw R đã dùng Máu tối đa và Đói, không còn trùng (mục C).

### Ravessa, the Emerald Blade · sát thủ · **cần thầy quyết**
- Cả bộ dựa trên dời đường: Dao rơi vào đường, vào đường có Dao thì nhặt, E dời tới đường có Dao không giới hạn, R chém 3 đường. Luật V3 (Hoán Vị) chỉ còn **đổi chỗ với tướng mình đang trên sân**, không dời vào đường trống; đường có tướng chết được giữ chỗ. Thầy quyết Ravessa có được ngoại lệ dời đường không (Q7).
- Nếu không: Dao thành **lá đặc biệt "Dao"** trên tay (luật có sẵn loại lá này): đầu lượt nhận 1 Dao (không trần, thầy chốt 10); tung Dao = chém 1 địch, không tính đòn đánh. E = đổi chỗ với đồng minh, Quick khi bị nhắm thì đổi chỗ để né. R dùng khi lượt này đã tung Dao, `upTo(3)`, kẻ đối diện 150%.
- Nếu có ngoại lệ: phải giới hạn số Dao trên sân (đang chờ), vì mỗi lần nhặt là một đòn ngoài giới hạn 3, và E không giới hạn lần.
- Mirri copy R Emerald Lotus: điều kiện "lượt này đã nhặt Dao" đọc người dùng, Mirri không bao giờ nhặt thì R vô dụng. Đề xuất: chiêu mượn bỏ qua điều kiện (`origin !== "own"`).

### Rinka, the Spirit Fox · pháp sư · **fix**
- R Enthrall "từ đó Q nhắm được kẻ Say Mê ở bất kỳ đường": trong V3 Q đã là `oneEnemy`, nhắm được mọi địch, nên phần thưởng này **không còn tác dụng** (A3). Đề xuất theo V3 của Ahri (Say Mê +70% sát thương E): "kẻ Say Mê chịu thêm X% sát thương chiêu từ người gắn". Say Mê là trạng thái có nguồn, nên Mirri copy R cũng được lợi.
- E Spirit Swap đổi chỗ với đồng minh: luật còn cho đổi chỗ, ổn. Nhưng E không gây sát thương, vậy chỉ Q đánh. Cân nhắc cho E chút sát thương lên kẻ đối diện mới.
- Nội tại: "Tốc Đánh" (A5). Thiếu giá mana (A2).

### Sangrath, the Blood Blade · đấu sĩ · **thầy duyệt 02/12/2026**
- **USP:** đổi máu lấy máu; mọi chiêu và mỗi phát đánh thường trả Máu hiện tại của mình, 0 mana. P tăng Công tới +100%, hút máu 10% → 100% theo Máu đã mất. Đánh thường/Q chỉ hit tướng đối diện; E/R không sát thương, ô triệu hồi không có đối diện.
- **E Blood Guard đã thay:** Quick khi đánh thường hoặc chiêu đơn mục tiêu của địch nhắm mình; tự trả 20% Máu, Khiên = Máu vừa trả × [1 + 3,2 × tỉ lệ Máu đã mất sau trả]. Không đánh trả/đánh lan, không hồi Máu, không cần nguồn địch hay kẻ đối diện còn sống khi giải quyết. Thay kết luận A6 và mục C cũ riêng cho Sangrath.
- **Q/E:** giữ Q 20 + 0,9 Công + Máu vừa trả. Chuẩn Giáp 32: đầy Máu Q 139 / E 138 (lệch 0,7%); nửa Máu 128 / 123. Kiểm mọi mức 210–420 Máu đều dưới 10%; ở 84 Máu Q 121 / E 63 vì E chỉ đổi lượng Máu còn trả được thành Khiên, không ngang Q ở vùng sát chết.
- **Chuỗi/tank pull:** E tạo Khiên trước mắt xích địch, không trả lời vùng/phép/trigger/đồng minh. Chiêu đã bị tank câu không còn nhắm Sangrath nên E mờ; Q đối diện không bị tank cạnh bên câu. Redirect/mục tiêu di chuyển không cho Sangrath hit sai đường.
- **Trả Máu là hiệu ứng:** lúc giải quyết, xuyên Khiên và không phát sự kiện sát thương; làm tròn, tối thiểu 1 nếu còn trên 1, chừa 1 Máu. Ở 1 Máu không có hiệu ứng/đòn đánh miễn phí. Copy/cướp/tái chế dùng Máu người tung; E 70% chỉ nhân Khiên một lần, không giảm Máu trả.
- **R giữ:** trả 50% Máu, Dạng Quỷ 2,0 lượt phe mình, +50% Công ngay sau trả; hit chí tử đầu tiên để lại 30% Máu tối đa và gỡ dạng, không chết/mất mạng/thưởng hạ gục. Mirri đọc sức mạnh thích ứng và trả 20 mana Copycat; không mang P Sangrath sang. Hết hạn/gỡ dạng xoá Công quỷ.
- **Đã kiểm bằng `sangrath.test.ts`:** tiền Máu và sàn 1, Quick/Chuỗi, không counter-hit, đường cong và cân bằng, copy/cướp/tái chế/70%, Vết Thương Sâu, tank pull, redirect/di chuyển/token, R hết hạn và thoát chết. Chi tiết và ví dụ ở `sangrath.md`.

### Seluna, the Starhealer · trợ thủ · **bỏ cộng dồn, thầy 02/12/2026**
- **USP:** hồi trực tiếp lượng lớn ngay khi ra sân; bỏ hoàn toàn bể Trăng và khuếch đại theo tích lũy. Không sát thương chiêu, Khiên hay trả Máu.
- **P Trăng Lên:** mỗi Standby phe mình hồi cố định 15 cho tướng hợp lệ có Máu hiện tại thấp nhất, kể cả chính mình.
- **Q/E ngang sức:** cùng 25 mana, hồi 60 + 35% Máu đã mất; chuẩn 210/420 hồi 134, lệch 0%. E Quick khi dưới 30% hoặc chuỗi đang chờ sẽ đẩy xuống dưới ngưỡng; mô phỏng bản sao trạng thái, không đổi RNG/trạng thái thật.
- **R Trăng Tròn:** 60 mana, mỗi đồng minh hợp lệ hồi 70 + 35% Máu mất; 3 người nửa Máu nhận tổng 432. Thiết kế giữ hồi dư thành Máu Sao trong 2,0 lượt phe nhận.
- **Chuỗi/mượn/tank:** đọc Máu lúc giải; mượn chiêu hồi phe người tung, hệ số lá áp một lần, không cần Seluna cùng phe. Q/E không bị tank câu. Dự báo E tính giảm sát thương, Khiên, đổi mục tiêu, nhận thay và nhiều hit.
- **Còn chờ phạm vi:** R chưa có lớp Máu Sao do engine chưa hỗ trợ Máu tạm; không giả bằng Khiên. Mark/gallery nằm ngoài lane; export mark cũ không tạo hay đọc cộng dồn.
- Test `seluna.test.ts` thay kiểm tra bể bằng hồi cố định, ra sân muộn, Q/E bằng nhau, không tăng sức theo lịch sử, Quick dự báo, Cô Lập và mượn chiêu.

### Solenne, the Dawn Shield · đỡ đòn · **thầy duyệt 02/12/2026 — full stun; P chờ engine**
- **USP:** mọi hit của tướng phe mình có 15% Choáng 1 lượt, chỉ 3 hit đầu mỗi lần tung chiêu/đánh thường; Solenne sở hữu Choáng. Borvik sở hữu hứng đòn, tank đá sở hữu Giáp đội.
- **Đã code Q/E/R và aura:** Q 20 vật lý + Choáng 1 lượt; E không sát thương, Choáng 1 lượt + 15 Giáp riêng trong 2 lượt; R chọn tâm ở bất kỳ đường, 20 phép mỗi người, tâm Choáng 2 lượt, hai đường kề 1 lượt. Bỏ mọi hệ số Giáp và Dawnplate.
- Địch đang Choáng nhận thêm 10% sát thương mọi nguồn; hit của Solenne dùng 20% thay thế. Aura chỉ chạy khi Solenne sống, không áp lên token. E cộng Giáp không trần, hết hạn thì mất hiệu lực.
- Q/E cùng 25 mana; phép đo tiện ích một hành động bị chặn 140 và hai hit vật lý tiếp theo: Q 155, E 162, lệch 4,5%. Không đếm đôi mắt xích bị E chặn; giá trị thực phụ thuộc tình huống (`solenne.md`).
- E chỉ đáp đòn đánh/chiêu đơn mục tiêu nhắm người tung (kể cả chiêu bị đặc quyền tank kéo về). Không negate riêng: kháng/gỡ Choáng cho phép mắt xích chạy. R lấy đường kề tâm thực tế sau câu chiêu/chuyển mục tiêu; copy/cướp không mang nội tại, tái chế bỏ Choáng.
- **Còn thiếu trong lane hiện tại:** phần P lăn Choáng chưa bật. Engine chưa cấp định danh lần tung/đòn đánh cho `damageDealt`, nên reset bằng sự kiện kết thúc không đủ chứng minh giới hạn 3 hit khi có mảnh phản, sát thương lồng hoặc sóng trễ. Đã xin mở phạm vi tối thiểu cho plumbing engine; không sửa engine khi chưa được phép.

### Valbrand, the Iron Vanguard · đấu sĩ · **thầy duyệt 02/12/2026**
- **USP:** mạnh không cần đồ, không cần chiêu. Mỗi ô đồ trống cho 15 Máu tối đa + 10 Công; 3 ô trống: 495 Máu/105 Công. Trang bị cập nhật lại đúng phần thưởng, không xóa chỉ số đồ.
- **P Steadfast — bỏ cộng dồn, thầy 02/12/2026:** nếu lượt mình trước còn sống và không tung chiêu, đòn đánh thường kế tiếp +10% sát thương cho mọi hit rồi tiêu. Không còn Thép; nhiều lượt chờ không tăng thưởng, chết xóa trạng thái sẵn sàng. Chiêu đã đưa lên chuỗi dù hụt, bị vô hiệu hay Câm Lặng vẫn làm mất thưởng lượt kế; thao tác bị từ chối không tính. E ở lượt địch không ảnh hưởng thưởng đã có hay điều kiện lượt mình kế tiếp.
- **Q/E ngang sức mỗi lá:** Q 56 + 140% Công, Câm Lặng 1 lượt; E 40 + 100% Công, hồi 40% Máu thực mất. Chuẩn Giáp 32: Q 154, E 110 + 44 = 154; Q có khống chế, E có Quick và hồi. Q tối đa 2 lần, E 1 lần mỗi lượt hai bên; cả hai 0 mana.
- **Chỉ đối diện:** đánh thường/Q/E/R; E không có địch phụ, không chém kẻ nhắm ở đường khác. E dùng khi bị nhắm hoặc chuỗi trống trong lượt mình. Không có đối diện sống thì không tìm người khác, ô triệu hồi không có đối diện.
- **R:** 120 + 80% Máu + 300% Công được P cấp từ ô đồ trống; 3/2/1/0 ô trống gây 246/204/162/120 chuẩn. Không đọc Máu mục tiêu, tổng chỉ số đồ hay thưởng đánh kế tiếp. Mượn R không có P chỉ gây 120 chuẩn; không lấy chỉ số Valbrand gốc.
- **Chain/tank:** mục tiêu đối diện được kiểm lại khi giải quyết; câu chiêu thụ động của vai tank chỉ áp `oneEnemy`, không áp kit này. Redirect sang người không đối diện làm chiêu hụt, không chuyển sang đánh đường khác. Borvik nhận phần sát thương thay bằng nội tại là cơ chế riêng của Borvik, không phải mục tiêu phụ của Valbrand.
- **Phạm vi:** đã có kiểm chứng trong `valbrand.test.ts`; picker đánh thường chung từ chối token/đích ngoài đường, hook của Valbrand kiểm lại đối diện khi giải quyết. Không cần huy hiệu Thép nữa. Chữ thẻ ở `art/gallery/skills.json` thuộc lane giao diện/nội dung, chưa sửa trong lane này. Xem `valbrand.md`.

### Velothur, the Abyss Gazer · pháp sư · **fix**
- E Abyss Rift "quét 3 đường trước mặt" (A3): đổi thành `upTo(3)`, tia trúng trước, nổ theo Máu đã mất sau.
- Q, R ngẫu nhiên: chạy trên `rng.ts` có seed. Ổn.
- Phân Rã: nội tại gắn tầng, nên Mirri copy R không gắn tầng nào, nhưng tầng có sẵn trên mục tiêu vẫn nằm đó. Ổn theo luật mượn 4, 5.
- Thiếu giá mana (A2).

### Zephyra, the Gale Sylph · trợ thủ · **bỏ cộng dồn, thầy 02/12/2026**
- **USP:** chuyên Khiên; lớp vỡ truyền sang đường kề. Bỏ hoàn toàn bể Gió và tăng sức mạnh theo tích lũy; ra sân muộn vẫn đủ sức mạnh. Không sát thương, Choáng, hồi Máu hay cộng Công/Phép trong bộ chiêu.
- **P Tailwind:** Standby phe mình che 15 cố định cho tướng thấp Máu nhất có thể nhận trợ giúp. Tướng đang có Khiên được +8% Tốc Đánh cố định. Lớp vỡ truyền 25% kích thước thực nhận sang người thấp Máu nhất ở đường kề (hòa chọn đường nhỏ); không nhảy qua người chết/ô triệu hồi. Sổ theo dõi mỗi loại Khiên chỉ tồn tại trong vòng đời lớp, không phải tài nguyên tích lũy.
- **Q/E:** cùng 25 mana, 120 + 0,6 Phép Khiên; lệch 0% ở mọi AP/hệ số lá. E chỉ đáp Đánh thường/chiêu đơn mục tiêu địch nhắm đúng đồng minh; không vùng/phép/trigger. Không cần tích hoặc tiêu Gió.
- **R Bão Lốc:** thường, 60 mana; mỗi tướng đồng minh còn sống nhận 70 + 0,6 Phép Khiên. Truyền 100% trong 2,0 End Phase phe mình, không cộng chồng với 25%; còn một đồng minh mang Bão Lốc thì hiệu ứng vẫn chạy dù người tung chết.
- **Chuỗi/copy/cướp/tank pull:** che lúc giải quyết; vô hiệu/hụt thì không che. E nhìn mục tiêu sau tank câu; Q/R không bị câu. Mirri copy R 80 mana, dùng sức mạnh thích ứng và vẫn truyền 100%, không mượn P. Cướp/tái chế không đọc bể nào; E giữ điều kiện Quick. Cô Lập/Vết Thương Sâu đi qua primitive Khiên của engine.
- **Kiểm thử:** zephyra.test.ts thay kiểm thử tích/tiêu bằng giá trị phẳng, ra sân muộn, không tích Gió sau nhiều lần che/vỡ; giữ Standby, speed, loại Khiên, truyền không cast, kề/chết/di chuyển/token, Quick/Chuỗi/câu chiêu, vô hiệu, R hết hạn, copy/cướp/tái chế/70% và giảm/chặn Khiên. Chi tiết/ví dụ ở zephyra.md.

### Brannoch, the Woodcutter · đấu sĩ · **thầy duyệt 02/12/2026**

- **USP:** chuỗi hit trên một tướng đối diện; mỗi hit cho 1,0 Đà, mọi sát thương +3%/Đà, không trần. Đổi đối diện (di chuyển/đổi chỗ/chết) hoặc bị hạ mất floor(50% Đà). Không tung chiêu vẫn nuôi bằng Đánh không cần lá.
- **Q/E:** cùng 25 mana. Q 76 + 100% Công, hồi 1 Máu mỗi Đà sau hit, bỏ Đà thưởng. E 40 + 100% Công, Xích Chân 1,0 lượt, thiết kế khóa đường 1 lượt; không kéo người ở đường khác. Chuẩn 6 Đà: Q 134 + hồi 7 = 141; E 102 + chặn một Đánh không lá 37 = 139, lệch 1,4%; test 0–10 Đà không quá 10%. Tiện ích E phụ thuộc việc địch định đánh, chưa cộng giá trị giữ đường.
- **R:** 150 + 80% Công + 6 × Đà chuẩn, hưởng +3%/Đà; 209/289/350 ở 0/6/10 Đà. Bỏ % Máu tối đa và hệ số Máu đã mất. Hạ bằng lá gốc thì trả lá, không hạ ở Mộ; hạ con mồi vẫn cắt chuỗi.
- **Mục tiêu/chuỗi:** đánh thường và Q/E/R chỉ trúng đối diện, không summon. Quick đổi đường trước giải quyết cắt Đà rồi chiêu đánh đối diện mới. Tank pull chỉ bắt `oneEnemy`, không bắt bộ này; redirect ngoài đối diện hụt. Bảo kê nhận thay của Borvik không tạo thêm hit tích Đà trên người bảo kê.
- **Mượn:** không có nội tại, Q không hồi Đà, R không phần Đà/không trả lá; giữ đối diện của người tung. Tái chế E bỏ khống chế. Kiểm chứng ở `brannoch.test.ts`, ví dụ ở `brannoch.md`.
- **Chưa xong trong lane:** khóa đường E cần `blocksMovement` ở engine và đăng ký status, ngoài các file được giao; chờ chủ repo mở phạm vi. Xích Chân hiện chỉ cấm đánh thường, không khóa đổi đường.

## C. Trùng lặp giữa các tướng

| Kiểu | Tướng | Đề xuất phân vai |
|---|---|---|
| Quick khi bị nhắm: tự Khiên + đánh lại | Aurelle Q, Cinderclaw E, Lirien E, Sangrath E, Mordrek E, Valbrand E, Solenne E | Mỗi tướng một kiểu: Lirien **phản %** sát thương; Solenne **vô hiệu** (Choáng); Valbrand **hồi máu**; Sangrath **Khiên theo sát thương**; Mordrek **Rã Giáp + đốt bài**; Aurelle **Khiên** (bỏ phần đánh); Cinderclaw đổi E thành chiêu chủ động (ví dụ tự Khiên + đốt kẻ đối diện trong lượt mình) |
| Quick khi đồng minh bị nhắm | Borvik E (hứng thay), Malus E (Khiên hoa), Seluna E (hồi), Zephyra E (Khiên) | Malus và Zephyra cùng "Khiên cho đồng minh": Malus giữ Khiên nổ, Zephyra chuyển sang Mắt Bão (buff) + Khiên nhỏ |
| R kết liễu của xạ thủ | Pyrra R, Krillmaw R | Đã tách: Pyrra theo Máu đã mất; Krillmaw theo Máu tối đa và Đói, hạ gục nhận thêm Đói. |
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
