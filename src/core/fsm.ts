export type GameState = "title" | "playing" | "paused" | "result";

export type GameEvent =
  | { type: "START" }
  | { type: "PAUSE" }
  | { type: "RESUME" }
  | { type: "END" }
  | { type: "RESTART" };

const transitions: Record<GameState, Partial<Record<GameEvent["type"], GameState>>> = {
  title: { START: "playing" },
  playing: { PAUSE: "paused", END: "result" },
  paused: { RESUME: "playing" },
  result: { RESTART: "title" },
};

export function reduce(state: GameState, event: GameEvent): GameState {
  return transitions[state][event.type] ?? state;
}

export function createFsm(initial: GameState = "title") {
  let state = initial;
  return {
    getState(): GameState {
      return state;
    },
    send(event: GameEvent): GameState {
      state = reduce(state, event);
      return state;
    },
  };
}
