# Đồ (Items)

Đồ của chế độ thẻ bài theo luật V2 (bản chốt 01/11/2026 của game cũ): 8 mảnh và 36 món ghép theo bảng 8×8. Code: `packages/shared/src/content/items.ts`; số liệu: `ITEM_BALANCE` trong `packages/shared/src/content/balance.ts`. Ảnh: `art/items/components/<id>.png` (mảnh) và `art/items/combined/<id>.png` (món).

**buff/nerf chỉ sửa số trong `ITEM_BALANCE`.**

## Luật

- **Ghép:** 2 lá mảnh Đồ + 1 lá Vàng trên tay thành 1 lá món đồ lên tay, chưa đeo (`combineItems`). Ghép không tính là một lượt đánh.
- **Đeo:** một lượt đánh riêng trong lượt của mình, khi chuỗi trống: đánh lá Đồ (món, hoặc mảnh đeo lẻ) lên 1 tướng mình đang sống còn ô đồ, tối đa **3 món** (`RULES.itemSlots`, `equipItem`). Không tháo được; đồ ở lại qua chết và hồi sinh.
- **Chỉ số:** cộng thẳng vào chỉ số gốc của tướng. Máu của đồ tính **×0,4** khi đeo (`RULES.itemScale`), máu tối đa và máu hiện tại cùng tăng. Tốc Đánh 0,2 = +20%; Chí mạng là tỉ lệ (0,5 = 50%), đòn đánh chí mạng gây ×2,25 (`RULES.critDamage`). Krillmaw không bao giờ chí mạng.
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
| Đai Khổng Lồ (`giants-belt`) | mảnh | +80 Máu (×0,4 = +32 khi đeo) | Không có nội tại. |
| Nước Mắt Nữ Thần (`tear`) | mảnh | — | Sát thương chiêu của người đeo +{p1}. |

### Nước Mắt Nữ Thần (`tear`)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| p1 | 0,15 | sát thương chiêu cộng thêm |

buff/nerf chỉ sửa số trong `ITEM_BALANCE`.

## Hàng Kiếm Dài

