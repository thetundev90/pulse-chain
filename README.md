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
[Codemagic](https://codemagic.io) builds the app on its Macs, so you don't need one. `codemagic.yaml` has three workflows, which all run `tools/build-ios.sh`.

1. In [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list), register an App ID with the bundle id `com.samirovsky.pulsechain`.
2. In [App Store Connect](https://appstoreconnect.apple.com/apps), add a new iOS app with that bundle id. Pick a name (it must be unique on the App Store) and any SKU, such as `pulsechain`.
3. In [Users and Access, Integrations](https://appstoreconnect.apple.com/access/integrations/api), create a team key with Admin access. Apple requires Admin for signing without a Mac. The key file downloads only once.
4. In Codemagic, add this repository, then connect Developer Portal under Team integrations. Name the key `apple-key` and enter its issuer id, key id and file.
5. Start `1. Test build`. When it passes, start `2. Send to TestFlight`.

The Apple team id is set in `codemagic.yaml`.

Never put the key file in the repository.

## Before the public App Store release
- **Ads:** in AdMob, add the iPhone app and create a banner, an interstitial and a rewarded ad unit. Put the three unit ids in `adUnits` in `config.js` and the app id in `ios/App/App/Info.plist`. Publish `store/app-ads.txt` at the root of the website named on the App Store page, and create the European consent message in AdMob under Privacy & messaging. Only the public build shows real ads; TestFlight always shows test ads.
- **Purchases:** accept Apple's Paid Apps agreement (bank and tax details), then create the products `com.samirovsky.pulsechain.starter` (non-consumable) and `.small`, `.medium`, `.large` (consumable). Until then the shop shows Not available.
- **Privacy:** set `supportEmail` in `config.js` and `SUPPORT_EMAIL` in `store/privacy.html`, publish that page at a web address, and fill in Apple's privacy answers, including what AdMob collects.
- **Store page:** use the text in `store/listing.md` and the pictures in `store/screenshots`, then set age rating, and trader status if you sell in the EU.
- **Upload:** start `3. Send the public version to Apple`. `tools/check-release.js` stops it if test ads or contact details are left.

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

## App Clip
`ios/App/Clip` is a small demo that iPhones open without installing the game: a warm-up board, then one big reef, then an invitation to get the full game. It is written in SwiftUI because [Apple's guidelines](https://developer.apple.com/design/human-interface-guidelines/app-clips) tell App Clips not to use web views. It has no ads, purchases or data collection.

- `tools/check-clip.sh play` plays it in a simulator, and `tools/check-clip.sh build` checks its size and identity. GitHub runs both on pull requests.
- The clip travels inside the app, so `tools/build-ios.sh` sends both to Apple.
- The rules in `Engine.swift` must match `site/engine.js`.
- `store/clip-card.png` and `store/clip-card.md` are for the App Clip section in App Store Connect.
- To open the clip from the website, the site needs `.well-known/apple-app-site-association` naming `WD3VV9RBV9.com.samirovsky.pulsechain.Clip`, and a Smart App Banner. Both wait for the app's Apple ID number.
