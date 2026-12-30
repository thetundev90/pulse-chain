# Pulse Chain

A phone puzzle game. The same code runs in the browser (`site/index.html`) and as an iPhone app (`ios/`).

## Files
- `site/config.js`: ad settings, credit packs, prices, and what players earn
- `site/money.js`: ads and payments
- `site/engine.js`: puzzle rules and solver
- `site/levels.js`: 40 free levels and 20 expert levels, made by `tools/make-levels.js`
- `site/game.js`, `site/style.css`, `site/index.html`: the game
- `site/money-app.js`: AdMob ads, Apple purchases and saved progress, used in the iPhone app instead of `money.js`
- `tools/test.js`: plays the game in a phone-sized browser (needs Playwright)

## Send the iPhone app to TestFlight
The build runs on a GitHub Mac, so you don't need one.

1. In [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list), register an App ID with the bundle id `com.samirovsky.pulsechain`.
2. In [App Store Connect](https://appstoreconnect.apple.com/apps), add a new iOS app with that bundle id. Pick a name (it must be unique on the App Store) and any SKU, such as `pulsechain`.
3. In [Users and Access, Integrations](https://appstoreconnect.apple.com/access/integrations/api), create a team key with Admin access. Apple requires Admin for signing without a Mac. The key file downloads only once.
4. In this repository's Settings, Secrets and variables, Actions, add:
   - `ASC_KEY_P8`: the full text of the key file
   - `ASC_KEY_ID`: the key id
   - `ASC_ISSUER_ID`: the issuer id shown above the keys
   - `APPLE_TEAM_ID`: the team id from your [membership page](https://developer.apple.com/account#MembershipDetailsCard)
5. In Actions, open iPhone app, press Run workflow and tick Send to TestFlight.

Never put the key file in the repository or in a chat. After TestFlight works, you can revoke it and make a new one at any time.

## Before the public App Store release
- **Ads:** create the app and three ad units in AdMob, put the ids in `config.js` and `ios/App/App/Info.plist`, set `testAds: false`, and create the European consent message in AdMob.
- **Purchases:** accept Apple's Paid Apps agreement (bank and tax details), then create the products `com.samirovsky.pulsechain.starter` (non-consumable) and `.small`, `.medium`, `.large` (consumable). Until then the shop shows Not available.
- **Privacy:** set `supportEmail` in `config.js` and `SUPPORT_EMAIL` in `store/privacy.html`, publish that page at a web address, and fill in Apple's privacy answers, including what AdMob collects.
- **Store page:** use the text in `store/listing.md` and the pictures in `store/screenshots`, then set age rating, and trader status if you sell in the EU.
- **Upload:** run the build with both boxes ticked. `tools/check-release.js` stops it if test ads or contact details are left.

`@capacitor-community/admob` is held at 8.3.0 on purpose: later versions add a library that uses a private Apple API by default, which Apple can reject.

## Turn on real ads on the web
1. Put the game on your own domain and get it approved for AdSense, and for H5 Games Ads (needed for the full-screen and rewarded ads).
2. In `config.js`, set `provider: 'google'`, your `client` id and your `bannerSlot` id.
3. Check it with `test: true`, then set `test: false` when it goes live.

This code follows Google's documentation but has not been run with a real AdSense account.

Keep to these rules, or Google can close the account:
- Never ask or reward players for clicking an ad. Rewarding them for watching a rewarded ad is allowed.
- Keep the banner away from the board. Google recommends at least 150 pixels between ads and a game with fast clicking.
- The fish look may appeal to children. If children are part of the audience, extra ad and privacy rules apply.
- Visitors in Europe need a consent message before personalised ads.

## Turn on real payments on the web
Web purchases are simulated. Before selling credits you need:
1. A payment provider, connected in `buyPack()` in `money.js`.
2. A small server with player accounts that adds credits after the provider confirms a payment. Credits are now kept in the player's browser, where they can be edited or lost.
