# Clasp, the Brass Golem

Người máy đồng cổ chạy hơi nước, đỡ đòn cướp bài, vô hiệu chiêu giữa Chuỗi. Thay Blitzcrank của source cũ (`starci-league-2`, hero
`blitzcrank`): giữ cơ chế (Q cướp 1 lá trên tay đối thủ và kéo địch về đối diện, E Quick cướp và vô hiệu một chiêu giữa Chuỗi rồi
Choáng kẻ dùng, R Câm Lặng cả bàn và bắt đối thủ bỏ 2 lá, nội tại Phụ Tùng), tên, hình và chiêu là của mình. Vũ khí: một tay cẩu dài
với kẹp nam châm tròn.

**Lối chơi (bám kit cũ, cân bằng sau): thò tay vào bài địch.** Clasp không thắng bằng sát thương mà bằng **lá bài**: mỗi lá hắn cướp
là một lá đối thủ mất và một lá phe mình có thêm. Lá chiêu cướp được **giữ chiêu gốc**, Clasp tự tung nó (thầy chốt Q4): cướp được Shard
Bolt của Lirien thì Clasp bắn Mũi Pha Lê. Q hút 1 lá ngẫu nhiên; trúng lá của chính tướng bị nhắm thì kéo luôn tướng đó về trước mặt
Clasp. E là lá giữ trong tay chờ đối thủ xả chiêu lớn: kẹp quá tải giật đúng lá đó **giữa Chuỗi**, vô hiệu nó, đưa nó về tay Clasp và
Choáng kẻ dùng. R phóng điện cả bàn: mọi địch Câm Lặng, đối thủ bỏ 2 lá. Mỗi lá cướp được gắn thêm một **Phụ Tùng** lên thân đồng, Clasp
dày Giáp và Kháng mãi, nên càng cướp càng trâu và Q càng đau. Khác Solenne (E phản cả đòn đánh, gây sát thương): E của Clasp chỉ bắt
**chiêu**, nhưng bắt được chiêu nhắm **bất kỳ ai**, kể cả R nhắm cả phe, và lấy luôn lá đó.

Vai: **Đỡ đòn** · Máu 500 · Công 64 · Phép 0 · Giáp 34 · Kháng 33 · sát thương phép (như bản cũ). Lá trong bộ: 8 Q, 8 E, 2 R. Mana
trả từ bể chung (không còn "luôn chừa 30 mana", AUDIT A1). Luật chung: Q và E ngang sức (thầy, 02/12/2026; trước đó Q luôn yếu hơn E); không có trần tích lũy; số đếm và thời gian
theo đơn vị X,Y. Choáng hay Câm Lặng N lượt = N lượt của bên bị dính (hết ở cuối lượt đó).

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Phụ Tùng | | | | Khi tướng này cướp một lá (bằng Q hay E): đặt 1 dấu Phụ Tùng lên tướng này (không giới hạn). Liên tục: mỗi dấu Phụ Tùng trên tướng này cho nó +{p1} Giáp và +{p1} Kháng gốc. Khi tướng này bị hạ: mất {p2} số dấu Phụ Tùng (làm tròn xuống) |
| Q | Nam Châm Kẹp | thường | {q0} | 1 địch | Chỉ dùng khi đối thủ còn bài trên tay; chọn 1 tướng địch. Cướp 1 lá ngẫu nhiên trên tay đối thủ (thêm lá đó lên tay tướng này), rồi gây {q1 + q2 × Giáp + q3 × Kháng} sát thương phép cho tướng địch đã chọn. Nếu lá cướp là lá chiêu của chính tướng địch đó và nó còn sống: kéo nó về đường đối diện tướng này (đổi chỗ với kẻ đang đứng đó) |
| E | Kẹp Quá Tải | **Quick khi địch dùng một lá chiêu** (kể cả R) | {e0} | kẻ dùng chiêu | Nhanh: khi đối thủ dùng một lá chiêu (không phải đòn đánh; kể cả R): vô hiệu mắt xích đó, rồi cướp chính lá đó từ Mộ của đối thủ (thêm lá đó lên tay tướng này; lá tạm, lá Vỏ hay lá đã cướp không có trong Mộ thì không cướp được gì), rồi kẻ dùng chiêu bị Choáng {e1 + e2 × Máu tối đa} lượt |
| R | Xung Tĩnh Điện | thường | {r0} | mọi địch | Với mỗi tướng địch: gây {r1 + r2 × Máu tối đa} sát thương phép cho nó, rồi nó bị Câm Lặng {r3 + r4 × Kháng} lượt. Sau đó đối thủ bỏ {r5} lá ngẫu nhiên trên tay (không tính lá tạm) xuống Mộ của họ |

