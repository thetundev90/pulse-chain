// The games and what each web shop sells. The key of a game is also the first part of its web address.
// code: which player IDs belong to the game. Never change or reuse a number, or players lose what they paid for.
// An item gives credits, help (hints, lives...), stamps, or Plus, which is bought once. The buyer is charged the price of the product in Creem
// (products.js), so change both together. Items under $2.99 are not sold here, because Creem keeps $0.40 of every sale.
// Pulse Chain: ids, credits and prices must stay the same as in site/config.js (App Review Guideline 3.1.3(b)).
export const GAMES = {
  'pulse-chain': {
    code: 0, name: 'Pulse Chain', color: '#10b3b8',
    about: 'Pulse Chain is a puzzle game. Tap a pufferfish until it bursts, and its spines set off the others.',
    uses: 'What credits buy: a hint for 15, a theme for 150, Chain sight for 200, or 20 expert levels for 300. You can also earn credits by playing.',
    items: [{ id: 'medium', name: '600 credits', price: '$4.99', credits: 600 }, { id: 'large', name: '1,500 credits', price: '$9.99', credits: 1500 }]
  },
  'rule-runner': {
    code: 1, name: 'Rule Runner', color: '#59c3d3', repo: 'rulerunner', commit: '4540ca8edc1c7028de7f1bd91fb98988c4305da0',
    about: 'Rule Runner is a running game for your brain. Run through the one stamp that fits the rule, before the rule changes.',
    uses: 'A second chance puts you back on your feet with all three lives, once per run. Gold stamps buy outfits, and you also collect them as you run.',
    help: { one: 'second chance', many: 'second chances', start: 3 },
    items: [
      { id: 'plus', name: 'Rule Runner Plus', price: '$3.99', plus: true, note: 'One time. A free second chance every run, and two exclusive outfits.' },
      { id: 'twenty', name: '20 second chances', price: '$2.99', help: 20, note: 'Lost your last life? Keep running with all three back. Once per run.' },
      { id: 'stamps', name: '1,500 gold stamps', price: '$2.99', stamps: 1500, note: 'For outfits.' }
    ]
  },
  'echo-jump': {
    code: 2, name: 'Echo Jump', color: '#ff9fb2', repo: 'echojump', commit: '421532804e94482869b9aeb0b19fdec6d031a76b',
    about: 'Echo Jump is a puzzle platform game. Every try you save runs again beside you and helps with the next one.',
    uses: 'A hint shows you every run of a level, and opens that level for good.',
    help: { one: 'hint', many: 'hints', start: 3 },
    items: [
      { id: 'plus', name: 'Echo Jump Plus', price: '$3.99', plus: true, note: 'One time. Unlimited hints.' },
      { id: 'twenty', name: '20 hints', price: '$2.99', help: 20, note: 'One for every level.' }
    ]
  },
  'clawgic': {               // never sell tries at the claw or anything random
    code: 3, name: 'Clawgic', color: '#ff86ab', repo: 'clawgic', commit: '698ce77458c6417056b71bd29ea106a554690b74',
    about: 'Clawgic is a falling-piece puzzle in a claw machine. Drop the plush toys, then clear them with rule tickets.',
    uses: 'A rescue clears the top half of a full machine so you can play on, once per game.',
    help: { one: 'rescue', many: 'rescues', start: 3 },
    items: [
      { id: 'plus', name: 'Clawgic Plus', price: '$3.99', plus: true, note: 'One time. A free rescue every game.' },
      { id: 'twenty', name: '20 rescues', price: '$2.99', help: 20, note: 'Machine full? Clear the top half and play on. Once per game.' }
    ]
  },
  'maze-mind': {
    code: 4, name: 'Maze Mind', color: '#8fcf9f', repo: 'maze-mind', commit: '9390f169cee49c2ead043bce734b7b2bdba34c41',
    about: 'Maze Mind is a maze chase game. The hounds learn how you turn, so build a habit, then break it.',
    uses: 'An extra life starts the same night again and keeps your score, once per run.',
    css: '@media (min-width:700px) and (min-height:521px) and (orientation:landscape){.copy{width:40%;background:#0d4035;border-radius:26px;margin:auto 6% auto auto}}',   // on a computer, the title beside the drawing instead of on it
    help: { one: 'extra life', many: 'extra lives', start: 3 },
    items: [
      { id: 'plus', name: 'Maze Mind Plus', price: '$3.99', plus: true, note: 'One time. A free extra life every run.' },
      { id: 'twenty', name: '20 extra lives', price: '$2.99', help: 20, note: 'The pack got you? Start the same night again and keep your score. Once per run.' }
    ]
  }
};
export const game = id => Object.hasOwn(GAMES, id) ? GAMES[id] : null;
export const item = (gameId, id) => game(gameId)?.items.find(i => i.id === id);
