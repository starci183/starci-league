# Pyrra, the Mad Gunner

Cô gái gấu mèo thợ súng, xạ thủ nhặt mạng mạnh dần theo Điên. Thay Jinx của source cũ (`starci-league-2`, hero `jinx`).

**Lối chơi (thầy chốt 29/11/2026):**
- **Điên** là nội tại chính: đánh trúng địch **ít máu** (dưới {p6} Máu) thì tích Điên, hạ gục được thêm nhiều Điên. **Mỗi Điên làm
  mọi đòn và chiêu của Pyrra đau thêm {p2}**, với khẩu nào cũng vậy. Không trần; bị hạ mất {p8} số Điên.
- **Standby: chọn 1 trong 2 súng.** Đầu lượt, trước lá hay đòn đầu tiên, Pyrra chọn cầm **Súng Ráp** hoặc **Pháo Trống** cho cả lượt.
  - **Súng Ráp** (súng máy): +{p1} Tốc Đánh, bắn nhiều phát vào **một** người: mỗi phát trúng kẻ yếu máu lại thêm Điên.
  - **Pháo Trống** (pháo tên lửa): đòn đánh nổ lan sang {p3} địch khác: cả đội địch yếu máu thì mỗi quả tích Điên trên nhiều người.
- **Q đổi dạng theo súng** (đổi cả tên, cả hình): cầm Súng Ráp là **Liên Thanh** (loạt đạn), cầm Pháo Trống là **Đạn Trống** (quả pháo nổ lan).
  E là phản đòn (Quick khi bị bắn); R đổi kiểu theo khẩu đang cầm.

Vai: **Xạ thủ** (đánh thường 150% Công, đánh được mọi địch). Chỉ số ở mục Tham số (chờ chốt).
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung. Luật chung: Q và E ngang sức (thầy, 02/12/2026; trước đó Q luôn yếu hơn E); không có trần tích lũy.

Mỗi số trong ô Hiệu ứng là một tham số: `q0` / `e0` / `r0` là mana, rồi `q1, q2...` là từng số trong chữ của chiêu theo thứ tự;
nội tại dùng `p1, p2...`. Số đếm (số viên, số địch nổ lan, số Điên) tính theo đơn vị X,Y: phần nguyên chắc chắn, phần lẻ là cơ hội
có thêm một.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Cơn Điên · Đổi Súng | | | | Liên tục: mỗi dấu Điên trên tướng này: mọi sát thương tướng này gây ra (đòn đánh, chiêu, nổ lan) tăng {p2}. Khi tướng này gây sát thương cho một tướng địch có Máu trước đòn dưới {p6} Máu tối đa: đặt {p5} dấu Điên lên tướng này (không giới hạn). Khi tướng này hạ một tướng địch: đặt {p7} dấu Điên lên tướng này (không giới hạn). Khi tướng này bị hạ: mất {p8} số dấu Điên. Trong Standby Phase của bạn (trước lá hay đòn đầu tiên): chọn Súng Ráp hoặc Pháo Trống cho cả lượt; ra sân lần đầu cầm Súng Ráp. Súng Ráp: đòn đánh của tướng này +{p1} Tốc Đánh. Pháo Trống: khi đòn đánh của tướng này gây sát thương: chọn {p3} tướng địch khác mục tiêu, gây cho mỗi tướng {p4} sát thương của đòn đó |
| Q | **Liên Thanh** / **Đạn Trống** (đổi theo súng) | thường | {q0} | 1 địch | Chọn 1 tướng địch; tính {q1 + q2 × Công} sát thương vật lý. Súng Ráp (Liên Thanh): chia số đó thành {q3} phát, gây lần lượt cho nó (dừng khi nó bị hạ). Pháo Trống (Đạn Trống): gây cả số đó cho nó, rồi chọn {q4} tướng địch khác, gây cho mỗi tướng {q5} số đó. Nếu người tung không phải Pyrra: gây số đó 1 lần cho nó |
| E | Nòng Đôi | **Quick khi Pyrra bị bắn** (đòn đánh hay chiêu nhắm Pyrra) | {e0} | kẻ đang bắn | Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chọn tướng này làm mục tiêu: giảm sát thương của nó còn {e1}, rồi tướng này phản {e2} sát thương của cả đòn đó (trước khi giảm) về người dùng; đòn phản là sát thương của tướng này |
| R | Màn Kết Rực Rỡ | thường | {r0} | 1 địch bất kỳ | Chọn 1 tướng địch; gây {r1 + r2 × Công + r3 × Máu đã mất của nó} sát thương vật lý cho nó. Súng Ráp: thay {r3} bằng {r4}. Pháo Trống: rồi gây {r5} số sát thương đó cho mỗi tướng địch khác còn sống |

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu | 340 | Máu tối đa |
| Công | 85 | Công vật lý |
| Giáp | 28 | Giáp |
| Kháng | 30 | Kháng phép |
| Tốc Đánh | 100% | Tốc Đánh gốc |
| p1 | 60% | Súng Ráp: Tốc Đánh cộng thêm |
| p2 | 2% | Mỗi Điên: mọi đòn và chiêu đau thêm (cả hai súng) |
| p3 | 2 | Pháo Trống: số địch khác bị nổ lan (X,Y) |
| p4 | 50% | Pháo Trống: sát thương nổ lan, theo sát thương đòn đánh |
| p5 | 1 | Điên mỗi lần trúng địch yếu máu (X,Y) |
| p6 | 50% | Vạch yếu máu: Máu hiện tại dưới mức này tính là yếu |
| p7 | 3 | Điên mỗi lần hạ gục (X,Y) |
| p8 | 50% | Phần Điên mất khi Pyrra bị hạ |
| q0 | 15 | Mana của Q |
| q1 | 65 | Q: sát thương gốc |
| q2 | 0,6 | Q: hệ số Công |
| q3 | 3 | Q Súng Ráp: số viên (X,Y) |
| q4 | 2 | Q Pháo Trống: số địch khác bị nổ lan (X,Y) |
| q5 | 50% | Q Pháo Trống: sát thương nổ lan |
| e0 | 30 | Mana của E |
| e1 | 60% | E: phần sát thương đòn bị bắn còn lại (giảm 40%) |
| e2 | 50% | E: phần sát thương cả đòn Pyrra bắn trả |
| r0 | 60 | Mana của R |
| r1 | 215 | R: sát thương gốc |
| r2 | 0,8 | R: hệ số Công |
| r3 | 20% | R: phần Máu đã mất của mục tiêu cộng vào |
| r4 | 40% | R Súng Ráp: phần Máu đã mất thay cho r3 |
| r5 | 50% | R Pháo Trống: sát thương nổ lan lên mọi địch khác |

