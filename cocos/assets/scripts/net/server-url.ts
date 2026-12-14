// Where the client finds the Colyseus server, decided at runtime so one web build serves every place it is opened:
// 1. `?server=<ws or wss url>` in the page address wins (a review build pointed at another server);
// 2. a page opened on this machine (localhost, 127.0.0.1, the editor preview) talks to the local `npm run dev:server`;
// 3. everywhere else (league.starci.org) talks to the production server.

/** The production server's WebSocket origin (the server's /health answers on the same host over https). */
export const PRODUCTION_SERVER_URL = "wss://api.league.starci.org";

/** The local `npm run dev:server` (packages/server, port 2667). */
export const LOCAL_SERVER_URL = "ws://localhost:2667";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", ""]);

/** The server URL for a page location; `location` is optional so a native build (no window) gets production. */
export const serverUrlFor = (location?: { hostname: string; search: string }): string => {
  if (!location) return PRODUCTION_SERVER_URL;
  const wanted = new URLSearchParams(location.search).get("server");
  if (wanted && /^wss?:\/\/[^\s]+$/.test(wanted)) return wanted;
  if (location.hostname === "league-dev.starci.org") return "wss://league-dev.starci.org";
  return LOCAL_HOSTS.has(location.hostname) ? LOCAL_SERVER_URL : PRODUCTION_SERVER_URL;
};

/** The server URL of the running page. */
export const serverUrl = (): string => serverUrlFor(typeof window === "undefined" ? undefined : window.location);
