# Đồ (Items)

Đồ của chế độ thẻ bài theo luật V2 (bản chốt 01/11/2026 của game cũ): 8 mảnh và 36 món ghép theo bảng 8×8. Code: `packages/shared/src/content/items.ts`; số liệu: `ITEM_BALANCE` trong `packages/shared/src/content/balance.ts`. Ảnh: `art/items/components/<id>.png` (mảnh) và `art/items/combined/<id>.png` (món).

**buff/nerf chỉ sửa số trong `ITEM_BALANCE`.**

## Luật

- **Ghép:** 2 lá mảnh Đồ + 1 lá Vàng trên tay thành 1 lá món đồ lên tay, chưa đeo (`combineItems`). Ghép không tính là một lượt đánh.
- **Đeo:** một lượt đánh riêng trong lượt của mình, khi chuỗi trống: đánh lá Đồ (món, hoặc mảnh đeo lẻ) lên 1 tướng mình đang sống còn ô đồ, tối đa **3 món** (`RULES.itemSlots`, `equipItem`). Không tháo được; đồ ở lại qua chết và hồi sinh.
- **Chỉ số:** cộng thẳng vào chỉ số gốc của tướng. Máu của đồ tính **đúng số ghi** (thầy chốt 30/11: bỏ ×0,4, vì số đồ đã là số của chế độ thẻ bài), máu tối đa và máu hiện tại cùng tăng. Tốc Đánh 0,2 = +20%; Chí mạng là tỉ lệ (0,5 = 50%), đòn đánh chí mạng gây ×2,25 (`RULES.critDamage`). Krillmaw không bao giờ chí mạng.
- **Lá miễn phí:** lá chiêu tạm của tướng đeo, không tốn mana, tồn tại tới hết lượt đối phương.
- Hai bản của cùng một món trên một tướng chỉ chạy nội tại 1 lần. `{p1}` trong chữ là tham số, giá trị ở bảng tham số của món; tỉ lệ ghi dạng phân số (0,15 = 15%).

## Mảnh Đồ (8 mảnh)

| Món | Công thức | Chỉ số | Hiệu ứng |
|---|---|---|---|
| Kiếm Dài (`long-sword`) | mảnh | +15 AD | Không có nội tại. |
| Gậy Quá Khổ (`oversized-rod`) | mảnh | +30 AP | Không có nội tại. |
| Cung Gỗ (`recurve-bow`) | mảnh | +20% Tốc Đánh | Không có nội tại. |
| Găng Đấu Tập (`glove`) | mảnh | +15% Chí mạng | Không có nội tại. |
| Giáp Lưới (`chain-vest`) | mảnh | +30 Giáp | Không có nội tại. |
| Áo Choàng Bạc (`cloak`) | mảnh | +30 Kháng phép | Không có nội tại. |
| Đai Khổng Lồ (`giants-belt`) | mảnh | +80 Máu | Không có nội tại. |
| Nước Mắt Nữ Thần (`tear`) | mảnh | — | Liên tục: sát thương của chiêu người đeo gây ra tăng {p1}. |

### Nước Mắt Nữ Thần (`tear`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,15 | sát thương chiêu cộng thêm |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

## Hàng Kiếm Dài

