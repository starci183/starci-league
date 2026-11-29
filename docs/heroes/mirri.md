# Mirri, the Looking-Glass Witch

Mèo phù thủy cầm gương. **Lối chơi (thầy chốt 29/11/2026):** pháp sư copy chiêu cuối diện rộng của địch để dồn sát thương vào gương,
rồi xả lượng đã dồn qua Q hoặc E. Q để cấu rỉa, E đánh kẻ trước mặt như đấu sĩ và hồi máu, R copy. Chọn đúng R gây nhiều sát
thương nhất để copy là kỹ năng của người chơi Mirri.

Vai: **Pháp sư** · chỉ số ở bảng Tham số bên dưới.
Lá trong bộ: 8 Q, 8 E, 2 R (như mọi tướng). Mana trả từ **bể chung của phe** (tối đa 200, khởi đầu 80, +20 mỗi lượt).
Luật chung thầy chốt: **Q luôn yếu hơn E**.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Afterimage | | | | Khi tướng này tung xong một chiêu (kể cả Copycat, chiêu được copy chỉ tính một lần): nếu đó là Q hoặc E và tướng này có dấu Gương, gây {p1 × số dấu Gương} sát thương phép cho tướng địch đầu tiên còn sống trong mục tiêu của chiêu đó, rồi bỏ mọi dấu Gương; sau đó đặt lên tướng này số dấu Gương bằng tổng sát thương chiêu đó gây ra (không giới hạn; sát thương vừa xả không được tính). Khi tướng này bị hạ: bỏ mọi dấu Gương |
| Q | Hex Palm | thường | {q0} | **1 địch bất kỳ** | Chọn 1 tướng địch; gây {q1 + q2 × Phép} sát thương phép cho nó |
| E | Mirror Feast | thường | {e0} | **kẻ đối diện** | Chọn tướng đối diện tướng này; gây {e1 + e2 × Phép + e3 × Máu tối đa của nó} sát thương phép cho nó, rồi tướng này hồi {e4} số sát thương đã gây ra |
| R | Copycat | **Quick** (thầy chốt) | **giá R bị copy + {r0}** (thầy chốt) | kẻ đối diện | Nhanh: chọn tướng đối diện tướng này (không dùng được nếu không có tướng đó hoặc chiêu R của nó là Copycat); thi hành chiêu R của tướng đó ngay như chiêu của tướng này, chọn mục tiêu theo kiểu mục tiêu của chiêu gốc |

