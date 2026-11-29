# Cinderclaw, the Scrap Hermit

Cua ẩn sĩ vỏ đá dung nham, pháp sư thợ chế tạo. Thay Rumble của source cũ (`starci-league-2`, hero `rumble`). Cua ẩn sĩ nhặt vỏ cũ
làm nhà; Cinderclaw nhặt lá chiêu đã vào mộ làm chiêu của mình. Hình mẫu: `art/crab/ref-owner.jpg`.

**Lối chơi (đề xuất, chờ thầy chốt): đào mộ.** Mộ bài của phe mình là kho phế liệu của Cinderclaw:
- **Phế Liệu** = số lá chiêu đang nằm trong mộ phe mình. Mộ tự đầy dần theo ván (lá chiêu dùng xong vào mộ), không có trần, nên
  Cinderclaw là pháp sư **mạnh dần về cuối ván**: mọi chiêu cộng sát thương và Khiên theo Phế Liệu.
- **Biến lá chết thành lá sống:** lá chiêu của đồng minh đã chết (hoặc chưa ra sân) nằm chết trên tay; Cinderclaw vứt nó xuống mộ để
  nhặt một lá chiêu khác trong mộ lên làm **Vỏ** và tung như chiêu của mình.
- **R tự nạp mộ (thầy chốt 29/11):** quăng **3 lá chiêu từ bộ bài** phe mình xuống mộ, **ưu tiên chiêu chưa có
  trong mộ** (ngẫu nhiên trong số đó), rồi phun dung nham cả bàn theo Phế Liệu mới. Mộ vừa dày thêm vừa có thêm Vỏ mới để nhặt.

Khác Mordrek: Mordrek đốt bộ bài **đối thủ** để mạnh lên; Cinderclaw dùng lại mộ **phe mình**. Khác Mirri: Mirri copy R của địch
đang sống trên sân; Cinderclaw dùng lại lá đã dùng, của bất kỳ ai phe mình.

Vai: **Pháp sư** · Máu 330 · Công 60 · Phép 0 · Giáp 30 · Kháng 32 (chờ chốt). Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung.
Luật chung: Q luôn yếu hơn E; không có trần tích lũy.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng (q0) |
|---|---|---|---|---|---|
| Passive | Scrap Shell | | | | **Phế Liệu** = số lá chiêu trong mộ phe mình. **Nhặt Vỏ**, một lần mỗi lượt, trong lượt mình: vứt 1 lá chiêu trên tay xuống mộ, rồi lấy 1 lá chiêu **khác** trong mộ lên tay thành lá **Vỏ**. Cinderclaw tung Vỏ như chiêu của mình (luật mượn), **rẻ hơn 15 mana** (sàn 0) nhưng **không có khống chế**. Vỏ dùng xong thì nung chảy (biến mất, không về mộ) |
| Q | Flame Pipe | thường | 15 | tối đa 3 địch | Ống đồng phun lửa: mỗi mục tiêu {20 + 25% Phép} + **1 mỗi Phế Liệu**, sát thương phép |
| E | Magma Shell | Quick khi Cinderclaw bị nhắm | 30 | bản thân | Rụt vào vỏ dung nham tới hết lượt đối thủ: Khiên {60 + 60% Phép} + **4 mỗi Phế Liệu**. Kẻ nào đánh vỡ Khiên bị bỏng: chịu 30% lượng Khiên nó phá, sát thương phép |
| R | Eruption | thường | 60 | mọi địch | Trước tiên quăng **3 lá chiêu từ bộ bài** phe mình xuống mộ (+3 Phế Liệu): chọn ngẫu nhiên trong các lá chiêu **chưa có trong mộ** (chiêu khác tên với mọi lá đang nằm trong mộ); không đủ thì lấy ngẫu nhiên các lá chiêu còn lại; bộ hết lá chiêu thì quăng bao nhiêu có bấy nhiêu. Rồi ống khói phun dung nham: mỗi địch {80 + 60% Phép} + **4 mỗi Phế Liệu** |

## Bậc chiêu (q0, q1, q2)

Q và E lên bậc sau mỗi 3 lần tự tung; R lên q1 sau lá đầu. Vỏ (chiêu mượn) không cộng bậc.

| Chiêu | q0 | q1 | q2 |
|---|---|---|---|
| Q Flame Pipe | {20 + 25% Phép} + 1/Phế Liệu | {25 + 28% Phép} + 1,5/Phế Liệu | {30 + 30% Phép} + 2/Phế Liệu |
| E Magma Shell | Khiên {60 + 60% Phép} + 4/Phế Liệu, bỏng 30% | {75 + 65% Phép} + 5/Phế Liệu, bỏng 40% | {90 + 70% Phép} + 6/Phế Liệu, bỏng 50% |
| R Eruption | quăng 3 lá, {80 + 60% Phép} + 4/Phế Liệu | quăng 4 lá, {100 + 70% Phép} + 5/Phế Liệu | (không có) |

Q yếu hơn E: Q chia nhỏ ra tối đa 3 mục tiêu (+1 mỗi Phế Liệu), E dày gấp 3 lần trên một người và đánh trả.

## Ví dụ (không đồ, chưa tính Kháng)

