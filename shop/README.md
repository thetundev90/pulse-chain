# Web games and shops
Puts Pulse Chain, Rule Runner, Echo Jump, Clawgic and Maze Mind on the web, each with a shop paid through [Creem](https://docs.creem.io). Creem is the legal seller: it charges the card, handles VAT and sales tax, and sends the receipt.

| Address | What is there |
| --- | --- |
| `games.codeinterview.dev` | the list of games |
| `<game>.games.codeinterview.dev` | the game, such as `pulse-chain.games.codeinterview.dev` |
| `<game>.games.codeinterview.dev/shop/` | its shop, refunds and terms |

**It runs in Creem's test mode: no real money is taken.** The iPhone apps are separate and do not use this shop.

## How it works
1. The game makes a random key on the device. Its Player ID is worked out from that key. There is no account.
2. The player types the ID on the shop page, chooses what to buy and pays on Creem's page. Anyone may pay for an ID, such as a parent.
3. Creem sends this server a signed message. The server records the purchase.
4. The game asks the server with its key and adds what was bought once. Knowing only the ID is not enough to collect.

Buyers can withdraw on the shop page within 14 days and get everything back, even if it was used. It is then taken out of the game, and the balance can go below zero.

Limits: buyers confirm they are 18 or older, 5 purchases per player in 30 days, and 10 requests a minute per address.

## Where things are
- `src/games.js`: the games and what each one sells. A game's `commit` says which version of its repository is on the web. To publish a newer one, change it.
- `src/products.js`: the id of each product in Creem, for test and live mode. The price charged is the one in Creem, so change both together.
- `src/index.js` is the server, for all the games. `web/shop-web.js` is the shop inside the other four games. Pulse Chain has its own.
- `npm run build` makes `dist/`. It downloads the other games from GitHub.

It is one Cloudflare Pages project, because Pages accepts subdomains while the domain itself stays managed elsewhere (at Vercel). Every push to `main` publishes it.

## Test on your computer
`npm ci && npm test`, with Playwright available. It uses a stand-in for Creem and takes no money. It takes about 10 minutes, because it waits for the speed limit.

## Set up
Done in test mode. No command line is needed.
1. **Database.** In Cloudflare, under Storage & databases, D1, create `pulse-chain-shop` and run the two files in `migrations/` in its Console, in order. Its id is in `wrangler.jsonc` and is not a secret.
2. **Website.** In Workers & Pages, create a Pages project named `pulse-chain-shop` from this repository: branch `main`, root directory `shop`, build command `npm run build`, output `dist`. Switch off preview deployments.
3. **Addresses.** In the project, under Custom domains, add `games.codeinterview.dev` and one address for each game. Where the DNS is managed (Vercel), add a CNAME record for each, such as `pulse-chain.games`, that points to the project's `pages.dev` address.
4. **Creem.** Create one product for each item in `src/games.js`, in USD, with tax included in the price, and put the ids in `src/products.js`.
5. **Messages from Creem.** Add one webhook to `https://games.codeinterview.dev/api/webhook` for `checkout.completed`, `refund.created` and `dispute.created`. It serves all the games.
6. **Secrets.** In the Pages project, under Settings, Variables and Secrets, add `CREEM_API_KEY` and `CREEM_WEBHOOK_SECRET` as secrets, then deploy again. They must never be put in a file, in GitHub or in a chat.
7. **Try it.** Buy with Creem's test card, collect, then withdraw.

## Take real money
After Creem approves the account, create the same products and webhook in live mode, put the ids under `live` in `src/products.js`, change `CREEM_API` in `wrangler.jsonc` to `https://api.creem.io`, and replace both secrets.

## Before the Pulse Chain iPhone app uses it
- Setting `shopUrl` in `site/config.js` turns on the Player ID button in the iPhone app at its next build. Apple allows bought credits to be used there only if the game really runs on another platform and the same packs are sold in the app ([rule 3.1.3(b)](https://developer.apple.com/app-store/review/guidelines/)).
- The app must not mention the web shop. The button says only "Player ID".
- Update `store/privacy.html`, which says there is no server, and Apple's privacy answers.

## Change provider
Write another file with the three functions in `src/creem.js` and import it in `src/index.js`.
