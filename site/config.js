// Everything about money lives here: ads, credit packs and prices.
const CONFIG = {
  ads: {
    provider: 'demo',            // 'demo' shows placeholders. 'google' loads AdSense. 'none' has no ads and no offers to watch one.
    client: 'ca-pub-0000000000000000', // your AdSense publisher id
    bannerSlot: '0000000000',    // your AdSense display ad unit id
    test: true,                  // Google's test mode. Set to false only when the game is live.
    roundsBetweenAds: 3          // a full-screen ad at most once every 3 finished rounds
  },
  payments: {
    provider: 'demo',            // web version only. 'demo' takes no money. 'shop' opens the web shop, which needs shopUrl.
    shopUrl: ''                  // address of the web shop in shop/. Empty switches it off everywhere, the iPhone app included.
  },
  app: {                         // iPhone app only
    // Your AdMob ad unit ids, from the AdMob app "Pulse Chain". Only the public App Store build uses them.
    // Every other build shows Google's test ads, so your own taps can never count against your AdMob account.
    // The AdMob app id (with a ~) goes in ios/App/App/Info.plist, under GADApplicationIdentifier.
    adUnits: { banner: 'ca-app-pub-5159074935268135/1018172695', fullScreen: 'ca-app-pub-5159074935268135/1672778814', rewarded: 'ca-app-pub-5159074935268135/6733533808' },
    testAds: true,               // tools/build-app.js sets this to false for the public build. Leave it as it is.
    productPrefix: 'com.samirovsky.pulsechain.', // in-app purchase ids: this plus starter, small, medium, large
    supportEmail: 'games@mail.codeinterview.dev'             // needed before the public release: shown in the privacy policy and used to report ads
  },
  startCredits: 60,
  packs: [                       // priceText is only what the button shows; the payment provider sets the real charge
    { id: 'starter', credits: 300, priceText: '$2.99', name: 'Starter pack', note: 'One time. Also removes full-screen ads.', once: true, noFullScreenAds: true },
    { id: 'small', credits: 100, priceText: '$0.99' },
    { id: 'medium', credits: 600, priceText: '$4.99', web: true },
    { id: 'large', credits: 1500, priceText: '$9.99', web: true }  // web: also sold in the web shop, see shop/src/packs.js
  ],
  cost: { undo: 5, hint: 15, bomb: 25, freeze: 20, moreTaps: 20, secondChance: 30, look: 200, expert: 300, theme: 150 },
  earn: { firstClear: 5, threeStars: 5, daily: 25, rushMax: 15 }
};
