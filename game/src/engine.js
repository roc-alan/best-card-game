// Emberfall Duel — game state and rules. Pure logic, no DOM:
// the renderer reads this state, the AI picks moves from it.
import { buildDeck } from "./cards.js";

export const MAX_LIFE = 20;
export const HAND_LIMIT = 7;
export const SHIELD_CAP = 15;

/** Small seeded RNG so ?seed= replays the same duel (and screenshots). */
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeDuelist(rng) {
  return {
    life: MAX_LIFE, shield: 0, burn: 0,
    energy: 3, maxEnergy: 3,
    deck: buildDeck(rng), hand: [], discard: [],
    playedThisTurn: [], // elements, for chain bonuses
  };
}

export function newGame(seed) {
  const rng = makeRng(seed);
  const state = {
    rng, round: 1, turn: "you", over: null,
    you: makeDuelist(rng), foe: makeDuelist(rng),
    stats: { cardsPlayed: 0, chains: 0, damageDealt: 0, biggestHit: 0 },
    log: [],
  };
  drawCards(state, state.you, 5);
  drawCards(state, state.foe, 5);
  say(state, "The Warden raises its guard. Your move.");
  return state;
}

export function say(state, line) {
  state.log.push(line);
  if (state.log.length > 4) state.log.shift();
}

export function drawCards(state, who, n) {
  for (let i = 0; i < n; i++) {
    if (who.hand.length >= HAND_LIMIT) return;
    if (who.deck.length === 0) {
      who.deck = who.discard.splice(0);
      for (let k = who.deck.length - 1; k > 0; k--) {
        const j = Math.floor(state.rng() * (k + 1));
        [who.deck[k], who.deck[j]] = [who.deck[j], who.deck[k]];
      }
      if (who.deck.length === 0) return;
    }
    who.hand.push(who.deck.pop());
  }
}

/** Damage through shield (unless piercing). Returns life lost. */
export function dealDamage(state, target, amount, pierce = false) {
  let left = amount;
  if (!pierce && target.shield > 0) {
    const soaked = Math.min(target.shield, left);
    target.shield -= soaked;
    left -= soaked;
  }
  target.life = Math.max(0, target.life - left);
  return left;
}

function heal(who, amount) {
  who.life = Math.min(MAX_LIFE, who.life + amount);
}
function gainShield(who, amount) {
  who.shield = Math.min(SHIELD_CAP, who.shield + amount);
}

/**
 * Play hand[index] for `side` ("you" | "foe").
 * Returns an event describing what happened, for animation/log,
 * or null if the card is unaffordable.
 */
export function playCard(state, side, index) {
  const me = state[side];
  const foe = side === "you" ? state.foe : state.you;
  const card = me.hand[index];
  if (!card || card.cost > me.energy || state.over) return null;
  me.hand.splice(index, 1);
  me.discard.push(card);
  me.energy -= card.cost;
  if (side === "you") state.stats.cardsPlayed++;

  // Chain: second+ card of an element this turn ignites its bonus.
  // Prism counts as every element and extends any chain.
  const prior = me.playedThisTurn;
  const chained = prior.length > 0 &&
    (card.el === "prism" || prior.includes(card.el) || prior.includes("prism"));
  me.playedThisTurn.push(card.el);

  let dealt = 0, healed = 0;
  const hit = (amount, pierce = false) => {
    const lost = dealDamage(state, foe, amount, pierce);
    dealt += lost;
    if (side === "you") {
      state.stats.damageDealt += lost;
      state.stats.biggestHit = Math.max(state.stats.biggestHit, lost);
    }
  };

  switch (card.kind) {
    case "hit":
      hit(card.value);
      if (card.extra && card.el === "stone") gainShield(me, card.extra);
      if (card.extra && card.el === "gale") drawCards(state, me, card.extra);
      if (card.extra && card.el === "prism") drawCards(state, me, card.extra);
      break;
    case "burn":
      hit(card.value);
      foe.burn += card.extra;
      break;
    case "pierce": hit(card.value, true); break;
    case "drain":
      hit(card.value);
      healed = Math.min(card.value, MAX_LIFE - me.life);
      heal(me, card.value);
      break;
    case "heal":
      healed = Math.min(card.value, MAX_LIFE - me.life);
      heal(me, card.value);
      if (card.extra) drawCards(state, me, card.extra);
      break;
    case "shield":
      gainShield(me, card.value);
      if (card.extra) drawCards(state, me, card.extra);
      break;
    case "draw": drawCards(state, me, card.value); break;
    case "surge":
      me.energy += card.value;
      if (card.extra) drawCards(state, me, card.extra);
      break;
  }

  let chainText = "";
  if (chained) {
    if (side === "you") state.stats.chains++;
    const el = card.el === "prism"
      ? (prior.find((e) => e !== "prism") || "ember") : card.el;
    if (el === "ember") { hit(2); chainText = "▲ CHAIN +2 damage"; }
    if (el === "tide")  { heal(me, 2); healed += 2; chainText = "● CHAIN heal 2"; }
    if (el === "stone") { gainShield(me, 3); chainText = "■ CHAIN +3 shield"; }
    if (el === "gale")  { drawCards(state, me, 1); chainText = "◆ CHAIN draw 1"; }
  }

  if (foe.life <= 0) state.over = side === "you" ? "win" : "loss";
  return { card, dealt, healed, chained, chainText };
}

/** Start-of-turn upkeep: burn ticks, energy grows and refills, draw 1. */
export function beginTurn(state, side) {
  const me = state[side];
  me.playedThisTurn = [];
  let burnDamage = 0;
  if (me.burn > 0) {
    burnDamage = dealDamage(state, me, me.burn);
    me.burn = Math.max(0, me.burn - 1);
    if (me.life <= 0) state.over = side === "you" ? "loss" : "win";
  }
  me.maxEnergy = Math.min(6, 2 + state.round);
  me.energy = me.maxEnergy;
  drawCards(state, me, 1);
  return burnDamage;
}