**Lá cướp (thầy chốt Q4, AUDIT A12):**
- Lá chiêu: vào tay Clasp, **giữ chiêu gốc**, Clasp tung nó (`origin: stolen`, luật mượn: Công/Phép đọc sức mạnh thích ứng của Clasp,
  sát thương thành sát thương phép của Clasp), trả mana từ bể phe Clasp theo giá gốc. Dùng xong lá biến mất (không vào mộ ai).
- Lá thường (Đánh thường, Vàng, Đồ): vào tay Clasp như lá thường của phe mình.
- Lá tạm (lá Q/E tạm của pháp sư): biến mất, vẫn tính là đã cướp (Clasp vẫn nhận Phụ Tùng).
- Tay phe Clasp đầy (10 lá): lá cướp được về mộ của chủ cũ.
- "Kéo về đối diện" (AUDIT): địch đổi đường với tướng phe nó đang đứng đối diện Clasp; đường đó có tướng phe nó đã chết thì không kéo.

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 500 / 64 / 0 / 34 / 33 | Chỉ số gốc |
| p1 | 2 | Giáp và Kháng mỗi Phụ Tùng |
| p2 | 0,5 | Phần Phụ Tùng mất khi bị hạ (một nửa, làm tròn xuống) |
| q0 | 25 | Mana của Q |
| q1 | 50 | Sát thương gốc của Q |
| q2 | 0,5 | Hệ số Giáp của Q |
| q3 | 0,5 | Hệ số Kháng của Q |
| e0 | 30 | Mana của E |
| e1 | 1 | Lượt Choáng gốc của E (X,Y) |
| e2 | 0,0006 | Lượt Choáng thêm mỗi điểm Máu tối đa (X,Y) |
| r0 | 60 | Mana của R |
| r1 | 40 | Sát thương gốc của R |
| r2 | 0,1 | Hệ số Máu tối đa của R |
| r3 | 1 | Lượt Câm Lặng gốc của R (X,Y) |
| r4 | 0,003 | Lượt Câm Lặng thêm mỗi điểm Kháng (X,Y) |
| r5 | 2 | Số lá đối thủ bỏ (X,Y) |

Khi code, các số này vào `BALANCE.clasp` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Số lấy theo file balance của Blitzcrank cũ (`blitzcrank.data.ts`). Đổi: Máu 490 → 500 (dải đỡ đòn V3). Bỏ "chừa 30 mana" (bể chung,
AUDIT A1); nội tại còn lại là Phụ Tùng của bản cũ.

Q yếu hơn E: Q 83,5 sát thương phép và 1 lá **ngẫu nhiên**. E không gây sát thương nhưng **huỷ nguyên một mắt xích** (có thể là R của
địch), lấy **đúng** lá đó và Choáng kẻ dùng 1,3 lượt. Buff Q thì đừng cho Q chọn lá.

## Ví dụ (chưa đồ)

Địch: Valbrand (Máu 450, Giáp 36, Kháng 30).

| Phụ Tùng | Giáp / Kháng | Q | Đòn vật lý vào Clasp | R Câm Lặng |
|---|---|---|---|---|
| 0 | 34 / 33 | 50 + 17 + 16,5 = 83,5 phép → **64** | còn 100 / 134 = **75%** | 1,1 lượt |
| 5 | 44 / 43 | 50 + 22 + 21,5 = 93,5 phép → **72** | còn **69%** | 1,13 lượt |
| 10 | 54 / 53 | 50 + 27 + 26,5 = 103,5 phép → **80** | còn **65%** | 1,16 lượt |

- E: Choáng 1 + 0,0006 × 500 = **1,3 lượt** (1 lượt chắc, 30% thêm lượt thứ 2).
- R: 40 + 0,1 × 500 = 90 phép, **69** lên Valbrand; Câm Lặng 1 + 0,003 × 33 = 1,099 lượt; đối thủ mất 2 lá.

**Chuỗi điển hình (lượt địch).** Lirien tung Mưa Pha Lê (R, 60 mana). Clasp trả lời E (30 mana): E giải quyết trước, mắt xích Mưa Pha Lê
bị vô hiệu, lá Mưa Pha Lê từ mộ Lirien về tay Clasp, Lirien Choáng 1,3 lượt, Clasp +1 Phụ Tùng. Lượt sau Clasp tung Mưa Pha Lê của
Lirien (trả 60 mana của bể mình), rồi Q hút thêm 1 lá.

## Khi bị copy hoặc bị cướp

