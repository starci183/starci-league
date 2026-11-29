# StarCi League

Game bài chiến thuật 1v1, 5 lane, viết lại từ đầu với bộ chiêu mới. Có 20 tướng.
Bản trước nằm ở [starci-league-2](https://github.com/starci183/starci-league-2).

| Phần | Công nghệ | Vai trò |
|---|---|---|
| `packages/shared` | TypeScript thuần | Luật game, tướng, chiêu, bot. Server và client dùng chung |
| `packages/server` | Colyseus 0.16 | Server quyết định mọi luật |
| `cocos/` | Cocos Creator 3.8.8 | Client: đấu bot (Dễ, Thường, Khó) hoặc hai người chung máy, chạy luật ngay trong máy. Skin UI lấy từ starci-league-2 |

## Chạy

```bash
npm install
npm run dev:server   # ws://localhost:2667
npm run typecheck
npm test
npm run build:cocos   # đồng bộ shared + art rồi build web vào cocos/build/web-desktop
```

Sửa `packages/shared` hoặc `art/` thì chạy `npm run sync:cocos` trước khi mở project trong Cocos Creator.

Agent đọc [AGENTS.md](AGENTS.md) trước.
