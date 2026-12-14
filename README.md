# StarCi League

Game bài chiến thuật 1v1, 5 lane, viết lại từ đầu với bộ chiêu mới. Có 20 tướng.
Bản trước nằm ở [starci-league-2](https://github.com/starci183/starci-league-2).

| Phần | Công nghệ | Vai trò |
|---|---|---|
| `packages/shared` | TypeScript thuần | Luật game, tướng, chiêu, bot. Server và client dùng chung |
| `packages/server` | Colyseus 0.16 | Server quyết định mọi luật |
| `cocos/` | Cocos Creator 3.8.8 | Client: đấu bot (Dễ, Thường, Khó) hoặc hai người chung máy, chạy luật ngay trong máy. Skin UI lấy từ starci-league-2 |

## Chạy

Máy mới cần Node.js 22, Python có Pillow và Cocos Creator 3.8.8. Chạy từ thư mục gốc của repo.

```bash
npm ci
npm ci --prefix cocos
npm run sync:cocos
npm run typecheck
npm test
npm run build:cocos   # đồng bộ shared + art rồi build web vào cocos/build/web-desktop
```

Để chạy bản dev, mở hai terminal ở thư mục gốc. Chạy `npm run dev:server` ở terminal thứ nhất và `node scripts/serve-cocos-dev.mjs` ở terminal thứ hai. Mở [sân thử chuỗi 8 lá](http://localhost:7459/?scenario=chain8) hoặc [sân thử trang bị](http://localhost:7459/?scenario=gear).

Để dựng đúng bản thử Sangrath, đặt `$env:STARCI_SANGRATH_PREVIEW='1'` trong PowerShell trước khi chạy `npm run build:cocos`. Nếu cài Creator ở thư mục khác mặc định, đặt `COCOS_CREATOR` trỏ tới file `CocosCreator.exe`.

Sửa `packages/shared` hoặc `art/` thì chạy `npm run sync:cocos` trước khi mở project trong Cocos Creator.

Agent đọc [AGENTS.md](AGENTS.md) trước.
