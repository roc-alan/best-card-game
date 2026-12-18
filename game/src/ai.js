// Emberfall Duel — the Warden's brain. It telegraphs an intent the
// player can read and counter, then plays a greedy, chain-aware turn.
import { ELEMENTS } from "./cards.js";

/** Score one card for the Warden given the current board. */
function cardScore(state, card) {
  const foe = state.foe, you = state.you;
  const hurt = foe.life <= 8, finishing = you.life + you.shield <= 9;
  switch (card.kind) {
    case "hit":    return card.value * (finishing ? 1.6 : 1) + (card.extra || 0) * 0.5;
    case "burn":   return card.value + card.extra * 1.8;
    case "pierce": return card.value * (you.shield >= 4 ? 1.7 : 1);
    case "drain":  return card.value * 1.4 + (hurt ? 2 : 0);
    case "heal":   return hurt ? card.value * 1.3 : card.value * 0.25;
    case "shield": return (you.burn > 0 || foe.life <= 12) ? card.value * 0.9 : card.value * 0.45;
    case "draw":   return 2.2 * card.value;
    case "surge":  return 3;
    default:       return 1;
  }
}

/**
 * The plan the Warden shows before your turn: the strongest thing
 * its hand can do next, so you can shield, heal or race it.
 */
export function foeIntent(state) {
  const foe = state.foe;
  let best = null;
  for (const card of foe.hand) {
    const score = cardScore(state, card);
    if (!best || score > best.score) best = { card, score };
  }
  if (!best) return { icon: "…", text: "Warden is thinking" };
  const { card } = best;
  const sym = ELEMENTS[card.el].symbol;
  if (["hit", "burn", "pierce", "drain"].includes(card.kind))
    return { icon: "⚔", text: `Intent: strike ${sym} ~${card.value + 2}` };
  if (card.kind === "heal") return { icon: "✚", text: "Intent: mend itself" };
  if (card.kind === "shield") return { icon: "🛡", text: "Intent: raise shield" };
  return { icon: "🂠", text: "Intent: gather strength" };
}

/**
 * Pick the Warden's next play (hand index) or -1 to end its turn.
 * Prefers chaining the element it already played this turn.
 */
export function chooseFoePlay(state) {
  const foe = state.foe;
  let bestIndex = -1, bestScore = 0.6; // threshold: don't waste cards
  foe.hand.forEach((card, i) => {
    if (card.cost > foe.energy) return;
    let score = cardScore(state, card) - card.cost * 0.35;
    const prior = foe.playedThisTurn;
    if (prior.length && (card.el === "prism" || prior.includes(card.el)))
      score += 2.4; // chain bonus is real value
    score += state.rng() * 0.8; // a little unpredictability
    if (score > bestScore) { bestScore = score; bestIndex = i; }
  });
  return bestIndex;
}