- **Phụ Tùng là nội tại của Clasp:** chỉ Clasp nhận khi chính Clasp cướp lá. Chiêu mượn vẫn cướp lá, nhưng không ai nhận Phụ Tùng.
- **Lá cướp về tay người tung:** ai tung Nam Châm Kẹp hay Kẹp Quá Tải thì lá cướp vào tay người đó (lá đó chỉ người đó tung được).
- **Mirri copy Xung Tĩnh Điện:** trả {r0} + 20 = 80 mana; Câm Lặng mọi địch của Mirri (theo Kháng 34 của Mirri: 1,1 lượt), sát thương theo
  Máu tối đa 340 của Mirri: 40 + 34 = 74 phép, đối thủ của Mirri bỏ 2 lá.
- **Clasp cướp lá Clasp (gương):** chạy như mọi lá cướp; Clasp cướp nhận Phụ Tùng của chính hắn.
- **Cinderclaw tung lại từ mộ:** không có khống chế, nên Q vẫn cướp và gây sát thương nhưng **không kéo**, E vẫn vô hiệu và cướp nhưng
  **không Choáng**, R không Câm Lặng (vẫn sát thương và bỏ bài).

## Vì sao chọn Clasp (why pick me)

1. **Phản R mạnh nhất bàn.** E huỷ chiêu cuối của địch giữa Chuỗi, lấy lá về dùng, Choáng kẻ dùng.
2. **Chơi bằng bài địch.** Mỗi Q là đối thủ mất 1 lá, phe mình thêm 1 lá; lá chiêu cướp được dùng ngay với chiêu gốc.
3. **Càng cướp càng trâu.** Phụ Tùng không trần: Giáp và Kháng lên mãi, Q (theo Giáp và Kháng) đau dần.
4. **R phá lượt địch:** Câm Lặng cả bàn và bỏ 2 lá ngay trước lượt đối thủ định xả chiêu.

## Điểm yếu và cách khắc chế

- **E chỉ bắt chiêu:** đội sống bằng đòn đánh thường (Xạ thủ, Đấu sĩ) gần như không bị E ảnh hưởng.
- **Mồi E:** tung chiêu rẻ trước để Clasp tiêu E và mana, rồi mới tung R; ra đòn khi bể mana phe Clasp cạn.
- **Q cần đối thủ còn bài**, và lá cướp là ngẫu nhiên.
- **Sát thương thấp:** Clasp không hạ ai một mình; mất nửa Phụ Tùng khi bị hạ.
- **Câm Lặng, Choáng** trước lượt địch: Clasp bị khoá thì E không tung được.

## Code

Đã code (29/11): `packages/shared/src/content/heroes/clasp.ts`, số trong `BALANCE.clasp`, test ở `content/heroes/clasp.test.ts`.
- Phụ Tùng là stack `clasp.parts` trên Clasp, cộng thẳng {p1} vào Giáp và Kháng gốc; bị hạ thì trừ lại phần mất. Chỉ tính khi người
  cướp là Clasp.
- Lá chiêu cướp vào tay người tung với `heroId` = người tung, `stolen: true` (engine tung nó với `origin: stolen`, dùng xong biến mất).
  Lá thường vào tay như cũ; lá tạm biến mất. Tay đầy thì lá về mộ chủ cũ.
- Q: `oneEnemy`, giá là null khi tay đối thủ trống. Kéo bằng `pullToLane` về đường của người tung; lần tung `recycled` không kéo.
- E: Quick khi mắt xích trên cùng là chiêu của địch (không phải đòn đánh). Trả lời bằng `ctx.answer({ negate: true })`, rồi lấy
  **đúng lá đã đánh** ra mắt xích đó (`ChainLink.cardCid`, engine ghi khi `playSkill`) khỏi mộ của kẻ dùng về tay người tung, rồi
  Choáng kẻ dùng. Mắt xích đến từ lá tạm, Vỏ hay lá đã cướp thì lá không có trong mộ: vô hiệu và Choáng vẫn chạy, không cướp được gì
  (kể cả khi mộ có sẵn một lá cùng chiêu từ trước).
- R: bỏ bài là lá không tạm, chọn ngẫu nhiên bằng bộ sinh số của ván. Thời gian Choáng, Câm Lặng và số lá bỏ theo X,Y bằng `rollCount`.
- Chưa có: giới hạn "E 1 lần mỗi lượt" của bản cũ (bản mới không giới hạn số lá mỗi lượt).

## Art

Màu: đồng thiếc, đá nhạt, xanh ngọc. Cỗ máy cổ cao gầy (không tròn, không to bè), bốn chân nhện dài, đầu là mặt nạ trùm mũ không mặt với một khe sáng, lõi xanh trong lồng ngực hở, một tay cẩu dài với kẹp nam châm tròn. Không xích, không móc, không nắm đấm (owner: khác Blitzcrank; không phải tắc kè). Card: `art/clasp/final/card.jpg`.
