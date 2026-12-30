# Web credit shop
Sells the 600 and 1,500 credit packs on a website, paid through [Creem](https://docs.creem.io). Creem is the legal seller: it charges the card, handles VAT and sales tax, and sends the receipt.

It is switched off until `payments.shopUrl` in `site/config.js` is filled in. While that is empty, the game has no Player ID button and never contacts this server.

## How it works
1. The game makes a random key on the device. Its Player ID is worked out from that key. There is no account.
2. The player types the ID on the shop page, chooses a pack and pays on Creem's page. Anyone may pay for an ID, such as a parent.
3. Creem sends this server a signed message. The server records the purchase.
4. The game asks the server with its key and adds the credits once. Knowing only the ID is not enough to collect.

Buyers can withdraw on the shop page within 14 days and get everything back, even if credits were spent. The credits are then taken out of the game, and the balance can go below zero.

Limits: buyers confirm they are 18 or older, 5 purchases per player in 30 days, and 10 requests a minute per address.

## Test on your computer
`npm ci && npm test`, with Playwright available. It uses a stand-in for Creem and takes no money. **It has not yet been run against Creem itself**, so do the Creem test mode steps below before going live.

## Go live
Do steps 1 to 6 in Creem's test mode first.
1. **Web address.** Creem does not accept free addresses such as github.io, so the shop needs its own domain. The web version of the game must be published too.
2. **Creem.** Open an account and a store. In test mode, create two one-time products: 600 credits at 4.99 and 1,500 credits at 9.99, in USD, with tax included in the price. Put their ids in `wrangler.jsonc` as `CREEM_PRODUCT_MEDIUM` and `CREEM_PRODUCT_LARGE`.
3. **Cloudflare.** Open a free account and run `npx wrangler login`, then `npx wrangler d1 create pulse-chain-shop`. Put the database id it prints in `wrangler.jsonc`.
4. **Publish.** Run `npm run deploy`, then connect the web address to the Worker in Cloudflare.
5. **Messages from Creem.** In Creem, add a webhook to `https://<shop address>/api/webhook` for `checkout.completed`, `refund.created` and `dispute.created`.
6. **Secrets.** Run `npx wrangler secret put CREEM_API_KEY` and `npx wrangler secret put CREEM_WEBHOOK_SECRET`. They must never be put in a file, in GitHub or in a chat.
7. **Game.** In `site/config.js`, set `payments.shopUrl` to the shop address, and `payments.provider` to `'shop'` for the web version. Buy with Creem's test card, collect, then withdraw.
8. **Real money.** After Creem approves the account, create the same two products and webhook in live mode, change `CREEM_API` to `https://api.creem.io`, replace the ids and both secrets, and run `npm run deploy`.

## Before the iPhone app uses it
- Setting `shopUrl` also turns on the Player ID button in the iPhone app at its next build. Apple allows bought credits to be used there only if the game really runs on another platform and the same packs are sold in the app ([rule 3.1.3(b)](https://developer.apple.com/app-store/review/guidelines/)).
- The app must not mention the web shop. The button says only "Player ID".
- Update `store/privacy.html`, which says there is no server, and Apple's privacy answers.

## Change provider
Write another file with the three functions in `src/creem.js` and import it in `src/index.js`.
