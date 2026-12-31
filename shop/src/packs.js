// What the web shop sells. Keep ids, credits and prices the same as in site/config.js: Apple lets players use credits
// bought elsewhere only if the app sells them too (App Review Guideline 3.1.3(b)).
// The real charge is the price of the product in the payment provider's dashboard, so change both together.
export const PACKS = [
  { id: 'medium', credits: 600, price: '$4.99' },
  { id: 'large', credits: 1500, price: '$9.99' }
];
