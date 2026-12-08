# Mordrek, the Gravedigger

Người giữ mộ thây ma, cầm xẻng lớn và đèn hồn. Thay Yorick của source cũ (`starci-league-2`, hero `yorick`).

**Lối chơi (đề xuất, chờ thầy chốt): đào mộ bộ bài đối thủ.** Mỗi nhát xẻng trúng kẻ đối diện đốt lá trên cùng bộ bài đối thủ xuống
mộ của họ; mỗi lá đốt thành **Hồn** trong đèn của Mordrek, làm hắn to dần mãi (không trần). Mordrek có **hai đường thắng**:
- **Cạn bài:** đối thủ tới lượt rút mà bộ hết là thua. Mordrek đốt khoảng 5 lá mỗi lượt (Q đốt 3,0 lá), cộng đốt của R: ván dài thì bộ đối thủ hết trước.
- **Hồn:** Hồn thành Công và Máu vĩnh viễn, và R chém kèm sát thương chuẩn theo số Hồn.

Khác Cinderclaw: Cinderclaw dùng lại mộ **phe mình**; Mordrek đào bộ bài **đối thủ**. Hai con gặp nhau thì có tương tác: Mordrek đốt bài
đối thủ là **nuôi Phế Liệu** cho Cinderclaw phe kia, nên đội có Cinderclaw là khắc chế mềm của Mordrek.

Vai: **Đấu sĩ** (đánh thường 100% Công, nút Đánh không cần lá 66% mỗi lượt) · Máu 450 · Công 70 · Giáp 34 · Kháng 30 (chờ chốt).
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung. Luật chung: Q và E ngang sức (thầy, 02/12/2026; trước đó Q luôn yếu hơn E); không có trần tích lũy.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Thuế Mộ | | | | Liên tục: mọi chiêu của tướng này chỉ chọn tướng đối diện tướng này. Khi tướng này đánh thường gây sát thương cho một tướng địch: đốt {p1} lá trên cùng Bộ bài của đối thủ xuống Mộ của họ, rồi đặt dấu Hồn lên tướng này (không giới hạn): {p2} dấu cho mỗi lá đốt, {p3} dấu nếu lá đó là lá chiêu. Mỗi dấu Hồn trên tướng này: +{p4} Công và +{p5} Máu tối đa. Khi tướng này bị hạ: mất {p6} số dấu Hồn |
| Q | Nhát Xẻng | thường | {q0} | kẻ đối diện | Chọn tướng đối diện tướng này; gây {q2 + q3 × Công} sát thương vật lý cho nó, rồi đốt {q1} lá trên cùng Bộ bài của đối thủ xuống Mộ của họ và đặt dấu Hồn lên tướng này như nội tại. Tướng này hồi {q4} Máu cho mỗi dấu Hồn vừa nhận |
| E | Chôn Vùi | **Quick khi Mordrek bị nhắm** | {e0} | kẻ đối diện | Nhanh: khi một chiêu hoặc đòn đánh của đối thủ chọn tướng này làm mục tiêu: chọn tướng đối diện tướng này; gây {e2 + e3 × Công} sát thương vật lý cho nó và nó bị Rã Giáp {e4} lượt, rồi đốt {e1} lá trên cùng Bộ bài của đối thủ xuống Mộ của họ và đặt dấu Hồn như nội tại, rồi tướng này nhận {e5} + {e6} × số dấu Hồn Khiên |
| R | Lễ Tiễn Đưa | thường | {r0} | kẻ đối diện | Chọn tướng đối diện tướng này; đốt {r1} lá trên cùng Bộ bài của đối thủ xuống Mộ của họ và đặt dấu Hồn như nội tại, rồi gây {r2 + r3 × Công} sát thương vật lý cho nó; nếu nó còn sống và tướng này có dấu Hồn: gây thêm {r4} × số dấu Hồn sát thương chuẩn cho nó. Mỗi khi tổng dấu Hồn của tướng này đạt thêm một bội số của {r5}: thêm 1 lá Lễ Tiễn Đưa lên tay |

**Đơn vị X,Y** (số lá đốt): phần nguyên chắc chắn, phần lẻ là xác suất đốt thêm 1 lá. Ví dụ 3,2 lá = 3 lá chắc chắn và 20% đốt lá thứ 4.
Số lá của chiêu **đã tính** lá của nội tại (Q đốt đúng {q1} = 3,0 lá, không phải 3 + 1). Đòn đánh thường đốt {p1} = 1,0 lá.

## Tham số (đề xuất)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu | 450 | Máu gốc |
| Công | 70 | Công gốc |
| Giáp | 34 | Giáp gốc |
| Kháng | 30 | Kháng gốc |
| p1 | 1,0 | Số lá đốt mỗi lần trúng (X,Y); cũng là số lá của đòn đánh thường |
| p2 | 1 | Hồn nhận mỗi lá đốt |
| p3 | 2 | Hồn nhận khi lá đốt là lá chiêu |
| p4 | 1 | Công mỗi Hồn |
| p5 | 5 | Máu tối đa mỗi Hồn |
| p6 | 0,5 | Phần Hồn mất khi bị hạ (một nửa) |
| q0 | 15 | Mana của Q |
| q1 | 3,0 | Số lá Q đốt (X,Y) |
| q2 | 60 | Sát thương gốc của Q |
| q3 | 0,8 | Hệ số Công của Q |
| q4 | 10 | Máu Q hồi mỗi Hồn nhận được |
| e0 | 30 | Mana của E |
| e1 | 3,5 | Số lá E đốt (X,Y) |
| e2 | 75 | Sát thương gốc của E |
| e3 | 1,0 | Hệ số Công của E |
| e4 | 2 | Số lượt Rã Giáp |
| e5 | 40 | Khiên gốc |
| e6 | 3 | Khiên thêm mỗi Hồn |
| r0 | 60 | Mana của R |
| r1 | 5,0 | Số lá R đốt (X,Y) |
| r2 | 185 | Sát thương gốc của R |
| r3 | 1,0 | Hệ số Công của R |
| r4 | 2,5 | Sát thương chuẩn mỗi Hồn |
| r5 | 25 | Mốc Hồn để nhận thêm 1 lá R |

