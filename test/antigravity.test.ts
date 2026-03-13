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

test("extractLogActivities reads recent log activity from Antigravity logs", () => {
  const raw = `
2026-03-13 16:32:31.739 [info] I0313 16:32:31.739738 85096 http_helpers.go:123] URL: https://daily-cloudcode-pa.googleapis.com/v1internal:streamGenerateContent?alt=sse Trace: 0x6cbf
2026-03-13 16:35:00.000 [info] W0313 16:35:00.000000 85096 log_context.go:118] Cache(loadCodeAssistResponse): Singleflight refresh failed: EOF
2026-03-13 16:40:17.434 [info] I0313 16:40:17.434600 62991 planner_generator.go:285] Requesting planner with 7 chat messages at model gemini-2.5-pro retry attempt 1 and API retry attempt 1
2026-03-13 16:56:41.887 [info] E0312 20:56:41.887164 1285 log.go:398] UNAVAILABLE (code 503): No capacity available for model tab_flash_lite_preview on the server
`;
  const activities = antigravityInternals.extractLogActivities(raw);

  assert.deepEqual(
    activities.map((activity) => ({ kind: activity.kind, detail: activity.detail })),
    [
      { kind: "stream", detail: "streamGenerateContent request" },
      { kind: "load_code_assist", detail: "loadCodeAssist activity" },
      { kind: "planner", detail: "planner request (7 messages, model gemini-2.5-pro)" },
      { kind: "capacity_error", detail: "capacity error for model tab_flash_lite_preview" },
    ],
  );
});

test("buildDiscoverDetail prefers recent log activity over legacy snapshot messaging", () => {
  const detail = antigravityInternals.buildDiscoverDetail(
    true,
    {
      filePath: "/tmp/Antigravity.log",
      timestamp: "2026-03-13T16:32:31.739Z",
      mtimeMs: 0,
      kind: "stream",
      detail: "streamGenerateContent request",
    },
    null,
  );

  assert.match(detail, /Recent local activity at 2026-03-13T16:32:31.739Z/);
  assert.match(detail, /Precise token usage is not exposed locally/);
});
