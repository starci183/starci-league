# Phép (danh sách xuất từ code game)

Tự sinh bởi `npx tsx scripts/export-skill-data.ts` từ `packages/shared/src/content/spells.ts` (tên, loại, mana, mục tiêu, số) và `art/spells/BRIEF.md` (hiệu ứng). Đừng sửa tay.

Tổng: 30 phép (11 Nhanh, 19 Thường).

| # | id | Tên | Loại | Mana | Mục tiêu | Hiệu ứng | Số (SPELL_BALANCE) | Hình |
|---|---|---|---|---|---|---|---|---|
| 1 | heal | Hồi Máu | Thường | 20 | 1 tướng mình | 1 tướng mình hồi 100 + 10% máu tối đa | base 100, maxHp 0.1 | có |
| 2 | flash | Hoán Vị | Thường | 15 | 2 tướng mình | 2 tướng mình đổi đường | - | có |
| 3 | ignite | Thiêu Đốt | Thường | 25 | 1 tướng địch | 40 sát thương mỗi lượt trong 2 lượt, kèm Vết Thương Sâu | perTurn 40, turns 2 | có |
| 4 | exhaust | Kiệt Sức | Nhanh | 25 | 1 tướng địch | 1 tướng địch gây ít hơn 40% sát thương tới hết lượt kế | dealt 0.6 | có |
| 5 | barrier | Lá Chắn | Nhanh | 20 | 1 tướng mình | Khiên 80 + 10% máu tối đa | base 80, maxHp 0.1 | có |
| 6 | cleanse | Thanh Tẩy | Nhanh | 20 | 1 tướng mình | gỡ mọi khống chế và hiệu ứng xấu khỏi 1 tướng mình | - | có |
| 7 | smite | Trừng Phạt | Thường | 20 | 1 vật triệu hồi địch | 150 sát thương chuẩn lên vật triệu hồi địch | damage 150 | có |
| 8 | teleport | Hồi Sinh | Thường | 40 | 1 tướng mình đã chết | tướng chết quay lại ngay với 50% máu | hp 0.5 | có |
| 9 | stealth | Tàng Hình | Nhanh | (world,side)=>singleTargetSkillOnUs(world,side)?B.stealth.cost:null | không chọn | 1 chiêu đơn mục tiêu nhắm vào tướng mình trượt | - | có |
| 10 | shroud | Ẩn Thân | Thường | 30 | 1 tướng mình | 1 tướng mình không bị chọn làm mục tiêu đơn trong 2 lượt; lộ khi đánh hoặc dùng chiêu | turns 2 | có |
| 11 | true-sight | Mắt Thần | Nhanh | 15 | không chọn | lật mọi thứ úp của địch, gỡ Ẩn Thân | - | có |
| 12 | counterspell | Phá Phép | Nhanh | (world,side)=>enemyTop(world,side)?.spell?B.counterspell.cost:null | không chọn | vô hiệu 1 phép địch trong chuỗi | - | có |
| 13 | silence | Câm Lặng | Nhanh | 30 | 1 tướng địch | 1 tướng địch bị Câm Lặng tới hết lượt kế | - | có |
| 14 | root | Xích Chân | Thường | 20 | 1 tướng địch | 1 tướng địch không đánh thường ở lượt kế | - | có |
| 15 | taunt | Khiêu Khích | Thường | 20 | 1 tướng mình | buộc đòn đánh đơn mục tiêu của địch nhắm vào 1 tướng mình | - | có |
| 16 | blind | Mù Lòa | Thường | 20 | 1 tướng địch | 1 tướng địch bị Mù 1 lượt | - | có |
| 17 | frost | Băng Giá | Thường | 20 | 1 tướng địch | 1 tướng địch bị Buốt 2 lượt | turns 2, basic 0.85, skill 0.92 | có |
| 18 | stone-form | Hóa Đá | Nhanh | 30 | 1 tướng mình | 1 tướng mình miễn mọi sát thương và hiệu ứng tới đầu lượt sau, nhưng không làm gì được | - | có |
| 19 | undying | Bất Khuất | Nhanh | 35 | 1 tướng mình | 1 tướng mình không tụt dưới 1 máu tới hết lượt | - | có |
| 20 | frenzy | Cuồng Nộ | Thường | 20 | 1 tướng mình | +30% sát thương lượt này, nhận thêm 20% | dealt 1.3, taken 1.2 | có |
| 21 | haste | Liên Kích | Thường | 25 | 1 tướng mình | 1 tướng mình đánh thêm 1 đòn lượt này | attackSpeed 1 | có |
| 22 | holy-light | Thánh Quang | Thường | 30 | mọi tướng mình | mọi tướng mình nhận Khiên 40 | shield 40 | có |
| 23 | mana-spring | Suối Mana | Thường | 0 | không chọn | đội hồi 30 mana | mana 30 | có |
| 24 | foresight | Tiên Tri | Thường | 10 | không chọn | xem 3 lá trên cùng, lấy 1, xếp lại 2 | look 3 | có |
| 25 | switcheroo | Đánh Tráo | Thường | 20 | 2 tướng địch | 2 tướng địch đổi đường | - | có |
| 26 | sacrifice | Hiến Tế | Thường | 0 | 1 vật triệu hồi mình | hủy 1 vật triệu hồi mình, rút 2 lá | draw 2 | có |
| 27 | spike-trap | Phản Gai | Nhanh | (world,side)=>attackOnUs(world,side)?B.spikeTrap.cost:null | không chọn | đáp lại 1 đòn đánh thường nhắm vào tướng mình: kẻ đánh nhận 60 sát thương | damage 60 | có |
| 28 | net-trap | Lưới Bắt | Nhanh | (world,side)=>attackOnUs(world,side)?B.netTrap.cost:null | không chọn | đáp lại 1 đòn đánh thường của địch: kẻ đánh bị Xích Chân tới hết lượt kế (đòn đang đánh vẫn trúng) | - | có |
| 29 | sanctuary | Thánh Địa | Thường | 30 | mọi tướng mình | mọi tướng mình hồi 5% máu tối đa ở đầu 3 lượt kế của mình | maxHp 0.05, turns 3 | có |
| 30 | blood-moon | Trăng Máu | Thường | 35 | mọi tướng địch | mọi tướng địch bị Vết Thương Sâu tới hết lượt kế (hồi máu và Khiên giảm 50%) | - | có |
