# Плай

Demo site of three cabins in the Carpathian forest: availability calendar, booking, cancelling by a private link, admin page. Ukrainian and English. The place, prices and terms are made up.

Live: https://plai-cabins.kirilion4ik0608.workers.dev

Vue 3, GSAP, Cloudflare Worker, D1.

## Run locally

```
npm install
copy .dev.vars.example .dev.vars
npm run dev:api
npm run dev:web
```

Site: http://localhost:5181, admin: http://localhost:5181/uk/admin (the password is in `.dev.vars`).

`npm test` starts the server part on an empty database and checks double booking, input, admin access and the request limit.

## Good to know

- One row per taken night in `nights`, primary key (cabin, date): two guests cannot get the same night.
- Cabins and prices come from `worker/schema.sql` on the first run, later from the admin page.
- Before deploying set your own `ADMIN_PASSWORD` as a secret: `npx wrangler secret put ADMIN_PASSWORD`.
- Animation is on from the first visit, even when the system asks for reduced motion; the switch in the footer or `?motion=off` turns it off.
- Photos: [docs/photo-sources.md](docs/photo-sources.md).
