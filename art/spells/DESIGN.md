# 30 phép: thiết kế combo với tướng (spells lane, 03/12/2026, bản 2)

Chủ (03/12): phép kiểu Phép/Bẫy Yu-Gi-Oh, **combo với 25 tướng**. Câu luật chính xác (chọn ai `;` rồi làm gì), nhiều lá đọc
Chuỗi. Lá vẫn chung cho mọi bộ, không tên tướng: combo đến từ cơ chế lá chạm vào (dấu, Khiên, khống chế, đổi đường, vật triệu
hồi, Máu đã mất, đòn đánh, mana). **Thường** = lượt của bạn. **Nhanh** = đáp Chuỗi.
Chưa sửa `spells.ts`, số và bộ khởi đầu: chờ chủ duyệt.

**Tổng:** giữ 6 · chỉnh 20 · thay 4. Thường 17, Nhanh 13.
Engine: **OK** = content làm được ngay · **nhỏ** = helper nhỏ · **MỚI** = cần engine mới.
Hình: một **cảnh** kiểu tranh bài Yu-Gi-Oh (nơi chốn, ánh sáng, khoảnh khắc), nét painterly của concept (`.claude/concepts/art/spell.md`).
Tướng xuất hiện trong cảnh phải có Blender guide (GATE).

## 5 combo hay nhất

1. **Xích Chân + Sylvaren:** địch bị Xích Chân không được đổi đường, nên đứng yên trên ô đã cắm Dấu Tên tới Standby sau và ăn trọn loạt nổ (Brannoch cũng giữ được Đà).
2. **Khắc Sâu:** mỗi loại dấu trên mục tiêu thêm 1. Trên đồng minh nuôi Hồn (Mordrek), Điên (Pyrra), Hâm Mộ (Tiffany), Tinh Hoa (Rinka). Trên địch, thêm Lăng Kính (Lirien) hay đẩy Phân Rã (Velothur) tới ngưỡng nổ.
3. **Cuồng Nộ đặt lên tướng ĐỊCH + Velvette:** đòn đánh bị Velvette bẻ sang đồng đội của chính nó mạnh hơn 30%, và nó cũng nhận thêm 20%.
4. **Đổi Hướng + Borvik/Sangrath:** kéo đòn về tướng lì. Borvik lên Song Giáp mỗi hit, Sangrath mất Máu là mạnh thêm.
5. **Đánh Tráo + Sylvaren/Mirri:** đẩy địch vào ô có Dấu Tên, hoặc chọn kẻ đứng đối diện Mirri để Copycat chép R ngon nhất.

## Từng lá

**1 heal · Hồi Máu · Thường · CHỈNH**
`Chọn 1 tướng của bạn; nó hồi 60 + 30% Máu đã mất.`
Hồi càng nhiều khi càng thấp Máu. Engine OK.
Combo: Sangrath (trả Máu xong hồi lại), Seluna (cả đội hồi theo Máu đã mất), Brannoch (đứng lì giữ Đà).
Cảnh: bìa rừng lúc bình minh, một mạch suối sáng xanh lá trào lên giữa đá rêu, giọt sáng bay lên trong tia nắng.

**2 flash · Hoán Vị · Thường · GIỮ**
`Chọn 2 tướng của bạn; đổi đường của chúng.`
Engine OK.
Combo: Rinka (đổi đường cho Tinh Hoa), Mirri (chọn kẻ đối diện để chép R), Orrund (đưa đồng minh vào đường kề, ăn Giáp gấp đôi).
Cảnh: hai vệt chớp vàng đổi chỗ trên một chiến trường mờ sương, bóng hai chiến binh tan rồi hiện ở chỗ kia (GATE).

**3 ignite · Thiêu Đốt · Thường · GIỮ**
`Chọn 1 tướng địch; 2 lượt, trong Standby Phase của bên nó, nó nhận 40 sát thương phép; nó bị Vết Thương Sâu 2 lượt.`
Engine OK.
Combo: Kaszhra (địch dính hiệu ứng xấu dễ bị Cô Lập), Pyrra (đẩy địch xuống ngưỡng Máu cho dấu Điên), Malus (chặn hồi máu của địch).
Cảnh: khu trại địch hoang về đêm, một đống lửa cam bùng lên quấn quanh lá cờ trận bỏ lại.

