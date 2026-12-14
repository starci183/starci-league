// Display-only proposals. Stable hero/slot ids keep gameplay, art and replays unchanged.
// In the reader, each row separates activation/target from resolution.
export const skills={
sylvaren:[
 ['Seedling Arrows','Khi đòn đánh trúng tướng địch','Thay sát thương tức thời bằng Dấu Tên trên ô của nó. Dấu do tướng này đặt gây 130% sát thương. Trong pha Chuẩn bị kế tiếp của bạn, cộng và giải từng nhóm nội tại, Q rồi R lên tướng đang đứng trong ô, kể cả khi người bắn đã bị hạ. Ô trống thì bỏ dấu.'],
 ['Thornshot','Chọn 1 tướng địch','Đặt 1 Dấu Tên Q lên ô nó đang đứng khi chiêu giải quyết. Sát thương vật lý gốc của dấu bằng 115 + 80% Công.'],
 ['Leafstep','Khi đối thủ nhắm riêng tướng này, chọn 1 đồng minh khác có thể đổi chỗ','Đổi chỗ với đồng minh đó. Chuyển đòn sang nó với 60% sát thương, rồi đặt 1 Dấu Tên nội tại lên ô của kẻ tấn công.'],
 ['Verdant Volley','Xét ô đối diện và 2 ô kề bên phía địch','Đặt 1 Dấu Tên R lên mỗi ô, kể cả ô trống. Mỗi dấu có sát thương vật lý gốc bằng 120 + 70% Công. Bỏ qua ô có tướng đã né chiêu này.']],
lirien:[
 ['Prism Shatter','Mỗi khi chiêu của tướng này gây sát thương cho 1 tướng địch','Nếu mục tiêu còn sống, gây thêm 2 sát thương phép cho mỗi dấu Lăng Kính trên nó. Sau đó, nếu nó còn sống, đặt thêm 1 dấu. Không giới hạn số dấu. Khi mục tiêu bị hạ, bỏ toàn bộ dấu trên nó.'],
 ['Shard Bolt','Chọn 1 tướng địch','Gây 36 + 15% Phép sát thương phép cho nó 3 lần. Tính Lăng Kính sau mỗi lần trúng. Dừng khi mục tiêu bị hạ.'],
 ['Crystal Ward','Khi chiêu đối phương nhắm đúng 1 tướng phe bạn','Chiêu đó chỉ gây 67% sát thương. Sau khi chiêu giải quyết, chia phần bị chặn thành 3 mảnh. Gây từng phần dưới dạng sát thương phép lên người tung chiêu đó.'],
 ['Shardfall','Áp dụng cho mọi tướng địch','Gây 95 + 60% Phép sát thương phép cho mỗi tướng, cộng thêm 15 cho mỗi dấu Lăng Kính trên chính nó. Tính riêng từng mục tiêu.']],
orrund:[
 ['Mountain Core','Khi tướng này vào sân, hồi sinh hoặc bắt đầu pha Chuẩn bị của bạn','Mỗi tướng phe bạn nhận thêm Giáp bằng 10 + 30% Giáp gốc của tướng này. Hai đồng minh kề bên nhận gấp đôi. Giữ mức thưởng tới lần tính lại. Khi tướng này bị hạ, bỏ phần Giáp đó.'],
 ['Mountain Pull','Áp dụng cho tướng địch đối diện và 2 đường kề','Đến hết lượt kế tiếp của đối phương, các tướng đó phải đánh thường vào tướng này nếu có thể. Trong thời gian đó, tướng này nhận thêm Giáp bằng Giáp gốc của nó.'],
 ['Stonewall','Khi 1 đồng minh là mục tiêu của đòn vật lý hợp lệ, chọn đồng minh đó','Giảm 1 lần sát thương vật lý từ chính mắt xích ấy đi 80 + Giáp gốc của tướng này. Áp dụng trước khi tính Giáp của mục tiêu.'],
 ['Landslide','Áp dụng cho phe bạn trong 2 lượt của bạn','Nhân 3 lượng Giáp do Mountain Core cấp. Trong thời gian đó, tướng này miễn Choáng. Không nhân phần Giáp riêng từ Mountain Pull.']],
mirri:[
 ['Mirror Wish','Sau khi giải quyết Q hoặc E của chính tướng này','Với xác suất 25%, lấy 1 lá Mimic từ Bộ bài lên tay. Nếu không còn, tạo lá đó. Tính cả lá Tạm, trừ chiêu mượn, sao chép, cướp và tái chế.'],
 ['Hex Bolt','Chọn 1 tướng địch','Gây 70 + 28% Phép sát thương phép cho nó.'],
 ['Mirror Feast','Chọn tướng địch đối diện','Gây 50 + 20% Phép sát thương phép cho nó. Tướng này hồi Máu bằng 40% lượng Máu mục tiêu thực mất.'],
 ['Mimic','Nếu tướng đối diện còn sống và R của nó khác Mimic, chọn mục tiêu theo R đó','Khi lá này giải quyết, dùng ngay R của tướng đối diện với tướng này là người tung.']],
valbrand:[
 ['Steadfast','Với mỗi ô trang bị còn trống','Tướng này nhận 15 Máu tối đa và 10 Công. Nếu sống qua lượt trước của bạn mà không dùng chiêu, đòn đánh thường kế tiếp gây thêm 10% sát thương. Không cộng dồn.'],
 ['Hushing Blow','Tối đa 2 lần mỗi lượt. Chọn tướng đối diện','Gây 56 + 140% Công sát thương vật lý cho nó, rồi khiến nó Câm Lặng 1 lượt.'],
 ['Steel Cyclone','Một lần mỗi lượt, khi mở chuỗi trong lượt bạn hoặc khi tướng này bị nhắm','Gây 40 + Công sát thương vật lý cho tướng đối diện, rồi hồi Máu bằng 40% lượng Máu thực mất của nó.'],
 ['Vanguard’s Verdict','Một lần mỗi lượt. Chọn tướng đối diện','Gây sát thương chuẩn bằng 120 + 80% Máu tối đa thưởng và 3 lần Công thưởng từ ô trang bị trống của tướng này.']],
cinderclaw:[
 ['Scrap Shell','Khi tạo lá chiêu cho tướng này trong pha Rút bài','Có thể lấy Q hoặc E từ Mộ làm lá Vỏ, giảm 25 mana, tối thiểu 0. Mỗi lá chiêu trong Mộ tính là 1 Phế Liệu và tăng 2% sức mạnh chiêu tái chế.'],
 ['Flame Pipe','Chọn tối đa 3 tướng địch','Tạo 1 lá chiêu đồng minh trong Mộ của bạn. Sau đó, gây 30 + 25% Phép + 1 mỗi Phế Liệu sát thương phép cho từng mục tiêu.'],
 ['Magma Shell','Khi tướng này bị chiêu hoặc đòn đánh đối phương nhắm tới','Tạo 1 lá chiêu trong Mộ. Tướng này nhận Khiên bằng 65 + 60% Phép + 3 mỗi Phế Liệu. Khi kẻ địch phá Khiên, gây sát thương cho nó bằng 30% lượng Khiên bị phá.'],
 ['Eruption','Áp dụng cho mọi tướng địch','Tạo 3 lá chiêu đồng minh trong Mộ. Sau đó, gây 60 + 60% Phép + 3 mỗi Phế Liệu sát thương phép cho từng tướng địch.']],
mordrek:[
 ['Grave Toll','Khi đòn đánh thường gây sát thương cho tướng địch','Đưa lá trên cùng Bộ bài địch vào Mộ của họ. Mỗi lá bị đốt cho 1 Hồn, lá chiêu cho 2. Mỗi Hồn cộng 1 Công và 5 Máu. Cứ đủ 25 Hồn, nhận 1 R. Khi bị hạ, mất một nửa số Hồn, làm tròn xuống.'],
 ['Gravedigger’s Cut','Chọn tướng đối diện','Gây 60 + 80% Công sát thương vật lý. Đốt 3 lá trên cùng Bộ bài địch, nhận Hồn, rồi hồi 10 Máu cho mỗi Hồn vừa nhận.'],
 ['Entomb','Khi đối thủ nhắm tướng này, chọn tướng đối diện','Gây 75 + Công sát thương vật lý và khiến nó Rã Giáp 2 lượt. Đốt 3 hoặc 4 lá địch với xác suất ngang nhau. Nhận Khiên bằng 40 + 3 mỗi Hồn.'],
 ['Last Rites','Chọn tướng đối diện','Đốt 5 lá trên cùng Bộ bài địch và nhận Hồn. Gây 185 + Công sát thương vật lý. Nếu mục tiêu còn sống, gây thêm 2,5 sát thương chuẩn mỗi Hồn đang có.']],
pyrra:[
 ['Frenzy Switch','Trong pha Chuẩn bị của bạn, chọn 1 dạng cho lượt này','Liên Thanh cộng 60% Tốc Đánh. Pháo Trống lan 50% sát thương đòn đánh sang 2 địch khác. Đánh trúng địch đã dưới 50% Máu cho 1 dấu Điên. Hạ 1 tướng địch cho 3 dấu. Mỗi dấu tăng 2% sát thương. Khi bị hạ, mất một nửa số dấu.'],
 ['Wildfire','Chọn 1 tướng địch','Tính 65 + 60% Công sát thương vật lý. Liên Thanh chia đều thành 3 phát. Pháo Trống gây đủ lượng đó rồi gây 50% cho mỗi trong 2 tướng địch khác.'],
 ['Double Barrel','Khi tướng này bị đối thủ nhắm tới','Giảm sát thương mắt xích đó còn 60%. Phản lại người dùng 50% sát thương tính trước khi giảm.'],
 ['Grand Finale','Chọn 1 tướng địch','Gây 215 + 80% Công + 20% Máu mục tiêu đã mất dưới dạng sát thương vật lý. Liên Thanh dùng 40% thay cho 20%. Pháo Trống gây thêm 50% sát thương đó cho các địch khác.']],
aurelle:[
 ['Light Study','Khi phe bạn trả mana','Cứ mỗi 5 mana đã trả, tăng vĩnh viễn 2 Phép cho tướng này. Giữ lại phần dư và toàn bộ Phép đã học khi bị hạ.'],
 ['Lightbind','Chọn 1 tướng địch','Gây 110 + 50% Phép sát thương phép. Nếu nó còn sống, khiến nó bị Xích Chân 1 lượt.'],
 ['Radiant Orb','Chọn 1 tướng địch','Gây 90 + 50% Phép sát thương phép, cộng 1 cho mỗi mana phe bạn đã trả từ đầu lượt này đến khi lá giải quyết, kể cả chi phí lá này.'],
 ['Sunbeam','Một lần trong pha Chính của bạn, dùng trực tiếp từ tướng. Chọn 1 tướng địch','Gây 260 + 90% Phép sát thương phép cho nó. Không cần lá trên tay.']],
velothur:[
 ['Unravel','Mỗi khi 1 tia chiêu trúng tướng địch','Đặt 1 dấu Tháo Gỡ lên nó. Khi đủ 3, bỏ 3 dấu và gây sát thương chuẩn bằng 40 + 30% Phép + 5% Máu tối đa mục tiêu. Truyền 1 dấu sang 1 địch khác ngẫu nhiên.'],
 ['Split Ray','Chọn 1 tướng địch','Gây 30 + 40% Phép sát thương phép cho nó, rồi gây 60 + 50% Phép sát thương phép cho mỗi trong 2 tướng địch khác ngẫu nhiên, không trùng nhau.'],
 ['Abyssal Rift','Chọn tối đa 3 tướng địch','Gây 60 + 60% Phép sát thương phép cho mỗi mục tiêu. Sau đó, gây thêm sát thương phép bằng 25% Máu đã mất của từng mục tiêu còn sống.'],
 ['Void Gaze','Lặp tối đa 10 lần','Chọn ngẫu nhiên 1 tướng địch còn sống và gây 25 + 20% Phép sát thương phép. Có thể chọn lại cùng mục tiêu. Dừng khi không còn mục tiêu.']],
krillmaw:[
 ['Endless Hunger','Khi bắt đầu pha Chuẩn bị của bạn hoặc có tướng khác bị hạ','Nhận 1 Đói. Khi chính mình bị hạ, nhận 3 và giữ toàn bộ dấu. Nhân lượng nhận với 1 + 2 lần tỉ lệ chí mạng. Không thể chí mạng. Mỗi phát đánh cộng 2 + 0,5% Máu tối đa mục tiêu cho mỗi Đói.'],
 ['Caustic Bubble','Chọn 1 tướng địch','Gây 150 + 60% Công sát thương vật lý, rồi khiến nó Rã Giáp 2 lượt.'],
 ['Cascade','Trong 2 lượt của bạn','Mỗi phát đánh thường cộng 1% Máu tối đa mục tiêu và lan sang mọi địch khác. Mỗi phát lan gây 10% đòn gốc, cộng 1% Máu tối đa và phần Đói tính theo từng địch.'],
 ['Depth Charge','Chọn 1 tướng địch','Gây 175 + 80% Công sát thương vật lý, cộng 10% Máu tối đa mục tiêu và thêm 0,5% mỗi Đói. Nếu hạ được nó, nhận thêm 3 Đói.']],
rinka:[
 ['Foxstep','Khi tướng này đổi ô','Nhận 1 lần tăng 35% sát thương cho Q, E hoặc R kế tiếp. Không cộng dồn. Mất khi bị hạ.'],
 ['Fan Gust','Chọn 1 tướng địch','Gây 110 + 50% Phép sát thương phép. Nếu nó còn sống, gây thêm sát thương chuẩn bằng 5% Máu nó đã mất.'],
 ['Spirit Swap','Chọn 1 đồng minh khác','Đổi chỗ với nó. Nếu đổi được, gây 150 + 60% Phép sát thương phép cho tướng địch đối diện ô mới. Chỉ tính Foxstep đã có trước khi đổi.'],
 ['Enthrall','Chọn 1 tướng địch','Gây 285 + 70% Phép sát thương phép và khiến nó Say Mê. Kéo nó về đối diện. Nó gây ít hơn 40% sát thương lên tướng này. Tướng này hồi 20% sát thương gây lên nó.']],

kaszhra:[
 ['Isolated Prey','Trong pha Chuẩn bị của bạn, xét tướng đối diện','Có 25% cơ hội khiến nó Cô Lập 1 lượt. Cộng 30 điểm phần trăm nếu nó không có Khiên lẫn hiệu ứng có lợi, cộng 30 nếu nó có bất lợi. Nếu nó Tàng Hình, phá Tàng Hình và chắc chắn Cô Lập. Đánh thường lên địch Cô Lập cộng 15 + 20% Công.'],
 ['Leaf Reap','Chọn tướng đối diện','Gây 40 + 60% Công sát thương vật lý. Nếu nó Cô Lập, cộng thêm 30 + 40% Công.'],
 ['Pounce','Một lần mỗi lượt. Chọn 1 tướng địch','Khiến nó Cô Lập 1 lượt, rồi gây 80 + Công sát thương vật lý cho nó.'],
 ['Leaf Veil','Khi đối thủ nhắm tướng này','Né mắt xích đó và Tàng Hình 1 lượt. Cô Lập tướng đối diện hoặc 1 địch khác nếu ô trống trong 1 lượt. Tạo 1 Q Tạm miễn phí. Xáo lá R gốc vào 5 vị trí đầu Bộ bài.']],
seluna:[
 ['Starlight','Trong pha Chuẩn bị của bạn','Hồi 15 Máu cho đồng minh còn ít Máu nhất trong số có thể được hồi.'],
 ['Moonbeam','Chọn 1 tướng đồng minh','Hồi cho nó 60 + 35% Máu nó đã mất.'],
 ['Moonlit Rescue','Chọn 1 đồng minh dưới 30% Máu hoặc sẽ xuống dưới mức đó khi giải chuỗi','Hồi cho nó 60 + 35% Máu nó đã mất.'],
 ['Full Moon','Áp dụng cho mọi tướng đồng minh có thể hồi Máu','Mỗi tướng hồi 70 + 35% Máu của chính nó đã mất.']],
solenne:[
 ['Dawn’s Favor','Khi phe bạn gây sát thương lên 1 tướng địch','Ba lần trúng đầu mỗi hành động trên từng mục tiêu có 15% cơ hội gây Choáng 1 lượt. Tướng này có 30% cơ hội. Mục tiêu đang Choáng nhận thêm sát thương bằng 2% Máu tối đa của tướng này.'],
 ['Daybreak Bash','Chọn tướng địch đối diện','Khiến nó Choáng 1 lượt.'],
 ['Solar Riposte','Khi 1 đòn đánh hoặc chiêu đơn mục tiêu nhắm tướng này','Đánh trả kẻ tung 3 lần. Mỗi lần gây sát thương vật lý bằng 3% Máu tối đa của tướng này và xét hiệu ứng nội tại riêng.'],
 ['First Light','Áp dụng cho mọi tướng địch','Gây 2 đợt sát thương phép. Mỗi đợt gây cho từng mục tiêu sát thương bằng 4% Máu tối đa của tướng này.']],
zephyra:[
 ['Tailwind','Trong pha Chuẩn bị của bạn','Đồng minh ít Máu nhất có thể được giúp nhận 15 Khiên. Đồng minh có Khiên nhận 8% Tốc Đánh. Khi Khiên vỡ, truyền 25% giá trị sang 1 đồng minh ở ô kề.'],
 ['Gust','Chọn 1 đồng minh','Nó nhận Khiên bằng 120 + 60% Phép.'],
 ['Eye of the Storm','Khi 1 đồng minh bị nhắm bởi đòn đánh hoặc chiêu đơn mục tiêu, chọn đồng minh đó','Trước khi đòn đó giải quyết, nó nhận Khiên bằng 120 + 60% Phép.'],
 ['Tempest','Áp dụng cho mọi tướng đồng minh','Mỗi tướng nhận Khiên bằng 70 + 60% Phép. Trong 2 lượt của bạn, Khiên vỡ truyền 100% giá trị thay cho 25%.']],
borvik:[
 ['Twin Armor','Khi đồng minh ở ô kề trúng đòn địch','Chuyển 20% sát thương sang tướng này. Mỗi lần nhận đòn, kể cả nhận thay, nhận 1 Song Giáp. Mỗi dấu cộng 1,5 Giáp và Kháng. Khi bị hạ, mất một nửa số dấu, làm tròn xuống.'],
 ['Ice Wall','Chọn 1 đồng minh khác','Nó nhận Khiên Băng bằng 100 + 4 mỗi Song Giáp tới đầu lượt kế của bạn. Mỗi lần Khiên đỡ đòn địch, tướng này nhận 1 Song Giáp.'],
 ['Behind Me','Khi đòn đánh hoặc chiêu đơn mục tiêu nhắm 1 đồng minh khác','Chuyển đòn đó sang tướng này với 60% sát thương. Trước khi trúng, nhận Khiên bằng 40 + 6% Máu tối đa + 50% Giáp.'],
 ['Glacial Fortress','Đến đầu lượt kế tiếp của bạn','Chuyển toàn bộ đòn địch nhắm đồng minh khác sang tướng này với 50% sát thương. Sát thương không thể khiến tướng này còn dưới 1 Máu.']],
sangrath:[
 ['Blood Price','Trước mỗi phát đánh thường, trả 10% Máu hiện tại','Công tăng theo tỉ lệ Máu đã mất, tối đa 100% Công gốc. Hút từ 10% đến 100% lượng Máu địch thực mất theo tỉ lệ Máu tướng này đã mất.'],
 ['Blood Slash','Trả 20% Máu hiện tại và chọn tướng đối diện','Gây sát thương vật lý bằng 20 + 90% Công + Máu vừa trả. Hút Máu theo Blood Price.'],
 ['Sanguine Guard','Khi 1 đòn đánh hoặc chiêu đơn mục tiêu nhắm tướng này, trả 20% Máu hiện tại','Nhận Khiên bằng lượng Máu vừa trả nhân với hệ số từ 1 đến 4,2. Hệ số tăng theo tỉ lệ Máu đã mất sau khi trả.'],
 ['Demon Reborn','Nếu chưa ở Dạng Quỷ, trả 50% Máu hiện tại','Vào Dạng Quỷ 2 lượt. Nhận thêm 50% Công tính ngay sau khi trả Máu. Lần đầu sắp bị hạ trong dạng này, giữ 30% Máu tối đa và kết thúc Dạng Quỷ.']],
noctua:[
 ['Owl Eyes','Khi đòn đánh thường của địch nhắm tướng này lên Chuỗi','Có 20% + 0,1% mỗi Công cơ hội né. Khi né, đánh trả 1 lần, gây 20 + 30% Công sát thương vật lý.'],
 ['Needle Thrust','Một lần mỗi đòn, khi Owl Eyes đã xác định né thành công','Đòn đánh trả lần này gây thêm 50 + 90% Công sát thương vật lý.'],
 ['Night Glide','Khi đòn đánh thường nhắm tướng này chưa được né','Né đòn đó và kích hoạt đòn đánh trả của Owl Eyes.'],
 ['Moonlit Waltz','Chọn tướng địch đối diện','Đối thủ dùng hết lá Đánh thường trên tay. Với mỗi lá, tướng đó đánh tướng này thành 1 mắt xích riêng. Mỗi lần không né được, tăng cơ hội né tiếp theo thêm 10 điểm phần trăm trong chuỗi.']],
malus:[
 ['Harvest','Trong pha Chuẩn bị của bạn, đặt lại số Táo thành 1','Khi đồng minh bị địch khống chế, tiêu 1 Táo để giải hiệu ứng và hồi 25 + 4% Máu tối đa cho nó. Đặt Phấn Hoa lên kẻ gây khống chế 2 lượt. Mỗi đồng minh ăn tối đa 1 Táo mỗi lượt. Táo thừa mất cuối vòng.'],
 ['Pollen Burst','Chọn 1 tướng địch','Gây 120 + 130% Phép sát thương phép. Nếu nó còn sống và có Phấn Hoa, bỏ Phấn Hoa và khiến nó Câm Lặng 1 lượt.'],
 ['Bloom Shield','Khi đồng minh bị nhắm và có Táo, chọn đồng minh đó','Tiêu 1 Táo. Nó nhận Khiên Hoa bằng 90 + 60% Phép. Khi Khiên vỡ, gây 60 + 50% Phép sát thương phép cho kẻ phá Khiên.'],
 ['Sacred Orchard','Đặt vào ô triệu hồi của phe bạn','Thay vật triệu hồi hiện tại bằng Cây Hộ Vệ có 150 Máu trong 3 lượt của bạn. Khi Táo giải khống chế, cây phản hiệu ứng đó về kẻ đã gây ra.']],
clasp:[
 ['Spare Parts','Khi tướng này cướp 1 lá bằng Q hoặc E','Nhận 1 Phụ Tùng. Mỗi dấu cộng 2 Giáp và 2 Kháng. Khi bị hạ, mất một nửa số dấu, làm tròn xuống.'],
 ['Magnetic Grip','Nếu đối thủ có bài trên tay, chọn 1 tướng địch','Cướp ngẫu nhiên 1 lá trên tay đối thủ. Gây 50 + 50% Giáp + 50% Kháng sát thương phép. Nếu cướp đúng chiêu của mục tiêu, kéo nó về ô đối diện.'],
 ['Overload Clamp','Khi đối thủ dùng 1 lá chiêu','Vô hiệu mắt xích đó. Nếu lá gốc còn trong Mộ đối thủ, lấy nó lên tay bạn. Khiến người tung Choáng 1 + 0,06% × Máu tối đa của tướng này lượt.'],
 ['Static Pulse','Áp dụng cho mọi tướng địch','Gây 40 + 10% Máu tối đa của tướng này sát thương phép. Khiến mỗi địch Câm Lặng 1 + 0,3% × Kháng lượt. Đối thủ bỏ ngẫu nhiên 2 lá thường từ tay vào Mộ.']],
ravessa:[
 ['Fallen Blades','Khi Chuỗi đạt mắt xích thứ 3','Nhận 1 Lưỡi Ngọc, tối đa 2. Đòn đánh thường tiếp theo tiêu mọi dấu và cộng 30 sát thương vật lý mỗi dấu. Nếu tướng này đánh lá từ mắt xích thứ 3 trở đi, nhận 1 lá chiêu khi Chuỗi giải quyết xong.'],
 ['Jade Cut','Chọn tướng địch đối diện','Gây 60 + 80% Công sát thương vật lý. Cộng thêm 30 cho mỗi mắt xích nằm dưới lá này khi giải quyết.'],
 ['Shadow Step','Chọn 1 địch đối diện với 1 đồng minh khác còn sống','Đổi chỗ với đồng minh đó. Dùng Bóng để tránh mắt xích địch đang nhắm tướng này hoặc đòn đầu tiên nhắm nó trong phần còn lại của lượt.'],
 ['Jade Lotus','Chỉ kích hoạt từ mắt xích thứ 3. Xét ô đối diện và 2 ô địch kề','Gây 40 + 80% Công sát thương vật lý cho mỗi địch kề và gấp đôi cho địch đối diện. Chia đều sát thương mỗi mục tiêu thành 3 đợt.']],
brannoch:[
 ['Momentum','Khi tấn công con mồi đối diện lần đầu','Đánh dấu nó. Từ vòng sau, mỗi lần trúng cùng con mồi còn đối diện cho trung bình 1,5 Đà. Mỗi Đà tăng 3% sát thương. Khi mất con mồi, mất một nửa số dấu, làm tròn xuống.'],
 ['Timber Cut','Chọn tướng đối diện','Gây 76 + Công sát thương vật lý, rồi hồi 1 Máu cho mỗi Đà còn lại sau đòn đánh.'],
 ['Timber Hook','Chọn 1 tướng địch','Nếu nó chưa đối diện, kéo nó vào ô đối diện. Gây 40 + Công sát thương vật lý và khiến nó bị Xích Chân 1 lượt.'],
 ['Final Hew','Chọn tướng đối diện','Gây 150 + 80% Công + 6 mỗi Đà sát thương chuẩn. Nếu chính tướng này hạ mục tiêu bằng lá R của mình, lấy lại lá đó từ Mộ lên tay.']],
tiffany:[
 ['Fan Club','Khi tướng này gây sát thương lên 1 tướng địch','Hồi Máu bằng 30% sát thương đã gây cho đồng minh bị thương có tỉ lệ Máu thấp nhất, kể cả tướng này.'],
 ['Encore','Chọn 1 tướng địch','Gây 70 + 50% Phép sát thương phép cho nó, rồi gây 60% lượng đó cho 1 tướng địch khác nếu có.'],
 ['Healing Refrain','Áp dụng cho mọi tướng địch','Gây 75 + 50% Phép sát thương phép cho từng mục tiêu. Mỗi lần gây sát thương đều kích hoạt Fan Club.'],
 ['Grand Concert','Đếm số đồng minh khác còn sống khi lá này giải quyết','Gây 140 + 60% Phép sát thương phép cho mỗi tướng địch, cộng thêm 45 cho mỗi đồng minh đã đếm.']],
velvette:[
 ['Turn the Tables','Khi 1 tướng địch giải quyết đòn đánh thường trong lúc tướng này còn sống','Có 15% cơ hội chuyển đòn đó sang 1 đồng đội ngẫu nhiên của kẻ đánh. Chỉ xét 1 lần cho cả đòn nhiều phát.'],
 ['Loaded Dice','Xét các lá Đánh thường trên tay đối thủ','Buộc đối thủ dùng tối đa 1 + 0,1% × Phép lá đó. Với mỗi lá, 1 tướng địch ngẫu nhiên đánh thường 1 đồng đội ngẫu nhiên của nó.'],
 ['Misdirection','Khi địch nhắm 1 đồng minh bằng đòn đánh hoặc chiêu đơn mục tiêu, chọn đồng minh đó','Chuyển mắt xích đó sang 1 đồng đội ngẫu nhiên của kẻ dùng, giữ nguyên sức mạnh. Phải có đích thay thế hợp lệ.'],
 ['Last Call','Áp dụng cho từng tướng địch còn sống','Buộc mỗi tướng đánh thường 1 + 1% × Phép lần. Mỗi lần chọn lại 1 đồng đội ngẫu nhiên của nó và dùng hiệu ứng đòn đánh của chính nó.']]
}

