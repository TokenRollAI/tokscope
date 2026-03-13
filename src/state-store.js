import { getAppPaths } from "./paths.js";
import { readJsonIfExists, writeJson } from "./fs-utils.js";

const DEFAULT_STATE = {
  version: 1,
  sources: {},
  aggregate: {
    initialized: false,
    sessions: {},
    dailyTotals: {},
  },
};

export async function loadState() {
  const { stateFile } = getAppPaths();
  const state = await readJsonIfExists(stateFile, DEFAULT_STATE);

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
        : structuredClone(DEFAULT_STATE.aggregate),
  };
}

export async function saveState(state) {
  const { stateFile } = getAppPaths();
  await writeJson(stateFile, state);
}
