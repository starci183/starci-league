# Cinderclaw, the Scrap Hermit

Cua ẩn sĩ vỏ đá dung nham, pháp sư thợ chế tạo. Thay Rumble của source cũ (`starci-league-2`, hero `rumble`). Cua ẩn sĩ nhặt vỏ cũ
làm nhà; Cinderclaw nhặt lá chiêu đã vào mộ làm chiêu của mình. Hình mẫu: `art/crab/ref-owner.jpg`.

**Lối chơi (thầy duyệt 02/12/2026, làm lại 05/12/2026): đào mộ.** Mộ bài của phe mình là kho phế liệu của Cinderclaw:
- **Phế Liệu** = số lá chiêu đang nằm trong mộ phe mình. Mộ tự đầy dần theo ván (lá chiêu dùng xong vào mộ), không có trần, nên
  Cinderclaw là pháp sư **mạnh dần về cuối ván**: mọi chiêu cộng sát thương và Khiên theo Phế Liệu.
- **Cả 3 chiêu tự nạp mộ:** Q và E vứt 1 lá chiêu, R vứt 3 lá chiêu của các tướng phe mình thẳng vào mộ (lá tạo mới, không lấy
  từ bộ bài), **ưu tiên chiêu chưa có trong mộ**, rồi mới tính số theo Phế Liệu mới. Mộ vừa dày thêm vừa có thêm lựa chọn Vỏ.
- **Nội tại ăn vào lượt rút chiêu:** khi chồng CHIÊU ở Draw Phase ra lá của Cinderclaw, hắn không nhận lá mới của mình mà nhặt lá Q
  hoặc E đắt nhất trong mộ lên làm **Vỏ**. Vỏ rẻ hơn, mạnh thêm theo Phế Liệu, nên cuối ván Vỏ là đòn chính của hắn.

Thầy chốt 05/12/2026: "3 chiêu vứt chiêu xuống mộ, passive đổi thành thay vì tới lượt lấy chiêu thì lấy passive lên, giảm dame 3
chiêu để buff cho nội tại".
05/12: bộ bài không còn lá chiêu, nên chiêu tạo lá chiêu thẳng vào mộ.

Khác Mordrek: Mordrek đốt bộ bài **đối thủ** để mạnh lên; Cinderclaw dùng lại mộ **phe mình**. Khác Mirri: Mirri copy R của địch
đang sống trên sân; Cinderclaw dùng lại lá Q, E đã dùng, của bất kỳ ai phe mình.

Vai: **Pháp sư** · Máu 330 · Công 60 · Phép 0 · Giáp 30 · Kháng 32. Mana trả từ bể chung.
Luật chung: Q và E ngang sức (thầy, 02/12/2026; trước đó Q luôn yếu hơn E); không có trần tích lũy.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Vỏ Phế Liệu | | | | Liên tục: Phế Liệu = số lá chiêu trong Mộ của bạn. Trong Draw Phase của bạn, khi chồng CHIÊU cho bạn 1 lá chiêu của tướng này: thay vì nhận 1 lá chiêu mới của tướng này, thêm lá chiêu Q hoặc E (không phải R) đắt nhất trong Mộ của bạn lên tay thành lá Vỏ (Mộ không có lá Q hay E thì rút chiêu như thường). Vỏ rẻ hơn {p1} mana (sàn 0), được tung như chiêu của tướng này nhưng bỏ mọi khống chế; sát thương, Khiên và hồi máu của Vỏ nhân (1 + {p2} × Phế Liệu); dùng xong thì biến mất, không về Mộ |
| Q | Ống Lửa | thường | {q0} | tối đa {q1} địch | Chọn tối đa {q1} tướng địch; tạo {q5} lá chiêu mới thẳng vào Mộ của bạn (mỗi lá là chiêu Q, E hoặc R của một tướng phe bạn trên sân, còn sống hay đã chết; ưu tiên ngẫu nhiên trong các cặp tướng + ô chưa có trong Mộ, có đủ hết thì ngẫu nhiên trong mọi cặp), rồi gây cho mỗi tướng {q2 + q4 × Phế Liệu + q3 × Phép} sát thương phép (Phế Liệu tính sau khi tạo) |
| E | Vỏ Dung Nham | Quick khi Cinderclaw bị nhắm | {e0} | bản thân | Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chọn tướng này làm mục tiêu: tạo {e5} lá chiêu mới thẳng vào Mộ của bạn (mỗi lá là chiêu Q, E hoặc R của một tướng phe bạn trên sân, còn sống hay đã chết; ưu tiên ngẫu nhiên trong các cặp tướng + ô chưa có trong Mộ, có đủ hết thì ngẫu nhiên trong mọi cặp), rồi tướng này nhận {e1 + e3 × Phế Liệu + e2 × Phép} Khiên (Phế Liệu tính sau khi tạo), rồi nhận trạng thái Vỏ Dung Nham đến hết lượt đối thủ: khi một tướng địch đánh vỡ Khiên của tướng này, gây cho tướng đó {e4} lượng Khiên bị phá sát thương phép |
| R | Phun Trào | thường | {r0} | mọi địch | Chọn mọi tướng địch; tạo {r1} lá chiêu mới thẳng vào Mộ của bạn (mỗi lá là chiêu Q, E hoặc R của một tướng phe bạn trên sân, còn sống hay đã chết; ưu tiên ngẫu nhiên trong các cặp tướng + ô chưa có trong Mộ, có đủ hết thì ngẫu nhiên trong mọi cặp), rồi gây cho mỗi tướng địch {r2 + r4 × Phế Liệu + r3 × Phép} sát thương phép (Phế Liệu tính sau khi tạo) |

