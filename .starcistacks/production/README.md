# production

The game online: the Colyseus server with PostgreSQL 16 and Redis 7 as the Swarm stack `league-production` on sv-hk-1
(103.130.216.216), and the Cocos web client on Cloudflare Pages.

| what | where |
|---|---|
| web | https://league.starci.org (Cloudflare Pages project `starci-league`, `.github/workflows/web.yml`) |
| api | https://api.league.starci.org/health, wss://api.league.starci.org (the shared edge Traefik of sv-hk-1 on 103.130.216.201) |
| stack | `league-production` on sv-hk-1: `server`, `postgres`, `redis` (`infra/swarm/stack.yaml`) |
| deploy user | `deploy-starci-league-production` (docker group, key only, no sudo, password locked); operator alias `ssh sv-hk-1-league` |
| image | `ghcr.io/starci183/starci-league-server`, tagged `sha-<commit>`, deployed by digest |

This repository is no app of the StarCi harness (no `hfs.json`), so `starci app sync` renders no workflow and `starci app
stack deploy` does not run here. The delivery follows the harness's shape by hand: an immutable image per commit, deployed
by digest, health-gated rollout with Swarm's own rollback, secrets as versioned external Swarm secrets sealed in the tree,
the shared edge for the public door, and a deploy user of its own.

## Operations

| operation | command | acceptance |
|---|---|---|
| prepare | done once (below, "Made once"); a new server repeats it | the deploy user logs in; both Swarm secrets exist |
| doctor | `ssh sv-hk-1-league 'docker stack ps league-production'` | every task `Running`, none restarting |
| up / deploy | push to `main` touching the server, or run `server` (Actions, workflow_dispatch) | `deploy` green: the new image's task is healthy and its `/health` says database up, redis up |
| status | `ssh sv-hk-1-league 'docker service ls --filter label=com.docker.stack.namespace=league-production'` | desired = running replicas |
| logs | `ssh sv-hk-1-league 'docker service logs --since 30m --tail 200 league-production_server'` | names and counts only; no value is logged |
| down | never by default. Stopping it is `docker stack rm league-production` by the owner; volumes and secrets survive it | the named volumes stay |
| verify | `curl -fsS https://api.league.starci.org/health` and open https://league.starci.org | `{"ok":true,"checks":{"database":"up","redis":"up"}}` |

**Rollback.** Each service rolls back by itself when its new task fails its healthcheck (`update_config.failure_action:
rollback`). To return to an older release, run `server` again from that commit (workflow_dispatch on its sha), or
`docker service update --rollback league-production_server`. A rollback restores the service, never data.

## Web client

`.github/workflows/web.yml` builds `cocos/` with Cocos Creator 3.8.8 on `windows-latest` (the editor is downloaded from
download.cocos.com, checked against its sha256 and cached) and deploys `cocos/build/web-desktop` with `wrangler pages
deploy`. The page picks its server at runtime (`cocos/assets/scripts/net/server-url.ts`): `?server=` first, the local
`ws://localhost:2667` on a localhost page, `wss://api.league.starci.org` everywhere else.

The local fallback, the same output from the owner's machine (the editor installed by Cocos Dashboard):

```bash
npm run build:cocos
npx wrangler@4.162.0 pages deploy cocos/build/web-desktop --project-name starci-league --branch main
```

## Secrets

One sealed member, `secrets/db.enc.yaml` (`POSTGRES_PASSWORD`, `DATABASE_URL`), sealed by `.sops.yaml` to the sv-hk-1
server key and its backup key only: no developer machine opens it. Its values live in Swarm as
`league-production-postgres-password-v1` (granted to `postgres`) and `league-production-database-url-v1` (granted to
`server` as `DATABASE_URL_FILE`). A new value is a new versioned name (`-v2`) in the member, the Swarm secret and the
stack file together, never an overwrite; postgres keeps the password it was initialised with, so a rotation also runs
`ALTER ROLE league PASSWORD ...` inside the database first.

CI holds the deploy transport only, on the GitHub Environment `production` (deployments from `main` only):
`VPS_SSH_KEY`, `VPS_KNOWN_HOSTS` (secrets), `VPS_HOST`, `VPS_PORT`, `VPS_USER` (variables), and for the web
`CLOUDFLARE_API_TOKEN` (secret) and `CLOUDFLARE_ACCOUNT_ID` (variable). Access to the Docker socket is root on the host
in effect: the deploy key is the app's alone and is revoked by removing the user (`userdel -r
deploy-starci-league-production` as root).

## Data

| volume | holds | kept |
|---|---|---|
| `league-production-db-data` | PostgreSQL: `players`, `decks`, `schema_migrations` | authoritative. Known gap: no off-host backup yet; until one exists, a lost volume loses every player and deck |
| `league-production-redis-data` | Colyseus presence and room cache | derived: rebuilt by the running server; a lost volume drops only live rooms |

Migrations live in `packages/server/migrations` (`NNNN_name.sql`, applied in name order, each in its own transaction with
its `schema_migrations` row, under an advisory lock) and run when the server boots, before it listens. They only add;
a destructive change waits until no running release reads the column or table.

## Made once (2026-11-30)

1. The deploy user, by the step of the harness's `starci vps grant` run as root (the verb refuses sv-hk-1 as a
   config.yaml machine with no allowed projects): `deploy-starci-league-production`, docker group, key
   `~/.ssh/starci_sv_hk1_deploy_league_ed25519` on the owner's machine.
2. The Swarm secrets from one generated value, sealed first into `secrets/db.enc.yaml`, never printed.
3. The GitHub Environment `production` and its secrets and variables above (`gh secret set` / `gh variable set` on stdin).

## Owner steps

- **DNS.** `api.league.starci.org`: an A record to `103.130.216.201`, DNS only (grey cloud), in the zone of the domain;
  Traefik then issues its certificate by DNS-01, so its Cloudflare token must cover that zone. `league.starci.org`: the
  custom domain of the Pages project (Pages adds its CNAME).
- **Pages.** `npx wrangler login`, then `npx wrangler pages project create starci-league --production-branch main`, and the
  custom domain `league.starci.org` in the dashboard (Workers & Pages > starci-league > Custom domains).
- **CI token.** A Cloudflare API token with Account / Cloudflare Pages / Edit, set as the `production` secret
  `CLOUDFLARE_API_TOKEN` (`gh secret set CLOUDFLARE_API_TOKEN --env production --repo starci183/starci-league`, pasted at
  its prompt) and the account id as the variable `CLOUDFLARE_ACCOUNT_ID`.

## Interim web (2026-11-30)

Until the Pages token is set, the web build is served by the stack `league-production-web`
(`infra/swarm/web-stack.yaml`) at https://api.league.starci.org/play/. To update: pack `cocos/build/web-desktop`, unpack into
a new `~/web-<sha>` on the host, point the bind mount at it, `docker stack deploy -c web-stack.yaml league-production-web`.
Remove the stack once league.starci.org is live on Pages.
