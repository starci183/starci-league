# Cinderclaw, the Scrap Hermit

Cua ẩn sĩ vỏ đá dung nham, pháp sư thợ chế tạo. Thay Rumble của source cũ (`starci-league-2`, hero `rumble`). Cua ẩn sĩ nhặt vỏ cũ
làm nhà; Cinderclaw nhặt lá chiêu đã vào mộ làm chiêu của mình. Hình mẫu: `art/crab/ref-owner.jpg`.

**Lối chơi (đề xuất, chờ thầy chốt): đào mộ.** Mộ bài của phe mình là kho phế liệu của Cinderclaw:
- **Phế Liệu** = số lá chiêu đang nằm trong mộ phe mình. Mộ tự đầy dần theo ván (lá chiêu dùng xong vào mộ), không có trần, nên
  Cinderclaw là pháp sư **mạnh dần về cuối ván**: mọi chiêu cộng sát thương và Khiên theo Phế Liệu.
- **Biến lá chết thành lá sống:** lá chiêu của đồng minh đã chết (hoặc chưa ra sân) nằm chết trên tay; Cinderclaw vứt nó xuống mộ để
  nhặt một lá chiêu khác trong mộ lên làm **Vỏ** và tung như chiêu của mình.
- **R tự nạp mộ (thầy chốt 29/11):** quăng **{r1} lá chiêu từ bộ bài** phe mình xuống mộ, **ưu tiên chiêu chưa có
  trong mộ** (ngẫu nhiên trong số đó), rồi phun dung nham cả bàn theo Phế Liệu mới. Mộ vừa dày thêm vừa có thêm Vỏ mới để nhặt.

Khác Mordrek: Mordrek đốt bộ bài **đối thủ** để mạnh lên; Cinderclaw dùng lại mộ **phe mình**. Khác Mirri: Mirri copy R của địch
đang sống trên sân; Cinderclaw dùng lại lá đã dùng, của bất kỳ ai phe mình.

Vai: **Pháp sư** · Máu 330 · Công 60 · Phép 0 · Giáp 30 · Kháng 32 (chờ chốt). Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung.
Luật chung: Q luôn yếu hơn E; không có trần tích lũy.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Scrap Shell | | | | Liên tục: Phế Liệu = số lá chiêu trong Mộ của bạn. Một lần mỗi lượt, trong Main Phase của bạn: bỏ 1 lá chiêu trên tay (không phải lá tạm hay Vỏ) xuống Mộ; chọn 1 lá chiêu Q hoặc E khác (không phải R) trong Mộ của bạn, thêm nó lên tay thành lá Vỏ. Vỏ rẻ hơn {p1} mana (sàn 0), được tung như chiêu của tướng này nhưng bỏ mọi khống chế; dùng xong thì biến mất, không về Mộ |
| Q | Flame Pipe | thường | {q0} | tối đa {q1} địch | Chọn tối đa {q1} tướng địch; gây cho mỗi tướng {q2 + q4 × Phế Liệu + q3 × Phép} sát thương phép |
| E | Magma Shell | Quick khi Cinderclaw bị nhắm | {e0} | bản thân | Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chọn tướng này làm mục tiêu: tướng này nhận {e1 + e3 × Phế Liệu + e2 × Phép} Khiên, rồi nhận trạng thái Magma Shell đến hết lượt đối thủ: khi một tướng địch đánh vỡ Khiên của tướng này, gây cho tướng đó {e4} lượng Khiên bị phá sát thương phép |
| R | Eruption | thường | {r0} | mọi địch | Chọn mọi tướng địch; bỏ {r1} lá chiêu từ Bộ bài của bạn xuống Mộ (ngẫu nhiên trong các lá chiêu chưa có trong Mộ, không đủ thì lấy ngẫu nhiên các lá chiêu còn lại, hết thì bỏ bấy nhiêu), rồi gây cho mỗi tướng địch {r2 + r4 × Phế Liệu + r3 × Phép} sát thương phép (Phế Liệu tính sau khi bỏ) |

## Tham số (balance)