## Tham số (balance)

Số đếm (lá, mục tiêu) tính theo đơn vị X,Y: phần nguyên chắc chắn, phần lẻ là xác suất thêm 1.

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu | 330 | Máu tối đa |
| Công | 60 | Công |
| Phép | 0 | Phép |
| Giáp | 30 | Giáp |
| Kháng | 32 | Kháng phép |
| p1 | 25 | Vỏ rẻ hơn bấy nhiêu mana (sàn 0) (15 → 25, thầy 05/12/2026) |
| p2 | 0,02 | Vỏ mạnh thêm bấy nhiêu phần mỗi Phế Liệu (2%; mới, thầy 05/12/2026) |
| q0 | 15 | Mana của Q |
| q1 | 3 | Số địch tối đa của Q (X,Y) |
| q2 | 30 | Sát thương gốc của Q mỗi địch (40 → 30, thầy 05/12/2026) |
| q3 | 0,25 | Tỉ lệ Phép của Q (25%) |
| q4 | 1 | Sát thương Q cộng thêm mỗi Phế Liệu |
| q5 | 1 | Số lá chiêu Q tạo thẳng vào mộ (X,Y; mới, thầy 05/12/2026) |
| e0 | 30 | Mana của E |
| e1 | 65 | Khiên gốc của E (85 → 65, thầy 05/12/2026) |
| e2 | 0,6 | Tỉ lệ Phép của Khiên (60%) |
| e3 | 3 | Khiên cộng thêm mỗi Phế Liệu (4 → 3, thầy 05/12/2026) |
| e4 | 0,3 | Kẻ phá Khiên chịu bấy nhiêu phần lượng Khiên nó phá (30%) |
| e5 | 1 | Số lá chiêu E tạo thẳng vào mộ (X,Y; mới, thầy 05/12/2026) |
| r0 | 60 | Mana của R |
| r1 | 3 | Số lá chiêu R tạo thẳng vào mộ (X,Y; trước 05/12 là quăng từ bộ bài) |
| r2 | 60 | Sát thương gốc của R mỗi địch (80 → 60, thầy 05/12/2026) |
| r3 | 0,6 | Tỉ lệ Phép của R (60%) |
| r4 | 3 | Sát thương R cộng thêm mỗi Phế Liệu (4 → 3, thầy 05/12/2026) |

Buff/nerf: chỉ sửa số trong `packages/shared/src/content/balance.ts`.

Q và E ngang sức: Q chia ra tối đa {q1} mục tiêu (+{q4} mỗi Phế Liệu), E dày gấp 2–3 lần trên một người và đánh trả.

## Ví dụ (không đồ, chưa tính Kháng)

Một ván 5v5, mỗi lượt hai bên dùng 1–2 lá chiêu: mộ phe mình có khoảng **10 lá chiêu ở vòng 5, 20 ở vòng 10, 35 ở vòng 15**.
Phế Liệu trong bảng là số lúc chiêu tính số, tức là đã gồm lá chiêu vừa tự tạo vào mộ (Q, E thêm 1, R thêm 3).

