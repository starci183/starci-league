# Borvik, the Glacier Bear

Gấu trắng chiến binh, đỡ đòn thay đồng đội. Thay Braum của source cũ (`starci-league-2`, hero `braum`): giữ cơ chế và số của Braum,
tên, hình và chiêu là của mình. Vũ khí: khiên sông băng khổng lồ.

**Lối chơi (bám kit cũ, cân bằng sau): "đứng sau tôi".** Borvik không giết ai; hắn làm cho đồng đội không chết và làm cho đòn của đồng
đội thành khống chế. Q ném băng đặt **Dấu Băng**; đồng minh khác đánh trúng kẻ mang dấu là nó bị **Choáng**. Khi địch nhắm **đúng một**
đồng minh khác, E kéo cả đòn đó sang Borvik: hắn chỉ chịu 60% và có Khiên. Mỗi đòn đánh thường địch đánh vào hắn cho thêm **Song Giáp**,
không trần: càng bị đánh càng cứng, Khiên E càng dày. R đập khiên xuống đất, Choáng cả bàn địch.

Vai: **Đỡ đòn** (đánh thường 100% Công, kẻ đối diện) · Máu 500 · Công 64 · Phép 0 · Giáp 35 · Kháng 34. Lá trong bộ: 8 Q, 8 E, 2 R.
Mana trả từ bể chung. Luật chung: Q luôn yếu hơn E; không có trần tích lũy; một lượt Choáng = một lượt của bên bị Choáng.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Frostmark · Twin Armor | | | Khi một tướng đồng minh **khác** người đặt gây sát thương cho tướng địch mang **Dấu Băng**: bỏ dấu đó, rồi nếu nó còn sống, nó bị **Choáng {p1} lượt**, rồi nếu người đặt là tướng này: đặt **{p2}** dấu Song Giáp lên tướng này (không giới hạn). Khi một đòn đánh thường của đối thủ trúng tướng này: đặt **{p3}** dấu Song Giáp lên tướng này (không giới hạn). Liên tục: mỗi dấu Song Giáp: tướng này **+{p4} Giáp và +{p4} Kháng**. Khi tướng này bị hạ: mất **{p5}** số dấu Song Giáp. |
| Q | Glacier Toss | thường | {q0} | 1 địch | Chọn 1 tướng địch; gây {q1 + q2 × Máu tối đa} sát thương phép cho nó, rồi nếu nó còn sống, đặt **Dấu Băng {q3} lượt** lên nó. |
| E | Bulwark | **Quick khi đúng một đồng minh khác bị nhắm** (đòn đánh, hoặc chiêu 1 địch / kẻ đối diện) | {e0} | đòn đang nhắm | Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chọn đúng 1 tướng làm mục tiêu và tướng đó là đồng minh khác tướng này: chuyển đòn đó sang tướng này và chỉ chịu **{e1}** sát thương của nó; đặt **{e5}** dấu Song Giáp lên tướng này (không giới hạn), rồi tướng này nhận {e2 + e3 × Máu tối đa + e4 × Giáp} Khiên (trước khi đòn tới). |
| R | Avalanche | thường | {r0} | mọi địch | Mọi tướng địch; gây {r1 + r2 × Máu tối đa} sát thương phép cho từng tướng địch, rồi tướng đối diện tướng này bị **Choáng {r3} lượt**, các tướng địch khác bị **Choáng {r4} lượt**. |

**Dấu Băng** là trạng thái mới, nằm trên địch mang dấu và ghi **người đặt** (luật mượn 5): chỉ đồng minh của người đặt mới kích được,
người đặt tự đánh thì dấu giữ nguyên. Dấu là khống chế chậm, nên lá tái chế (Vỏ của Cinderclaw) không đặt dấu.

**Bỏ "luôn chừa 25 mana cho E"** của kit cũ: mana là bể chung cả đội, nên giữ 25 mana trong bể cho lượt địch là lựa chọn của cả đội,
không phải luật của chiêu.

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 500 / 64 / 0 / 35 / 34 | Chỉ số gốc (Máu cũ 485, nâng lên đáy dải đỡ đòn) |
| p1 | 1 | Số lượt Choáng khi Dấu Băng kích |
| p2 | 2 | Song Giáp Borvik nhận khi dấu của hắn kích |
| p3 | 1 | Song Giáp mỗi đòn đánh thường của địch trúng Borvik |
| p4 | 1,5 | Giáp và Kháng mỗi Song Giáp |
| p5 | 50% | Phần Song Giáp mất khi bị hạ |
| q0 | 25 | Mana của Q |
| q1, q2 | 65, 0,1 | Q: sát thương gốc, hệ số Máu tối đa (q1 60 → 65 ở lượt cân bằng 29/11, xem docs/BALANCE.md) |
| q3 | 2 | Q: số lượt Dấu Băng |
| e0 | 25 | Mana của E |
| e1 | 60% | E: phần sát thương Borvik chịu thay |
| e2, e3, e4 | 40, 0,06, 0,5 | E: Khiên gốc, hệ số Máu tối đa, hệ số Giáp |
| e5 | 2 | E: Song Giáp nhận |
| r0 | 55 | Mana của R |
| r1, r2 | 50, 0,08 | R: sát thương gốc, hệ số Máu tối đa |
| r3 | 2 | R: số lượt Choáng kẻ đối diện |
| r4 | 1 | R: số lượt Choáng các địch khác |