| Món | Công thức | Chỉ số | Hiệu ứng |
|---|---|---|---|
| Kiếm Tử Thần (`kiem_tu_than`) | Kiếm Dài + Kiếm Dài + 1 Vàng | +70 AD | Không có nội tại: toàn bộ sức mạnh nằm ở chỉ số. |
| Kiếm Súng Hextech (`sung_hextech`) | Kiếm Dài + Gậy Quá Khổ + 1 Vàng | +35 AD, +40 AP | Khi người đeo gây sát thương (lớn hơn 0) cho một mục tiêu bên địch: người đeo hồi máu bằng {p1} sát thương thực tế đó. |
| Cuồng Đao Guinsoo (`cuong_dao`) | Kiếm Dài + Cung Gỗ + 1 Vàng | +35 AD, +30% Tốc Đánh | Khi người đeo gây sát thương bằng đòn đánh cho một tướng địch: đặt 1 dấu Cuồng Nộ lên người đeo (tối đa {p2} ÷ {p1} dấu). Liên tục: người đeo được +{p1} Tốc Đánh cho mỗi dấu Cuồng Nộ trên nó, tối đa +{p2}. Dấu giữ qua lượt và qua khi người đeo bị hạ. |
| Vô Cực Kiếm (`vo_cuc_kiem`) | Kiếm Dài + Găng Đấu Tập + 1 Vàng | +40 AD, +50% Chí mạng | Liên tục: khi người đeo gây sát thương vật lý bằng một đòn chí mạng: coi Giáp của mục tiêu thấp hơn {p1} (không dưới 0) khi tính sát thương đó. |
| Áo Choàng Bóng Tối (`ao_choang_bong_toi`) | Kiếm Dài + Giáp Lưới + 1 Vàng | +35 AD, +35 Giáp | Một lần mỗi trận: khi người đeo sắp bị hạ: người đeo không bị hạ mà giữ lại {p1} máu. |
| Đao Tím (`dao_tim`) | Kiếm Dài + Áo Choàng Bạc + 1 Vàng | +35 AD, +35 Kháng phép | Khi người đeo nhận sát thương làm máu tụt từ trên {p1} máu tối đa xuống {p1} máu tối đa hoặc thấp hơn mà còn sống, và hiệu ứng này đã hết hồi chiêu: bắt đầu hồi chiêu {p3} lượt của người đeo, rồi người đeo nhận {p2} Khiên phép. |
| Móng Vuốt Sterak (`sterak`) | Kiếm Dài + Đai Khổng Lồ + 1 Vàng | +30 AD, +150 Máu | Liên tục: người đeo được +{p2} AD cho mỗi {p1} máu tối đa mà nó đã mất (làm tròn xuống, tính lại theo máu đang thiếu). |
| Ngọn Giáo Shojin (`giao_shojin`) | Kiếm Dài + Nước Mắt Nữ Thần + 1 Vàng | +40 AD | Khi người đeo gây sát thương bằng đòn đánh cho một tướng địch: đội hồi {p1} mana, rồi với xác suất {p2}, thêm lên tay 1 lá Q hoặc E miễn phí của người đeo; sau đó với xác suất {p3}, thêm lên tay 1 lá R miễn phí của người đeo. |