**4 exhaust · Kiệt Sức · Nhanh · CHỈNH (câu chữ)**
`Nhanh: chọn 1 tướng địch; tới hết lượt kế của nó, nó gây ít hơn 40% sát thương (kể cả mắt xích của nó đang ở dưới lá này).`
Engine OK.
Combo: Borvik và Orrund (đỡ thay đòn đã yếu), Kaszhra (thêm một hiệu ứng xấu trên mục tiêu).
Cảnh: chiến trường xám, khói tím nặng trĩu rơi xuống ghìm một thanh đại kiếm cắm đất mờ dần ánh sáng.

**5 barrier · Lá Chắn · Nhanh · CHỈNH**
`Nhanh: chọn 1 tướng hoặc vật triệu hồi của bạn; nó nhận Khiên 80 + 10% Máu tối đa. Nếu lá này là Mắt Xích 3 trở lên: Khiên gấp đôi.`
Engine nhỏ (mục tiêu "tướng hoặc vật triệu hồi của mình"; `ctx.linkNumber`).
Combo: Zephyra (tướng có Khiên đánh nhanh hơn, Khiên vỡ truyền), Cinderclaw (Magma Shell phản khi Khiên vỡ), Malus (giữ Cây Hộ Vệ sống).
Cảnh: trong một pháo đài đá, vòm lục giác vàng bừng lên che cổng thành giữa cơn mưa tên đang rơi.

**6 cleanse · Thanh Tẩy · Nhanh · CHỈNH**
`Nhanh: chọn 1 tướng của bạn; gỡ mọi hiệu ứng xấu khỏi nó, rồi tới khi Chuỗi này giải quyết xong nó không nhận hiệu ứng xấu mới.`
Engine OK (`blocksStatuses`, hết ở `chainResolved`).
Combo: Brannoch và Valbrand (đấu sĩ phải được đánh), Mirri (không bị Câm Lặng khi cần Copycat).
Cảnh: thác nước trắng xanh ngọc trong hang đá, xích tím vỡ vụn trôi theo dòng nước sáng.

**7 smite · Trừng Phạt · Thường · CHỈNH**
`Chọn 1 tướng địch hoặc vật triệu hồi của đối thủ; gây 60 sát thương chuẩn cho tướng (150 cho vật triệu hồi). Nếu tướng đó đang bị khống chế: gấp đôi.`
Engine MỚI nhỏ (mục tiêu "tướng địch hoặc vật triệu hồi").
Combo: Solenne (Choáng), Clasp (Choáng, Câm Lặng), Aurelle (Xích Chân), Kaszhra (Cô Lập).
Cảnh: trời giông trên một đồi đá, tia sét vàng giáng thẳng xuống một bức tượng quái thú triệu hồi.

**8 teleport · Hồi Sinh · Thường · CHỈNH**
`Chọn 1 tướng đã bị hạ của bạn; nó quay lại ngay ở đường của nó với 50% Máu tối đa, và lấy lại mọi dấu đã mất khi bị hạ lần đó.`
Engine MỚI (nhớ số dấu mất lúc bị hạ).
Combo: Tiffany (Hâm Mộ), Mordrek (Hồn), Rinka (Tinh Hoa); Krillmaw quay lại sớm với Đói còn nguyên.
Cảnh: đền cổ đổ nát dưới trăng, một cổng tròn tím mở ra, bóng người bước ra trong ánh sáng (GATE).

**9 stealth → dispel · Tước Phép · Nhanh · THAY**
`Nhanh: chọn 1 tướng địch; bỏ mọi Khiên và mọi hiệu ứng tốt khỏi nó. Nếu lá này đáp một mắt xích cho Khiên hoặc hiệu ứng tốt của đối thủ: vô hiệu mắt xích đó.`
Lý do: né chiêu đã có ở nhiều tướng (Kaszhra, Ravessa, Noctua); thiếu lá phá Khiên. Engine OK.
Combo: Kaszhra (mục tiêu không Khiên, không buff dễ bị Cô Lập), Pyrra và Krillmaw (đánh xuyên Khiên để kết liễu).
Cảnh: một tháp phép trên vách núi, lớp khiên ánh sáng quanh tháp vỡ thành mảnh thủy tinh dưới làn gió bạc.

