# Brannoch, the Woodcutter

**thầy duyệt 02/12/2026.** Đấu sĩ thợ săn: tiều phu râu đỏ, khoác da sói, cầm rìu lưỡi bán nguyệt.

**USP:** bám đúng **một tướng đối diện**; chuỗi hit càng dài trên con mồi đó, Đà càng cao và mọi sát thương càng mạnh.
Đổi con mồi làm đứt chuỗi, mất một phần Đà. Đánh thường, Q và R chỉ đánh tướng đối diện; E là ngoại lệ duy nhất: móc một địch bất kỳ kéo về trước mặt rồi đánh. Ô triệu hồi không có đối diện.

**Lối chơi:** dùng cả Đánh không cần lá trong lượt không tung chiêu để nuôi Đà. Q chém và hồi theo Đà để bám đường;
E móc một địch bất kỳ về trước mặt (như Darius E), Xích Chân và khóa đổi đường để giữ chuỗi. R là nhát đốn chuẩn theo Công và Đà;
hạ được con mồi thì lá R trở về tay, nhưng cái chết đó vẫn làm đứt chuỗi. Không chảy máu, không sát thương theo Máu tối đa
hay Máu đã mất. Đổi đường Brannoch cũng đổi con mồi và làm mất Đà.

Vai: **Đấu sĩ** · Máu 460 · Công 74 · Phép 0 · Giáp 33 · Kháng 30.
Đánh thường 100% Công; Đánh không cần lá 66% mỗi lượt. Mana trả từ bể chung, Q/E cùng 25.
Lá chiêu được tạo theo luật rút chung, không nằm sẵn trong bộ. Tích lũy không trần; số hit/Đà theo đơn vị X,Y.

| Ô | Tên | Tốc độ | Mana | Mục tiêu | Hiệu ứng |
|---|---|---|---|---|---|
| Passive | Đà Chém | | | chính mình | Con mồi MỚI (tướng đối diện chưa bị đánh) chỉ bị đánh dấu: vòng đầu tiên Brannoch đánh nó được 0 Đà. Từ vòng sau trở đi, con mồi đó vẫn sống và vẫn đối diện, mỗi hit đánh thường hoặc chiêu trúng nó cho {p1} Đà, không trần. Mọi sát thương lên địch tăng {p2} mỗi Đà. Địch tự dời con mồi đi (đổi đường/đổi chỗ/nhảy, bất cứ gì không do Brannoch gây ra) thì chuỗi và Đà được TREO đến hết lượt kế tiếp của Brannoch, trong lúc treo các hit khác không cộng Đà: nếu E kéo ĐÚNG tướng đó về đối diện thì chuỗi đi tiếp không mất gì, không cần vòng đầu mới; hết hạn mà chưa kéo về, hoặc Brannoch đánh/móc MỘT TƯỚNG KHÁC, thì mất {p3} Đà (làm tròn xuống phần mất) và con mồi mới lại cần một vòng đầu của riêng nó. Con mồi bị hạ, hoặc chính Brannoch đổi đường, cắt chuỗi ngay: mất {p3} Đà. Bị hạ cũng mất phần đó. Vòng đánh dấu con mồi lưu trong khóa ẩn `brannoch.prey.<uid>` (giá trị = vòng + 1), số lượt Brannoch còn lại của thời gian treo trong `brannoch.suspended`, nên đi theo dữ liệu trận |
| Q | Nhát Đốn | thường | {q0} | kẻ đối diện | Gây {q1 + q2 × Công} vật lý, rồi hồi {q4} Máu mỗi Đà còn lại sau hit. Không nhận Đà thưởng ngoài nội tại |
| E | Móc Gỗ | thường | {e0} | một tướng địch bất kỳ (không tàng hình/không thể chọn, Khiêu khích được tôn trọng) | Nếu mục tiêu chưa đối diện: kéo nó về ô đối diện Brannoch (hoán đổi với người đang đứng đó bằng `swapLanes`; ô đối diện trống thì chuyển vào). Nếu kéo đúng con mồi đang bị treo (địch vừa dời nó đi) thì chuỗi Đà đi tiếp không mất gì. Rồi gây {e1 + e2 × Công} vật lý; nếu mục tiêu sống, Xích Chân {e3} lượt và không thể đổi đường/đổi chỗ/nhảy đường trong 1 lượt. Không kéo được tướng đang bị khóa đường, hay khi ô đối diện đang có người nằm xuống: chiêu hụt |
| R | Nhát Đốn Cuối | thường | {r0} | kẻ đối diện | Gây {r1 + r2 × Công + r4 × Đà} chuẩn, vẫn hưởng hệ số Đà của nội tại. Chính Brannoch hạ mục tiêu bằng lá R của mình: lá R về tay. Không hạ: lá ở Mộ |