Một ván 5v5, mỗi lượt hai bên dùng 1–2 lá chiêu: mộ phe mình có khoảng **10 lá chiêu ở vòng 5, 20 ở vòng 10, 35 ở vòng 15**.

| Vòng | Phế Liệu | Q mỗi mục tiêu (×3) | Khiên E | R mỗi địch (Phế Liệu +3 trước khi đánh) |
|---|---|---|---|---|
| 5 | 10 | 30 | 100 | 132 |
| 10 | 20 | 40 | 140 | 172 |
| 15 | 35 | 55 | 200 | 232 |

Sau R, Q và E của Cinderclaw cũng mạnh thêm (+3 Phế Liệu); lá R thứ hai (q1) quăng 4 lá nữa.

Vỏ: vứt lá Q của Valbrand đã chết (lá chết, vô dụng) xuống mộ, nhặt lá R Sky Embrace của Zephyra đã dùng lúc trước: Cinderclaw tung
lại chiêu che Khiên và hồi cả đội, rẻ hơn 15 mana.

## Luật của Vỏ

- Chỉ lấy **lá chiêu** (Q, E, R của bất kỳ tướng nào phe mình) trong mộ **phe mình**; không lấy lá chính vừa vứt.
- Vỏ là lá đặc biệt trên tay: tính vào tay 10 lá, **không** biến mất cuối lượt (khác lá tạm), không bỏ xuống mộ được, bị Clasp cướp thì
  biến mất.
- Tung Vỏ: `origin: recycled` (engine cần thêm). Theo luật mượn: đọc max(Công, Phép) của Cinderclaw, sát thương thành phép, chạy ở bậc
  người giữ chiêu đó đang có, nội tại của tướng gốc không chạy. **Bỏ mọi khống chế** (Choáng, Câm Lặng, Mù, Khiêu Khích, Say Mê...):
  engine bỏ qua khi `origin === "recycled"`, module không cần biết. Giá = giá gốc − 15, sàn 0.
- Vỏ là lá Copycat của Mirri (đồng đội): Cinderclaw copy R của kẻ đối diện mình.

## Khi bị copy hoặc bị cướp

- **Mirri copy Eruption:** quăng 3 lá chiêu từ bộ **phe Mirri** xuống mộ phe Mirri (ưu tiên chiêu mộ phe Mirri chưa có), rồi đánh cả bàn theo Phế Liệu của phe Mirri.
- **Clasp cướp Q, E, R của Cinderclaw:** đọc Phế Liệu theo mộ phe Clasp.
- Phế Liệu đọc mộ phe người tung, nên chiêu nào cũng chạy được ở tay ai cũng được (không cần danh sách loại trừ).

## Vì sao chọn Cinderclaw (why pick me)

1. **Mạnh dần, không trần.** Mộ chỉ đầy thêm; cuối ván một R đánh cả bàn 200+, Khiên E dày như tướng đỡ đòn.
2. **Lá chết thành lá sống.** Đồng đội chết, lá của họ trên tay vô dụng 3 vòng: Cinderclaw đổi chúng thành chiêu dùng được ngay.
3. **Dùng lại chiêu hay nhất đội.** R của đồng minh đã dùng (chỉ có 2 lá) quay lại thêm lần nữa, rẻ hơn 15 mana.
4. **R tự nạp mộ.** Mộ còn trống cũng không sao: R quăng 3 lá chiêu từ bộ xuống rồi mới đánh, ưu tiên chiêu mộ chưa có, nên mỗi lá
   quăng xuống là một lựa chọn Vỏ mới.

## Điểm yếu và cách khắc chế

- **Yếu đầu ván:** mộ trống, Q chỉ 20 mỗi mục tiêu.
- **Vỏ không có khống chế:** dùng lại chiêu Choáng của đồng đội chỉ còn phần sát thương.
- **R ăn vào bộ bài:** mỗi R bớt 3–4 lá của bộ phe mình (2 lá R: tới 7 lá trên 170). Ván dài, đội có Cinderclaw cạn bài sớm hơn;
  lá chiêu bị quăng là lá mình không còn rút được.
- **Máu 330, pháp sư:** hạ sớm trước khi mộ đầy. Clasp cướp Vỏ thì Vỏ biến mất.

## Code

Đã code (29/11/2026) trong `packages/shared/src/content/heroes/cinderclaw.ts`. Engine thêm: `origin: "recycled"` (bỏ trạng thái có cờ
`crowdControl`), lá Vỏ (`shell: true`, rẻ hơn `RULES.shellDiscount` = 15, dùng xong biến mất), hành động tướng `heroAction` (Nhặt Vỏ
là `pickShell`). Lá E vừa tung đã nằm trong mộ nên cũng tính 1 Phế Liệu. Test trong `engine/engine.test.ts`.

## Art

Màu: đen đá, cam dung nham, đồng. Vỏ xoắn đá bazan nứt dung nham, ống khói đồng trên đỉnh, ống đồng quấn quanh vỏ, mắt trên cuống đeo kính bảo hộ, một càng giơ lên, càng kia cầm ống phun lửa buộc dây. Card: `art/crab/final/card.jpg`.
