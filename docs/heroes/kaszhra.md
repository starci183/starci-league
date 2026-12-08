# Kaszhra, the Leaf Reaper

Bọ ngựa lá, sát thủ săn mục tiêu bị Cô Lập. Thay Kha'Zix của source cũ (`starci-league-2`, hero `khazix`), theo luật V3 thầy đã
chốt cho Kha'Zix: Cô Lập chỉ là trạng thái do chiêu gắn (không theo đường), E chọn 1 địch bất kỳ và không đổi đường, R gắn Cô Lập
lên kẻ đối diện.

**Lối chơi (đề xuất, chờ thầy chốt): tách con mồi khỏi đàn rồi chém.** Kẻ bị **Cô Lập** không nhận được gì từ đồng đội: không Khiên,
không hồi máu, không buff, không ai hứng đòn thay. Kaszhra gắn Cô Lập bằng ba cách: nội tại thử lên kẻ đối diện mỗi đầu lượt, E
Vồ Mồi gắn chắc lên **bất kỳ** địch nào, R gắn lên kẻ đối diện. Q và đòn đánh thường chỉ chém kẻ đối diện, nhưng chém kẻ Cô Lập đau
hơn nhiều. Vậy mỗi lượt Kaszhra chọn: Cô Lập kẻ trước mặt để tự hạ nó, hay dùng E Cô Lập pháp sư hàng sau để cả đội dồn mà trợ thủ
địch không cứu được. Khi bị nhắm, R Màn Lá cho nàng lặn vào lá: né đúng đòn đó, Tàng Hình, và nhận một lá Lá Gặt miễn phí để
trả đũa lượt sau.

Vai: **Sát thủ** (đánh thường 200% Công, kẻ đối diện) · Máu 320 · Công 80 · Phép 0 · Giáp 28 · Kháng 28. Lá trong bộ: 8 Q, 8 E, 2 R.
Mana trả từ bể chung. Luật chung: Q và E ngang sức (thầy, 02/12/2026; trước đó Q luôn yếu hơn E); không có trần tích lũy; số đếm theo đơn vị X,Y.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Con Mồi Lạc Đàn | | | Trong Standby Phase của bạn: nếu tướng đối diện tướng này đang Tàng Hình, nó mất Tàng Hình rồi bị Cô Lập {p6} lượt; nếu không, nó có **{p1}** bị Cô Lập {p6} lượt, thêm **{p2}** nếu nó không có Khiên và không có buff nào, thêm **{p3}** nếu nó đang dính hiệu ứng xấu.<br>Liên tục: đòn đánh thường của tướng này lên một tướng địch đang Cô Lập gây thêm **{p4 + p5 × Công}** sát thương vật lý |
| Q | Lá Gặt | thường | {q0} | kẻ đối diện | Chọn tướng đối diện tướng này; gây {q1 + q2 × Công} sát thương vật lý cho nó, thêm {q3 + q4 × Công} nếu nó đang Cô Lập (ai gắn cũng được) |
| E | Vồ Mồi | thường | {e0} | 1 địch | Chọn 1 tướng địch; nó bị Cô Lập {e3} lượt, rồi gây {e1 + e2 × Công} sát thương vật lý cho nó. Tối đa {e4} lần mỗi lượt |
| R | Màn Lá | **Quick khi Kaszhra bị nhắm** | {r0} | bản thân | Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chọn tướng này làm mục tiêu: tướng này né mắt xích đó (bị bỏ khỏi mục tiêu của nó), rồi tướng này Tàng Hình {r1} lượt, rồi tướng đối diện tướng này (không có thì 1 tướng địch ngẫu nhiên) bị Cô Lập {r2} lượt, rồi thêm 1 lá Lá Gặt tạm giá {r3} mana lên tay bạn. Nếu lá này là lá R của chính tướng này: nó không xuống Mộ mà được xáo vào {r4} lá trên cùng Bộ bài |

**Lá Lá Gặt tạm ("Q miễn phí"):** là đúng chiêu Q Lá Gặt (số đọc từ `BALANCE.kaszhra`), giá {r3} mana, lên tay **người tung R**.
Lá tồn tại tới hết **lượt kế tiếp của phe người tung** (R tung trong lượt đối thủ thì lá sống qua lượt mình; tung trong lượt mình thì
tới hết lượt đó), rồi biến mất, không vào mộ. Không tính vào giới hạn tay, không bỏ được, không ghép được.

## Trạng thái mới

