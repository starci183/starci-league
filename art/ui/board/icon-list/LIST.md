# Danh sách hiệu ứng kéo dài trên bàn đấu

Nguồn: `packages/shared/src/content/` (heroes/*.ts, spells.ts, items.ts, marks.ts), `docs/heroes/*.md`, `docs/SPELLS.md`. Chốt mô hình ba tầng: chủ 2026-12-06. Tạo bởi script, mở `icons.html` / `icons.png` để xem hình.

Hiệu ứng kéo dài = thứ còn trên bàn sau khi lá bài giải xong: trạng thái, dấu/chồng người chơi thấy, Khiên còn lại, hào quang, vật triệu hồi. Sát thương và hồi máu tức thì không tính. Bẫy Phản Gai, Hồi Sinh, Hiến Tế, Suối Mana, Tiên Tri và các phép tức thì khác không để lại gì.

## Tổng

| Tầng | Số hiệu ứng |
|---|---|
| TƯỚNG | 64 |
| Ô | 3 |
| ZONE | 10 |
| Chưa xếp được | 1 |

**Về tầng Ô:** engine chỉ có MỘT trạng thái gắn với ô đường: Dấu Tên của Sylvaren (`state.slotMarks`, nổ ở Standby kế, ở lại khi tướng rời ô). Không còn gì khác (không bẫy, không vùng đất, không hiệu ứng ô). Phép bẫy (Phản Gai, Lưới Bắt) là chiêu Nhanh tức thì, không gài lại trên ô.

**Về tầng ZONE:** engine chưa có "vùng" thật. Thánh Địa, Trăng Máu, Núi Lở, Bão Lốc, Núi Hút, Lõi Núi hiện được lưu như trạng thái trên TỪNG tướng bị trúng; giao diện nên gộp chúng thành một ô ZONE theo cách phân loại dưới đây (cùng nguồn, cùng thời hạn).

**Dấu chết (không tạo ra):** `seluna.light` và `zephyra.tailwind` còn đăng ký trong `marks.ts` nhưng bộ chiêu mới không bao giờ tạo, không cần icon.

**Dấu ẩn (không hiển thị cho người chơi, bỏ ra ngoài):** Lưỡi Ngọc (Ravessa), Phế Liệu (Cinderclaw, đếm từ Mộ), dấu Đà "mồi", Cuồng Đao / Gargoyle / Trái Tim Khổng Thần (stack cộng chỉ số), cờ dùng một lần của Áo Choàng Bóng Tối và Giáp Thiên Thần.

**Màu viền:** vàng = có lợi, đỏ = có hại. Cột "Loại": trạng thái (có số lượt), dấu (đếm), khiên (thanh Khiên trên thanh Máu, không có số lượt).

## TƯỚNG · 64 hiệu ứng

Hiệu ứng trên MỘT tướng (icon là chiêu/phép/đồ đã gây ra, kèm huy hiệu số lượt)

| Nguồn | Tên | Rơi lên | Thời hạn | Lợi/Hại | Loại | Icon | Ghi chú |
|---|---|---|---|---|---|---|---|
| Aurelle · Q | Xích Chân | địch | 1 lượt | hại | trạng thái | `art/aurelle/final/q-light-bind-256.png` | Không đánh thường được; đòn đánh thường đang chờ trên Chuỗi hụt. |
| Borvik · Q | Khiên Băng | đồng minh (khác Borvik) | tới đầu lượt kế của Borvik (2) | lợi | trạng thái | `art/borvik/final/q-tuong-bang-256.png` | Kèm thanh Khiên; mỗi hit nó đỡ cho Borvik thêm Song Giáp. Tung lại thì thay cái cũ. |
| Borvik · E | Khiên Bulwark | bản thân | tới khi vỡ | lợi | khiên | `art/borvik/final/e-bulwark-256.png` | Khiên đến trước đòn bị chuyển sang Borvik. |
| Borvik · R | Pháo Đài Băng | bản thân | 2 lượt | lợi | trạng thái | `art/borvik/final/r-phao-dai-bang-256.png` | Mọi hit địch vào đồng minh khác chuyển sang Borvik; không xuống dưới 1 Máu. |
| Brannoch · E | Xích Chân | địch | 1 lượt | hại | trạng thái | `art/brannoch/final/e-timber-hook-256.png` | Cùng cú móc: Xích Chân và Khóa Đường dùng chung một icon (hai ô). |
| Brannoch · E | Khóa Đường | địch | 1 lượt | hại | trạng thái | `art/brannoch/final/e-timber-hook-256.png` | Không đổi đường, đổi chỗ, nhảy đường. |
| Cinderclaw · E | Magma Shell | bản thân | hết lượt kế (1) | lợi | trạng thái | `art/crab/final/e-magma-shell-256.png` | Địch phá Khiên của nó bị đốt một phần Khiên vừa vỡ. |
| Cinderclaw · E | Khiên Magma | bản thân | tới khi vỡ | lợi | khiên | `art/crab/final/e-magma-shell-256.png` | Khiên cộng cùng lúc với Magma Shell. |
| Clasp · E | Choáng | địch (người dùng chiêu) | 1 lượt (e1 + e2 × Máu tối đa) | hại | trạng thái | `art/clasp/final/e-seize-256.png` | Không chơi bài, không đánh. |
| Clasp · R | Câm Lặng | mọi địch (mỗi tướng một icon) | 1 lượt (r3 + r4 × Kháng) | hại | trạng thái | `art/clasp/final/r-pulse-shutdown-256.png` | Mỗi tướng địch một icon riêng, nên ở tầng TƯỚNG. |
| Kaszhra · P | Cô Lập | địch đối diện | 1 lượt | hại | trạng thái | `art/kaszhra/final/p-isolated-prey-256.png` | Không nhận Hồi/Khiên từ đồng đội. Xác suất mỗi Standby. |
| Kaszhra · E | Cô Lập | 1 địch | 1 lượt | hại | trạng thái | `art/kaszhra/final/e-pounce-256.png` | Cùng hiệu ứng, icon theo chiêu gây ra. |
| Kaszhra · R | Cô Lập | địch đối diện (hoặc ngẫu nhiên) | 1 lượt | hại | trạng thái | `art/kaszhra/final/r-leaf-veil-256.png` | Cùng hiệu ứng, icon theo chiêu gây ra. |
| Kaszhra · R | Tàng Hình | bản thân | 1 lượt | lợi | trạng thái | `art/kaszhra/final/r-leaf-veil-256.png` | Địch không chọn được bằng chiêu đơn mục tiêu; chiêu diện rộng vẫn trúng. |
| Krillmaw · Q | Rã Giáp | địch | 2 lượt | hại | trạng thái | `art/krillmaw/final/q-corroding-bubble-256.png` | Giáp tính thấp hơn 30% với sát thương vật lý. |
| Krillmaw · E | Torrent Barrage | bản thân | 2 lượt của phe mình | lợi | trạng thái | `art/krillmaw/final/e-torrent-barrage-256.png` | Mỗi phát đánh thường lan tới mọi địch khác. |
| Malus · P | Phấn Hoa | địch (kẻ gây khống chế) | 2 lượt | hại | trạng thái | `art/malus/final/p-harvest-256.png` | Q của Malus gỡ Phấn Hoa và biến thành Câm Lặng. |
| Malus · Q | Câm Lặng | địch có Phấn Hoa | 1 lượt | hại | trạng thái | `art/malus/final/q-rootgrasp-256.png` | Chỉ khi mục tiêu đang mang Phấn Hoa. |
| Malus · E | Khiên Hoa | đồng minh đang bị nhắm | tới khi vỡ | lợi | khiên | `art/malus/final/e-blossom-ward-256.png` | Lớp Khiên trên cùng; vỡ vì đòn của ai thì nổ lại kẻ đó. |
| Mordrek · E | Rã Giáp | kẻ đối diện | 2 lượt | hại | trạng thái | `art/mordrek/final/e-bury-256.png` |  |
| Mordrek · E | Khiên Bury | bản thân | tới khi vỡ | lợi | khiên | `art/mordrek/final/e-bury-256.png` | Khiên = 40 + 3 × số Hồn. |
| Orrund · Q | Núi Hút · Giáp | bản thân | tới hết lượt địch kế (1) | lợi | trạng thái | `art/orrund/final/q-boi-nui-256.png` | Phần Giáp riêng của Orrund (không nhân, không phải hào quang). Phần kéo 3 địch xem tầng ZONE. |
| Orrund · E | Vách Đá | đồng minh bị nhắm | tới khi Chuỗi giải xong (1) | lợi | trạng thái | `art/orrund/final/e-vach-da-256.png` | Giảm 1 hit vật lý của đúng mắt xích đang đáp. |
| Orrund · R | Núi Lở | bản thân | 2 lượt | lợi | trạng thái | `art/orrund/final/r-nui-lo-256.png` | Không nhận Choáng. Phần nhân hào quang cả đội xem tầng ZONE. |
| Ravessa · E | Bóng | bản thân | tới hết lượt này (1) | lợi | trạng thái | `art/ravessa/final/e-shadow-step-256.png` | Ăn mắt xích đầu tiên nhắm vào Ravessa. |
| Rinka · P | Hồ Ly Lướt | bản thân | không hết hạn, mất khi dùng Q/E/R kế | lợi | trạng thái | `art/rinka/final/p-essence-256.png` | Chiêu kế tiếp gây thêm sát thương. |
| Rinka · R | Say Mê | 1 địch | không hết hạn (tới khi chết/gỡ) | hại | trạng thái | `art/rinka/final/r-enthrall-256.png` | Địch gây ít sát thương cho Rinka, Rinka hút máu từ nó. Mỗi người gắn một cái (Mirri cũng gắn được). |
| Sangrath · R | Dạng Quỷ | bản thân | 2 lượt | lợi | trạng thái | `art/sangrath/final/r-demon-rebirth-256.png` | Kèm dấu Công Quỷ (số = Công cộng thêm). Cứu 1 lần chết. |
| Sangrath · E | Khiên Blood Guard | bản thân | tới khi vỡ | lợi | khiên | `art/sangrath/final/e-blood-guard-256.png` |  |
| Solenne · P | Choáng | địch bị trúng | 1 lượt | hại | trạng thái | `art/solenne/final/p-dawnplate-256.png` | Từ nội tại (kể cả nhát đâm của E và hit của đồng đội); icon là P. |
| Solenne · Q | Choáng | địch đối diện | 1 lượt | hại | trạng thái | `art/solenne/final/q-sunrise-bash-256.png` | Chắc chắn, không sát thương. |
| Valbrand · Q | Câm Lặng | địch đối diện | 1 lượt | hại | trạng thái | `art/valbrand/final/q-silencing-strike-256.png` |  |
| Zephyra · P | Khiên Gió | đồng minh thấp Máu nhất | tới khi vỡ | lợi | khiên | `art/zephyra/final/p-tailwind-256.png` | Mỗi Standby; Khiên vỡ truyền sang đường kề. |
| Zephyra · Q | Khiên Gale Burst | 1 đồng minh | tới khi vỡ | lợi | khiên | `art/zephyra/final/q-gale-burst-256.png` |  |
| Zephyra · E | Khiên Eye of the Storm | đồng minh bị nhắm | tới khi vỡ | lợi | khiên | `art/zephyra/final/e-eye-of-the-storm-256.png` |  |
| Aurelle · P | Phép Đã Học | bản thân | mãi, không giới hạn | lợi | dấu | `art/aurelle/final/p-lumen-study-256.png` | Số = Phép đã học (chỉ hiện số). |
| Borvik · P | Giáp Đôi | bản thân | mãi, mất một phần khi chết | lợi | dấu | `art/borvik/final/p-song-giap-256.png` | Cộng Giáp và Kháng cho Borvik. |
| Brannoch · P | Đà | bản thân | mãi; mất 50% khi đổi mồi/chết | lợi | dấu | `art/brannoch/final/p-deep-notch-256.png` |  |
| Clasp · P | Linh Kiện | bản thân | mãi, mất một phần khi chết | lợi | dấu | `art/clasp/final/p-ancient-core-256.png` | Mỗi lá cướp thêm một; cộng Giáp và Kháng. |
| Krillmaw · P | Đói | bản thân | mãi, giữ khi chết | lợi | dấu | `art/krillmaw/final/p-endless-appetite-256.png` |  |
| Lirien · P | Lăng Kính | địch bị trúng | mãi tới khi nổ/chết | hại | dấu | `art/lirien/final/p-prism-shatter-256.png` | Đặt lên tướng địch; chiêu của Lirien nổ thêm theo số dấu. |
| Malus · P | Táo | bản thân | hết vòng (làm mới mỗi Standby) | lợi | dấu | `art/malus/final/p-harvest-256.png` | Dùng cho Táo Giải và E. |
| Mordrek · P | Linh Hồn | bản thân | mãi, mất một phần khi chết | lợi | dấu | `art/mordrek/final/p-grave-toll-256.png` | Mỗi Hồn: +Công, +Máu tối đa. |
| Pyrra · P | Điên | bản thân | mãi, mất một phần khi chết | lợi | dấu | `art/pyrra/final/p-frenzy-256.png` | Mỗi dấu tăng sát thương gây ra. |
| Pyrra · Q | Súng (Ráp / Pháo Trống) | bản thân | mãi, đổi mỗi Standby | lợi | dấu | `art/pyrra/final/gun-rattler-256.png` | Icon đổi theo súng đang cầm: gun-rattler hoặc gun-cannon. |
| Velothur · P | Tháo Gỡ | địch bị trúng | mãi tới khi nổ | hại | dấu | `art/velothur/final/p-unravel-256.png` | Đủ dấu thì nổ sát thương chuẩn rồi lây sang địch khác. |
| Phép · Thiêu Đốt | Thiêu Đốt + Vết Thương Sâu | 1 địch | 2 lượt | hại | trạng thái | `art/spells/ignite-256.png` | Đốt 40 mỗi Standby của nó; hai hiệu ứng cùng icon phép, gộp một ô. |
| Phép · Kiệt Sức | Kiệt Sức | 1 địch | hết lượt kế của nó | hại | trạng thái | `art/spells/exhaust-256.png` | Gây ít hơn 40% sát thương. |
| Phép · Ẩn Thân | Ẩn Thân | 1 đồng minh | 2 lượt (lộ khi đánh/dùng chiêu) | lợi | trạng thái | `art/spells/shroud-256.png` | Không bị chọn đơn mục tiêu. |
| Phép · Câm Lặng | Câm Lặng | 1 địch | hết lượt kế của nó | hại | trạng thái | `art/spells/silence-256.png` |  |
| Phép · Xích Chân | Xích Chân | 1 địch | hết lượt kế của nó | hại | trạng thái | `art/spells/root-256.png` |  |
| Phép · Lưới Bắt | Xích Chân | kẻ đánh thường | hết lượt kế của nó | hại | trạng thái | `art/spells/net-trap-256.png` | Bẫy Nhanh trả lời đòn đánh thường; chỉ để lại Xích Chân. |
| Phép · Khiêu Khích | Khiêu Khích | 1 đồng minh | hết lượt kế của nó | lợi | trạng thái | `art/spells/taunt-256.png` | Đòn đánh đơn mục tiêu của địch phải nhắm vào tướng này. |
| Phép · Mù Lòa | Mù | 1 địch | hết lượt kế của nó | hại | trạng thái | `art/spells/blind-256.png` | Đòn đánh thường kế tiếp trượt. |
| Phép · Băng Giá | Buốt | 1 địch | 2 lượt | hại | trạng thái | `art/spells/frost-256.png` | Gây ít sát thương (đánh thường 15%, chiêu 8%). |
| Phép · Hóa Đá | Hóa Đá | 1 đồng minh | tới đầu lượt sau của nó | lợi | trạng thái | `art/spells/stone-form-256.png` | Miễn mọi sát thương và hiệu ứng, nhưng không làm gì được. |
| Phép · Bất Khuất | Bất Khuất | 1 đồng minh | tới hết lượt này | lợi | trạng thái | `art/spells/undying-256.png` | Không tụt dưới 1 Máu. |
| Phép · Cuồng Nộ | Cuồng Nộ | 1 đồng minh | tới hết lượt này | lợi | trạng thái | `art/spells/frenzy-256.png` | Gây +30%, nhận +20%. |
| Phép · Liên Kích | Liên Kích | 1 đồng minh | tới hết lượt này | lợi | trạng thái | `art/spells/haste-256.png` | Đánh thêm 1 đòn. |
| Phép · Lá Chắn | Khiên Lá Chắn | 1 đồng minh | tới khi vỡ | lợi | khiên | `art/spells/barrier-256.png` | 80 + 10% Máu tối đa. |
| Đồ · Quỷ Thư Morello | Vết Thương Sâu | địch bị chiêu trúng | 1 lượt | hại | trạng thái | `art/items/combined/quy_thu-256.png` | Hồi máu và Khiên của nó giảm 50%. |
| Đồ · Mặt Nạ Liandry | Tro Tàn | địch bị chiêu trúng | 2 lượt (mỗi người đeo một cái) | hại | trạng thái | `art/items/combined/mat_na_liandry-256.png` | Đốt 3% Máu tối đa mỗi Standby của nó, kể cả khi người đeo đã chết. |
| Đồ · Đao Tím | Khiên Đao Tím | người đeo | tới khi vỡ (hồi chiêu 5 lượt) | lợi | khiên | `art/items/combined/dao_tim-256.png` | Khiên phép 120 khi Máu qua 50% xuống. |
| Đồ · Vương Miện | Khiên Vương Miện | người đeo | tới khi vỡ (1 lần mỗi lượt) | lợi | khiên | `art/items/combined/vuong_mien-256.png` | Khiên vật lý 60 sau mỗi chiêu. |

## Ô · 3 hiệu ứng

Hiệu ứng trên MỘT ô đường, một phía (ở lại khi tướng rời)

| Nguồn | Tên | Rơi lên | Thời hạn | Lợi/Hại | Loại | Icon | Ghi chú |
|---|---|---|---|---|---|---|---|
| Sylvaren · P | Dấu Tên (đòn đánh, E) | ô địch | tới Standby kế của phe Sylvaren (1) | hại | dấu | `art/sylvaren/final/p-seedling-arrows-256.png` | Mỗi phát đánh thường vào địch và nhát trả của Leafstep đặt một Dấu lên Ô; nổ ở Standby kế. Tướng đứng đó dời đi thì kẻ mới vào ăn; Sylvaren chết vẫn nổ. |
| Sylvaren · Q | Dấu Tên · Thornshot | ô địch | tới Standby kế của phe Sylvaren (1) | hại | dấu | `art/sylvaren/final/q-thornshot-256.png` | Chồng riêng của Q trên Ô, nổ làn thứ hai. |
| Sylvaren · R | Dấu Tên · Verdant Volley | 3 ô địch (đối diện + 2 kề), mỗi ô một dấu | tới Standby kế của phe Sylvaren (1) | hại | dấu | `art/sylvaren/final/r-verdant-volley-256.png` | Mỗi ô một icon riêng; nổ làn thứ ba. |

## ZONE · 10 hiệu ứng

Hiệu ứng trên NHIỀU ô / cả một phía / cả sân

| Nguồn | Tên | Rơi lên | Thời hạn | Lợi/Hại | Loại | Icon | Ghi chú |
|---|---|---|---|---|---|---|---|
| Orrund · P | Lõi Núi | cả đội mình (kề Orrund gấp đôi) | tới Standby kế; làm mới khi Orrund còn sống | lợi | trạng thái | `art/orrund/final/p-loi-nui-256.png` | Cộng Giáp cả đội; mất khi Orrund chết. Engine hiện lưu một dấu Giáp trên từng tướng. |
| Orrund · Q | Núi Hút | 3 địch đối diện Orrund và 2 đường kề | tới hết lượt địch kế (1) | hại | trạng thái | `art/orrund/final/q-boi-nui-256.png` | Đánh thường của 3 địch buộc nhắm Orrund (trạng thái 'taunted'). |
| Orrund · R | Núi Lở · hào quang | cả đội mình | 2 lượt | lợi | trạng thái | `art/orrund/final/r-nui-lo-256.png` | Phần Giáp nội tại nhân 3 trên mọi đồng minh. |
| Zephyra · R | Bão Lốc | cả đội mình | 2 lượt của phe mình | lợi | trạng thái | `art/zephyra/final/r-sky-embrace-256.png` | Mỗi tướng một Khiên; Khiên vỡ truyền 100% sang đường kề. |
| Phép · Thánh Địa | Thánh Địa | cả đội mình | 3 lượt | lợi | trạng thái | `art/spells/sanctuary-256.png` | Hồi 5% Máu tối đa mỗi Standby. |
| Phép · Trăng Máu | Trăng Máu | mọi địch | hết lượt kế | hại | trạng thái | `art/spells/blood-moon-256.png` | Vết Thương Sâu: hồi máu và Khiên giảm 50%. |
| Phép · Thánh Quang | Khiên Thánh Quang | cả đội mình | tới khi vỡ | lợi | khiên | `art/spells/holy-light-256.png` | Mỗi tướng Khiên 40. |
| Velvette · P | Lật Kèo | cả phe địch (đòn đánh thường) | khi Velvette còn sống | hại | trạng thái | `art/velvette/final/p-turn-the-tables-256.png` | Hào quang: mỗi đòn đánh thường của địch có xác suất quay sang đồng đội nó. |
| Đồ · Tim Băng | Tim Băng | địch ở đường người đeo và 2 đường kề | khi còn đeo | lợi | trạng thái | `art/items/combined/tim_bang-256.png` | Đánh thường của chúng vào phe người đeo giảm 15% (chỉ tính một Tim Băng). |
| Đồ · Giáp Vai Nguyệt Thần | Giáp Vai Nguyệt Thần | địch đối diện người đeo (1 ô) | khi còn đeo | hại | trạng thái | `art/items/combined/khien_hu_vo-256.png` | Đồng đội của người đeo đánh kẻ đó thêm 15%. Một ô, nhưng đi theo người đeo nên không phải Ô thật sự. |

## KHÁC · 1 hiệu ứng

Chưa xếp được vào ba tầng

| Nguồn | Tên | Rơi lên | Thời hạn | Lợi/Hại | Loại | Icon | Ghi chú |
|---|---|---|---|---|---|---|---|
| Malus · R | Cây Hộ Vệ | ô triệu hồi phụ của phe mình | 3 lượt của Malus hoặc tới khi bị hạ | lợi | trạng thái | `art/malus/final/r-orchard-guardian-256.png` | Vật triệu hồi (token, 150 Máu), không phải trạng thái; đứng ngoài 5 đường nên không vào Ô hay ZONE. |