| Món | Công thức | Chỉ số | Hiệu ứng |
|---|---|---|---|
| Kiếm Tử Thần (`kiem_tu_than`) | Kiếm Dài + Kiếm Dài + 1 Vàng | +70 AD | Không có nội tại: toàn bộ sức mạnh nằm ở chỉ số. |
| Kiếm Súng Hextech (`sung_hextech`) | Kiếm Dài + Gậy Quá Khổ + 1 Vàng | +35 AD, +40 AP | Hấp Thụ: hồi máu bằng {p1} sát thương thực tế người đeo gây cho địch. |
| Cuồng Đao Guinsoo (`cuong_dao`) | Kiếm Dài + Cung Gỗ + 1 Vàng | +35 AD, +30% Tốc Đánh | Cuồng Nộ: mỗi đòn đánh trúng tướng địch +{p1} Tốc Đánh vĩnh viễn, tối đa +{p2} (giữ qua lượt và qua chết). |
| Vô Cực Kiếm (`vo_cuc_kiem`) | Kiếm Dài + Găng Đấu Tập + 1 Vàng | +40 AD, +50% Chí mạng | Cạnh Sắc: đòn chí mạng bỏ qua {p1} Giáp của mục tiêu. |
| Áo Choàng Bóng Tối (`ao_choang_bong_toi`) | Kiếm Dài + Giáp Lưới + 1 Vàng | +35 AD, +35 Giáp | Thoát Chết: khi sắp bị hạ, giữ lại {p1} máu (1 lần mỗi trận). |
| Đao Tím (`dao_tim`) | Kiếm Dài + Áo Choàng Bạc + 1 Vàng | +35 AD, +35 Kháng phép | Phòng Tuyến Tím: khi máu vừa tụt từ trên {p1} máu tối đa xuống {p1} hoặc thấp hơn mà còn sống, nhận {p2} Khiên phép (xanh); hồi chiêu {p3} lượt của người đeo. |
| Móng Vuốt Sterak (`sterak`) | Kiếm Dài + Đai Khổng Lồ + 1 Vàng | +30 AD, +150 Máu (×0,4 = +60 khi đeo) | Càng Đau Càng Mạnh: mỗi {p1} máu tối đa đã mất +{p2} AD (tính lại theo máu đang thiếu). |
| Ngọn Giáo Shojin (`giao_shojin`) | Kiếm Dài + Nước Mắt Nữ Thần + 1 Vàng | +40 AD | Nạp Năng Lượng: mỗi đòn đánh trúng tướng địch, đội hồi {p1} mana; {p2} nhận 1 lá Q hoặc E miễn phí của người đeo, {p3} nhận 1 lá R miễn phí. |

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
| Mũ Phù Thủy Rabadon (`mu_rabadon`) | Gậy Quá Khổ + Gậy Quá Khổ + 1 Vàng | +90 AP | Đại Pháp Sư: tổng AP của người đeo tăng {p1}. |
| Nanh Nashor (`nanh_nashor`) | Gậy Quá Khổ + Cung Gỗ + 1 Vàng | +50 AP, +30% Tốc Đánh | Nanh Phép: đòn đánh trúng gây thêm {p1} × AP sát thương phép. |
| Găng Bảo Thạch (`gang_bao_thach`) | Gậy Quá Khổ + Găng Đấu Tập + 1 Vàng | +55 AP, +50% Chí mạng | Phép Thuật Bạo Kích: đòn trúng của lá chiêu người đeo chí mạng được theo tỉ lệ chí mạng (× 2,25, `RULES.critDamage`). |
| Vương Miện Hoàng Gia (`vuong_mien`) | Gậy Quá Khổ + Giáp Lưới + 1 Vàng | +50 AP, +40 Giáp | Bảo Hộ: lá chiêu đầu tiên người đeo dùng mỗi lượt cho nó {p1} Khiên vật lý (vàng). |
| Quỷ Thư Morello (`quy_thu`) | Gậy Quá Khổ + Áo Choàng Bạc + 1 Vàng | +50 AP, +35 Kháng phép | Vết Thương Sâu: chiêu gây sát thương khiến mục tiêu bị Vết Thương Sâu (hồi máu và Khiên nhận vào -50%) trong {p1} lượt. |
| Mặt Nạ Đọa Đày Liandry (`mat_na_liandry`) | Gậy Quá Khổ + Đai Khổng Lồ + 1 Vàng | +40 AP, +150 Máu (×0,4 = +60 khi đeo) | Tro Tàn: chiêu gây sát thương đặt Tro Tàn lên mục tiêu trong {p2} lượt; đầu mỗi lượt của mục tiêu nó nhận sát thương phép bằng {p1} máu tối đa của nó. Tro Tàn vẫn cháy khi người đeo đã chết. |
| Quyền Trượng Thiên Thần (`truong_truong_sinh`) | Gậy Quá Khổ + Nước Mắt Nữ Thần + 1 Vàng | +60 AP | Lá Miễn Phí: mỗi lần người đeo dùng chiêu, {p1} nhận 1 lá Q hoặc E miễn phí của nó, {p2} nhận 1 lá R miễn phí. |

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
| Đại Bác Liên Thanh (`dai_bac`) | Cung Gỗ + Cung Gỗ + 1 Vàng | +60% Tốc Đánh | Tầm Xa: đòn đánh chọn được mọi tướng địch hoặc vật triệu hồi chọn được, như Xạ thủ (vẫn theo Khiêu Khích). |
| Diệt Khổng Lồ (`diet_khong_lo`) | Cung Gỗ + Găng Đấu Tập + 1 Vàng | +30% Tốc Đánh, +50% Chí mạng | Chênh Lệch: đòn đánh và chiêu gây thêm {p1} sát thương lên tướng địch có máu tối đa cao hơn người đeo. |
| Tim Băng (`tim_bang`) | Cung Gỗ + Giáp Lưới + 1 Vàng | +45 Giáp, +25% Tốc Đánh | Hàn Khí: tướng địch ở đường của người đeo và 2 đường kề gây ít hơn {p1} sát thương đòn đánh lên tướng phe bạn (nhiều Tim Băng không nhân lên). |
| Móc Diệt Thủy Quái (`sat_thu_kraken`) | Cung Gỗ + Áo Choàng Bạc + 1 Vàng | +35 Kháng phép, +30% Tốc Đánh | Dồn Đòn: đòn đánh thứ {p1} liên tiếp trúng cùng 1 tướng địch trong lượt gây thêm {p2} + {p3} × AD sát thương chuẩn (đổi mục tiêu mất nhịp). |
| Rìu Đại Mãng Xà (`y_chi_titan`) | Cung Gỗ + Đai Khổng Lồ + 1 Vàng | +200 Máu (×0,4 = +80 khi đeo), +30% Tốc Đánh | Sức Nặng: đòn đánh trúng gây thêm {p1} máu tối đa của người đeo làm sát thương vật lý. |
| Kiếm Manamune (`than_kiem_manamune`) | Cung Gỗ + Nước Mắt Nữ Thần + 1 Vàng | +35 AD, +25% Tốc Đánh | Nạp Lại: khi người đeo dùng chiêu, đòn đánh trúng kế tiếp của nó hồi {p1} mana cho đội; {p2} nhận 1 lá Q hoặc E miễn phí. |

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
| Súng Hải Tặc (`ke_thu_thap`) | Găng Đấu Tập + Găng Đấu Tập + 1 Vàng | +40 AD, +50% Chí mạng | Đà Săn Mồi: đòn đánh và chiêu lên tướng địch gây thêm tới {p1} sát thương theo phần máu đã mất của mục tiêu. |
| Giáp Thiên Thần (`giap_thien_than`) | Găng Đấu Tập + Giáp Lưới + 1 Vàng | +45 Giáp, +50% Chí mạng | Phục Sinh: lần đầu bị hạ trong trận, lập tức đứng dậy tại chỗ với {p1} máu tối đa, không mất mạng. |
| Khăn Giải Thuật (`khan_giai_thuat`) | Găng Đấu Tập + Áo Choàng Bạc + 1 Vàng | +45 Kháng phép, +50% Chí mạng | Thanh Tẩy: huỷ lần khống chế đầu tiên sắp áp lên người đeo, gồm cả khống chế khác của cùng nguồn trong lượt đó; hồi chiêu {p1} lượt của người đeo. |
| Trái Tim Khổng Thần (`tim_khong_than`) | Găng Đấu Tập + Đai Khổng Lồ + 1 Vàng | +200 Máu (×0,4 = +80 khi đeo), +50% Chí mạng | Nhịp Tim: lần đầu mỗi lượt người đeo đánh chí mạng, +{p1} máu tối đa vĩnh viễn. |
| Vọng Âm Luden (`ban_dong_hanh_luden`) | Găng Đấu Tập + Nước Mắt Nữ Thần + 1 Vàng | +45 AP, +50% Chí mạng | Dội Âm: mỗi đòn chí mạng của người đeo, đội hồi {p1} mana; {p2} nhận 1 lá Q hoặc E miễn phí. |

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
| Giáp Gai (`ao_choang_gai`) | Giáp Lưới + Giáp Lưới + 1 Vàng | +90 Giáp | Gai Nhọn: khi bị đòn đánh trúng, kẻ đánh nhận {p1} + {p2} × Giáp sát thương phép. |
| Thú Tượng Thạch Giáp (`giap_gargoyle`) | Giáp Lưới + Áo Choàng Bạc + 1 Vàng | +50 Giáp, +50 Kháng phép | Vây Hãm: mỗi tướng địch khác nhau gây sát thương lên người đeo trong lượt, +{p1} Giáp và +{p1} Kháng phép tới hết lượt đó. |
| Áo Choàng Lửa (`ao_choang_lua`) | Giáp Lưới + Đai Khổng Lồ + 1 Vàng | +200 Máu (×0,4 = +80 khi đeo), +40 Giáp | Hỏa Quyển: đầu lượt của bạn, tướng địch ở đường của người đeo và 2 đường kề nhận sát thương phép bằng {p1} máu tối đa của người đeo. |
| Lời Thề Hiệp Sĩ (`loi_the_ho_ve`) | Giáp Lưới + Nước Mắt Nữ Thần + 1 Vàng | +60 Giáp | Tiếp Sức: đầu lượt của bạn, đội hồi {p1} mana; {p2} nhận 1 lá Q hoặc E miễn phí của người đeo. |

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
| Vuốt Rồng (`vuot_rong`) | Áo Choàng Bạc + Áo Choàng Bạc + 1 Vàng | +100 Kháng phép | Tái Sinh: cuối lượt của bạn, người đeo hồi {p1} máu tối đa. |
| Giáp Vai Nguyệt Thần (`khien_hu_vo`) | Áo Choàng Bạc + Đai Khổng Lồ + 1 Vàng | +200 Máu (×0,4 = +80 khi đeo), +50 Kháng phép | Lỗ Hổng: tướng địch đối diện nhận thêm {p1} sát thương từ các đồng minh khác của người đeo. |
| Mũ Thích Nghi (`mu_thich_nghi`) | Áo Choàng Bạc + Nước Mắt Nữ Thần + 1 Vàng | +60 Kháng phép | Thích Nghi: khi bị chiêu của địch nhắm trúng, đội hồi {p1} mana; {p2} nhận 1 lá Quick miễn phí của người đeo. |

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
| Giáp Máu Warmog (`giap_warmog`) | Đai Khổng Lồ + Đai Khổng Lồ + 1 Vàng | +500 Máu (×0,4 = +200 khi đeo) | Dưỡng Sức: đầu lượt của bạn, nếu người đeo không mất máu trong lượt địch vừa qua (mất Khiên không tính), hồi {p1} máu tối đa. |
| Dây Chuyền Chuộc Tội (`day_chuyen_chuoc_toi`) | Đai Khổng Lồ + Nước Mắt Nữ Thần + 1 Vàng | +200 Máu (×0,4 = +80 khi đeo) | Ban Phước: khi chiêu của người đeo hồi máu hoặc tạo Khiên cho đồng minh, đội hồi {p1} mana (1 lần mỗi chiêu); {p2} nhận 1 lá Q hoặc E miễn phí. |
| Bùa Xanh (`bua_lam`) | Nước Mắt Nữ Thần + Nước Mắt Nữ Thần + 1 Vàng | — | Suối Lam: đầu lượt của bạn, đội hồi {p1} mana; {p2} nhận 1 lá Q hoặc E miễn phí của người đeo, {p3} nhận 1 lá R miễn phí. |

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
