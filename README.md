# StarCi League

Game bài chiến thuật 1v1, 5 lane, viết lại từ đầu với bộ chiêu mới. Bản thí điểm có 10 tướng.
Bản trước nằm ở [starci-league-2](https://github.com/starci183/starci-league-2).

| Phần | Công nghệ | Vai trò |
|---|---|---|
| `packages/shared` | TypeScript thuần | Luật game, tướng, chiêu. Server và client dùng chung |
| `packages/server` | Colyseus 0.16 | Server quyết định mọi luật |
| `cocos/` | Cocos Creator 3.8 | Client (tạo bằng Cocos Dashboard, chưa có) |

## Chạy

```bash
npm install
npm run dev:server   # ws://localhost:2667
npm run typecheck
npm test
```

Agent đọc [AGENTS.md](AGENTS.md) trước.