## Tham số (balance)

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| Máu / Công / Phép / Giáp / Kháng | 460 / 74 / 0 / 33 / 30 | Chỉ số gốc |
| p1 | 1,5 | Đà mỗi hit đánh thường/chiêu trúng đối diện (X,Y) |
| p2 | 0,03 | +3% mọi sát thương mỗi Đà |
| p3 | 0,5 | Mất floor(50% × Đà) khi đứt chuỗi hoặc bị hạ |
| q0 | 25 | Mana Q |
| q1, q2 | 76, 1,0 | Sát thương gốc và hệ số Công Q |
| q4 | 1 | Máu hồi mỗi Đà sau hit Q |
| e0 | 25 | Mana E |
| e1, e2 | 40, 1,0 | Sát thương gốc và hệ số Công E |
| e3 | 1,0 | Lượt Xích Chân; khóa đường cố định 1 lượt |
| r0 | 60 | Mana R |
| r1, r2 | 150, 0,8 | Sát thương gốc và hệ số Công R |
| r4 | 6 | Sát thương chuẩn cộng mỗi Đà trước hit R |

Số nằm trong `BALANCE.brannoch`. Bỏ q3 (Đà thưởng), r3 (% Máu tối đa), r5 (nhân Máu đã mất), r6 (xáo R không hạ vào bộ).

## Cân bằng Q/E và ví dụ

Chuẩn: Công 74, địch Giáp 32, đủ Máu để sống qua hit; Brannoch thiếu đủ Máu để hồi trọn.
Giá trị Q = sát thương + hồi. Giá trị E = sát thương + **37 Máu cứu** nếu Xích Chân chặn đúng một Đánh không cần lá của
đấu sĩ Công 74 vào mục tiêu Giáp 32: round(74 × 0,66 / 1,32) = 37. Chưa cộng giá trị giữ con mồi bằng khóa đường.
Đây là giả định so tiện ích, không phải E luôn tạo thêm 37 sát thương; địch không định đánh thì phần này bằng 0.

| Đà trước hit | Q sát thương + hồi | E sát thương + đòn bị chặn | Lệch giá trị chính |
|---|---|---|---|
| 0 | 114 + 1 = 115 | 86 + 37 = 123 | 7,0% |
| 6 | 134 + 7 = 141 | 102 + 37 = 139 | 1,4% |
| 10 | 148 + 11 = 159 | 112 + 37 = 149 | 6,7% |

Test quét từng mức 0–10 Đà: chênh không quá 10%. Đà không bị khóa ở 10; về lâu dài hồi của Q, số đòn E chặn và cơ hội
đổi đường phụ thuộc trận. Mốc giữa trận là 6 hit liên tiếp trên cùng con mồi (tính từ vòng thứ hai trên nó), không phải 2 Q thưởng tầng như trước.

- Ba hit đánh thường cùng một hành động, chưa Giáp, từ 0 Đà: round(74) + round(74 × 1,03) + round(74 × 1,06)
  = **74 + 76 + 78 = 228**, kết thúc 3 Đà. Mỗi hit dùng Đà trước hit, rồi tăng cho hit sau.
- Có 7 Đà, con mồi đổi chỗ: mất floor(7 × 0,5) = 3, còn **4** ngay. Nó đổi về trước khi bị đánh lại không làm mất thêm;
  chỉ sau khi đã mở chuỗi mới bằng một hit mới có lần đứt tiếp theo.
- Q với 6 Đà hạ con mồi: hit cho Đà thứ 7, chết làm còn **4**, rồi hồi **4**. Q không hạ thì còn 7 Đà, hồi 7.
- R với 0/6/10 Đà gây lần lượt **209 / 289 / 350 chuẩn**, trước Khiên và bảo kê.
  Ở 6 Đà: round((150 + 0,8 × 74 + 6 × 6) × 1,18) = 289. Cùng Công/Đà thì mục tiêu Máu tối đa 1000 hay 3000,
  đầy hay mất máu đều nhận cùng lượng, giới hạn bởi Máu còn lại.
- Bị hạ với 7 Đà còn **4**; xóa nhận diện con mồi cũ. Hồi sinh rồi đánh mục tiêu mới không bị trừ lần nữa vì lần đứt cũ.

## Tương tác chuỗi, Quick, copy, cướp và tank pull

- **Chuỗi Đà khác Chuỗi bài:** không mất Đà chỉ vì hết lượt, không tung chiêu hay Chuỗi bài kết thúc. Hit bị Khiên hấp thụ hết
  vẫn trúng và cho Đà; Mù, né, phủ định hay hit bị hủy không cho Đà. Sát thương vật phẩm không cho Đà.