**10 shroud · Ẩn Thân · Thường · GIỮ**
`Chọn 1 tướng của bạn; 2 lượt, nó không thể bị chọn làm mục tiêu đơn. Hết sớm khi nó đánh thường hoặc dùng chiêu.`
Engine OK.
Combo: Krillmaw (Đói tăng mỗi Standby khi nấp), Tiffany (giữ chuỗi lượt sống, gom Hâm Mộ), Valbrand (lượt trước không tung chiêu, đòn sau mạnh).
Cảnh: rừng đêm sương tím, một áo choàng mũ trùm tan dần vào bóng cây, chỉ còn ánh trăng xuyên qua.

**11 true-sight → quick-draw · Ứng Biến · Nhanh · THAY**
`Nhanh: chỉ dùng được khi lá này là Mắt Xích 2 trở lên. Rút 1 lá; nếu lá này là Mắt Xích 4 trở lên: rút 2 lá thay vào đó.`
Lý do: không có lá úp. Lá rẻ (đề xuất 10 mana) để kéo dài Chuỗi; không gây sát thương theo Chuỗi (USP Ravessa). Engine OK.
Combo: Ravessa (đẩy Chuỗi tới mắt xích của nàng), Aurelle (thêm lá để trả mana), Lirien (nối sau Crystal Ward).
Cảnh: thư viện phép chất đầy sách, gió xoáy xanh ngọc cuốn một lá bài bay ra khỏi kệ.

**12 counterspell · Phá Phép · Nhanh · CHỈNH**
`Nhanh: khi một phép của đối thủ ở trên Chuỗi: vô hiệu mắt xích đó. Nếu lá này là Mắt Xích 3 trở lên: thay vào đó vô hiệu mắt xích ngay dưới lá này, dù là chiêu, phép hay đòn đánh.`
Engine OK.
Combo: Ravessa (Chuỗi dài), Clasp (cùng khoá đối thủ: E chặn chiêu, lá này chặn phép), Aurelle (mana trả thêm thành Phép).
Cảnh: điện thờ phép đổ nát về đêm, lá bài phép lơ lửng trên bệ đá nứt đôi, phép thuật tan thành tia lửa xanh.

**13 silence · Câm Lặng · Nhanh · CHỈNH (nói rõ + mana)**
`Nhanh: chọn 1 tướng địch; nó bị Câm Lặng tới hết lượt kế của nó (mắt xích chiêu của nó đang ở trên Chuỗi bị hụt).`
Luật hiện tại đã như vậy; mana 30 → 35. Engine OK.
Combo: Velvette (địch câm chỉ còn đánh thường, mà đòn đánh thì bị bẻ), Malus (Q cũng Câm Lặng, khoá dài), Kaszhra (hiệu ứng xấu).
Cảnh: tu viện đá yên lặng, chiếc chuông đồng lớn bị dải băng ấn phù quấn kín, tuyết rơi không tiếng.

**14 root · Xích Chân · Thường · CHỈNH**
`Chọn 1 tướng địch; tới hết lượt kế của nó, nó bị Xích Chân và không thể đổi đường, đổi chỗ hay nhảy đường.`
Engine OK (khoá đường như E của Brannoch).
Combo: Sylvaren (địch đứng yên trên ô Dấu Tên), Brannoch (con mồi không trốn, giữ Đà), Kaszhra (hiệu ứng xấu).
Cảnh: rừng cổ thụ, rễ cây sống trồi lên xoắn chặt quanh đôi ủng sắt của một chiến binh (GATE).

**15 taunt → redirect · Đổi Hướng · Nhanh · THAY**
`Nhanh: khi một chiêu đơn mục tiêu hoặc một đòn đánh của đối thủ chọn 1 tướng của bạn: chọn 1 tướng khác của bạn; mắt xích đó chuyển mục tiêu sang tướng đó.`
Lý do: Khiêu Khích trùng vai Đỡ Đòn. Engine OK (`mod.redirect` + `redirectUid`); nhỏ: cho Owl Eyes tung xúc xắc khi một đòn đánh bị chuyển sang nó.
Combo: Borvik (Song Giáp mỗi hit), Sangrath (mất Máu là mạnh), Noctua (đòn đánh chuyển sang nàng có thể bị né và đâm trả).
Cảnh: hẻm núi đỏ, một mũi lao sáng bẻ ngoặt giữa không trung về phía tấm khiên tròn bằng đồng dựng trên đá.

**16 blind · Mù Lòa · Thường · CHỈNH**
`Mọi tướng địch bị Mù (đòn đánh thường kế tiếp của chúng trượt).`
Mana 20 → 35. Phản Ẩn Thân. Engine OK.
Combo: Noctua (đòn trượt là sự kiện nàng ăn thêm), Kaszhra (hiệu ứng xấu trên cả đội địch), Borvik (bớt đòn phải đỡ).
Cảnh: chiến trường lúc chạng vạng, một bức màn khói mực đen cuộn qua che kín hàng giáo địch xa xa.

