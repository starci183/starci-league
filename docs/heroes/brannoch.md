# Brannoch, the Woodcutter

Tiều phu râu đỏ cầm rìu đốn cây lưỡi bán nguyệt, khoác da sói, đấu sĩ. Tướng thứ 21 (thầy thêm 30/11/2026), chơi theo lối Darius của
source cũ (`starci-league-2`, hero `darius`): tên, hình và chiêu là của mình.

**Lối chơi:** mỗi nhát rìu khía một **Vết Khía** vào địch. Vết Khía chảy máu mỗi lượt và làm đòn đánh của Brannoch đau thêm, nên càng
đánh lâu một người càng chết nhanh. Q chém kẻ trước mặt, khía thêm và hồi máu theo Vết Khía. E móc rìu kéo một địch ở bất kỳ đường nào
về trước mặt rồi Xích Chân nó. R là nhát đốn cuối: sát thương chuẩn theo Vết Khía và Máu đã mất; hạ được thì lá R về tay, dùng tiếp.

Vai: **Đấu sĩ** (đánh thường 100% Công, Đánh không cần lá 66% mỗi lượt) · Máu 460 · Công 74 · Phép 0 · Giáp 33 · Kháng 30.
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung. Luật chung: Q luôn yếu hơn E; không có trần tích lũy; số đếm theo đơn vị X,Y.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Deep Notch | | | | Mỗi đòn hay chiêu của Brannoch trúng một tướng địch khía **{p1} Vết Khía** lên nó. Đòn đánh thường của Brannoch **+{p2} mỗi Vết Khía** trên mục tiêu. Đầu mỗi lượt của kẻ mang, mỗi Vết Khía làm nó mất **{p3} Máu** (sát thương chuẩn). Không trần; kẻ mang chết thì mất hết |
| Q | Felling Arc | thường | {q0} | kẻ đối diện | Bổ rìu: {q1 + q2 × Công} vật lý, khía thêm **{q3} Vết Khía**, rồi Brannoch hồi **{q4} Máu mỗi Vết Khía** trên nó |
| E | Timber Hook | thường | {e0} | 1 địch | Móc rìu kéo địch về đường đối diện Brannoch (đổi chỗ với kẻ đang đứng đó), {e1 + e2 × Công} vật lý, **Xích Chân {e3} lượt** |
| R | Last Fell | thường | {r0} | 1 địch | Nhát đốn: sát thương chuẩn {r1 + r2 × Công + r3 × Máu tối đa mục tiêu} + **{r4} mỗi Vết Khía**, nhân (1 + {r5} × phần Máu đã mất). **Hạ được thì lá R về tay**; không hạ thì lá R nằm trong {r6} lá trên cùng bộ bài |

## Tham số (balance)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 460 / 74 / 0 / 33 / 30 | Chỉ số gốc |
| p1 | 1 | Vết Khía mỗi lần trúng (X,Y) |
| p2 | 3 | Sát thương đòn đánh thêm mỗi Vết Khía |
| p3 | 4 | Sát thương chuẩn mỗi Vết Khía đầu lượt kẻ mang |
| q0 | 15 | Mana của Q |
| q1, q2 | 40, 1,0 | Q: sát thương gốc, hệ số Công |
| q3 | 2 | Q: Vết Khía khía thêm (X,Y) |
| q4 | 6 | Q: Máu hồi mỗi Vết Khía |
| e0 | 30 | Mana của E |
| e1, e2 | 60, 1,0 | E: sát thương gốc, hệ số Công |
| e3 | 1 | E: số lượt Xích Chân |
| r0 | 60 | Mana của R |
| r1, r2, r3 | 120, 0,8, 0,06 | R: gốc, hệ số Công, hệ số Máu tối đa mục tiêu |
| r4 | 15 | R: sát thương chuẩn mỗi Vết Khía |
| r5 | 0,5 | R: hệ số theo phần Máu đã mất |
| r6 | 5 | R không hạ: lá R vào trong r6 lá trên cùng bộ |

Buff/nerf: chỉ sửa số trong `BALANCE.brannoch` (`packages/shared/src/content/balance.ts`). Số đầu lấy theo Darius cũ (`darius.data.ts`)
rồi kéo về dải luật.

Q yếu hơn E: Q 114 (27% mục tiêu 420 Máu) kèm hồi máu; E 134 (32%) kèm kéo và Xích Chân.

## Ví dụ (Công 74, chưa đồ, mục tiêu 420 Máu, chưa tính Giáp)

- Q đầu: 114, khía 3 Vết Khía, hồi 18. Đầu lượt địch: chảy 12.
- Sau 2 Q và 1 đòn đánh: 7 Vết Khía, mỗi đòn đánh +21, mỗi lượt chảy 28.
- R với 5 Vết Khía lên mục tiêu đầy máu: 120 + 59 + 25 + 75 = **279** chuẩn (66%). Mục tiêu còn nửa máu: × 1,25 = 349.

## Khi bị copy hoặc bị cướp

- **Vết Khía là nội tại của Brannoch:** chiêu mượn không khía thêm (Q mượn không khía {q3}), nhưng đọc Vết Khía có sẵn (Q hồi, R cộng).
- **Mirri copy Last Fell:** sát thương chuẩn theo Vết Khía trên mục tiêu; lá R chỉ quay về tay khi chính Brannoch tung.
- **Cinderclaw tung lại E:** kéo vẫn chạy, không Xích Chân (không khống chế). Không nhặt được R.

## Vì sao chọn Brannoch (why pick me)

1. **Càng đánh lâu càng đau:** Vết Khía không trần, chảy máu mỗi lượt và làm đòn đánh mạnh dần.
2. **Không ai trốn được:** E kéo địch ở bất kỳ đường nào về trước mặt và Xích Chân.
3. **R hạ được là dùng tiếp:** một lượt có thể hạ hai người.

## Điểm yếu và cách khắc chế

- Chỉ Q và đòn đánh nhắm kẻ đối diện; cần E để tìm mục tiêu.
- Hồi máu, Khiên của địch làm phí Vết Khía; hạ kẻ mang là mất hết dấu.
- Khống chế Brannoch trước khi đủ Vết Khía.

## Code

Đã code (30/11/2026) trong `packages/shared/src/content/heroes/brannoch.ts`, số từ `BALANCE.brannoch`, test ở `brannoch.test.ts`.
Vết Khía là stack `brannoch.notch` trên địch; chảy máu đọc ở `turnStart` của bên kẻ mang. Xích Chân dùng trạng thái chung `root`.

## Art

Màu: xanh rừng, vàng đất, đỏ râu. Tiều phu râu đỏ dạn dày, rìu đốn cây lưỡi bán nguyệt khổng lồ, khoác da sói. Card và icon:
`art/brannoch/final/` (session vẽ).
