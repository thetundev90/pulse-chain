// Product ids in Creem. They are not secret. test: Creem's test mode, no real money. live: real sales, empty until the Creem account is approved.
export const PRODUCTS = {
  test: {
    'pulse-chain/medium': 'prod_2hvb0ZgeHe3IVlso7nc0NP',
    'pulse-chain/large': 'prod_5Smp1Pn9twKQWkeFH8z1de',
    'rule-runner/plus': 'prod_7amr77Q8XgixlBQUQa9GQD',
    'rule-runner/twenty': 'prod_49TX9Dx80rQUe45zE3WulK',
    'rule-runner/stamps': 'prod_x34o5oHDJiuUhOX8hEj5v',
    'echo-jump/plus': 'prod_7SNku6ZQ0PqiGfYlc8dQkX',
    'echo-jump/twenty': 'prod_6WU2s37Cuo0niO6gzSPVcC',
    'clawgic/plus': 'prod_6JswHKKxBEXu13lRNylPLP',
    'clawgic/twenty': 'prod_dyLWsSMaAROHLwnZ4AMyx',
    'maze-mind/plus': 'prod_14VWWz0acspI7wzYSfePcf',
    'maze-mind/twenty': 'prod_6T7HLg3sVwf0P9NbYTmCki'
  },
  live: {}
};
export const isTest = env => !env.CREEM_API.startsWith('https://api.');
export const productOf = (env, game, id) => PRODUCTS[isTest(env) ? 'test' : 'live'][`${game}/${id}`];