| Trạng thái | Id | Hiệu ứng |
|---|---|---|
| **Cô Lập** | `isolated` | Có nguồn (`sourceUnitId`, ai gắn). Trong thời gian Cô Lập, kẻ mang **không nhận hiệu ứng có lợi từ đồng minh**: chiêu và nội tại của tướng khác cùng phe không chọn được nó, và bỏ qua nó khi trúng cả đội (không Khiên, không hồi máu, không buff, không hứng đòn thay, không đổi chỗ). Chiêu, nội tại, đồ của chính nó và phép bổ trợ vẫn chạy. Là hiệu ứng xấu, gỡ được như mọi hiệu ứng xấu. **Không phải khống chế** (`crowdControl: false`): không chặn hành động. Gắn lại thì làm mới thời gian, không cộng dồn. Phần thưởng sát thương không nằm trong trạng thái mà ghi trên từng chiêu (Q Lá Gặt, nội tại) |
| **Tàng Hình** | `stealth` | Có nguồn. Kẻ mang **không bị địch chọn làm mục tiêu đơn**: `opposite`, `oneEnemy`, `upToEnemies(n)` và đòn đánh thường bỏ qua nó; mắt xích đã nhắm nó mà giải quyết sau khi nó Tàng Hình thì bỏ nó khỏi mục tiêu (luật kiểm lại mục tiêu của chuỗi). Chiêu `allEnemies` vẫn trúng. **Mất ngay khi kẻ mang gây sát thương** (đòn hay chiêu), hoặc hết {r1} lượt. Là hiệu ứng có lợi |

Một lượt = một lượt của bên chịu trạng thái, hết ở cuối lượt đó. Cô Lập 1 lượt gắn trong lượt Kaszhra thì kéo qua hết lượt kế của
đối thủ: trợ thủ địch không cứu được con mồi cả lượt họ.

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 320 / 80 / 0 / 28 / 28 | Chỉ số gốc |
| p1 | 25% | Tỉ lệ Cô Lập gốc lên kẻ đối diện đầu lượt |
| p2 | 30% | Thêm khi nó không có Khiên hay buff |
| p3 | 30% | Thêm khi nó đang dính hiệu ứng xấu |
| p4, p5 | 15, 0,2 | Sát thương thêm của đòn đánh thường lên kẻ Cô Lập: gốc, hệ số Công |
| p6 | 1 | Số lượt Cô Lập của nội tại |
| q0 | 15 | Mana của Q |
| q1, q2 | 40, 0,6 | Q: sát thương gốc, hệ số Công |
| q3, q4 | 30, 0,4 | Q: sát thương thêm lên kẻ Cô Lập, gốc và hệ số Công |
| e0 | 30 | Mana của E |
| e1, e2 | 80, 1,0 | E: sát thương gốc, hệ số Công |
| e3 | 1 | E: số lượt Cô Lập |
| e4 | 1 | E: số lần tối đa mỗi lượt |
| r0 | 50 | Mana của R |
| r1 | 1 | R: số lượt Tàng Hình |
| r2 | 1 | R: số lượt Cô Lập lên kẻ đối diện |
| r3 | 0 | R: giá mana của lá Lá Gặt tạm |
| r4 | 5 | R: lá R mới xáo vào trong số này lá trên cùng bộ bài |

Khi code, các số này vào `BALANCE.kaszhra` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.
Số đầu lấy theo file balance của Kha'Zix cũ (`khazix.data.ts`: tỉ lệ 25/30/30, R 1 lượt và 5 lá); Giáp, Kháng đưa vào dải V3; Q, E
đặt lại để Q luôn yếu hơn E.

Q yếu hơn E: Q 88 sát thương, lên kẻ Cô Lập 150; E 160 và tự gắn Cô Lập. Q rẻ hơn (15 so với 30) nhưng chỉ chém kẻ đối diện. Sửa
số thì giữ q1 + q3 + (q2 + q4) × Công < e1 + e2 × Công.

## Ví dụ (Công 80, chưa đồ, chưa tính Giáp)

- Đòn đánh thường: 200% × 80 = 160; lên kẻ Cô Lập 160 + 15 + 0,2 × 80 = **191**.
- Q: 40 + 0,6 × 80 = **88**; lên kẻ Cô Lập 88 + 30 + 0,4 × 80 = **150**.
- E: 80 + 1,0 × 80 = **160**, mục tiêu Cô Lập 1 lượt.
- Tỉ lệ nội tại: kẻ đối diện không Khiên, không hiệu ứng xấu: 25% + 30% = 55%. Đang Rã Giáp mà không Khiên: 85%. Có Khiên của
  trợ thủ và không hiệu ứng xấu: chỉ 25%.