Khi code, các số này vào `BALANCE.borvik` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Số lấy theo `braum.data.ts` cũ. Đổi so với kit cũ: Máu 485 thành 500 (dải đỡ đòn); Choáng của dấu và R cũ là số lẻ theo Giáp
(1 + 0,3% Giáp, 1 + 0,4% Giáp, 0,4 + 0,3% Giáp đơn vị), nay là số lượt tròn theo AUDIT (dấu 1, R kẻ đối diện 2, các địch khác 1).

Q yếu hơn E: cùng 25 mana. Q 115 sát thương phép kèm một dấu. E xoá trọn một đòn khỏi đồng minh (cả sát thương lẫn khống chế), Borvik
chỉ chịu 60% của nó sau Giáp và Khiên 89, thêm 2 Song Giáp.

## Ví dụ (chưa đồ)

Borvik Máu 500, Giáp 35, chưa có Song Giáp.

- **Q** lên Valbrand (Kháng 30): 65 + 0,1 × 500 = 115 phép, sau Kháng 115 × 100 / 130 = 88,5, **88**. Valbrand mang Dấu Băng 2 lượt.
  Pyrra phe Borvik bắn Valbrand một phát: Valbrand **Choáng 1 lượt**, dấu mất, Borvik +2 Song Giáp (Giáp 38, Kháng 37).
- **E:** Mirri dùng Q Hex Palm (125 phép) vào Lirien. Borvik nối E: +2 Song Giáp trước (Giáp 38, Kháng 37), rồi Khiên
  40 + 0,06 × 500 + 0,5 × 38 = **89**. Đòn chuyển sang Borvik: 125 × 60% = 75, qua Kháng 37: 75 × 100 / 137 = 54,7, **55**, Khiên đỡ
  hết. Lirien không mất gì. Nếu đòn bị kéo có Choáng hay Câm Lặng, Borvik chịu thay (xem Code).
- **E đỡ đòn đánh thường:** Valbrand chém Lirien (75 vật lý). Borvik chịu 75 × 60% = 45, qua Giáp 38 còn **33**, và đòn đánh thường
  đó cũng cho +1 Song Giáp.
- **Song Giáp cuối ván:** bị đánh thường 20 lần và kích dấu 5 lần = 30 Song Giáp: Giáp 35 + 45 = **80**, Kháng **79**. Khiên E thành
  40 + 30 + 40 = 110, và đòn chuyển sang chỉ còn 60% × 100 / 180 = 33% sát thương gốc.
- **R:** mọi địch 50 + 0,08 × 500 = 90 phép, qua Kháng 30 còn **69**. Kẻ đối diện Choáng 2 lượt, 4 địch còn lại Choáng 1 lượt.

## Khi bị copy hoặc bị cướp

- **Mirri copy Avalanche:** kẻ đối diện **Mirri** bị Choáng {r3} lượt, các địch khác {r4} lượt; sát thương đọc Máu tối đa của Mirri,
  nhân 1,2 của Copycat, thành sát thương phép (đã là phép).
- **Clasp cướp Glacier Toss:** Dấu Băng ghi Clasp là người đặt, nên đồng minh của **Clasp** (trừ Clasp) kích Choáng. Không ai nhận
  Song Giáp.
- **Clasp cướp Bulwark:** Clasp kéo đòn nhắm một đồng minh của Clasp sang chính mình, chịu {e1}, Khiên theo Máu và Giáp của Clasp.
  Không ai nhận Song Giáp.
- **Cinderclaw dùng Vỏ:** không khống chế, nên Q tái chế chỉ gây sát thương (không đặt dấu), R tái chế chỉ gây sát thương. E tái
  chế vẫn kéo đòn và có Khiên.
- **Song Giáp là nội tại của Borvik:** chỉ Borvik tích, chỉ Borvik được cộng Giáp và Kháng.

## Vì sao chọn Borvik (why pick me)