- **Quick:** Q/E/R đều thường, vẫn cho địch đáp. Nếu Quick đổi người đối diện trước khi chiêu giải quyết, mất Đà ngay;
  chiêu `opposite` đánh người hiện đứng đó với Đà còn lại. Nếu đối diện đang nằm xuống, không đánh sang đường khác.
  E phải giải quyết trước thì mới giữ được đường; không ngăn một Quick đã đổi chỗ trước E.
- **Khống chế:** Xích Chân chặn đánh thường, không chặn tung chiêu; khóa đường là hiệu ứng riêng, không phải Choáng.
  Tính lượt theo bên chịu hiệu ứng. Hết hiệu lực hoặc được giải thì con mồi có thể đổi đường và cắt chuỗi.
- **Copy/cướp:** người mượn dùng đối diện của chính mình, Công/Phép theo quy tắc thích ứng chung; không nhận nội tại Brannoch.
  Q không hồi theo Đà, R không có phần Đà và không trả lá. Mirri copy R vẫn chuẩn, không đọc Máu mục tiêu.
- **Tái chế:** E giữ sát thương, bỏ cả Xích Chân và khóa đường (đều khống chế). Chỉ Brannoch tự tung mới kéo; bản tái chế chỉ đánh đối diện của người dùng.
- **Tank pull của vai:** chỉ bắt `oneEnemy`: nay gồm E (nhắm tướng ở đường kề thì tank của bên đó nhận thay, rồi E kéo chính tank về trước mặt); không bắt Q/R `opposite`, không tiêu lượt pull.
  Một Quick redirect cố đẩy cả chiêu sang người ngoài đối diện làm chiêu hụt; không gây sát thương, hồi hay khống chế.
  Borvik nhận một phần sát thương thay bằng bảo kê vẫn theo luật của Borvik: đó là phần hit gốc, không phải Brannoch chọn thêm
  con mồi; phần nhận thay ngoài đường không cho thêm Đà. Nếu con mồi không mất Máu vì được bảo kê, hit trúng vẫn cho 1,0 Đà.
- **Đà khi kéo (E trừng phạt kẻ chạy):** nếu con mồi bị địch dời đi và đang treo, E kéo đúng nó về đối diện thì chuỗi tiếp tục, Đà giữ nguyên, hit của E đã cộng {p1} như thường. Kéo một tướng KHÁC con mồi cũ: mất {p3} Đà theo luật cũ, tướng bị kéo là con mồi mới, cú móc chỉ đánh dấu, từ vòng sau mới có Đà. Hết hạn treo mà chưa kéo về vẫn mất {p3}.
- **Không có đường trống:** người bị hạ vẫn giữ ô; E không kéo vào ô có người nằm xuống. Ô đối diện trống (chưa có ai) thì E chuyển tướng vào đó. Ô triệu hồi không có đối diện.

## Điểm yếu và lý do chọn

Bám lâu thì mạnh, Q nuôi sức bền, E giữ con mồi, R kết thúc rồi trả lá. Địch phá chuỗi bằng đổi người đối diện hoặc hạ Brannoch;
khống chế khiến hắn không có hit mới. R trở về tay không có nghĩa được chọn ngay người ở đường khác: vẫn cần một đối diện sống.

## Code và kiểm chứng

`packages/shared/src/content/heroes/brannoch.ts`, `brannoch.test.ts`; số ở `BALANCE.brannoch`.
Đà công khai là `brannoch.momentum`; khóa ẩn `brannoch.prey.<uid>` nhận diện chuỗi và đi theo dữ liệu trận khi serialize.
Không còn cờ đếm một lần mỗi hành động. Movement/death events cắt chuỗi ngay; hook trước hit kiểm lại mục tiêu.

**Khóa đường:** E áp thêm `brannoch.pinned` trong 1 lượt của bên chịu hiệu ứng, có cờ generic `blocksMovement`.
`swapLanes` và `pullToLane` từ chối khi một trong các tướng phải di chuyển mang cờ này; các chiêu nhảy cũng dùng cơ chế đó.
Khóa độc lập với Xích Chân, là khống chế xấu nên thanh tẩy được và chiêu tái chế không đặt nó. Test kiểm hai chiều đổi chỗ,
kéo, nhảy, hết hạn và tái chế.

- Khoá theo tướng (05/12/2026): Q/R `opposite` khoá con mồi đứng đối diện lúc đặt lá; nó bị đổi chỗ thì Q/R vẫn chém nó ở đường mới (`ctx.inFront`, hook trước hit dùng `inFront`). Đà vẫn theo luật đường: con mồi rời đường làm chuỗi treo rồi mất một nửa khi hắn chém, cú chém đó không cộng Đà. E chỉ kéo khi mục tiêu không phải kẻ bị khoá trước mặt. Test trong `brannoch.test.ts`.

## Art

Xanh rừng, vàng đất, đỏ râu; tiều phu râu đỏ dạn dày, rìu bán nguyệt lớn, khoác da sói. Không đổi art trong lane này.