**17 frost · Băng Giá · Thường · CHỈNH**
`Chọn 1 tướng địch; gây 60 sát thương phép cho nó, rồi nó bị Buốt 2 lượt. Gây thêm 8 cho mỗi dấu đang có trên nó.`
Engine nhỏ (đếm "dấu" chung, cùng sổ dấu với Khắc Sâu).
Combo: Lirien (Lăng Kính), Velothur (Phân Rã), Pyrra (đẩy xuống ngưỡng Máu).
Cảnh: đèo tuyết dưới trời xanh băng, một bông tuyết pha lê khổng lồ rơi xuống, băng lan trên mặt hồ.

**18 stone-form · Hóa Đá · Nhanh · GIỮ**
`Nhanh: chọn 1 tướng của bạn; tới đầu lượt kế của bạn, nó không nhận sát thương và hiệu ứng, nhưng không thể hành động.`
Engine OK.
Combo: Tiffany (sống qua lượt nguy, giữ chuỗi), Krillmaw (còn trên sân nên Đói vẫn lên), Mordrek (không mất Hồn).
Cảnh: thung lũng sa mạc, một kén đá xám nứt giữa đá dựng, ánh vàng chảy trong khe, bão cát xoáy quanh.

**19 undying · Bất Khuất · Nhanh · GIỮ**
`Nhanh: chọn 1 tướng của bạn; tới hết lượt này, Máu của nó không xuống dưới 1.`
Engine OK.
Combo: Sangrath (Máu thấp là đỉnh sức mạnh và hút máu), Seluna (Máu dưới 30% mở E, hồi theo Máu đã mất), Pyrra.
Cảnh: chiến trường hoàng hôn, viên hồng ngọc hình trái tim quấn xích vàng cắm giữa cờ trận đổ, vẫn rực sáng đẩy lùi bóng tối.

**20 frenzy · Cuồng Nộ · Thường · CHỈNH**
`Chọn 1 tướng (của bạn hoặc của đối thủ); lượt này nó gây thêm 30% sát thương và nhận thêm 20% sát thương.`
Engine MỚI nhỏ (mục tiêu "1 tướng bất kỳ").
Combo: Velvette (đòn địch bị bẻ sang đồng đội nó mạnh hơn), Brannoch và Krillmaw (dồn sát thương lượt này).
Cảnh: đấu trường đá về đêm, chiếc trống trận đỏ bị đánh vang, lửa đỏ bốc lên giữa tiếng hò reo.

**21 haste · Liên Kích · Thường · CHỈNH**
`Chọn 1 tướng của bạn; thêm 1 lá Đánh thường tạm thời lên tay bạn, và lượt này nó có thêm 100% tốc độ đánh.`
Engine nhỏ (tạo lá Đánh tạm như Xạ Thủ).
Combo: Mordrek (đốt bài mỗi đòn), Rinka (Tinh Hoa và tốc đánh), Krillmaw (lá Đánh tạm cũng hưởng E), Solenne (thêm lần thử Choáng).
Cảnh: đồng cỏ lộng gió, một chiếc lông vũ trắng lướt trên vệt gió xanh lá rẽ sóng cỏ.

**22 holy-light · Thánh Quang · Thường → Nhanh · CHỈNH**
`Nhanh: khi một chiêu diện rộng của đối thủ (nhắm nhiều tướng) ở trên Chuỗi: mọi tướng của bạn nhận Khiên 40.`
Engine OK (đọc `target.kind`).
Combo: Zephyra (cả đội có Khiên, đánh nhanh), Cinderclaw (Magma Shell), Borvik (Q giảm chiêu diện rộng).
Cảnh: thung lũng ban mai, cột sáng trắng vàng từ mây rọi xuống phủ vòm sáng lên năm lá cờ đồng minh.

**23 mana-spring · Suối Mana · Thường · CHỈNH (số)**
`Bạn hồi 20 mana; nếu mana của bạn từ 40 trở xuống: hồi 40 thay vào đó.`
0 mana lấy 30 bằng 6 lượt hồi tự nhiên, có trong 9/10 bộ khởi đầu. Engine OK.
Combo: Aurelle (cho lượt trả nhiều mana: Phép và E), Mirri (Copycat đắt), Clasp.
Cảnh: hang pha lê xanh lam, một suối mana trào lên từ chậu đá cổ, ánh sáng phản chiếu khắp vách.

