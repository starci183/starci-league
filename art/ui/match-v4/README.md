# StarCi League · Chuyển động trên sân

Ba bố cục dùng chung luật, chân dung, khung bài và mặt sân. A ưu tiên đối xứng, B và C thay đổi vị trí tay, nút lượt và vùng phản hồi. C là bố cục dùng để so sánh 17 chuyển động. Các hình trong previews là ảnh tĩnh của bản thử.

## Cách xem

Mở StarCi-League-UX.html để đổi bố cục và thử một lượt trao đổi. Chọn Nối chuỗi, bấm Phá Phép rồi đợi hai bên bỏ qua để xem lá Thiêu Đốt bị xé. Trong Khai cuộc, chọn Đánh thường, chọn Sylvaren rồi đáp Kiệt Sức bằng Phá Phép để xem chuỗi ba lá.

Trong StarCi-VFX-san.html, tên sự kiện dẫn tới cảnh tương ứng. Chọn một trong ba khoảng thời gian để dừng ở giữa nhịp. Dùng phím trái, phải để đổi cảnh và phím cách để phát hoặc dừng. Mặc định phát chậm 0,5×. Đặt hai HTML và StarCi-League-4-luot.mp4 cạnh nhau khi xem ngoại tuyến.

## Ba điều cần thấy dù tắt chữ

1. Lá bắt đầu ở đâu. Rút một lá làm bộ giảm một, chiêu sinh từ tướng, Đánh thường sinh ở tay. Tay mở khe trước khi nhận lá.
2. Ai tác động. Phá Phép đánh đen đúng lá bị ngắt. Clasp kéo lưng bài bằng nam châm. Mordrek đốt đỉnh bộ rồi thu Hồn từ Mộ. Đòn đánh dùng bộ hiệu ứng của tướng thực hiện.
3. Lá đi đâu. Bỏ bài giữ lá nguyên vẹn khi tới Mộ. Lá Tạm hết hạn tan tại tay. Khi bị cướp, chỉ người được phép biết lá mới thấy mặt. Cặp số tại các chồng phản ánh số lá thực sự di chuyển.

## Ghép vào Cocos

| Thời điểm | Dữ liệu cần dùng | Cách phát |
| --- | --- | --- |
| Đánh một lá | chainLinkAdded, cardCid, n, casterUid | Nhấc lá, thu về mắt xích. Nếu luật đã đưa lá vào Mộ, không thêm lần nữa. |
| Đang chờ | priority, passes, legalActions, hạn server | Chỉ viền sáng lá hợp lệ. Chạm vùng tối hủy chọn. Hạn 5 giây giữ nguyên. Hai lần bỏ qua liên tiếp mới giải chuỗi. |
| Bị Phá Phép | linkFizzled, cause = negated, link.mod.bySkillId = counterspell | Xé hình đại diện của mắt xích. Không đánh vào tướng. byLink dành cho hiệu ứng trạng thái và có thể trống. |
| Né hoặc mất đích | dodged, dead, noTarget, status | Trả phản hồi theo nguyên nhân. Không xé lá. |
| Đòn hợp lệ | linkResolving, sự kiện sát thương, hồi máu, khiên | Gọi playChangeFx và biến thể của tướng hoặc phép. Chỉ một lớp phát va chạm. Cập nhật số ở nhịp trúng. |
| Đổi vùng | mã lá, vùng đi và đến, chủ cũ và mới, nguồn, thứ tự | Gắn tọa độ vào bố cục đang dùng. Chụp vị trí trước khi dồn tay. Phát xong thì trả quyền vẽ cho vùng đích. |

### Trường hợp cần phân biệt

