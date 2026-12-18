// Emberfall Duel — DOM rendering: panels, hands, played cards,
// floating damage numbers and the chain meter.
import { ELEMENTS, cardText, cardBigNumber } from "./cards.js";
import { MAX_LIFE } from "./engine.js";
import { foeIntent } from "./ai.js";

const $ = (id) => document.getElementById(id);

export function cardElement(card, keyHint) {
  const el = document.createElement("div");
  el.className = `card el-${card.el}`;
  el.innerHTML = `
    <div class="cost">${card.cost}</div>
    <div class="band">${ELEMENTS[card.el].symbol}</div>
    <div class="cname">${card.name}</div>
    <div class="big">${cardBigNumber(card)}</div>
    <div class="ctext">${cardText(card)}</div>
    ${keyHint ? `<div class="key">${keyHint}</div>` : ""}`;
  el.title = `${card.name} — ${ELEMENTS[card.el].label}, cost ${card.cost}. ${cardText(card)}`;
  return el;
}

function pips(node, energy, maxEnergy) {
  node.innerHTML = "";
  for (let i = 0; i < maxEnergy; i++) {
    const pip = document.createElement("span");
    pip.className = "pip" + (i < energy ? " full" : "");
    node.appendChild(pip);
  }
}

function panel(prefix, who) {
  $(`${prefix}-life-fill`).style.width = `${(who.life / MAX_LIFE) * 100}%`;
  $(`${prefix}-life-text`).textContent = `♥ ${who.life} / ${MAX_LIFE}`;
  const shield = $(`${prefix}-shield`);
  shield.textContent = `🛡 Shield ${who.shield}`;
  shield.classList.toggle("on", who.shield > 0);
  const burn = $(`${prefix}-burn`);
  burn.textContent = `🔥 Burn ${who.burn}`;
  burn.classList.toggle("on", who.burn > 0);
  pips($(`${prefix}-energy`), who.energy, who.maxEnergy);
  $(`${prefix}-piles`).textContent =
    `🂠 Deck ${who.deck.length} · Discard ${who.discard.length}`;
}

export function render(state, onPlayCard) {
  panel("you", state.you);
  panel("foe", state.foe);
  $("round-badge").textContent = `ROUND ${state.round}`;
  const badge = $("turn-badge");
  badge.textContent = state.over ? "DUEL OVER"
    : state.turn === "you" ? "YOUR TURN" : "WARDEN'S TURN";
  badge.classList.toggle("foe-turn", state.turn !== "you");
  const intent = foeIntent(state);
  $("foe-intent").textContent = `${intent.icon} ${intent.text}`;
  $("end-turn").disabled = state.turn !== "you" || !!state.over;

  // Opponent hand: face-down backs, one per card held.
  const foeHand = $("foe-hand");
  foeHand.innerHTML = "";
  state.foe.hand.forEach(() => {
    const back = document.createElement("div");
    back.className = "card-back";
    back.textContent = "✦";
    foeHand.appendChild(back);
  });

  // Your hand: face-up, clickable, unaffordable dimmed.
  const hand = $("hand");
  hand.innerHTML = "";
  state.you.hand.forEach((card, i) => {
    const node = cardElement(card, i + 1);
    node.style.animationDelay = `${i * 60}ms`;
    if (card.cost > state.you.energy || state.turn !== "you")
      node.classList.add("unaffordable");
    node.addEventListener("click", () => onPlayCard(i));
    hand.appendChild(node);
  });

  $("log").innerHTML = state.log.map((l) => `<div>${l}</div>`).join("");

  // Chain meter: elements played this turn and what chaining grants.
  const played = state.turn === "you" ? state.you.playedThisTurn : state.foe.playedThisTurn;
  const counts = {};
  for (const el of played) counts[el] = (counts[el] || 0) + 1;
  const lines = Object.entries(counts).map(([el, n]) =>
    `<div>${ELEMENTS[el].symbol} ${ELEMENTS[el].label} ×${n}` +
    (n >= 2 ? " — CHAINED!" : ` — one more: ${ELEMENTS[el].chain}`) + "</div>");
  $("chain-meter").innerHTML = lines.length
    ? `<div style="opacity:.8">CHAIN</div>${lines.join("")}` : "";
}

/** Show a just-played card in the arena, then fade it to discard. */
export function showPlayed(card) {
  const slot = $("played-slot");
  slot.innerHTML = "";
  slot.appendChild(cardElement(card));
}

export function clearPlayed() { $("played-slot").innerHTML = ""; }

export function banner(text) {
  const node = $("banner");
  node.textContent = text;
  node.classList.remove("show");
  void node.offsetWidth; // restart the animation
  node.classList.add("show");
}

/** Floating combat text over a panel ("foe" top, "you" bottom). */
export function floater(side, text, color) {
  const arena = $("arena");
  const node = document.createElement("div");
  node.className = "floater";
  node.textContent = text;
  node.style.color = color;
  node.style.left = `${44 + Math.random() * 12}%`;
  node.style.top = side === "foe" ? "2%" : "72%";
  arena.appendChild(node);
  setTimeout(() => node.remove(), 1200);
  const panelNode = $(side === "foe" ? "foe-panel" : "you-panel");
  panelNode.classList.remove("shake");
  void panelNode.offsetWidth;
  panelNode.classList.add("shake");
}