| Vòng | Phế Liệu | Q mỗi mục tiêu (×3) | Khiên E | R mỗi địch | Vỏ nhân |
|---|---|---|---|---|---|
| 5 | 10 | 40 | 95 | 90 | × 1,2 |
| 10 | 20 | 50 | 125 | 120 | × 1,4 |
| 15 | 35 | 65 | 170 | 165 | × 1,7 |

Ví dụ Vỏ: mộ phe mình có lá Q Đòn Câm Lặng của Valbrand. Tới Draw Phase, chồng CHIÊU ra lá chiêu của Cinderclaw nên lá đó lên
tay làm Vỏ. Đòn Câm Lặng gốc: 56 + 140% × max(Công 60, Phép 0) = 140, giá 0 mana nên Vỏ cũng 0 mana:
- **Phế Liệu 10:** 140 × (1 + 0,02 × 10) = **168** sát thương phép (trước Kháng; Valbrand Kháng 30 còn 129), không Câm Lặng.
- **Phế Liệu 20:** 140 × 1,4 = **196** sát thương phép (Valbrand còn 151).

Ví dụ khác: Vỏ Q Chưởng Bùa của Mirri: 70 + 28% × 60 = 86,8 → 104 ở Phế Liệu 10, 122 ở Phế Liệu 20; giá 5 − 25 → 0 mana. Lá R thì
không nhặt được.

## Luật của Vỏ

- Chỉ có một cách lấy Vỏ: chồng CHIÊU của Draw Phase (tự động từ 10/12/2026, không còn lựa chọn) ra **lá chiêu của Cinderclaw**. Hành động "Nhặt Vỏ" mỗi lượt cũ (vứt 1 lá trên tay,
  nhặt 1 lá trong mộ) đã bỏ (thầy 05/12/2026).
- Chỉ lấy **lá chiêu Q hoặc E** của bất kỳ tướng nào phe mình, **không bao giờ lấy R** (thầy chốt 30/11), trong mộ **phe mình**. Không ai
  chọn: luôn lấy lá đắt nhất (10/12/2026, Draw Phase tự động). Lá nhặt rời mộ (Phế Liệu bớt 1). Mộ không có lá Q hay E thì Cinderclaw rút chiêu như mọi tướng.
- Vỏ là lá đặc biệt trên tay: tính vào giới hạn tay 6 lá, **không** biến mất cuối lượt (khác lá tạm), không về mộ, bị Clasp cướp thì
  biến mất.
- Tung Vỏ: `origin: recycled`. Theo luật mượn: đọc max(Công, Phép) của Cinderclaw, sát thương thành phép, dùng số của chiêu gốc,
  nội tại của tướng gốc không chạy. **Bỏ mọi khống chế** (Choáng, Câm Lặng, Mù, Khiêu Khích, Say Mê...): engine bỏ qua khi
  `origin === "recycled"`, module không cần biết. Giá = giá gốc − {p1}, sàn 0.
- **Vỏ mạnh theo Phế Liệu:** sát thương, Khiên và hồi máu của Vỏ nhân (1 + {p2} × Phế Liệu), Phế Liệu đếm lúc Vỏ giải.

## Khi bị copy hoặc bị cướp

- **Mirri copy Ống Lửa hoặc Vỏ Dung Nham:** tạo 1 lá chiêu của **các tướng phe Mirri** vào mộ phe Mirri, rồi tính số theo Phế Liệu
  của phe Mirri.
- **Mirri copy Phun Trào:** tạo {r1} lá chiêu của **các tướng phe Mirri** vào mộ phe Mirri (ưu tiên chiêu mộ phe Mirri chưa có), rồi đánh
  cả bàn theo Phế Liệu của phe Mirri.
- **Clasp cướp Q, E, R của Cinderclaw:** tạo lá chiêu của các tướng phe Clasp vào mộ phe Clasp và đọc Phế Liệu theo mộ đó. Clasp cướp Vỏ thì Vỏ biến mất.
- Phế Liệu đọc mộ phe người tung, nên chiêu nào cũng chạy được ở tay ai cũng được (không cần danh sách loại trừ). Hệ số nhân của
  Vỏ chỉ là của Cinderclaw.