- Clasp Q cướp ngẫu nhiên, lá Tạm tan khi bị lấy. E ngắt kỹ năng và chỉ lấy lá gốc nếu còn trong Mộ. R ép bỏ tối đa hai lá thường vào Mộ đối phương.
- Brannoch R trở về cùng mã khi hạ gục. Cinderclaw P tái chế Q hoặc E với mã mới, giảm 25 mana, loại R. Cinderclaw Q tạo trực tiếp trong Mộ.
- Mordrek Q chuyển tối đa ba lá từ bộ địch vào Mộ địch. Dừng ở số thực tế nếu bộ cạn. Tách nhịp lấy lá khỏi nhịp Hồn bay về.
- Muốn mở rộng sang Mirri R cần kiểm tra lá lấy từ bộ hay được tạo mới. Với đòn bị ép dùng hoặc trả giá bằng bài, lấy nguyên nhân từ kỹ năng trước khi chọn chuyển động.

### Giới hạn bản thử

Ma trận minh họa 17 tình huống bằng trạng thái dựng sẵn. Bản thử tương tác dùng luật shared và hiệu ứng trúng đích rút gọn. Video ghép cảnh chiến đấu từ Cocos với giao diện thử, không có tiếng. Âm thanh ghi trong ma trận là đề xuất.

Hiện engine chưa phát một sự kiện riêng cho mọi lần bài đổi vùng. Chỉ so số lượng không phân biệt được tạo mới, tái chế và đổi chủ trong cùng một bước. Khi nối multiplayer cần gửi sự kiện theo từng người xem, che danh tính bài ẩn từ server. Không dùng vị trí, mã hoặc chân dung để lộ tay đối phương. Hủy chuyển động cũ khi nhận lại toàn bộ trạng thái sau kết nối lại.

## Tài nguyên và kiểm tra

- assets/a, b, c và slices.json chứa các phần giao diện. layouts.json ghi vị trí trên khung 1920 × 1080. assets/frames chứa khung alpha và mặt nạ cửa sổ. Giữ tâm ô khóa trùng tâm khung tướng.
- flow và interrupt chứa nét vẽ hiệu ứng mới. field và hits đóng gói lại các mẫu từ atlas sẵn có của dự án. Mặt lá, đường bay, mặt nạ xé, sóng mana, chữ và thời gian được ghép bằng mã. Giữ nguyên bộ VFX đã duyệt của từng tướng.
- matrix.json liệt kê từng nguồn, đích, ba nhịp, số mili giây, điểm nối luật và điều kiện loại trừ. matrix.js là nguồn để sửa. verify.mjs kiểm tra luật phản hồi, chuỗi hai và ba lá, bốn lượt cùng số lá thay đổi ở sáu vùng trong 17 cảnh.
- Đặt mã tại art/ui/match-v4 trong repo StarCi League. Cần packages/shared, tài nguyên Cocos, Node với tsx, sharp, esbuild và @napi-rs/canvas. Chạy `node --import tsx verify.mjs` rồi `node build.cjs --studio`. Hai trang và ảnh xem trước được ghi vào _work. Gói thiết kế chỉ chứa phần giao diện và mẫu chuyển động.

## Cơ sở thiết kế

Theo [Riot về độ rõ trong giao tranh](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/), dành độ tương phản mạnh nhất cho hành động ảnh hưởng quyết định. [Đội Hearthstone](https://hearthstone.blizzard.com/en-us/news/22552047/developer-insights-the-art-behind-the-science) mô tả cách đặt phản hồi ngay nơi thay đổi xảy ra. Bản thử dùng nguyên tắc này để giữ rút và bỏ bài ở khu vực tay, dành vùng giữa cho ngắt chuỗi.

[Từ điển Magic](https://magic.wizards.com/en/keyword-glossary) phân biệt bỏ từ tay và chuyển đỉnh bộ vào Mộ. [Hướng dẫn Runeterra](https://support.riotgames.com/en-us/legends-of-runeterra/gameplay/playing-cards-ability-and-spell-timing-mechanics-legends-of-runeterra) giúp đối chiếu thời điểm chơi lá và thời điểm giải hiệu ứng. Điều kiện và số liệu trong ma trận lấy từ luật StarCi.