Khi code, các số này vào `BALANCE.pyrra` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.

Q yếu hơn E: Q là chiêu gây sát thương rẻ (116 lên mục tiêu, Công 85). E là chiêu giữ mạng: một R 250 sát thương nhắm Pyrra còn 150, và kẻ bắn ăn lại 125. Sửa số thì giữ E đáng giá hơn Q.

## Ví dụ (số đề xuất, Công 85, chưa đồ, chưa tính Giáp)

Đòn đánh thường = 150% × 85 = 128.
- **Súng Ráp, 12 Điên:** 160% Tốc Đánh = 1 phát chắc + 60% có phát 2; mỗi phát 128 × 1,24 = 159. Một lá Đánh thường = 159–318 lên một người.
- **Pháo Trống, 12 Điên:** 1 phát 159, và 80 lên mỗi địch nổ lan. Cả 3 đều dưới 50% Máu: một lá Đánh thường = +3 Điên.
- **Nuôi rồi xả:** đồng đội tung R cả bàn → Pyrra chọn Pháo Trống, mỗi quả nổ tích Điên trên 3 người → lượt sau chọn Súng Ráp ở
  Standby, bắn 1–2 phát mỗi lá Đánh thường vào kẻ yếu nhất, mỗi lần hạ gục thêm 3 Điên.

## Khi bị copy hoặc bị cướp

- **Súng là trạng thái trên Pyrra.** Kẻ khác (Mirri copy R, Clasp cướp Q/E, Cinderclaw dùng Vỏ) không cầm súng: Q bắn 1 phát thường,
  E phản đòn như thường (E không cần súng), R không có phần thưởng theo súng ({r3} Máu đã mất, không lan).
- **Điên là nội tại của Pyrra:** chiêu mượn không tích Điên cho ai.

## Vì sao chọn Pyrra (why pick me)

1. **Hai súng, hai lối đánh trong một tướng.** Mỗi Standby là một quyết định: nuôi Điên trên cả bàn hay xả Điên vào một người.
2. **Hạ một người, mạnh hẳn lên.** +{p8} Điên mỗi lần hạ gục, không trần: Pyrra cuối ván bắn 3–4 phát một lá Đánh thường.
3. **Hợp đồng đội đánh cả bàn.** Sau R của Lirien, Cinderclaw, Velothur, Pháo Trống biến cả đội địch yếu máu thành Điên.
4. **R theo súng:** kết liễu một người (Súng Ráp) hoặc dọn cả bàn (Pháo Trống), khác R của Krillmaw (đánh theo % Máu tối đa).

## Điểm yếu và cách khắc chế

