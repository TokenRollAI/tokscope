import assert from "node:assert/strict";
import test from "node:test";
import { antigravityInternals } from "../src/adapters/antigravity.js";

test("extractRemainingFraction reads Antigravity quota snapshot", () => {
  const raw = '{"quota":{"remainingFraction":0.42}}';
  assert.equal(antigravityInternals.extractRemainingFraction(raw), 0.42);
});

test("extractRemainingFraction returns null when no quota snapshot exists", () => {
  assert.equal(antigravityInternals.extractRemainingFraction("nothing here"), null);
});
