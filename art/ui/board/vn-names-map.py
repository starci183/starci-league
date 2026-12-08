import re,glob,sys,io
M={
"Light Bind":"Xích Ánh Sáng","Lucent Orb":"Cầu Quang Minh","Sunbeam":"Tia Nắng",
"Felling Arc":"Nhát Đốn","Timber Hook":"Móc Gỗ","Last Fell":"Nhát Đốn Cuối",
"Flame Pipe":"Ống Lửa","Magma Shell":"Vỏ Dung Nham","Eruption":"Phun Trào",
"Magnet Grab":"Nam Châm Kẹp","Overload Clamp":"Kẹp Quá Tải","Static Burst":"Xung Tĩnh Điện",
"Isolated Prey":"Con Mồi Lạc Đàn","Leaf Reap":"Lá Gặt","Pounce":"Vồ Mồi","Leaf Veil":"Màn Lá",
"Corroding Bubble":"Bọt Ăn Mòn","Torrent Barrage":"Mưa Thác","Depth Charge":"Bom Đáy Sâu",
"Shard Bolt":"Mũi Pha Lê","Crystal Ward":"Khiên Pha Lê","Shardfall":"Mưa Pha Lê",
"Blossom Ward":"Khiên Hoa",
"Hex Palm":"Chưởng Bùa","Mirror Feast":"Tiệc Gương","Copycat":"Bắt Chước",
"Shovel Strike":"Nhát Xẻng","Bury":"Chôn Vùi","Last Rites":"Lễ Tiễn Đưa",
"Needle Thrust":"Mũi Kim","Night Glide":"Lướt Đêm","Moonlit Ball":"Vũ Hội Trăng",
"Loose Cannon":"Pháo Ngông","Rattle Burst":"Liên Thanh","Drum Shell":"Đạn Trống","Double Barrel":"Nòng Đôi","Grand Finale":"Màn Kết Rực Rỡ",
"Fan Gust":"Gió Quạt","Spirit Swap":"Hoán Hồn","Enthrall":"Mê Hoặc",
"Crimson Cleave":"Chém Huyết","Blood Guard":"Huyết Thuẫn","Demon Rebirth":"Quỷ Tái Sinh",
"Sunrise Bash":"Đập Bình Minh","Dawn Riposte":"Phản Đòn Rạng Đông","Daybreak":"Rạng Đông",
"Thornshot":"Tên Gai","Leafstep":"Bước Lá","Verdant Volley":"Loạt Tên Xanh",
"Encore Note":"Nốt Hát Lại","Healing Ballad":"Khúc Ca Chữa Lành","Grand Concert":"Đại Nhạc Hội",
"Silencing Strike":"Đòn Câm Lặng","Iron Whirl":"Lốc Thép","Vanguard's Verdict":"Phán Quyết Tiên Phong",
"Splitting Ray":"Tia Chẻ","Abyss Rift":"Khe Vực Thẳm","Gaze of the Deep":"Ánh Nhìn Vực Sâu",
"Gale Burst":"Gió Giật","Eye of the Storm":"Mắt Bão",
"Lumen Study":"Học Ánh Sáng","Momentum":"Đà Chém","Scrap Shell":"Vỏ Phế Liệu","Spare Parts":"Phụ Tùng",
"Endless Appetite":"Đói Vô Tận","Prism Shatter":"Lăng Kính Vỡ","Wishing Glass":"Gương Ước","Grave Toll":"Thuế Mộ",
"Owl Eyes":"Mắt Cú","Gun Swap":"Đổi Súng","Blood Price":"Giá Máu","Seedling Arrows":"Tên Mầm","Fan Love":"Người Hâm Mộ",
"Frenzy · Gun Swap":"Cơn Điên · Đổi Súng","Steadfast":"Kiên Định","Unravel":"Tháo Gỡ",
}
keys=sorted(M,key=len,reverse=True)
pat=re.compile(r'\b('+'|'.join(re.escape(k) for k in keys)+r')\b')
lit=re.compile(r'"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`')
mode=sys.argv[1]
files=sys.argv[2:]
tot=0
for f in files:
    s=open(f,encoding='utf-8',newline='').read()
    if mode=='literals':
        n=lit.sub(lambda m: pat.sub(lambda k: M[k.group(1)], m.group(0)), s)
    else:
        n=pat.sub(lambda k: M[k.group(1)], s)
    if n!=s:
        c=len(pat.findall(s))
        tot+=1
        open(f,'w',encoding='utf-8',newline='').write(n)
        print(f)
print("files",tot)
