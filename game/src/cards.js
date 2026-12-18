// Emberfall Duel — the card pool. Five elements, each with a job:
// Ember strikes and burns, Tide heals and draws, Stone shields,
// Gale draws and refunds energy, Prism copies your chain.
export const ELEMENTS = {
  ember: { symbol: "▲", label: "Ember", chain: "+2 damage" },
  tide:  { symbol: "●", label: "Tide",  chain: "heal 2" },
  stone: { symbol: "■", label: "Stone", chain: "+3 shield" },
  gale:  { symbol: "◆", label: "Gale",  chain: "draw 1" },
  prism: { symbol: "✦", label: "Prism", chain: "wild" },
};

// kind: hit (damage), burn (damage + burn stacks), heal, shield,
// draw, surge (energy), drain (damage + heal), pierce (ignores shield)
export const CARD_POOL = [
  { id: "spark",    name: "Spark Jab",      el: "ember", cost: 1, kind: "hit",    value: 3, copies: 3 },
  { id: "flame",    name: "Flame Arc",      el: "ember", cost: 2, kind: "hit",    value: 5, copies: 3 },
  { id: "cinder",   name: "Cinder Brand",   el: "ember", cost: 2, kind: "burn",   value: 2, extra: 2, copies: 2 },
  { id: "pyre",     name: "Pyrefall",       el: "ember", cost: 4, kind: "hit",    value: 9, copies: 1 },
  { id: "emberbite",name: "Ember Bite",     el: "ember", cost: 1, kind: "burn",   value: 1, extra: 1, copies: 2 },
  { id: "spring",   name: "Spring Sip",     el: "tide",  cost: 1, kind: "heal",   value: 4, copies: 2 },
  { id: "undertow", name: "Undertow",       el: "tide",  cost: 2, kind: "drain",  value: 3, copies: 2 },
  { id: "deepwell", name: "Deep Well",      el: "tide",  cost: 2, kind: "draw",   value: 2, copies: 2 },
  { id: "tidewall", name: "Tidewall",       el: "tide",  cost: 3, kind: "heal",   value: 7, extra: 1, copies: 1 },
  { id: "pebble",   name: "Pebble Guard",   el: "stone", cost: 1, kind: "shield", value: 4, copies: 3 },
  { id: "bulwark",  name: "Bulwark",        el: "stone", cost: 2, kind: "shield", value: 7, copies: 2 },
  { id: "quake",    name: "Quake Slam",     el: "stone", cost: 3, kind: "hit",    value: 6, extra: 3, copies: 1 },
  { id: "aegis",    name: "Aegis Heart",    el: "stone", cost: 3, kind: "shield", value: 9, extra: 1, copies: 1 },
  { id: "gust",     name: "Gust Step",      el: "gale",  cost: 0, kind: "draw",   value: 1, copies: 2 },
  { id: "tailwind", name: "Tailwind",       el: "gale",  cost: 1, kind: "surge",  value: 2, extra: 1, copies: 2 },
  { id: "razor",    name: "Razor Zephyr",   el: "gale",  cost: 2, kind: "pierce", value: 4, copies: 2 },
  { id: "cyclone",  name: "Cyclone Kiss",   el: "gale",  cost: 3, kind: "hit",    value: 5, extra: 2, copies: 1 },
  { id: "prism",    name: "Prism Shard",    el: "prism", cost: 1, kind: "hit",    value: 2, extra: 1, copies: 2 },
];

export function cardText(card) {
  switch (card.kind) {
    case "hit":    return card.extra ? `Deal ${card.value}. Gain ${card.extra} shield.` : `Deal ${card.value} damage.`;
    case "burn":   return `Deal ${card.value}. Apply ${card.extra} Burn.`;
    case "heal":   return card.extra ? `Heal ${card.value}. Draw ${card.extra}.` : `Heal ${card.value}.`;
    case "shield": return card.extra ? `Gain ${card.value} shield. Draw ${card.extra}.` : `Gain ${card.value} shield.`;
    case "draw":   return `Draw ${card.value} card${card.value > 1 ? "s" : ""}.`;
    case "surge":  return `Gain ${card.value} energy. Draw ${card.extra}.`;
    case "drain":  return `Deal ${card.value}. Heal ${card.value}.`;
    case "pierce": return `Deal ${card.value}, ignoring shield.`;
    default:       return "";
  }
}

export function cardBigNumber(card) {
  const sign = { hit: "⚔", burn: "⚔", pierce: "⚔", drain: "⚔",
                 heal: "✚", shield: "🛡", draw: "🂠", surge: "⚡" }[card.kind] || "";
  return `${sign}${card.value}`;
}

/** A fresh 34-card deck for one duelist, shuffled with the given rng. */
export function buildDeck(rng) {
  const deck = [];
  for (const def of CARD_POOL)
    for (let i = 0; i < def.copies; i++) deck.push({ ...def, uid: `${def.id}-${i}` });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
