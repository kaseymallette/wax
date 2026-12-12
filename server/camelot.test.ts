import { test } from "node:test";
import assert from "node:assert/strict";
import { camelotDistance, parseCamelot } from "./camelot";

test("Camelot distances handle matching, adjacent, relative, wrapping, and distant keys", () => {
  for (const [a, b, expected] of [
    ["8A", "8A", 0], ["8A", "7A", 1], ["8A", "9A", 1],
    ["8A", "8B", 1], ["12A", "1A", 1], ["1B", "12A", 2],
    ["8A", "2A", 6], ["8A", "2B", 7],
  ] as const) {
    assert.equal(camelotDistance(a, b), expected);
    assert.equal(camelotDistance(b, a), expected);
  }
  assert.equal(camelotDistance(" 8a ", "8B"), 1);
});

test("missing or malformed keys remain unknown", () => {
  for (const key of [undefined, null, "", "0A", "13B", "8C", "08A", "A minor"]) {
    assert.equal(parseCamelot(key), null);
    assert.equal(camelotDistance("8A", key), null);
  }
});
