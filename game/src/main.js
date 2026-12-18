// Emberfall Duel — entry point: turn flow, input, sound, and the
// ?shot= states used to take the entry's screenshots.
import { newGame, playCard, beginTurn, say, drawCards } from "./engine.js";
import { chooseFoePlay } from "./ai.js";
import { render, showPlayed, clearPlayed, banner, floater } from "./render.js";

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed")) || Math.floor(Math.random() * 1e9);
let state = newGame(seed);
let busy = false;

// --- tiny WebAudio blips, no audio files ---
let audio = null;
function blip(freq, dur = 0.09, type = "triangle", gain = 0.05) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator(), amp = audio.createGain();
    osc.type = type; osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + dur);
  } catch { /* sound is decoration */ }
}
const sfx = {
  play: () => blip(520), hit: () => blip(160, 0.14, "sawtooth", 0.06),
  heal: () => blip(760, 0.16, "sine"), chain: () => { blip(660); setTimeout(() => blip(990), 70); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.22), i * 130)),
  loss: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.24, "sine"), i * 150)),
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const draw = () => render(state, (i) => playerPlays(i));

function announce(side, event) {
  const who = side === "you" ? "You play" : "Warden plays";
  say(state, `${who} ${event.card.name}.`);
  if (event.dealt > 0) {
    floater(side === "you" ? "foe" : "you", `−${event.dealt} ♥`,
            side === "you" ? "#ffb02e" : "#ff5a3c");
    sfx.hit();
  }
  if (event.healed > 0) {
    floater(side, `+${event.healed} ♥`, "#2fd673");
    sfx.heal();
  }
  if (event.chained) { banner(event.chainText); sfx.chain(); }
}

async function playerPlays(index) {
  if (busy || state.turn !== "you" || state.over) return;
  const event = playCard(state, "you", index);
  if (!event) { blip(140, 0.08, "square", 0.03); return; }
  sfx.play();
  showPlayed(event.card);
  announce("you", event);
  draw();
  if (state.over) return endDuel();
}

async function endPlayerTurn() {
  if (busy || state.turn !== "you" || state.over) return;
  busy = true;
  state.turn = "foe";
  clearPlayed();
  draw();
  await wait(650);

  const burn = beginTurn(state, "foe");
  if (burn > 0) { floater("foe", `🔥 −${burn}`, "#ff5a3c"); say(state, `Burn sears the Warden for ${burn}.`); }
  draw();
  if (state.over) { busy = false; return endDuel(); }

  // The Warden plays its turn one card at a time.
  for (;;) {
    const index = chooseFoePlay(state);
    if (index < 0 || state.over) break;
    const event = playCard(state, "foe", index);
    if (!event) break;
    showPlayed(event.card);
    announce("foe", event);
    draw();
    await wait(880);
    if (state.over) break;
  }
  if (state.over) { busy = false; return endDuel(); }

  state.round++;
  state.turn = "you";
  const yourBurn = beginTurn(state, "you");
  if (yourBurn > 0) { floater("you", `🔥 −${yourBurn}`, "#ff5a3c"); say(state, `Burn sears you for ${yourBurn}.`); }
  say(state, `Round ${state.round} — your move.`);
  clearPlayed();
  busy = false;
  draw();
  if (state.over) endDuel();
}

function endDuel() {
  const won = state.over === "win";
  if (won) { banner("✦ THE WARDEN FALLS ✦"); sfx.win(); } else sfx.loss();
  draw();
  setTimeout(() => {
    const screen = document.getElementById("end-screen");
    screen.classList.remove("hidden");
    screen.querySelector(".end-card").classList.toggle("lost", !won);
    document.getElementById("end-emblem").textContent = won ? "✦" : "▲";
    document.getElementById("end-title").textContent = won ? "VICTORY" : "DEFEAT";
    document.getElementById("end-line").textContent = won
      ? "The Warden's guard shatters. The ember is yours."
      : "The Warden stands unmoved. Shuffle up and chain harder.";
    document.getElementById("end-stats").innerHTML = `
      <div><b>${state.round}</b><span>ROUNDS</span></div>
      <div><b>${state.stats.cardsPlayed}</b><span>CARDS PLAYED</span></div>
      <div><b>${state.stats.chains}</b><span>CHAINS</span></div>
      <div><b>${state.stats.biggestHit}</b><span>BIGGEST HIT</span></div>`;
  }, 1100);
}

function startDuel() {
  state = newGame(Math.floor(Math.random() * 1e9));
  busy = false;
  clearPlayed();
  document.getElementById("title-screen").classList.add("hidden");
  document.getElementById("end-screen").classList.add("hidden");
  banner("⚔ ROUND 1 — YOUR MOVE");
  draw();
}

document.getElementById("start-btn").addEventListener("click", startDuel);
document.getElementById("again-btn").addEventListener("click", startDuel);
document.getElementById("end-turn").addEventListener("click", endPlayerTurn);
document.addEventListener("keydown", (e) => {
  if (!document.getElementById("title-screen").classList.contains("hidden")
      || !document.getElementById("end-screen").classList.contains("hidden")) {
    if (e.key === "Enter" || e.key === " ") startDuel();
    return;
  }
  if (e.key >= "1" && e.key <= "7") playerPlays(Number(e.key) - 1);
  if (e.key === " ") { e.preventDefault(); endPlayerTurn(); }
});

// --- screenshot states: ?shot=title|table|win|loss&seed=N ---
function setupShot(kind) {
  document.getElementById("title-screen").classList.add("hidden");
  if (kind === "title") {
    document.getElementById("title-screen").classList.remove("hidden");
  } else if (kind === "table") {
    // A mid-duel board: round 4, both hurt, shields and burn up,
    // one Ember card already played so the chain meter shows.
    state.round = 4;
    state.you.life = 15; state.you.shield = 5; state.you.energy = 3; state.you.maxEnergy = 6;
    state.foe.life = 12; state.foe.shield = 3; state.foe.burn = 2;
    state.foe.energy = 4; state.foe.maxEnergy = 6;
    const emberAt = state.you.hand.findIndex((c) => c.el === "ember" && c.cost <= 3);
    if (emberAt >= 0) {
      const event = playCard(state, "you", emberAt);
      if (event) showPlayed(event.card);
    }
    say(state, "Round 4 — your move.");
    say(state, "Burn sears the Warden for 2.");
    banner("▲ CHAIN READY");
  } else if (kind === "win" || kind === "loss") {
    state.round = 7;
    state.stats = { cardsPlayed: 23, chains: 6, damageDealt: 31, biggestHit: 11 };
    if (kind === "win") { state.foe.life = 0; state.you.life = 9; state.over = "win"; }
    else { state.you.life = 0; state.foe.life = 6; state.over = "loss"; }
    endDuel();
  }
  draw();
}

const shot = params.get("shot");
if (shot) setupShot(shot); else draw();