**24 foresight → deepen-marks · Khắc Sâu · Thường · THAY**
`Chọn 1 tướng (bất kỳ phe); với mỗi loại dấu đang có trên nó, đặt thêm 1 dấu loại đó (không giới hạn).`
Lý do: Tiên Tri tự chọn lá, combo yếu; lá dấu chạm nhiều USP nhất. Engine MỚI nhỏ (sổ "dấu" chung; dấu Phân Rã đủ ngưỡng thì nổ như thường).
Combo: Mordrek, Pyrra, Tiffany, Rinka (đồng minh); Lirien, Velothur (địch); Borvik, Clasp.
Cảnh: xưởng khắc cổ dưới hầm, những ấn phù sáng trên một phiến đá đen được đục sâu thêm, bụi sáng bay lên.

**25 switcheroo · Đánh Tráo · Thường · GIỮ**
`Chọn 2 tướng địch; đổi đường của chúng.`
Engine OK.
Combo: Sylvaren (đẩy địch vào ô Dấu Tên), Mirri (chọn R để chép), Kaszhra (đưa con mồi đã Cô Lập về đối diện).
Cảnh: bàn cờ đá khổng lồ giữa thảo nguyên, hai quân cờ địch bị hai mũi tên cam xoay đổi chỗ.

**26 sacrifice · Hiến Tế · Thường · CHỈNH**
`Chọn 1: bỏ 1 lá trên tay xuống Mộ, hoặc 1 tướng của bạn mất 15% Máu hiện tại (lá này không thể hạ nó); rồi bạn rút 2 lá.`
Engine MỚI (chọn lá trên tay làm chi phí).
Combo: Cinderclaw (bỏ lá chiêu xuống Mộ là thêm Phế Liệu), Sangrath (Máu đã mất), Seluna (hồi theo Máu đã mất).
Cảnh: bàn thờ đá trong hầm nến, một ngọn nến đỏ chảy, hai lá bài bay lên trong khói. Không máu, không dao.

**27 spike-trap · Phản Gai · Nhanh · CHỈNH**
`Nhanh: khi một đòn đánh của đối thủ chọn 1 tướng của bạn: gây 30 + 100% Giáp của tướng đó sát thương vật lý cho tướng đánh; đòn đánh vẫn giải quyết.`
Engine OK.
Combo: Orrund (Giáp cả đội), Borvik và Clasp (dấu Giáp không trần).
Cảnh: cổng thành bị phá, chùm gai sắt bật lên từ nền đá trước mặt kẻ xông vào, tia lửa bắn ra từ mũi gai.

**28 net-trap · Lưới Bắt · Nhanh · CHỈNH (sửa luật)**
`Nhanh: khi một đòn đánh của đối thủ chọn 1 tướng của bạn: vô hiệu đòn đánh đó; tướng đánh bị Xích Chân tới hết lượt kế của nó.`
Code hiện đã cho kết quả này (Xích Chân làm đòn đang chờ hụt); câu cũ "đòn vẫn trúng" sai. Mana 20 → 30. Engine OK.
Combo: Sylvaren (giữ kẻ đánh trên ô, cùng khoá đường nếu chủ muốn), Kaszhra (hiệu ứng xấu), Valbrand (địch không đánh được).
Cảnh: rừng tre đêm, tấm lưới sáng hồng sụp xuống từ ngọn tre, đom đóm bay tán loạn.

**29 sanctuary · Thánh Địa · Thường · CHỈNH**
`Mọi tướng của bạn: trong Standby Phase của bạn ở 3 lượt kế, mỗi tướng hồi 5% Máu tối đa; phần hồi vượt Máu tối đa thành Khiên.`
Engine OK.
Combo: Zephyra (tướng có Khiên đánh nhanh), Seluna và Malus (đội hồi kép).
Cảnh: miếu đá trắng giữa đồng cỏ hoa, ánh sáng mềm tỏa từ lòng miếu, bướm sáng bay quanh.

**30 blood-moon · Trăng Máu · Thường · CHỈNH**
`Gây 30 sát thương phép cho mọi tướng địch, rồi chúng bị Vết Thương Sâu tới hết lượt kế của chúng.`
Engine OK.
Combo: Pyrra (cả đội địch tụt Máu cho dấu Điên), Krillmaw (dễ hạ để lên Đói), Kaszhra (hiệu ứng xấu trên cả đội).
Cảnh: trăng đỏ thẫm khổng lồ trên chiến trường hoang, mây đen lướt qua, bóng tháp canh xa.