**Hạ kẻ đối diện trong một lượt** (pháp sư địch 320 Máu, trợ thủ địch định Khiên cho nó): E Vồ Mồi lên nó (160, Cô Lập, Khiên của
trợ thủ giờ bỏ qua nó) → Q 150 → lá Đánh thường tặng 191. Tổng 160 + 150 + 191 = **501**, 45 mana. Nội tại trúng từ đầu lượt thì tiết
kiệm được E: Q 150 + đánh thường 191 = 341, chỉ 15 mana.

**Đánh dấu cho cả đội:** E lên trợ thủ hàng sau (không phải kẻ đối diện): 160 và Cô Lập tới hết lượt kế của đối thủ. Pyrra, Mordrek
phe mình dồn vào nó; hồi máu của Seluna hay Khiên của Malus phe địch không chạm được nó.

**R phản đòn:** Pyrra tung R Màn Kết Rực Rỡ (60 mana) nhắm Kaszhra. Kaszhra nối chuỗi Màn Lá (50 mana): nàng bị bỏ khỏi mục tiêu,
chiêu không còn ai, Pyrra mất 60 mana và lá R. Kaszhra Tàng Hình tới hết lượt kế của mình (mất khi nàng chém), kẻ đối diện bị Cô
Lập, nàng có lá Lá Gặt 0 mana. Lượt sau: Lá Gặt 150 + đánh thường 191 + E 160 lên kẻ đối diện.

## Khi bị copy hoặc bị cướp

- **Mirri copy Màn Lá** (Bắt Chước chỉ copy kẻ đối diện, nên kẻ đối diện Mirri là Kaszhra): Mirri trả {r0} + 20 = 70 mana. Bắt Chước
  luôn Quick, nên Mirri tung được cả khi không ai nhắm nàng; có mắt xích nhắm Mirri thì nàng né mắt xích đó, không có thì bỏ qua phần
  né. Mirri Tàng Hình {r1} lượt, **Kaszhra (kẻ đối diện Mirri) bị Cô Lập**, Mirri nhận **1 lá Lá Gặt tạm giá {r3}**, sống tới hết
  lượt kế của phe Mirri. **"Q miễn phí" là Q của Kaszhra, không phải Q của Mirri.** Mirri tung lá đó theo luật mượn: đọc max(Công,
  Phép) = 62, sát thương thành phép: 40 + 0,6 × 62 = 77, lên Kaszhra đang Cô Lập thêm 30 + 0,4 × 62 = 55, tổng **132**, nạp vào Gương.
  Phần xáo lá R vào bộ **không chạy** (lá Bắt Chước vào mộ như thường; bộ Mirri không nhận lá R của Kaszhra).
- **Clasp cướp Q/E:** Lá Gặt chém kẻ đối diện **Clasp**, vẫn thêm sát thương nếu kẻ đó Cô Lập (ai gắn cũng được). Vồ Mồi chọn 1 địch
  của Clasp, chém và gắn Cô Lập (nguồn là Clasp). Trả mana từ bể phe Clasp theo giá gốc.
- **Cinderclaw tái chế Q/E** (lá phe mình trong mộ): Cô Lập **không phải khống chế**, nên Vồ Mồi tái chế vẫn gắn Cô Lập. Lá R của
  Kaszhra không bao giờ vào mộ, nên không bị tái chế.
- **Nội tại chỉ cho Kaszhra:** tỉ lệ Cô Lập đầu lượt, làm lộ kẻ Tàng Hình đối diện, và sát thương thêm của đòn đánh thường.

## Vì sao chọn Kaszhra (why pick me)

1. **Cắt đội địch làm đôi.** Cô Lập tắt mọi Khiên, hồi máu, hứng đòn của đồng minh lên con mồi: khắc chế thẳng Seluna, Malus,
   Zephyra, Borvik.
2. **Dồn một người rất nhanh.** E + Q + một lá Đánh thường là khoảng 500 sát thương lên kẻ đối diện trong một lượt.
3. **E với tới mọi địch.** Không đổi đường, không cần đứng trước mặt: E chọn ai thì người đó thành mục tiêu của cả đội.
4. **R làm đối thủ phí lượt.** Né đúng chiêu lớn nhắm mình, đối thủ mất mana và lá; Kaszhra được Tàng Hình, Cô Lập kẻ đối diện và
   một Q 0 mana. Lá R quay lại gần đầu bộ, nên dùng lại được.

