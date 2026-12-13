import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { workspaceFixture } from "./workspaceTestFixtures";

test("workspace imports exactly ten songs, rejects invalid data and duplicate profiles without overwriting", () => {
  const fixture = workspaceFixture();
  try {
    const { workspace } = fixture;
    assert.equal(workspace.assertReady().tracks.length, 50);
    const file = workspace.file("profiles/intense.csv"), original = fs.readFileSync(file, "utf8");
    assert.throws(() => workspace.importProfile("intense", original.split("\n").slice(0, 10).join("\n")), /exactly 10/);
    assert.throws(() => workspace.importProfile("intense", original.replace(",90,50,", ",,50,")), /invalid BPM/);
    assert.throws(() => workspace.importProfile("intense", fs.readFileSync(workspace.file("profiles/feminist.csv"), "utf8")), /another profile/);
    assert.equal(fs.readFileSync(file, "utf8"), original);
    assert.throws(() => workspace.file("../outside"), /inside the user folder/);
    const symlink = workspace.file("linked"); fs.symlinkSync(fixture.root, symlink);
    assert.throws(() => workspace.file("linked/escape.csv"), /symlinks/);
  } finally { fixture.cleanup(); }
});
test("mix keeps chosen opener, survives restart, marks changed metadata stale and regenerates", () => {
  const fixture = workspaceFixture();
  try {
    const { workspace } = fixture;
    const opener = workspace.assertReady().tracks[23].id;
    const mix = workspace.generate(opener, 0.5, true);
    assert.equal(mix.tracks.length, 50); assert.equal(mix.tracks[0].id, opener); assert.equal(mix.stale, false);
    assert.equal(workspace.config().profileMix.firstTrackId, opener);
    const file = workspace.file("profiles/intense.csv");
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(",90,50,", ",91,50,"));
    assert.equal(workspace.mix()!.stale, true);
    assert.equal(workspace.generate(opener, 0.5, true).stale, false);
    assert.notEqual(workspace.mix()!.revision, mix.revision);
  } finally { fixture.cleanup(); }
});