Số đếm (lá, mục tiêu) tính theo đơn vị X,Y: phần nguyên chắc chắn, phần lẻ là xác suất thêm 1.

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu | 330 | Máu tối đa |
| Công | 60 | Công |
| Phép | 0 | Phép |
| Giáp | 30 | Giáp |
| Kháng | 32 | Kháng phép |
| p1 | 15 | Vỏ rẻ hơn bấy nhiêu mana (sàn 0) |
| q0 | 15 | Mana của Q |
| q1 | 3 | Số địch tối đa của Q (X,Y) |
| q2 | 40 | Sát thương gốc của Q mỗi địch (20 → 40 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| q3 | 0,25 | Tỉ lệ Phép của Q (25%) |
| q4 | 1 | Sát thương Q cộng thêm mỗi Phế Liệu |
| e0 | 30 | Mana của E |
| e1 | 85 | Khiên gốc của E (60 → 85 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| e2 | 0,6 | Tỉ lệ Phép của Khiên (60%) |
| e3 | 4 | Khiên cộng thêm mỗi Phế Liệu |
| e4 | 0,3 | Kẻ phá Khiên chịu bấy nhiêu phần lượng Khiên nó phá (30%) |
| r0 | 60 | Mana của R |
| r1 | 3 | Số lá chiêu R quăng từ bộ xuống mộ (X,Y) |
| r2 | 80 | Sát thương gốc của R mỗi địch |
| r3 | 0,6 | Tỉ lệ Phép của R (60%) |
| r4 | 4 | Sát thương R cộng thêm mỗi Phế Liệu |

Buff/nerf: chỉ sửa số trong `packages/shared/src/content/balance.ts`.

Q yếu hơn E: Q chia nhỏ ra tối đa {q1} mục tiêu (+{q4} mỗi Phế Liệu), E dày gấp 2,5–3 lần trên một người và đánh trả.

## Ví dụ (không đồ, chưa tính Kháng)

Một ván 5v5, mỗi lượt hai bên dùng 1–2 lá chiêu: mộ phe mình có khoảng **10 lá chiêu ở vòng 5, 20 ở vòng 10, 35 ở vòng 15**.

| Vòng | Phế Liệu | Q mỗi mục tiêu (×3) | Khiên E | R mỗi địch (Phế Liệu +3 trước khi đánh) |
|---|---|---|---|---|
| 5 | 10 | 50 | 125 | 132 |
| 10 | 20 | 60 | 165 | 172 |
| 15 | 35 | 75 | 225 | 232 |

Sau R, Q và E của Cinderclaw cũng mạnh thêm (+3 Phế Liệu).

Vỏ: vứt lá Q của Valbrand đã chết (lá chết, vô dụng) xuống mộ, nhặt lá E Eye of the Storm của Zephyra đã dùng lúc trước: Cinderclaw
tung lại chiêu che Khiên cho đồng đội, rẻ hơn 15 mana. Lá R thì không nhặt được.

## Luật của Vỏ

- Chỉ lấy **lá chiêu Q hoặc E** của bất kỳ tướng nào phe mình, **không bao giờ lấy R** (thầy chốt 30/11) trong mộ **phe mình**; không lấy lá chính vừa vứt.
- Vỏ là lá đặc biệt trên tay: tính vào tay 10 lá, **không** biến mất cuối lượt (khác lá tạm), không bỏ xuống mộ được, bị Clasp cướp thì
  biến mất.
- Tung Vỏ: `origin: recycled` (engine cần thêm). Theo luật mượn: đọc max(Công, Phép) của Cinderclaw, sát thương thành phép, dùng số
  của chiêu gốc, nội tại của tướng gốc không chạy. **Bỏ mọi khống chế** (Choáng, Câm Lặng, Mù, Khiêu Khích, Say Mê...):
  engine bỏ qua khi `origin === "recycled"`, module không cần biết. Giá = giá gốc − {p1}, sàn 0.

## Khi bị copy hoặc bị cướp

- **Mirri copy Eruption:** quăng {r1} lá chiêu từ bộ **phe Mirri** xuống mộ phe Mirri (ưu tiên chiêu mộ phe Mirri chưa có), rồi đánh cả bàn theo Phế Liệu của phe Mirri.
- **Clasp cướp Q, E, R của Cinderclaw:** đọc Phế Liệu theo mộ phe Clasp.
- Phế Liệu đọc mộ phe người tung, nên chiêu nào cũng chạy được ở tay ai cũng được (không cần danh sách loại trừ).

## Vì sao chọn Cinderclaw (why pick me)

1. **Mạnh dần, không trần.** Mộ chỉ đầy thêm; cuối ván một R đánh cả bàn 200+, Khiên E dày như tướng đỡ đòn.
2. **Lá chết thành lá sống.** Đồng đội chết, lá của họ trên tay vô dụng 3 vòng: Cinderclaw đổi chúng thành chiêu dùng được ngay.
3. **Dùng lại Q, E hay của đồng đội.** Lá Q, E đồng minh đã dùng quay lại thêm lần nữa, rẻ hơn 15 mana (không lấy được R).
4. **R tự nạp mộ.** Mộ còn trống cũng không sao: R quăng 3 lá chiêu từ bộ xuống rồi mới đánh, ưu tiên chiêu mộ chưa có, nên mỗi lá
   quăng xuống là một lựa chọn Vỏ mới.

## Điểm yếu và cách khắc chế

- **Yếu đầu ván:** mộ trống, Q chỉ 40 mỗi mục tiêu.
- **Vỏ không có khống chế:** dùng lại chiêu Choáng của đồng đội chỉ còn phần sát thương.
- **R ăn vào bộ bài:** mỗi R bớt 3 lá của bộ phe mình (2 lá R: 6 lá trên 170). Ván dài, đội có Cinderclaw cạn bài sớm hơn;
  lá chiêu bị quăng là lá mình không còn rút được.
- **Máu 330, pháp sư:** hạ sớm trước khi mộ đầy. Clasp cướp Vỏ thì Vỏ biến mất.

## Code

Đã code (29/11/2026) trong `packages/shared/src/content/heroes/cinderclaw.ts`. Mọi số đọc từ `BALANCE.cinderclaw` (không có bậc
chiêu). Số lá R quăng là `r1` theo đơn vị X,Y (`rollCount`). Engine thêm: `origin: "recycled"` (bỏ trạng thái có cờ
`crowdControl`), lá Vỏ (`shell: true`, rẻ hơn `discount` của lá, đặt từ `p1`, dùng xong biến mất), hành động tướng `heroAction`
(Nhặt Vỏ là `pickShell`). Lá E vừa tung đã nằm trong mộ nên cũng tính 1 Phế Liệu. Test trong `engine/engine.test.ts`.

## Art

Màu: đen đá, cam dung nham, đồng. Vỏ xoắn đá bazan nứt dung nham, ống khói đồng trên đỉnh, ống đồng quấn quanh vỏ, mắt trên cuống đeo kính bảo hộ, một càng giơ lên, càng kia cầm ống phun lửa buộc dây. Card: `art/crab/final/card.jpg`.
