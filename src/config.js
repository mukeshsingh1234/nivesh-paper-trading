// Change the app's name here; it is used across the whole UI.
export const APP_NAME = "Nivesh";

// Virtual money every new paper-trading account starts with.
export const STARTING_CASH = 100000;

// How often simulated prices move, in milliseconds.
export const TICK_MS = 2000;

// localStorage key for the paper-trading account.
export const STORAGE_KEY = "nivesh-paper-account-v1";

// Chart ranges: how many points each range shows and how much the simulated price swings.
export const RANGES = {
  "1D": { points: 76, volatility: 0.0025 },
  "1W": { points: 70, volatility: 0.006 },
  "1M": { points: 66, volatility: 0.012 },
  "1Y": { points: 52, volatility: 0.035 },
  "5Y": { points: 60, volatility: 0.07 },
};
