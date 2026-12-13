import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import YAML from "yaml";
import { ProfileWorkspace } from "./profileWorkspace";
export function workspaceFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "wax-workspace-"));
  const userDir = path.join(root, "users/kasey");
  fs.mkdirSync(path.join(userDir, "profiles"), { recursive: true });
  const profiles = ["feminist", "intense", "eccentric", "confident", "introspective"].map((id, i) => {
    const file = `profiles/${id}.csv`;
    const csv = "#,Song,Artist,Album,Spotify Track Id,BPM,Energy,Dance,Valence,Camelot\n" + Array.from({ length: 10 }, (_, n) =>
      `${n + 1},Song ${i * 10 + n},Artist,Album,${String(i * 10 + n).padStart(22, "0")},${90 + n},50,60,40,${n % 12 + 1}A`).join("\n");
    fs.writeFileSync(path.join(userDir, file), csv);
    return { id, name: id[0].toUpperCase() + id.slice(1), color: "#B56383", referenceCsvPath: file };
  });
  fs.writeFileSync(path.join(userDir, "config.yaml"), YAML.stringify({ username: "kasey", profileMix: { name: "Test Profile Mix", coverArtPath: "images/profile-mix.png", firstTrackId: "0000000000000000000000", camelotWeight: 0.5, harmonicPattern: "similar-similar-different" }, research: { model: "gpt-6.1-sol", reasoning: "medium" }, profiles }));
  return { root, workspace: new ProfileWorkspace(root), cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}