1. **Bảo kê carry.** Sát thủ dồn Lirien hay Pyrra là Borvik kéo cả đòn sang mình, kể cả Choáng, Câm Lặng của đòn đó.
2. **Càng bị đánh càng cứng.** Song Giáp không trần; cuối ván Giáp và Kháng gấp đôi, Khiên E dày hơn.
3. **Biến đòn đồng đội thành khống chế.** Một Q và một phát bắn của xạ thủ là địch mất lượt.
4. **R Choáng cả bàn:** mở giao tranh hoặc cứu một pha thua.

## Điểm yếu và cách khắc chế

- **E chỉ đỡ đòn nhắm đúng một người:** chiêu mọi địch (Lirien R, Cinderclaw R) hay nhiều địch không bị kéo.
- **Borvik chịu cả khống chế của đòn bị kéo:** kéo một chiêu Choáng là Borvik bị Choáng, mất E cho đòn sau.
- **Câm Lặng Borvik** (Valbrand Q) trước khi dồn carry: E không nối được.
- **Sát thương thấp:** cả bộ chiêu theo Máu tối đa, cần đồ Máu và Giáp. Dấu Băng cần đồng đội đánh mới kích.
- **Ăn bể chung:** E 25 mana mỗi lần đỡ; đội tiêu sạch bể trong lượt mình là Borvik không đỡ được.

## Code

Đã code (29/11/2026) trong `packages/shared/src/content/heroes/borvik.ts`, mọi số đọc từ `BALANCE.borvik`, test ở
`content/heroes/borvik.test.ts`.
- **Dấu Băng** là trạng thái `borvik.frostmark` trên địch, `sourceUid` = người đặt. Hook `onEvent` của chính trạng thái nghe
  `damageDealt` lên kẻ mang: nguồn cùng phe người đặt và không phải người đặt thì gỡ dấu, Choáng {p1} lượt (`stun`), và Song Giáp {p2}
  chỉ khi người đặt là Borvik. Vì hook nằm trên kẻ mang, dấu vẫn kích khi Borvik đã bị hạ (như kit cũ). Trạng thái gắn cờ
  `crowdControl`, nên Vỏ của Cinderclaw không đặt dấu.
- **Song Giáp** là stack `borvik.twinArmor`, cộng thẳng vào Giáp và Kháng gốc (như Hồn của Mordrek); bị hạ thì trừ lại phần mất.
  Đòn đánh thường bị E kéo sang Borvik cũng tính.
- **Bulwark** chơi được khi mắt xích trên cùng là của địch, chọn đúng một tướng (`topLinkIsSingleTarget`) và tướng đó là đồng minh khác
  của người tung (`aimedAtSide`). Module gọi `ctx.answer({ damageScale: e1, reflect: 0, redirect: true })`, rồi Song Giáp và Khiên
  (Khiên tới trước đòn vì câu trả lời giải trước).
- **Khác kit cũ (do engine):** `redirect` chuyển **cả** mắt xích sang Borvik, nên Choáng hay Câm Lặng của đòn đó rơi vào Borvik thay vì
  bị huỷ hẳn như Braum cũ và AUDIT. Muốn huỷ khống chế thì engine cần cờ "redirect chỉ sát thương". Luật Khiêu khích của vai Đỡ đòn
  (lá đánh thường của xạ thủ địch phải đánh đỡ đòn sống, nhắm được) nay có trong engine (`attackTargets`).
- **Lỗi engine đang chặn một phần E:** với chiêu `opposite` (Valbrand Q, Mordrek Q/E/R, Mirri E...), `resolveLink` đổi `targetUids`
  sang Borvik nhưng `resolveSkill` lại gọi `pickTargets` và chọn lại kẻ đối diện, nên đòn vẫn trúng đồng minh (chỉ còn 60%, Borvik vẫn
  có Khiên). Đòn đánh thường và chiêu `oneEnemy` thì chuyển đúng (có test). Cần sửa trong `engine/` (không thuộc phần việc này): khi
  mắt xích có `mod.redirect`, giữ nguyên mục tiêu là Borvik thay vì chọn lại theo `opposite`.
- Test (`borvik.test.ts`): Q đặt dấu và đồng minh kích Choáng, Borvik tự đánh không kích; dấu của kẻ cướp giúp đồng minh kẻ cướp, Vỏ
  không đặt dấu; E chuyển chiêu `oneEnemy` và đòn đánh thường sang Borvik ở 60% kèm Khiên 89; E không dùng được khi Borvik bị nhắm;
  Song Giáp từ đòn đánh thường, bị hạ mất nửa; R Choáng kẻ đối diện 2 lượt, địch khác 1 lượt.

## Art

Màu: trắng, xanh băng, nâu da. Gấu trắng to lớn mặc giáp lông, cầm khiên sông băng khổng lồ. Card: `art/borvik/final/card.jpg`.
