# Web credit shop
Sells the 600 and 1,500 credit packs on a website, paid through [Creem](https://docs.creem.io). Creem is the legal seller: it charges the card, handles VAT and sales tax, and sends the receipt.

Nothing is published yet. The iPhone app ignores the shop until `payments.shopUrl` in `site/config.js` is filled in.

## How it works
1. The game makes a random key on the device. Its Player ID is worked out from that key. There is no account.
2. The player types the ID on the shop page, chooses a pack and pays on Creem's page. Anyone may pay for an ID, such as a parent.
3. Creem sends this server a signed message. The server records the purchase.
4. The game asks the server with its key and adds the credits once. Knowing only the ID is not enough to collect.

Buyers can withdraw on the shop page within 14 days and get everything back, even if credits were spent. The credits are then taken out of the game, and the balance can go below zero.

Limits: buyers confirm they are 18 or older, 5 purchases per player in 30 days, and 10 requests a minute per address.

## The website
`npm run build` makes `dist/`: the shop at `/`, the web game at `/play/` and the server at `/api/`. Only that copy of the game has the shop switched on, and it shows no ads. The iPhone app keeps the settings in `site/config.js`.

The address is `games.codeinterview.dev`, set in `build.js`. It runs as a Cloudflare Pages project, because Pages accepts a subdomain while the domain itself stays managed elsewhere (at Vercel). A Cloudflare Worker would need the whole domain moved.

## Test on your computer
`npm ci && npm test`, with Playwright available. It uses a stand-in for Creem and takes no money. **It has not yet been run against Creem itself**, so do the steps below in Creem's test mode before going live.

## Go live
Do everything in Creem's test mode first. No command line is needed.
1. **Database.** In a free [Cloudflare account](https://dash.cloudflare.com/sign-up), open Storage & databases, then D1, and create `pulse-chain-shop`. In its Console, run the two files in `migrations/`, in order. Put the database id in `wrangler.jsonc`. The id is not a secret.
2. **Website.** In Workers & Pages, create a Pages project named `pulse-chain-shop` from this GitHub repository. Choose the branch to publish, the root directory `shop`, the build command `npm run build` and the output `dist`. Switch off preview deployments.
3. **Address.** In the project, under Custom domains, add `games.codeinterview.dev`. Then, where the DNS of codeinterview.dev is managed (Vercel), add a CNAME record named `games` that points to the project's `pages.dev` address.
4. **Creem.** In test mode, create two one-time products: 600 credits at 4.99 and 1,500 credits at 9.99, in USD, with tax included in the price. Put their ids in `wrangler.jsonc` as `CREEM_PRODUCT_MEDIUM` and `CREEM_PRODUCT_LARGE`.
5. **Messages from Creem.** In Creem, add a webhook to `https://games.codeinterview.dev/api/webhook` for `checkout.completed`, `refund.created` and `dispute.created`.
6. **Secrets.** In the Pages project, under Settings, Variables and Secrets, add `CREEM_API_KEY` and `CREEM_WEBHOOK_SECRET` as secrets, then deploy again. They must never be put in a file, in GitHub or in a chat.
7. **Try it.** Open `/play/`, buy with Creem's test card, collect, then withdraw.
8. **Real money.** After Creem approves the account, create the same products and webhook in live mode, change `CREEM_API` to `https://api.creem.io`, and replace the product ids and both secrets.

From a command line, `npm run deploy` does the database and website steps after `npx wrangler login`.

## Before the iPhone app uses it
- Setting `shopUrl` in `site/config.js` turns on the Player ID button in the iPhone app at its next build. Apple allows bought credits to be used there only if the game really runs on another platform and the same packs are sold in the app ([rule 3.1.3(b)](https://developer.apple.com/app-store/review/guidelines/)).
- The app must not mention the web shop. The button says only "Player ID".
- Update `store/privacy.html`, which says there is no server, and Apple's privacy answers.

## Change provider
Write another file with the three functions in `src/creem.js` and import it in `src/index.js`.