### Kiếm Súng Hextech (`sung_hextech`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,15 | phần sát thương được hồi thành máu |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Cuồng Đao Guinsoo (`cuong_dao`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,05 | Tốc Đánh mỗi đòn trúng |
| p2 | 1 | Tốc Đánh cộng thêm tối đa |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Vô Cực Kiếm (`vo_cuc_kiem`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 20 | Giáp mục tiêu bị bỏ qua khi chí mạng |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Áo Choàng Bóng Tối (`ao_choang_bong_toi`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 1 | máu giữ lại |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Đao Tím (`dao_tim`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,5 | ngưỡng máu (phần máu tối đa) |
| p2 | 120 | Khiên phép nhận được |
| p3 | 5 | hồi chiêu, tính bằng lượt của người đeo |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Móng Vuốt Sterak (`sterak`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,1 | một nấc máu đã mất (phần máu tối đa) |
| p2 | 3 | AD mỗi nấc |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Ngọn Giáo Shojin (`giao_shojin`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 5 | mana đội mỗi đòn trúng |
| p2 | 0,2 | tỉ lệ nhận lá Q/E miễn phí |
| p3 | 0,08 | tỉ lệ nhận lá R miễn phí |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

## Hàng Gậy Quá Khổ

| Món | Công thức | Chỉ số | Hiệu ứng |
|---|---|---|---|
| Mũ Phù Thủy Rabadon (`mu_rabadon`) | Gậy Quá Khổ + Gậy Quá Khổ + 1 Vàng | +90 AP | Liên tục: người đeo được cộng AP bằng {p1} tổng AP của nó (không tính phần cộng này; làm tròn). |
| Nanh Nashor (`nanh_nashor`) | Gậy Quá Khổ + Cung Gỗ + 1 Vàng | +50 AP, +30% Tốc Đánh | Khi người đeo gây sát thương bằng đòn đánh cho một mục tiêu và mục tiêu còn sống: gây {p1} × AP của người đeo sát thương phép cho mục tiêu đó. |
| Găng Bảo Thạch (`gang_bao_thach`) | Gậy Quá Khổ + Găng Đấu Tập + 1 Vàng | +55 AP, +50% Chí mạng | Liên tục: với mỗi đòn của chiêu người đeo chưa chí mạng, trước khi gây sát thương: tung chí mạng theo tỉ lệ chí mạng của người đeo; nếu trúng, sát thương đòn đó × 2,25 (`RULES.critDamage`) và đòn đó tính là chí mạng. |
| Vương Miện Hoàng Gia (`vuong_mien`) | Gậy Quá Khổ + Giáp Lưới + 1 Vàng | +50 AP, +40 Giáp | Khi chiêu của người đeo giải quyết xong: nếu lượt này hiệu ứng chưa kích hoạt, người đeo nhận {p1} Khiên vật lý (một lần mỗi lượt). |
| Quỷ Thư Morello (`quy_thu`) | Gậy Quá Khổ + Áo Choàng Bạc + 1 Vàng | +50 AP, +35 Kháng phép | Khi người đeo gây sát thương (lớn hơn 0) bằng chiêu cho một tướng địch: tướng đó bị Vết Thương Sâu {p1} lượt (hồi máu và Khiên nó nhận vào -50%). |
| Mặt Nạ Đọa Đày Liandry (`mat_na_liandry`) | Gậy Quá Khổ + Đai Khổng Lồ + 1 Vàng | +40 AP, +150 Máu | Khi người đeo gây sát thương (lớn hơn 0) bằng chiêu cho một tướng địch: đặt Tro Tàn lên tướng đó {p2} lượt (mỗi người đeo một mục riêng). Trong Standby Phase của bên tướng bị Tro Tàn: với mỗi mục Tro Tàn, gây {p1} × máu tối đa của tướng đó sát thương phép cho nó. Tro Tàn vẫn cháy khi người đeo đã chết. |
| Quyền Trượng Thiên Thần (`truong_truong_sinh`) | Gậy Quá Khổ + Nước Mắt Nữ Thần + 1 Vàng | +60 AP | Khi chiêu của người đeo giải quyết xong: với xác suất {p1}, thêm lên tay 1 lá Q hoặc E miễn phí của người đeo; sau đó với xác suất {p2}, thêm lên tay 1 lá R miễn phí của người đeo. |

### Mũ Phù Thủy Rabadon (`mu_rabadon`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,3 | phần AP cộng thêm trên tổng AP |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Nanh Nashor (`nanh_nashor`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,4 | hệ số AP của sát thương phép thêm |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Vương Miện Hoàng Gia (`vuong_mien`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 60 | Khiên vật lý |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Quỷ Thư Morello (`quy_thu`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 1 | số lượt Vết Thương Sâu |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Mặt Nạ Đọa Đày Liandry (`mat_na_liandry`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,03 | sát thương mỗi lần cháy (phần máu tối đa mục tiêu) |
| p2 | 2 | số lượt Tro Tàn |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Quyền Trượng Thiên Thần (`truong_truong_sinh`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,2 | tỉ lệ nhận lá Q/E miễn phí |
| p2 | 0,08 | tỉ lệ nhận lá R miễn phí |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

## Hàng Cung Gỗ

| Món | Công thức | Chỉ số | Hiệu ứng |
|---|---|---|---|
| Đại Bác Liên Thanh (`dai_bac`) | Cung Gỗ + Cung Gỗ + 1 Vàng | +60% Tốc Đánh | Liên tục: đòn đánh của người đeo chọn được mọi tướng địch hoặc vật triệu hồi chọn được, như Xạ thủ (vẫn theo Khiêu Khích). |
| Diệt Khổng Lồ (`diet_khong_lo`) | Cung Gỗ + Găng Đấu Tập + 1 Vàng | +30% Tốc Đánh, +50% Chí mạng | Liên tục: khi người đeo gây sát thương bằng đòn đánh hoặc chiêu cho một tướng địch có máu tối đa cao hơn người đeo: tăng {p1} sát thương đó. |
| Tim Băng (`tim_bang`) | Cung Gỗ + Giáp Lưới + 1 Vàng | +45 Giáp, +25% Tốc Đánh | Liên tục: khi một tướng địch (không tính vật triệu hồi) ở cùng đường với người đeo hoặc 2 đường kề gây sát thương bằng đòn đánh cho một đơn vị phe người đeo: giảm {p1} sát thương đó. Chỉ người đeo đầu tiên trên sân bao phủ kẻ đánh áp dụng (nhiều Tim Băng không nhân lên). |
| Móc Diệt Thủy Quái (`sat_thu_kraken`) | Cung Gỗ + Áo Choàng Bạc + 1 Vàng | +35 Kháng phép, +30% Tốc Đánh | Khi người đeo gây sát thương bằng đòn đánh: nếu mục tiêu là tướng địch, đếm số đòn đánh liên tiếp lên cùng tướng đó trong lượt này (đổi tướng hoặc sang lượt khác thì đếm lại từ 1; đánh mục tiêu không phải tướng địch thì về 0). Khi số đếm bằng {p1} và mục tiêu còn sống: gây {p2} + {p3} × AD của người đeo sát thương chuẩn cho nó. |
| Rìu Đại Mãng Xà (`y_chi_titan`) | Cung Gỗ + Đai Khổng Lồ + 1 Vàng | +200 Máu, +30% Tốc Đánh | Khi người đeo gây sát thương bằng đòn đánh cho một mục tiêu và mục tiêu còn sống: gây {p1} × máu tối đa của người đeo sát thương vật lý cho mục tiêu đó. |
| Kiếm Manamune (`than_kiem_manamune`) | Cung Gỗ + Nước Mắt Nữ Thần + 1 Vàng | +35 AD, +25% Tốc Đánh | Khi chiêu của người đeo giải quyết xong: đặt 1 dấu Nạp Lại lên người đeo (tối đa 1), rồi với xác suất {p2}, thêm lên tay 1 lá Q hoặc E miễn phí của người đeo. Khi người đeo gây sát thương bằng đòn đánh mà có dấu Nạp Lại: bỏ dấu đó, rồi đội hồi {p1} mana. |

### Diệt Khổng Lồ (`diet_khong_lo`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,25 | sát thương cộng thêm |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Tim Băng (`tim_bang`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,15 | sát thương đòn đánh bị giảm |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Móc Diệt Thủy Quái (`sat_thu_kraken`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 3 | đòn thứ mấy kích hoạt |
| p2 | 40 | sát thương chuẩn gốc |
| p3 | 0,3 | hệ số AD |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Rìu Đại Mãng Xà (`y_chi_titan`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,04 | phần máu tối đa người đeo |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Kiếm Manamune (`than_kiem_manamune`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 15 | mana đội |
| p2 | 0,2 | tỉ lệ nhận lá Q/E miễn phí |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

## Hàng Găng Đấu Tập

| Món | Công thức | Chỉ số | Hiệu ứng |
|---|---|---|---|
| Súng Hải Tặc (`ke_thu_thap`) | Găng Đấu Tập + Găng Đấu Tập + 1 Vàng | +40 AD, +50% Chí mạng | Liên tục: khi người đeo gây sát thương bằng đòn đánh hoặc chiêu cho một tướng địch: tăng sát thương đó thêm {p1} × phần máu đã mất của mục tiêu (1 − máu hiện tại ÷ máu tối đa), tối đa {p1}. |
| Giáp Thiên Thần (`giap_thien_than`) | Găng Đấu Tập + Giáp Lưới + 1 Vàng | +45 Giáp, +50% Chí mạng | Một lần mỗi trận: khi người đeo sắp bị hạ: người đeo không bị hạ mà đứng dậy tại chỗ với {p1} máu tối đa (tối thiểu 1 máu). |
| Khăn Giải Thuật (`khan_giai_thuat`) | Găng Đấu Tập + Áo Choàng Bạc + 1 Vàng | +45 Kháng phép, +50% Chí mạng | Khi người đeo sắp nhận một trạng thái khống chế và hiệu ứng này đã hết hồi chiêu: vô hiệu trạng thái đó, rồi bắt đầu hồi chiêu {p1} lượt của người đeo. Mọi khống chế khác cùng nguồn lên người đeo trong lượt đó cũng bị vô hiệu. |
| Trái Tim Khổng Thần (`tim_khong_than`) | Găng Đấu Tập + Đai Khổng Lồ + 1 Vàng | +200 Máu, +50% Chí mạng | Khi người đeo đánh chí mạng: nếu lượt này hiệu ứng chưa kích hoạt, người đeo nhận +{p1} máu tối đa vĩnh viễn (máu hiện tại cũng +{p1}). |
| Vọng Âm Luden (`ban_dong_hanh_luden`) | Găng Đấu Tập + Nước Mắt Nữ Thần + 1 Vàng | +45 AP, +50% Chí mạng | Khi người đeo đánh chí mạng: đội hồi {p1} mana, rồi với xác suất {p2}, thêm lên tay 1 lá Q hoặc E miễn phí của người đeo. |

### Súng Hải Tặc (`ke_thu_thap`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,5 | sát thương cộng thêm tối đa (mục tiêu mất hết máu) |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Giáp Thiên Thần (`giap_thien_than`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,4 | phần máu tối đa khi đứng dậy |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Khăn Giải Thuật (`khan_giai_thuat`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 3 | hồi chiêu, tính bằng lượt của người đeo |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Trái Tim Khổng Thần (`tim_khong_than`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 20 | máu tối đa mỗi lần |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Vọng Âm Luden (`ban_dong_hanh_luden`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 10 | mana đội |
| p2 | 0,15 | tỉ lệ nhận lá Q/E miễn phí |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

## Hàng Giáp Lưới

| Món | Công thức | Chỉ số | Hiệu ứng |
|---|---|---|---|
| Giáp Gai (`ao_choang_gai`) | Giáp Lưới + Giáp Lưới + 1 Vàng | +90 Giáp | Khi một tướng địch gây sát thương bằng đòn đánh cho người đeo: gây {p1} + {p2} × Giáp của người đeo sát thương phép cho tướng đó. |
| Thú Tượng Thạch Giáp (`giap_gargoyle`) | Giáp Lưới + Áo Choàng Bạc + 1 Vàng | +50 Giáp, +50 Kháng phép | Liên tục: người đeo được +{p1} Giáp và +{p1} Kháng phép cho mỗi tướng địch khác nhau đã gây sát thương (lớn hơn 0) cho nó trong lượt này; bỏ hết khi bắt đầu và khi kết thúc mỗi lượt. |
| Áo Choàng Lửa (`ao_choang_lua`) | Giáp Lưới + Đai Khổng Lồ + 1 Vàng | +200 Máu, +40 Giáp | Trong Standby Phase của bạn: nếu người đeo còn sống, gây {p1} × máu tối đa của người đeo sát thương phép cho tướng đối diện người đeo (nếu có). |
| Lời Thề Hiệp Sĩ (`loi_the_ho_ve`) | Giáp Lưới + Nước Mắt Nữ Thần + 1 Vàng | +60 Giáp | Trong Standby Phase của bạn: đội hồi {p1} mana, rồi với xác suất {p2}, thêm lên tay 1 lá Q hoặc E miễn phí của người đeo. |

### Giáp Gai (`ao_choang_gai`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 15 | sát thương gốc |
| p2 | 0,25 | hệ số Giáp của người đeo |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Thú Tượng Thạch Giáp (`giap_gargoyle`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 5 | Giáp và Kháng phép mỗi tướng địch |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Áo Choàng Lửa (`ao_choang_lua`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,03 | phần máu tối đa người đeo |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Lời Thề Hiệp Sĩ (`loi_the_ho_ve`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 10 | mana đội |
| p2 | 0,2 | tỉ lệ nhận lá Q/E miễn phí |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

## Hàng Áo Choàng Bạc

| Món | Công thức | Chỉ số | Hiệu ứng |
|---|---|---|---|
| Vuốt Rồng (`vuot_rong`) | Áo Choàng Bạc + Áo Choàng Bạc + 1 Vàng | +100 Kháng phép | Trong End Phase của bạn: người đeo hồi {p1} × máu tối đa của nó. |
| Giáp Vai Nguyệt Thần (`khien_hu_vo`) | Áo Choàng Bạc + Đai Khổng Lồ + 1 Vàng | +200 Máu, +50 Kháng phép | Liên tục: khi một đồng minh khác của người đeo gây sát thương cho tướng địch đang đối diện người đeo: tăng {p1} sát thương đó. |
| Mũ Thích Nghi (`mu_thich_nghi`) | Áo Choàng Bạc + Nước Mắt Nữ Thần + 1 Vàng | +60 Kháng phép | Khi một chiêu của địch chọn người đeo làm mục tiêu và giải quyết xong: đội hồi {p1} mana, rồi với xác suất {p2}, thêm lên tay 1 lá chiêu Nhanh miễn phí ngẫu nhiên của người đeo. |

### Vuốt Rồng (`vuot_rong`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,05 | phần máu tối đa được hồi |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Giáp Vai Nguyệt Thần (`khien_hu_vo`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,15 | sát thương nhận thêm |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Mũ Thích Nghi (`mu_thich_nghi`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 10 | mana đội |
| p2 | 0,25 | tỉ lệ nhận lá Quick miễn phí |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

## Hàng Đai Khổng Lồ và Nước Mắt

| Món | Công thức | Chỉ số | Hiệu ứng |
|---|---|---|---|
| Giáp Máu Warmog (`giap_warmog`) | Đai Khổng Lồ + Đai Khổng Lồ + 1 Vàng | +500 Máu | Trong Standby Phase của bạn: nếu người đeo không mất máu trong lượt địch vừa qua (mất Khiên không tính), người đeo hồi {p1} × máu tối đa của nó. |
| Dây Chuyền Chuộc Tội (`day_chuyen_chuoc_toi`) | Đai Khổng Lồ + Nước Mắt Nữ Thần + 1 Vàng | +200 Máu | Khi chiêu của người đeo hồi máu hoặc tạo Khiên cho một tướng phe mình (kể cả người đeo) và giải quyết xong: đội hồi {p1} mana (một lần mỗi chiêu), rồi với xác suất {p2}, thêm lên tay 1 lá Q hoặc E miễn phí của người đeo. |
| Bùa Xanh (`bua_lam`) | Nước Mắt Nữ Thần + Nước Mắt Nữ Thần + 1 Vàng | — | Trong Standby Phase của bạn: đội hồi {p1} mana, rồi với xác suất {p2}, thêm lên tay 1 lá Q hoặc E miễn phí của người đeo; sau đó với xác suất {p3}, thêm lên tay 1 lá R miễn phí của người đeo. |

### Giáp Máu Warmog (`giap_warmog`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,1 | phần máu tối đa được hồi |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Dây Chuyền Chuộc Tội (`day_chuyen_chuoc_toi`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 8 | mana đội |
| p2 | 0,15 | tỉ lệ nhận lá Q/E miễn phí |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

### Bùa Xanh (`bua_lam`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 15 | mana đội mỗi lượt |
| p2 | 0,25 | tỉ lệ nhận lá Q/E miễn phí |
| p3 | 0,1 | tỉ lệ nhận lá R miễn phí |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

## Chưa làm được như bản cũ

- Mảnh đã đeo chưa nâng cấp tại chỗ được (bản cũ: thêm 1 mảnh + 1 Vàng lên mảnh đang đeo); hiện chỉ ghép trên tay.
- Khiên của Đao Tím và Vương Miện không hết hạn "tới hết lượt kế tiếp": Khiên của engine chưa có hạn.
- Găng Bảo Thạch tung chí mạng cho từng đòn trúng của chiêu, không phải 1 lần mỗi lá.
- Bộ đếm của đồ (Cuồng Nộ, Nhịp Tim...) là stack ẩn: client chưa vẽ vì `MarkDef` chỉ trỏ tới ô chiêu của tướng.
- Valbrand (Kiên Định) vẫn cộng máu cho cả 3 ô đồ trống: nội tại chưa trừ khi tướng đeo đồ.