- **Cần địch dưới {p7} Máu** mới tích Điên; hồi máu và Khiên (Seluna, Zephyra, Malus) đẩy địch lên khỏi vạch.
- **Chỉ đổi súng ở Standby:** chọn sai khẩu là chịu cả lượt.
- **Máu 340, Giáp 28:** sát thủ dồn sớm trước khi có Điên; bị hạ mất {p8} số Điên.

## Code

Đã code (29/11/2026) trong `packages/shared/src/content/heroes/pyrra.ts`, mọi số đọc từ `BALANCE.pyrra`. Súng (`pyrra.gun`) và Điên
(`pyrra.frenzy`) là stack trên Pyrra. Tốc Đánh: `base.attackSpeed` là 100% gốc; hook `attackSpeedBonus` của nội tại cộng {p1} vào đòn
của chính Pyrra khi cầm Súng Ráp (engine cộng mọi nguồn khi đòn giải quyết, nên Gió Thuận của Zephyra cộng dồn được). **Standby** = phe
chưa đánh lá hay đòn nào trong lượt (`Player.actsThisTurn === 0`): hành động `chooseGun` (`rattler` hoặc `cannon`) chỉ chạy lúc đó. Q có
`form` theo súng (`pyrra.q.rattler` Liên Thanh, `pyrra.q.cannon` Đạn Trống) để client đổi tên và icon. Pháo Trống nổ lan đòn đánh
thường qua nội tại. Kẻ khác tung chiêu của Pyrra không cầm súng: Q bắn 1 phát thường, R không có phần theo súng. Vai Xạ thủ: còn đỡ
đòn địch sống và nhắm được thì đòn đánh thường phải đánh đỡ đòn (Khiêu khích, luật engine). Test trong `engine/engine.test.ts`.

## Art (bộ hình chốt, 29/11/2026)

Concept chung: nét anime sạch như Lirien (`art/STYLE.md`, "Concept chốt"). Pyrra là **người**, cô gái điên: cười toe nanh nhọn,
nháy mắt, kẹo cao su hồng, quầng mắt lem, tóc bạc sọc đen buộc hai túm nơ cam và nơ xanh ngọc, kính bảo hộ đồng. Màu: **cam** (Pháo
Trống), **xanh ngọc** (Súng Ráp), xám than. Không tai, không đuôi gấu mèo.

**Bộ hình của Pyrra: 1 card, 2 hình súng, 6 icon.**

| Hình | File (`art/pyrra/final/`) | Vẽ gì | Màu chủ đạo |
|---|---|---|---|
| Card | `card.png` | Bản v3: cầm súng máy chĩa vào người xem, vác pháo trống dán sticker | cam + xanh ngọc |
| Súng Ráp (ô chọn ở Standby) | `gun-rattler.png` | Súng máy 6 nòng xanh ngọc, sticker ngôi sao và mặt cười | xanh ngọc |
| Pháo Trống (ô chọn ở Standby) | `gun-cannon.png` | Pháo trống cam viền đồng, sticker đầu lâu, mặt cười chảy | cam |
| Nội tại Điên | `p-frenzy.png` | **Mặt Pyrra** cười điên (nháy mắt, nanh, bong bóng kẹo) trong làn sương mềm cam xanh, như nội tại của Lirien | cam + xanh ngọc |
| Q Liên Thanh (cầm Súng Ráp) | `q-rattle-burst.png` | Loạt đạn vạch sáng xanh ngọc bắn dày từ nòng súng máy, chéo góc, lửa đầu nòng | xanh ngọc |
| Q Đạn Trống (cầm Pháo Trống) | `q-drum-shell.png` | Một quả pháo cam bay chéo, nổ tung thành 1 vụ lớn và 2 vụ nhỏ hai bên (nổ lan) | cam |
| E Nòng Đôi | `e-double-barrel.png` | **Một tia laze xanh ngọc** (thầy chốt): một tia thẳng từ góc dưới trái lên góc trên phải, lõi trắng, sương mềm. Không súng, không lớp chắn, không mảnh vỡ: đơn giản, đọc được ở 40 px | xanh ngọc |
| R Màn Kết Rực Rỡ | `r-grand-finale.png` | Tên lửa lớn dán sticker (không mặt cá mập), đuôi lửa dài, sắp nổ: chiêu sáng nhất bộ | cam |

Bỏ: `e-gun-swap` (E không còn là đổi súng), `q-loose-cannon` (Q giờ có 2 dạng riêng), mọi hình người gấu mèo.
Ở thanh chiêu, ô Q đổi giữa `q-rattle-burst` và `q-drum-shell` theo súng đang cầm (key `pyrra.q.rattler` / `pyrra.q.cannon`);
mockup: `art/pyrra/mockup-standby.png`.
