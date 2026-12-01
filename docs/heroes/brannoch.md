# Brannoch, the Woodcutter

Tiều phu râu đỏ cầm rìu đốn cây lưỡi bán nguyệt, khoác da sói, đấu sĩ. Tướng thứ 21 (thầy thêm 30/11/2026), chơi theo lối Darius của
source cũ (`starci-league-2`, hero `darius`): tên, hình và chiêu là của mình.

**Lối chơi:** càng đánh càng mạnh, không chảy máu (thầy đổi 30/11/2026: bỏ Vết Khía). Mỗi đòn đánh hay mỗi chiêu trúng một tướng
địch cho Brannoch thêm **Đà**; mỗi Đà làm mọi sát thương của hắn mạnh thêm, không trần, chết chỉ mất một nửa. Q chém kẻ trước mặt, lấy
thêm Đà và hồi máu theo Đà. E móc rìu kéo một địch ở bất kỳ đường nào về trước mặt rồi Xích Chân nó. R là nhát đốn cuối: sát thương
chuẩn theo Đà của hắn và Máu đã mất của mục tiêu; hạ được thì lá R về tay, dùng tiếp.

Vai: **Đấu sĩ** (đánh thường 100% Công, Đánh không cần lá 66% mỗi lượt) · Máu 460 · Công 74 · Phép 0 · Giáp 33 · Kháng 30.
Lá trong bộ: 8 Q, 8 E, 2 R. Mana trả từ bể chung. Luật chung: Q luôn yếu hơn E; không có trần tích lũy; số đếm theo đơn vị X,Y.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Momentum | | | | Mỗi khi tướng này gây sát thương cho một tướng địch bằng đòn đánh hay chiêu (mỗi đòn đánh hay mỗi lần tung tính một lần): tướng này nhận {p1} Đà (không giới hạn). Liên tục: mọi sát thương tướng này gây cho địch tăng {p2} cho mỗi Đà. Khi tướng này bị hạ: mất {p3} số Đà (làm tròn xuống) |
| Q | Felling Arc | thường | {q0} | kẻ đối diện | Gây {q1 + q2 × Công} sát thương vật lý cho tướng đối diện tướng này; rồi tướng này nhận thêm {q3} Đà (chỉ khi người tung là Brannoch), rồi hồi {q4} Máu cho mỗi Đà tướng này đang có |
| E | Timber Hook | thường | {e0} | 1 địch | Chọn 1 tướng địch; kéo nó về đường đối diện tướng này (đổi chỗ với kẻ đang đứng đó), rồi gây {e1 + e2 × Công} sát thương vật lý cho nó, rồi nếu nó còn sống: nó bị Xích Chân {e3} lượt |
| R | Last Fell | thường | {r0} | 1 địch | Chọn 1 tướng địch; gây cho nó {r1 + r2 × Công + r3 × Máu tối đa mục tiêu + r4 × số Đà của tướng này} sát thương chuẩn, nhân (1 + {r5} × phần Máu đã mất của nó). Nếu hạ được nó: thêm lá này lên tay; nếu không: xáo lá này vào {r6} lá trên cùng Bộ bài của bạn (chỉ khi chính Brannoch tung) |

## Tham số (balance)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 460 / 74 / 0 / 33 / 30 | Chỉ số gốc |
| p1 | 1 | Đà mỗi đòn đánh hay mỗi chiêu trúng tướng địch (X,Y) |
| p2 | 0,03 | Sát thương thêm mỗi Đà (mọi sát thương lên địch) |
| p3 | 0,5 | Phần Đà mất khi chết (làm tròn xuống) |
| q0 | 15 | Mana của Q |
| q1, q2 | 40, 1,0 | Q: sát thương gốc, hệ số Công |
| q3 | 2 | Q: Đà nhận thêm (X,Y) |
| q4 | 3 | Q: Máu hồi mỗi Đà |
| e0 | 30 | Mana của E |
| e1, e2 | 60, 1,0 | E: sát thương gốc, hệ số Công |
| e3 | 1 | E: số lượt Xích Chân |
| r0 | 60 | Mana của R |
| r1, r2, r3 | 120, 0,8, 0,06 | R: gốc, hệ số Công, hệ số Máu tối đa mục tiêu |
| r4 | 6 | R: sát thương chuẩn mỗi Đà |
| r5 | 0,5 | R: hệ số theo phần Máu đã mất |
| r6 | 5 | R không hạ: lá R vào trong r6 lá trên cùng bộ |

Buff/nerf: chỉ sửa số trong `BALANCE.brannoch` (`packages/shared/src/content/balance.ts`). Số đầu lấy theo Darius cũ (`darius.data.ts`)
rồi kéo về dải luật.

Q yếu hơn E: Q 114 (27% mục tiêu 420 Máu) kèm hồi máu; E 134 (32%) kèm kéo và Xích Chân.

## Ví dụ (Công 74, chưa đồ, mục tiêu 420 Máu, chưa tính Giáp)

- Q đầu: 114, Brannoch có 3 Đà, hồi 9.
- Sau 2 Q và 1 đòn đánh: 7 Đà, mọi sát thương +21% (Q thứ ba 138, hồi 30 với 10 Đà).
- R với 10 Đà lên mục tiêu đầy máu: (120 + 59 + 25 + 60) × 1,30 = **343** chuẩn (82%). Mục tiêu còn nửa máu: × 1,25 = 429.
- Chết với 10 Đà: còn 5. Không có sát thương theo lượt (không chảy máu).

## Khi bị copy hoặc bị cướp

- **Đà là nội tại của Brannoch:** người mượn chiêu không nhận Đà, không có Đà (Q mượn không hồi máu, R mượn không cộng theo Đà).
- **Mirri copy Last Fell:** sát thương chuẩn không có phần theo Đà; lá R chỉ quay về tay khi chính Brannoch tung.
- **Cinderclaw tung lại E:** kéo vẫn chạy, không Xích Chân (không khống chế). Không nhặt được R.

## Vì sao chọn Brannoch (why pick me)

1. **Càng đánh càng mạnh:** mỗi đòn trúng thêm Đà, không trần, mọi sát thương mạnh dần; chết chỉ mất một nửa.
2. **Không ai trốn được:** E kéo địch ở bất kỳ đường nào về trước mặt và Xích Chân.
3. **R hạ được là dùng tiếp:** một lượt có thể hạ hai người.

## Điểm yếu và cách khắc chế

- Chỉ Q và đòn đánh nhắm kẻ đối diện; cần E để tìm mục tiêu.
- Đầu trận chưa có Đà thì yếu; hạ hắn sớm để cắt một nửa Đà.
- Khống chế Brannoch (không cho đánh, không cho tung chiêu) là không cho hắn lấy Đà.

## Code

Đã code (30/11/2026) trong `packages/shared/src/content/heroes/brannoch.ts`, số từ `BALANCE.brannoch`, test ở `brannoch.test.ts`.
Đà là stack `brannoch.momentum` trên chính Brannoch (hiện trên thẻ, `content/marks.ts`); cờ ẩn `brannoch.counted` giữ mỗi đòn
đánh hay mỗi lần tung chỉ cho Đà một lần. Mất Đà khi chết ở `onDeath`. Xích Chân dùng trạng thái chung `root`.

## Art

Màu: xanh rừng, vàng đất, đỏ râu. Tiều phu râu đỏ dạn dày, rìu đốn cây lưỡi bán nguyệt khổng lồ, khoác da sói. Card và icon:
`art/brannoch/final/` (session vẽ).