## Bảng tướng → phép

| Tướng | Phép combo |
|---|---|
| Aurelle | Phá Phép, Ứng Biến, Suối Mana, Trừng Phạt |
| Borvik | Đổi Hướng, Phản Gai, Khắc Sâu, Kiệt Sức, Thánh Quang |
| Brannoch | Xích Chân, Hồi Máu, Thanh Tẩy, Cuồng Nộ |
| Cinderclaw | Hiến Tế, Lá Chắn, Thánh Quang |
| Clasp | Phá Phép, Phản Gai, Khắc Sâu, Trừng Phạt |
| Kaszhra | Tước Phép, Xích Chân, Thiêu Đốt, Đánh Tráo, Mù Lòa, Trừng Phạt |
| Krillmaw | Liên Kích, Ẩn Thân, Hóa Đá, Trăng Máu, Tước Phép |
| Lirien | Khắc Sâu, Băng Giá, Ứng Biến |
| Malus | Lá Chắn (Cây Hộ Vệ), Thánh Địa, Câm Lặng |
| Mirri | Hoán Vị, Đánh Tráo, Suối Mana, Thanh Tẩy |
| Mordrek | Liên Kích, Khắc Sâu, Hóa Đá, Hồi Sinh |
| Noctua | Mù Lòa, Đổi Hướng |
| Orrund | Phản Gai, Hoán Vị, Kiệt Sức |
| Pyrra | Trăng Máu, Băng Giá, Tước Phép, Khắc Sâu, Thiêu Đốt |
| Ravessa | Ứng Biến, Phá Phép, Lá Chắn |
| Rinka | Hoán Vị, Liên Kích, Khắc Sâu, Hồi Sinh |
| Sangrath | Hiến Tế, Bất Khuất, Đổi Hướng, Hồi Máu |
| Seluna | Bất Khuất, Hiến Tế, Thánh Địa, Hồi Máu |
| Solenne | Trừng Phạt, Liên Kích |
| Sylvaren | Xích Chân, Đánh Tráo, Lưới Bắt |
| Tiffany | Ẩn Thân, Hóa Đá, Hồi Sinh, Khắc Sâu |
| Valbrand | Ẩn Thân, Thanh Tẩy, Lưới Bắt |
| Velothur | Khắc Sâu, Băng Giá |
| Velvette | Cuồng Nộ, Câm Lặng |
| Zephyra | Lá Chắn, Thánh Quang, Thánh Địa |

## Khó phủ và cần chủ xem

- **Khó:** Velvette, Noctua, Solenne, Velothur mới có 2 lá; Lirien và Velothur chỉ ăn combo qua "dấu".
  - Phép không có tướng nguồn, nên sát thương của phép không kích hoạt nội tại đánh trúng (Solenne Choáng, Lirien, Velothur, Tiffany hồi).
  - Owl Eyes của Noctua chỉ tung xúc xắc khi đòn lên Chuỗi, nên Đổi Hướng cần engine nhỏ.
- **Sổ "dấu" chung (MỚI nhỏ):** Khắc Sâu và Băng Giá cần biết khoá `stacks` nào là "dấu" (Hồn, Điên, Lăng Kính...), khác với bộ đếm hồi chiêu của đồ.
- **Engine MỚI:** Trừng Phạt (mục tiêu tướng hoặc vật triệu hồi), Lá Chắn (mục tiêu vật triệu hồi mình), Cuồng Nộ (1 tướng bất kỳ), Hồi Sinh (trả dấu), Hiến Tế (chọn lá trên tay).
- **Bộ khởi đầu phải đổi:**
  - Mắt Thần → Ứng Biến
  - Khiêu Khích → Đổi Hướng
  - Tàng Hình → Tước Phép
  - Tiên Tri → Khắc Sâu
- **Trùng đồ (chấp nhận, phép dùng một lần):** Hồi Sinh ~ Giáp Thiên Thần, Thanh Tẩy ~ Khăn Giải Thuật, Phản Gai ~ Giáp Gai.
- **Mana:** bể 80, +5/lượt; phép 15-40. Bộ 40 lá gần như toàn phép thì không đủ mana đánh. Cần lane balance đo.
