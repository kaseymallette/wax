import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSongSearchPlan } from "./songSearchPlan";

test("search terms remove feature tags while retaining distinct collaborators", () => {
  const plan = buildSongSearchPlan("Better If Worse (with Matt Maeson)", "HAFFWAY,Matt Maeson");
  assert.equal(plan.length, 3);
  assert.equal(plan[0].query, '"Better If Worse" "HAFFWAY" "Matt Maeson" songwriting meaning interview');
  assert.match(plan[1].query, /review production arrangement sound$/);
  for (const step of plan) {
    assert.doesNotMatch(step.query, /with Matt|ISRC/);
    assert.equal((step.query.match(/Matt Maeson/g) ?? []).length <= 1, true);
  }
  assert.doesNotMatch(plan[2].query, /Matt Maeson/);
});
test("meaningful recording versions stay in queries while featured-artist annotations are cleaned", () => {
  for (const tag of ["(feat. Guest)", "(featuring Guest)", "[ft. Guest]", "(WITH Guest)"]) {
    const plan = buildSongSearchPlan(`Song (Live) ${tag}`, "Artist");
    assert.match(plan[0].query, /"Song \(Live\)" "Artist" "Guest"/);
  }
  const plan = buildSongSearchPlan("Song (stripped)", "Artist");
  assert.match(plan[0].query, /Song \(stripped\)/);
});