## Vì sao chọn Cinderclaw (why pick me)

1. **Mạnh dần, không trần.** Mộ chỉ đầy thêm; cuối ván R đánh cả bàn 160+, Vỏ mạnh thêm 70% ở 35 Phế Liệu.
2. **Rút chiêu thành chọn chiêu.** Tới lượt rút chiêu, Cinderclaw không phó mặc may rủi Q, E, R: hắn chọn đúng lá Q, E hay nhất của
   đồng đội trong mộ.
3. **Dùng lại Q, E hay của đồng đội, rẻ hơn.** Vỏ rẻ hơn 25 mana, nhiều chiêu thành miễn phí.
4. **Chiêu nào cũng nạp mộ.** Mộ còn trống cũng không sao: Q, E, R đều tạo lá chiêu của đội vào mộ trước, ưu tiên chiêu mộ chưa có,
   nên mỗi lá là thêm Phế Liệu và thêm một lựa chọn Vỏ, không tốn lá nào của bộ bài.

## Điểm yếu và cách khắc chế

- **Yếu đầu ván:** mộ trống, Q chỉ khoảng 30 mỗi mục tiêu, R khoảng 60 mỗi địch.
- **Lá vào mộ là ngẫu nhiên:** không chọn được chiêu nào được tạo. Lá tạo ra có thể là R (Vỏ không lấy R) hay chiêu yếu của đội, nên
  Phế Liệu tăng chắc nhưng lựa chọn Vỏ tốt thì không chắc; đội ít tướng trên sân thì ít chiêu để tạo, mộ nhanh có đủ mọi cặp.
- **Vỏ không có khống chế:** dùng lại chiêu Choáng của đồng đội chỉ còn phần sát thương.
- **Vỏ tùy may rủi:** Draw Phase tự động (10/12/2026): chỉ 50% lượt ra lá chiêu, và chia đều cho các tướng còn sống phe mình.
- **Máu 330, pháp sư:** hạ sớm trước khi mộ đầy. Clasp cướp Vỏ thì Vỏ biến mất.

## Code

Đã code (29/11/2026, làm lại 05/12/2026) trong `packages/shared/src/content/heroes/cinderclaw.ts`. Mọi số đọc từ
`BALANCE.cinderclaw` (không có bậc chiêu). Số lá Q, E, R tạo vào mộ là `q5`, `e5`, `r1` theo đơn vị X,Y (`rollCount`), qua
`fillGraveFor` (dùng `fillGrave`: cặp tướng + ô lấy từ các tướng phe người tung trên sân, `cardSlots`; bộ bài không bị đụng tới).
- Nội tại: `HeroDef.drawPick` (engine, 05/12/2026): `shellOptions` liệt kê lá Q/E trong mộ (mỗi chiêu một lá, đắt nhất trước), khi
  chồng CHIÊU ra lá của Cinderclaw, `drawHeroSkill` lấy lựa chọn đầu tiên; `takeShell` đưa lá đó lên tay thành Vỏ
  (`shell: true`, `discount` = `p1`). Danh sách rỗng thì engine rút chiêu như thường. Hành động `pickShell` cũ đã xóa.
- Hệ số Vỏ: `HeroDef.recycledPower` (engine, 05/12/2026) = `shellPower` = 1 + `p2` × Phế Liệu, nhân vào `amp` khi Vỏ giải.
- Engine có sẵn: `origin: "recycled"` (bỏ trạng thái có cờ `crowdControl`), lá Vỏ dùng xong biến mất. Lá E vừa tung đã nằm trong mộ
  nên cũng tính 1 Phế Liệu.
- Test trong `engine/engine.test.ts` (nhặt Vỏ ở Draw Phase, mộ không có Q/E, Vỏ nhân theo Phế Liệu, Q và E tạo lá vào mộ kể cả của tướng đã chết, Mirri copy Q, R).

## Art

Màu: đen đá, cam dung nham, đồng. Vỏ xoắn đá bazan nứt dung nham, ống khói đồng trên đỉnh, ống đồng quấn quanh vỏ, mắt trên cuống đeo kính bảo hộ, một càng giơ lên, càng kia cầm ống phun lửa buộc dây. Card: `art/crab/final/card.jpg`.
