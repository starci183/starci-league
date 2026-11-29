# Mordrek, the Gravedigger

Người giữ mộ thây ma, cầm xẻng lớn và đèn hồn. Thay Yorick của source cũ (`starci-league-2`, hero `yorick`).

**Lối chơi (đề xuất, chờ thầy chốt): đào mộ bộ bài đối thủ.** Mỗi nhát xẻng trúng kẻ đối diện đốt lá trên cùng bộ bài đối thủ xuống
mộ của họ; mỗi lá đốt thành **Hồn** trong đèn của Mordrek, làm hắn to dần mãi (không trần). Mordrek có **hai đường thắng**:
- **Cạn bài:** đối thủ tới lượt rút mà bộ hết là thua. Mordrek đốt khoảng 5 lá mỗi lượt (Q đốt 3,0 lá), cộng đốt của R: ván dài thì bộ đối thủ hết trước.
- **Hồn:** Hồn thành Công và Máu vĩnh viễn, và R chém kèm sát thương chuẩn theo số Hồn.

Khác Cinderclaw: Cinderclaw dùng lại mộ **phe mình**; Mordrek đào bộ bài **đối thủ**. Hai con gặp nhau thì có tương tác: Mordrek đốt bài
đối thủ là **nuôi Phế Liệu** cho Cinderclaw phe kia, nên đội có Cinderclaw là khắc chế mềm của Mordrek.

Vai: **Đấu sĩ** (đánh thường 100% Công, nút Đánh không cần lá 66% mỗi lượt) · Máu 450 · Công 70 · Giáp 34 · Kháng 30 (chờ chốt).
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung. Luật chung: Q luôn yếu hơn E; không có trần tích lũy.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng (q0) |
|---|---|---|---|---|---|
| Passive | Grave Toll | | | | **Mọi đòn và chiêu của Mordrek chỉ nhắm kẻ đối diện.** Mỗi lần trúng (đòn đánh hay chiêu): đốt **1 lá trên cùng bộ đối thủ** xuống mộ của họ, nhận **1 Hồn** (lá đốt là lá chiêu: **2 Hồn**). Mỗi Hồn: **+1 Công, +5 Máu tối đa** vĩnh viễn. Không trần; Mordrek bị hạ mất **một nửa** Hồn |
| Q | Shovel Strike | thường | 15 | kẻ đối diện | Bổ xẻng: {30 + 80% Công} vật lý, **đốt 3,0 lá**; Mordrek hồi **10 Máu mỗi Hồn** nhận được từ chiêu này |
| E | Bury | **Quick khi Mordrek bị nhắm** | 30 | kẻ đối diện | Bổ xẻng đáp trả: {40 + 100% Công} vật lý, **Rã Giáp** 2 lượt, **đốt 3,5 lá**, Mordrek nhận Khiên {40 + **3 mỗi Hồn**} |
| R | Last Rites | thường | 60 | kẻ đối diện | **Đốt 5,0 lá** bộ đối thủ, rồi chém: {80 + 100% Công} vật lý + **3 sát thương chuẩn mỗi Hồn**. Mỗi khi tổng Hồn vượt một mốc **25** (25, 50, 75, ... không trần), Mordrek nhận thêm **1 lá R** lên tay |

**Đơn vị X,Y** (số lá đốt): phần nguyên chắc chắn, phần lẻ là xác suất đốt thêm 1 lá. Ví dụ 3,2 lá = 3 lá chắc chắn và 20% đốt lá thứ 4.
Số lá của chiêu **đã tính** lá của nội tại (Q q0 đốt đúng 3,0 lá, không phải 3 + 1). Đòn đánh thường đốt 1,0 lá.

## Bậc chiêu (q0, q1, q2)

| Chiêu | q0 | q1 | q2 |
|---|---|---|---|
| Q Shovel Strike | {30 + 80% Công}, **đốt 3,0 lá**, hồi 10/Hồn | {40 + 85% Công}, **đốt 3,2 lá**, hồi 12/Hồn | {50 + 90% Công}, **đốt 3,5 lá**, hồi 15/Hồn |
| E Bury | {40 + 100% Công}, **đốt 3,5 lá**, Khiên 40 + 3/Hồn | {50 + 105% Công}, **đốt 3,8 lá**, Khiên 50 + 4/Hồn | {60 + 110% Công}, **đốt 4,2 lá**, Khiên 60 + 5/Hồn |
| R Last Rites | **đốt 5,0 lá**, {80 + 100% Công} + 3 chuẩn/Hồn | **đốt 6,0 lá**, {100 + 110% Công} + 4 chuẩn/Hồn | (không có) |

Q yếu hơn E ở mọi bậc: Q 86 sát thương (Công 70, 0 Hồn), E 110 kèm Rã Giáp, Khiên, và E luôn đốt nhiều lá hơn Q cùng bậc.

## Ví dụ (chưa đồ, chưa tính Giáp)

Mỗi lượt Mordrek đánh 2 đòn (lá Đánh thường tặng + nút không cần lá) và 1 lá Q: khoảng **5 lá đốt, 6 Hồn mỗi lượt**.

| Vòng | Hồn | Công | Máu tối đa | Q | R (một người) |
|---|---|---|---|---|---|
| 3 | 15 | 85 | 525 | 98 | 165 + 45 chuẩn |
| 8 | 45 | 115 | 675 | 122 | 195 + 135 chuẩn |
| 15 | 90 | 160 | 900 | 158 | 240 + 270 chuẩn |

Bộ đối thủ: 170 lá, mỗi vòng rút 1 lá. Tới vòng 15 Mordrek đã đốt khoảng 75 lá, gần một nửa bộ. Không có Mordrek, bộ đối thủ chỉ
hết sau khoảng 165 vòng (thực tế không bao giờ); Mordrek đốt đều từ đầu ván thì bộ hết vào khoảng vòng 28. Ván thường kết thúc
quanh vòng 19, nên cạn bài là đường thắng thật: **cần bot tự đấu đo**, dễ phải giảm số lá của Q.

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

- **Chỉ đánh kẻ đối diện:** đối thủ đặt tướng trâu trước mặt hoặc đổi chỗ (Rinka, Tốc Biến) là Mordrek hụt nhịp.
- **Đầu ván yếu:** ít Hồn; dồn hạ sớm, hạ được thì mất nửa Hồn.
- **Nuôi Cinderclaw phe kia:** lá đốt nằm trong mộ đối thủ, thành Phế Liệu của họ.
- **Khống chế:** Choáng, Câm Lặng làm mất đòn, mất lá đốt.

## Code

Chưa code. Engine cần: đốt lá trên cùng bộ đối thủ (đưa vào mộ của họ), stack Hồn trên Mordrek cộng Công và Máu tối đa (chỉ số đọc
qua stack), trạng thái Rã Giáp (giảm Giáp) trong `base.ts`, và đếm mốc 25 Hồn để thêm lá R.

## Art

Màu: xám xanh rêu, xanh ma, nâu đất. Áo choàng rách, xẻng lớn, đèn hồn. Card: `art/mordrek/final/card.jpg` (bản nét anime theo concept
chốt đang vẽ ở `art/mordrek/anime/`).
