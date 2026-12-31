# App Store page

The **App Store page** workflow on GitHub reads this file and `app-store.json`, and fills in App Store Connect. Only its `submit` choice sends the app to review.

- **Name (30 max):** Pulse Chain
- **Subtitle (30 max):** Set off the perfect chain
- **Category:** Games, Puzzle and Casual
- **Promotional text (170 max):** Play the new daily board: three tries, no boosters, and a fresh puzzle every day. Can you clear the whole reef in the fewest taps?
- **Keywords (100 bytes max):** puzzle,logic,brain,chain reaction,strategy,tap,fish,daily,offline,think,levels
- **Copyright:** the year and the owner's name, typed in App Store Connect
- **Support URL / Privacy Policy URL:** in `app-store.json`
- **Marketing URL:** the same website. AdMob looks for `app-ads.txt` at its root, such as `https://example.com/app-ads.txt`

## Description
Every tap counts. Pop a puffer and its spines fly off, setting off whatever they hit. Your taps are limited, so the order matters. Find the right one and the whole reef clears.

- 40 free levels that start simple and get tricky
- A new daily board, with three tries and no boosters
- Rush: keep the reef clear as the tide rises
- 20 expert levels on bigger boards
- Hints, undo and boosters for when you are stuck

Free to play, with ads and optional purchases. You earn credits as you play, and credits unlock expert levels, boosters and themes. The Starter pack also removes full-screen ads.

## TestFlight description
Tap numbered pufferfish until they burst and their spines set off a chain. Please try a few levels, the daily board, Rush and the shop. Ads are Google's test ads, and purchases in TestFlight are free.

## Notes for App Review
No account is needed. Purchases are under Shop on the home screen, and Restore purchases is at the bottom of the shop. Rewarded videos are optional and give a hint or a second chance. Progress is stored on the device.

## Age rating
The answers are in `app-store.json`. Pufferfish burst and their spines fly, so cartoon violence is "infrequent". Everything else is "none" or "no", except advertising.

## App privacy answers
Apple has no API for these, so they are entered by hand in App Store Connect, under App Privacy. The game itself collects nothing. These come from [Google's list for AdMob](https://developers.google.com/admob/ios/privacy/data-disclosure).

- **Do you collect data?** Yes
- **Data types:** Coarse Location, Device ID, Product Interaction, Advertising Data, Crash Data, Performance Data
- **Used for:** Third-Party Advertising and Analytics, for each of them
- **Linked to the user:** Crash Data no, the others yes
- **Used to track the user:** No. Ads are non-personalised and the app never asks for tracking permission.
