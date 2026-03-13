import { getAppPaths } from "./paths.js";
import { readJsonIfExists, writeJson } from "./fs-utils.js";
import { createEmptyTotals } from "./aggregate.js";
import type { AppState } from "./types.js";

export const DEFAULT_STATE: AppState = {
  version: 1,
  sources: {},
  aggregate: {
    initialized: false,
    sessions: {},
    dailyTotals: {},
  },
};

export async function loadState(): Promise<AppState> {
  const { stateFile } = getAppPaths();
  const state = await readJsonIfExists<AppState>(stateFile, DEFAULT_STATE);

  if (!state || typeof state !== "object") {
    return structuredClone(DEFAULT_STATE);
  }

  return {
    version: 1,
    sources: state.sources && typeof state.sources === "object" ? state.sources : {},
    aggregate:
      state.aggregate && typeof state.aggregate === "object"
        ? {
            initialized: Boolean(state.aggregate.initialized),
            sessions:
              state.aggregate.sessions && typeof state.aggregate.sessions === "object"
                ? state.aggregate.sessions
                : {},
            dailyTotals:
              state.aggregate.dailyTotals && typeof state.aggregate.dailyTotals === "object"
                ? state.aggregate.dailyTotals
                : {},
          }
        : {
            initialized: false,
            sessions: {},
            dailyTotals: {},
          },
  };
}

export async function saveState(state: AppState): Promise<void> {
  const { stateFile } = getAppPaths();
  await writeJson(stateFile, state);
}

export function createFreshAggregateState(): AppState["aggregate"] {
  return {
    initialized: false,
    sessions: {},
    dailyTotals: {},
  };
}

export function cloneDefaultDayTotals() {
  return createEmptyTotals();
}
