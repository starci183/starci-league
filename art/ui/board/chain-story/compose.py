"""Compose the painted rules boards with Vietnamese captions into phone-friendly PNG pages via headless Chrome."""
import subprocess, pathlib

HERE = pathlib.Path(__file__).parent
CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe"

PAGES = [
    ("p1", "Lồng chiêu như chain link · 1/5", "Địch mở chuỗi",
     "Brannoch tung Nhát Đốn Cuối vào Aurelle, sát thương chuẩn đủ hạ gục. Mắt xích 1 nằm trên chuỗi, chưa xử lý: ai cũng còn quyền trả lời."),
    ("p2", "Lồng chiêu như chain link · 2/5", "Mình trả lời: Đổi Hướng",
     "Velvette dùng lá Nhanh Đổi Hướng: mắt xích 1 bị bẻ sang một đồng đội của chính Brannoch. Mắt xích 2 chồng lên trên."),
    ("p3", "Lồng chiêu như chain link · 3/5", "Địch phản lại: Đập Bình Minh",
     "Solenne thấy kèo bị lật, dùng lá Nhanh làm Choáng Velvette. Mắt xích 3 xử lý trước, Velvette choáng thì Đổi Hướng hụt, Aurelle vẫn chết."),
    ("p4", "Lồng chiêu như chain link · 4/5", "Mình chốt: Kẹp Quá Tải",
     "Clasp vô hiệu lá của Solenne, cướp luôn lá đó về tay, rồi làm Solenne Choáng. Mắt xích 4 nằm trên cùng."),
    ("p5", "Lồng chiêu như chain link · 5/5", "Giải chuỗi từ trên xuống",
     "4: Solenne bị vô hiệu và choáng, lá bay về tay Clasp. 3: hụt. 2: Đổi Hướng thành công. 1: rìu của Brannoch chém trúng chính đồng đội Sangrath. Aurelle sống. Một lượt, bốn lá, lật kèo hoàn toàn."),
    ("c1", "Chiến thuật đội hình", "Chọn 1 tướng làm chủ lực",
     "Aurelle học Phép từ mọi mana cả đội trả. Bốn đồng đội đánh lá rẻ liên tục để nuôi cô, rồi Tia Nắng kết liễu. Mỗi đội hình có một kế hoạch riêng, bài trên tay quyết định combo theo tình huống."),
    ("g1", "Trận đấu lớn dần", "Từ 1v1 đến 5v5",
     "Đầu trận chỉ mở vài đường, càng về sau càng mở thêm. Đội hình mạnh đầu trận hay mạnh cuối trận là lựa chọn của bạn."),
]

CSS = """body{margin:0;background:#0b1020;color:#ece8dc;font-family:"Segoe UI",Arial,sans-serif;width:1536px}
.top{padding:22px 36px 10px}.k{color:#8fb4ff;font-size:24px;letter-spacing:1px;text-transform:uppercase}
h1{color:#e8be60;font-size:52px;margin:4px 0 0}img{display:block;width:1536px}
p{font-size:32px;line-height:1.45;margin:0;padding:18px 36px 30px;color:#e6e0d0}"""

for key, kicker, title, text in PAGES:
    img = HERE / f"{key}.png"
    if not img.exists():
        print("missing", key)
        continue
    html = HERE / f"page-{key}.html"
    html.write_text(f'<!DOCTYPE html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>'
                    f'<div class="top"><div class="k">{kicker}</div><h1>{title}</h1></div>'
                    f'<img src="{key}.png"><p>{text}</p></body></html>', encoding="utf-8")
    out = HERE / f"page-{key}.png"
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--allow-file-access-from-files", "--hide-scrollbars",
                    "--window-size=1536,1420", f"--screenshot={out}", html.resolve().as_uri()], capture_output=True)
    print("ok", out.name)