Khi code, các số này vào `BALANCE.mordrek` trong `packages/shared/src/content/balance.ts`; buff/nerf chỉ sửa số ở đó.

Q yếu hơn E: Q 116 sát thương (Công 70, 0 Hồn), E 145 kèm Rã Giáp và Khiên. E đốt nhiều lá hơn Q ({e1} > {q1}). Buff Q thì giữ q1 < e1 và q2 + q3 × Công < e2 + e3 × Công.

## Ví dụ (chưa đồ, chưa tính Giáp)

Mỗi lượt Mordrek đánh 2 đòn (lá Đánh thường tặng + nút không cần lá) và 1 lá Q: khoảng **5 lá đốt, 6 Hồn mỗi lượt**.

| Vòng | Hồn | Công | Máu tối đa | Q | R (một người) |
|---|---|---|---|---|---|
| 3 | 15 | 85 | 525 | 128 | 270 + 38 chuẩn |
| 8 | 45 | 115 | 675 | 152 | 300 + 113 chuẩn |
| 15 | 90 | 160 | 900 | 188 | 345 + 225 chuẩn |

Bộ đối thủ: 170 lá, mỗi vòng rút 1 lá. Tới vòng 15 Mordrek đã đốt khoảng 75 lá, gần một nửa bộ. Không có Mordrek, bộ đối thủ chỉ
hết sau khoảng 165 vòng (thực tế không bao giờ); Mordrek đốt đều từ đầu ván thì bộ hết vào khoảng vòng 28. Ván thường kết thúc
quanh vòng 19, nên cạn bài là đường thắng thật: **cần bot tự đấu đo**, dễ phải giảm {q1}.

## Khi bị copy hoặc bị cướp

- **Hồn nằm trên Mordrek**, nội tại của Mordrek: chiêu mượn (Mirri copy R, Clasp cướp Q/E, Cinderclaw dùng Vỏ) vẫn đốt số lá ghi trên
  chiêu, đốt bộ **đối thủ của người tung**, nhưng không ai nhận Hồn; R mượn đọc Hồn **của người tung** (thường là 0).
- "Chỉ nhắm kẻ đối diện" là của chiêu (`opposite`), nên ai tung cũng nhắm kẻ đối diện người đó.

## Vì sao chọn Mordrek (why pick me)

1. **Hai đường thắng.** Đối thủ vừa phải giữ 7 mạng vừa phải giữ bộ bài; mỗi nhát xẻng là một lá họ không bao giờ rút được.
2. **To mãi, không trần.** Cuối ván Mordrek 700+ Máu, Công gần gấp đôi, R chém hàng trăm sát thương chuẩn.
3. **Đánh vào bộ bài, không cần mana.** Đòn đánh thường cũng đốt bài: nút Đánh không cần lá mỗi lượt là một lá đối thủ mất miễn phí.
4. **Đốt trúng lá chiêu là cắt bài địch:** lá R của đối thủ bị đốt là chiêu cuối họ mất.

## Điểm yếu và cách khắc chế

- **Chỉ đánh kẻ đối diện:** đối thủ đặt tướng trâu trước mặt hoặc đổi chỗ (Rinka, Hoán Vị) là Mordrek hụt nhịp.
- **Đầu ván yếu:** ít Hồn; dồn hạ sớm, hạ được thì mất nửa Hồn.
- **Nuôi Cinderclaw phe kia:** lá đốt nằm trong mộ đối thủ, thành Phế Liệu của họ.
- **Khống chế:** Choáng, Câm Lặng làm mất đòn, mất lá đốt.

## Code

Đã code (29/11/2026) trong `packages/shared/src/content/heroes/mordrek.ts`, mọi số đọc từ `BALANCE.mordrek`. Hồn là stack
`mordrek.souls`; mỗi Hồn cộng thẳng vào Công và Máu tối đa của Mordrek, bị hạ thì trừ lại phần Hồn mất. Đòn đánh thường đốt {p1} lá
qua nội tại; chiêu tự đốt số lá của mình (đã gồm lá của nội tại). Rã Giáp là trạng thái chung `shred` trong `content/base.ts`
(Giáp tính như giảm 30%). Chiêu mượn vẫn đốt bài nhưng không ai nhận Hồn. Test trong `engine/engine.test.ts`.


## Art

Màu: xám xanh rêu, xanh ma, nâu đất. Áo choàng rách, xẻng lớn, đèn hồn. Card: `art/mordrek/final/card.jpg` (bản nét anime theo concept
chốt đang vẽ ở `art/mordrek/anime/`).