## Tham số (balance)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu | 340 | Máu tối đa |
| Công | 62 | Công gốc |
| Phép | 0 | Phép gốc, lên từ đồ |
| Giáp | 30 | Giáp gốc |
| Kháng | 34 | Kháng phép gốc |
| p1 | 0.25 | Phần Gương mà lá Q hoặc E kế tiếp xả ra (25%) |
| q0 | 15 | Mana của Q |
| q1 | 125 | Sát thương cơ bản của Q (70 → 125 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| q2 | 0.5 | Tỉ lệ Phép của Q (50%) |
| e0 | 30 | Mana của E |
| e1 | 140 | Sát thương cơ bản của E (70 → 140 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| e2 | 0.6 | Tỉ lệ Phép của E (60%) |
| e3 | 0.08 | Sát thương thêm theo Máu tối đa mục tiêu (8%) |
| e4 | 0.4 | Phần sát thương E gây ra mà Mirri hồi (40%) |
| r0 | 20 | Mana cộng thêm vào giá R bị copy |

Buff/nerf: chỉ sửa số trong `packages/shared/src/content/balance.ts`.

Q và E chỉ đọc Phép (Phép gốc của Mirri là 0, lên từ đồ), để Q không bao giờ vượt E: E có mức cơ bản cao hơn (e1 > q1), tỉ lệ Phép
cao hơn (e2 > q2) và thêm % Máu tối đa (e3). E ≥ Q kể cả khi E đánh mục tiêu máu thấp.

Ví dụ không đồ (Phép 0):
- Q = 125 (khoảng 2/5 máu một pháp sư). E lên Valbrand đầy máu (450) = 140 + 36 = 176, hồi 70.
- Copycat copy Lirien Shardfall trúng 4 địch không có Lăng Kính. Chiêu mượn đọc max(Công, Phép) = 62: mỗi địch 95 + 0.6 × 62 = 132, tổng 528 vào Gương. Q kế tiếp lên pháp sư địch đã bị thương = 125 + 132 = 257.
- Copycat copy Vanguard's Verdict lên Valbrand đối diện (450 máu) = (60 + 54) × 2 = 228 vào Gương; E kế tiếp = 176 + 57.

Copy R đánh cả bàn nạp Gương nhiều nhất: đó là lối chơi. Bot tự đấu cần đo tỉ lệ p1.

## Luật của Copycat

- **Giá** = giá R của tướng bị copy lúc đó + r0, trả từ bể chung. R gốc giá 0 (Valbrand) thì tốn r0. R có giá tự chọn (Aurelle Sunbeam chi 40–120): Mirri chọn mức chi như Aurelle, trả mức đó + r0.
- **Chỉ copy kẻ đối diện.** Không chọn địch khác.
- **Không dùng được** (lá mờ, không tốn lá): không có địch đối diện (đường trống hoặc tướng chết); hoặc chiêu bị copy là Copycat (Mirri gặp Mirri: chặn đệ quy, không phải danh sách loại trừ).
- **Số của chiêu copy** đọc từ balance của tướng gốc, như khi tướng gốc tung.
- **Mục tiêu của chiêu copy:** người chơi Mirri chọn lúc tung lá, theo kiểu mục tiêu của chiêu gốc. "Kẻ đối diện" trong chiêu gốc là kẻ đối diện **Mirri**; "phe mình" là phe Mirri.
- **Luật mượn** (`docs/ENGINE.md`): Công/Phép đọc max(Công, Phép) của Mirri; vật lý và phép thành phép, chuẩn giữ chuẩn; nội tại của tướng gốc không chạy; dấu trên mục tiêu (Lăng Kính, Phân Rã, Cô Lập) đọc được.
- **R khó khi bị copy** (các R còn lại chạy thẳng):

| R bị copy | Khi Mirri copy |
|---|---|
| Aurelle Sunbeam | Mirri chọn mức chi 40–120, trả mức đó + r0. Không cộng Ánh Sáng |
| Kaszhra Leaf Veil | Mirri Tàng Hình, né đòn đang nhắm, nhận **1 lá Leaf Reap tạm** (chiêu gốc, biến mất cuối lượt) |
| Malus Orchard Guardian | Cây non vào ô triệu hồi phụ của phe Mirri, đánh kẻ đối diện Mirri |
| Mordrek Last Rites | Đốt lá bộ đối thủ theo số của Mordrek; sát thương chuẩn đọc Hồn **của Mirri** (0) |
| Ravessa Emerald Lotus | Bỏ qua điều kiện "lượt này đã nhặt Dao" |
| Sangrath Demon Rebirth | **Mirri trả 50% Máu hiện tại của mình**, hoá quỷ 2 lượt (+50% sức mạnh thích ứng) |

R không gây sát thương (Zephyra, Seluna, Clasp, Kaszhra) không nạp Gương: copy chúng là để cứu đội hoặc khống chế, không để dồn sát thương.

## Vì sao chọn Mirri (why pick me)

1. **Chiêu cuối diện rộng của địch thành đạn của bạn.** Đội địch có Lirien, Velothur, Solenne, Cinderclaw, Borvik: copy R đánh cả bàn, Gương nạp tổng sát thương lên mọi mục tiêu, rồi một lá Q 15 mana xả cả trăm sát thương vào đúng kẻ bạn muốn hạ.
2. **Quick bất kể lúc nào.** Copycat đánh giữa Chuỗi, trong lượt đối thủ: copy Avalanche Choáng cả bàn để mắt xích của địch hụt, hoặc copy chiêu hồi cả đội để cứu đồng minh. Không ai biết lá R trên tay Mirri sẽ thành gì.
3. **Q cấu rỉa, E đứng lane.** Chưa có R tốt để copy: Q 15 mana đánh mọi mục tiêu, E đánh kẻ trước mặt theo % Máu và hồi máu như đấu sĩ, giữ Mirri sống tới lúc copy.

## Điểm yếu và cách khắc chế

- **Đắt:** R 40–60 + 20 là 3–4 lượt hồi mana của cả đội. Copy R yếu là phí bể chung.
- **Phụ thuộc đối thủ:** kẻ đối diện chết hoặc đường trống thì lá R mờ. Đối thủ có thể đặt tướng R yếu trước mặt Mirri, hoặc chọn đội ít R diện rộng.
- **Bị vô hiệu:** Clasp E cướp và vô hiệu được Copycat. Choáng hoặc Câm Lặng Mirri lúc Chuỗi đang giải thì chiêu copy hụt, mana không hoàn lại. Hạ Mirri trước khi nàng xả thì Gương mất.
- **Máu 340, không đồ thì Q/E yếu** (Phép 0): Mirri cần đồ Phép.

## Code

`packages/shared/src/content/heroes/mirri.ts` đọc mọi con số từ `BALANCE.mirri` (`packages/shared/src/content/balance.ts`). Không có bậc.
Gương là stack `mirri.mirror` trên Mirri. Copycat chỉ copy kẻ đối diện. Test trong `engine/engine.test.ts` giữ luật Q yếu hơn E.

## Bài học từ bản cũ

Sylas cũ có danh sách `OWNER_BOUND`: các chiêu không đoạt được vì tác dụng nằm trong hook của tướng gốc. Bản mới viết mọi chiêu
thành module tự chứa (tác dụng nằm trong chính chiêu, đi qua API của engine), nên R Copycat copy được mọi R mà không cần danh sách loại trừ.