## Điểm yếu và cách khắc chế

- **Q và đòn đánh chỉ chém kẻ đối diện:** đối thủ đặt tướng trâu trước mặt Kaszhra (Borvik, Clasp) là nàng chỉ còn E.
- **Nội tại là xác suất:** kẻ đối diện có Khiên thì chỉ 25%. Che Khiên trước lượt Kaszhra.
- **R chỉ dùng khi bị nhắm:** nhắm nàng bằng chiêu rẻ (Q 15 mana) để mồi R 50 mana, giữ chiêu lớn cho lượt sau. Chiêu `allEnemies`
  vẫn trúng nàng khi Tàng Hình.
- **Máu 320, Giáp 28:** Choáng hay Câm Lặng trước lượt nàng là mất cả combo. Gỡ hiệu ứng xấu thì con mồi hết Cô Lập.

## Code

Đã code: `packages/shared/src/content/heroes/kaszhra.ts`, số ở `BALANCE.kaszhra`, test ở `kaszhra.test.ts`.

- Trạng thái `isolated` (Cô Lập, cờ `blocksAllyHelp`, `harmful`, không phải khống chế) và `stealth` (Tàng Hình, cờ `untargetable`, tự
  gỡ khi kẻ mang gây sát thương: `onEvent` `damageDealt`, `removeStatus`) nằm trong file của Kaszhra, đăng ký ở `content/index.ts`.
  Nguồn lưu ở `sourceUid`.
- Nội tại: `turnStart` phe mình, tung xác suất bằng `random` có seed; kẻ đối diện Tàng Hình thì bị lộ và chắc chắn Cô Lập;
  `beforeHitDealt` cộng {p4 + p5 × Công} vào mỗi đòn đánh thường (hit không có `skillId`) lên kẻ Cô Lập. Hiệu ứng xấu là trạng thái
  có nhãn `harmful: true` của engine, mọi trạng thái khác là buff.
- Q chém kẻ đối diện, cộng thêm nếu nó Cô Lập (ai gắn cũng được). E chọn 1 địch, gắn Cô Lập rồi chém; giới hạn {e4} lần mỗi lượt
  bằng stack trên người tung (`kaszhra.pounceTurn` = `turnsTaken`, `kaszhra.pounceCount`), hết lượt thì giá trả về null.
- R: Quick, chỉ chơi được khi Kaszhra bị nhắm (`targetedNow`); người mượn (Mirri copy) tung lúc nào cũng được. Né bằng
  `ctx.answer({ damageScale: 1, reflect: 0, exclude: [người tung] })`: **chỉ người tung rời khỏi mục tiêu** của mắt xích được trả lời
  (chiêu "mọi tướng địch" vẫn trúng đồng minh). Tàng Hình {r1}, Cô Lập kẻ đối diện {r2} (không có thì 1 địch ngẫu nhiên), lá Leaf
  Reap tạm (`temp`, `discount` = q0 − r3, nên giá {r3}). Lá tạm theo luật engine: biến mất cuối lượt phe người tung, nên tung R
  trong lượt đối thủ thì lá sống qua lượt mình, đúng như sheet. Lá R tự tung (`origin: own`, Kaszhra) được lấy khỏi mộ và chèn ngẫu
  nhiên vào {r4} lá trên cùng bộ.

Lệch so với sheet (giới hạn engine hiện tại):
- **Cô Lập chỉ chặn hồi máu và Khiên từ đồng minh** (engine đọc `blocksAllyHelp` trong `healUnit`/`shieldUnit`). Chọn `oneAlly`, buff
  (status) từ đồng minh, hứng đòn thay, đổi chỗ chưa bị chặn.
- **Mirri copy Màn Lá:** copy không có mắt xích để trả lời nên không né được, kể cả khi đang bị nhắm. Lá Lá Gặt tạm của Mirri
  tung như lá của chính Mirri (`origin: own`), nên đọc Công của Mirri (62) và gây vật lý, không theo luật mượn max(Công, Phép) → phép.

Hình mẫu: `art/kaszhra/ref-owner.jpg`.

## Art

Màu: xanh lá, kem. Đúng 2 càng liềm, 4 chân. Card: `art/kaszhra/final/card.jpg`.
