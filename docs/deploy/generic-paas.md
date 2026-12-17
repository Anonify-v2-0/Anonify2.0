# Render, Railway, DigitalOcean App Platform

> **Draft for Render and DigitalOcean.** Written from each platform's
> documentation and the [contract](./README.md#the-contract); not yet followed
> end to end there. Verification is tracked in #247.

**Verified on:** Railway, 2026-12-18, image 1.19.3, Trial plan, under load
([Railway, followed end to end](#railway-followed-end-to-end)). Render and
DigitalOcean: not yet.

These platforms share one model: a web service, a background worker, a
scheduled or pre-deploy job, and managed Postgres. Anonify maps onto it
directly, with the same image for each part.

| Part | Render | Railway | DigitalOcean App Platform |
| --- | --- | --- | --- |
| Web (`ANONIFY_ROLE=web`, `serve`, port 3000) | Web Service from an image | Service with a public domain | Service component |
| Worker (`ANONIFY_ROLE=worker`, `serve`, no public port) | Background Worker | Service with no domain | Worker component |
| Migrations (`migrate`) | Pre-deploy command | Pre-deploy command | Job, kind `PRE_DEPLOY` |
| Postgres | Render Postgres | Railway Postgres | Managed PostgreSQL |
| Storage | Any S3-compatible bucket (S3, R2, B2) | Any S3-compatible bucket | Spaces (S3-compatible) |

## The settings every one of them needs

- Image `nabeelwasif/anonify2.0:<version>`, command `serve` (or `migrate`).
- `ANONIFY_ROLE` per service, `STORAGE_DRIVER=s3` with `S3_ENDPOINT`,
  `S3_BUCKET`, `S3_REGION` and keys, and the three secrets from
  `docker run --rm nabeelwasif/anonify2.0 keys`.
- `DATABASE_URL`, and `WORKFLOW_POSTGRES_URL` if the platform hands you a
  pooled URL ([database.md](./database.md)).
- Health check path `/api/ready` for web.
- At least **one** worker: none of these scale on a queue, so nothing would
  start one for the first document.
- The sweep runs in the worker. Skip the platform's cron.

## What differs

- **Shutdown grace.** Set `ANONIFY_DRAIN_SECONDS` to the platform's grace
  period minus ten seconds. Where it is short or fixed, a step cut short runs
  again and a lost run is restarted by the sweep (#182).
- **Request timeouts.** Progress streams stay open for minutes, sending a
  keep-alive comment after 15 quiet seconds (#244), so idle timeouts do not
  cut them. A platform that ends any response after a fixed total time makes
  the browser reconnect, which works but flickers; raise that limit if it
  can be raised.
- **Spaces** needs `S3_FORCE_PATH_STYLE=false` and the region's endpoint,
  for example `https://ams3.digitaloceanspaces.com`.

## Railway, followed end to end

Followed on 2026-12-18 with image 1.19.3, on the Trial plan, in `ams`, and
then put under the load harness (`benchmarks/README.md`, "Load results").
What the table above leaves out:

- **Services.** `web` and `worker` are each a service from the image
  `nabeelwasif/anonify2.0:<version>`, with `ANONIFY_ROLE` set. Railway
  injects its own `PORT`, so set `PORT=3000` and give the web service's
  domain target port 3000. The worker gets no domain.
- **Migrations.** Pre-deploy command `anonify migrate` on the web service.
  It ran the Prisma migrations and the workflow schema before the first
  replica started.
- **Health.** Health check path `/api/ready` on both, timeout 300. The first
  probe is refused while the server starts, then it passes in a few seconds.
- **Postgres.** `DATABASE_URL=${{Postgres.DATABASE_URL}}` is a direct
  connection over the private network, so `WORKFLOW_POSTGRES_URL` is not
  needed.
- **Storage.** A Railway bucket is S3-compatible. `railway bucket credentials`
  gives the endpoint, the bucket's real name (not the one you typed: it has a
  suffix), region `auto`, and `urlStyle: virtual-host`, so set
  `S3_FORCE_PATH_STYLE=false`. Create the bucket in the services' region:
  buckets come in `sjc`, `iad`, `ams` and `sin`, and one across an ocean
  turns every storage call into a long round trip.
- **Replicas.** The worker's replica count lives per region
  (`multiRegionConfig`, or the region list in the service's settings).
  Setting the service-wide count alone left one replica running.
- **PID 1.** Railway runs its own init, so tini is not PID 1 and warns that it
  cannot reap zombies. `TINI_SUBREAPER=1` silences it and makes tini a
  subreaper.
- **Shutdown.** A redeploy starts the new deployment, waits for its health
  check, then sends `SIGTERM` to the old one: there was no moment without a
  worker. With `drainingSeconds` (`RAILWAY_DEPLOYMENT_DRAINING_SECONDS`) at
  130 and `ANONIFY_DRAIN_SECONDS=120`, each worker logged every drain phase
  and exited in about five seconds, the readiness delay. A redeploy with
  draining set to 0 still delivered `SIGTERM` first, and the workers drained
  just as cleanly.
- **Memory.** The Trial plan caps each container at 2 vCPU and **1 GB**.
  That is too little for a worker: replicas were killed for memory under
  load at every concurrency tried, down to one job at a time, and a web
  replica serving 20 readers was killed once. Railway restarts the replica
  without logging why; the memory graph shows it reaching the limit. Nothing
  was lost (each restarted worker re-enqueued its runs, and the sweep
  restarts what a dead worker held), but a worker managed about a third of
  what the nightly guard's 2 vCPU / 4 GB worker does on its own hardware. Give workers 2 GB or more on a paid plan, and run two
  web replicas so a restart is not a gap.
