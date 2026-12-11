// DEMO MODE — honest simulation, NOT real FHE.
// Plays the exact Confidential Rummy rules (7-card hands, draw-or-meld turns,
// set/run melds, first to 2 melds wins) with locally generated cards, so the
// game flow can be tried without a wallet or Sepolia. The UI labels this
// everywhere as a simulation: real confidentiality only happens on Sepolia,
// where cards are FHE-encrypted and even the dealer cannot see them.
// The "opponent" here is a simple bot that draws and claims any meld it sees.
import type { Card } from "./fhe";

export type DemoPlayer = "you" | "bot";
export interface DemoState {
  yourHand: Card[];
  botHand: Card[]; // hidden from the UI — shown face-down, revealed at the end
  yourMelds: number;
  botMelds: number;
  turn: DemoPlayer;
  winner: DemoPlayer | null;
  log: string[];
  revealed: boolean;
}

function randomCard(): Card {
  return { rank: Math.floor(Math.random() * 13), suit: Math.floor(Math.random() * 4), melded: false };
}
function deal(n: number): Card[] {
  return Array.from({ length: n }, randomCard);
}
export function isSet(a: Card, b: Card, c: Card): boolean {
  return a.rank === b.rank && b.rank === c.rank;
}
export function isRun(a: Card, b: Card, c: Card): boolean {
  const s = [a, b, c].sort((x, y) => x.rank - y.rank);
  return s[0].suit === s[1].suit && s[1].suit === s[2].suit && s[1].rank === s[0].rank + 1 && s[2].rank === s[0].rank + 2;
}
export function findMeld(hand: Card[]): [number, number, number] | null {
  const open = hand.map((c, idx) => ({ ...c, idx })).filter((c) => !c.melded);
  for (let a = 0; a < open.length; a++)
    for (let b = a + 1; b < open.length; b++)
      for (let c = b + 1; c < open.length; c++) {
        if (isSet(open[a], open[b], open[c])) return [open[a].idx, open[b].idx, open[c].idx];
        const sorted = [open[a], open[b], open[c]].sort((x, y) => x.rank - y.rank);
        if (isRun(sorted[0], sorted[1], sorted[2])) return [sorted[0].idx, sorted[1].idx, sorted[2].idx];
      }
  return null;
}

export function newDemoGame(): DemoState {
  return {
    yourHand: deal(7),
    botHand: deal(7),
    yourMelds: 0,
    botMelds: 0,
    turn: "you",
    winner: null,
    log: ["Demo game started. Your 7 cards were 'dealt' locally (simulated — see banner)."],
    revealed: false,
  };
}

export function demoDraw(state: DemoState): DemoState {
  if (state.turn !== "you" || state.winner) return state;
  const card = randomCard();
  return {
    ...state,
    yourHand: [...state.yourHand, card],
    turn: "bot",
    log: [...state.log, "You drew a card (simulated encrypted draw). Bot's turn."],
  };
}

export function demoClaimMeld(state: DemoState, slots: [number, number, number]): DemoState {
  if (state.turn !== "you" || state.winner) return state;
  const [a, b, c] = slots.map((s) => state.yourHand[s]);
  if (!a || !b || !c || a.melded || b.melded || c.melded) return state;
  const valid = isSet(a, b, c) || isRun(a, b, c);
  const hand = state.yourHand.map((card, idx) =>
    valid && slots.includes(idx) ? { ...card, melded: true } : card,
  );
  const yourMelds = state.yourMelds + (valid ? 1 : 0);
  return {
    ...state,
    yourHand: hand,
    yourMelds,
    winner: yourMelds >= 2 ? "you" : null,
    turn: "bot",
    log: [...state.log, valid ? `Meld valid! You now have ${yourMelds}/2 melds.` : "That is not a set or a run — meld rejected, turn passes."],
  };
}

/** Bot move: claim a meld if it has one, else draw. Runs after your move. */
export function demoBotMove(state: DemoState): DemoState {
  if (state.turn !== "bot" || state.winner) return state;
  const meld = findMeld(state.botHand);
  if (meld) {
    const hand = state.botHand.map((card, idx) => (meld.includes(idx) ? { ...card, melded: true } : card));
    const botMelds = state.botMelds + 1;
    return {
      ...state,
      botHand: hand,
      botMelds,
      winner: botMelds >= 2 ? "bot" : null,
      turn: "you",
      log: [...state.log, `Bot claimed a meld (${botMelds}/2). Your turn.`],
    };
  }
  return {
    ...state,
    botHand: [...state.botHand, randomCard()],
    turn: "you",
    log: [...state.log, "Bot drew a card. Your turn."],
  };
}
