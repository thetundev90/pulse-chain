// Everything about money lives here: ads, credit packs and prices.
const CONFIG = {
  ads: {
    provider: 'demo',            // 'demo' shows placeholders. 'google' loads AdSense.
    client: 'ca-pub-0000000000000000', // your AdSense publisher id
    bannerSlot: '0000000000',    // your AdSense display ad unit id
    test: true,                  // Google's test mode. Set to false only when the game is live.
    roundsBetweenAds: 3          // a full-screen ad at most once every 3 finished rounds
  },
  payments: { provider: 'demo' },// 'demo' takes no money. See buyPack() in money.js.
  app: {                         // iPhone app only
    // These are Google's public test ad ids. They show test ads and earn nothing.
    // Before the public release, put your own AdMob ids here, set testAds to false, and set GADApplicationIdentifier in ios/App/App/Info.plist.
    testAds: true,
    banner: 'ca-app-pub-3940256099942544/2934735716',
    fullScreen: 'ca-app-pub-3940256099942544/4411468910',
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
    productPrefix: 'com.samirovsky.pulsechain.', // in-app purchase ids: this plus starter, small, medium, large
    supportEmail: ''             // needed before the public release: shown in the privacy policy and used to report ads
  },
  startCredits: 60,
  packs: [                       // priceText is only what the button shows; the payment provider sets the real charge
    { id: 'starter', credits: 300, priceText: '$2.99', name: 'Starter pack', note: 'One time. Also removes full-screen ads.', once: true, noFullScreenAds: true },
    { id: 'small', credits: 100, priceText: '$0.99' },
    { id: 'medium', credits: 600, priceText: '$4.99' },
    { id: 'large', credits: 1500, priceText: '$9.99' }
  ],
  cost: { undo: 5, hint: 15, bomb: 25, freeze: 20, moreTaps: 20, secondChance: 30, look: 200, expert: 300, theme: 150 },
  earn: { firstClear: 5, threeStars: 5, daily: 25, rushMax: 15 }
};
