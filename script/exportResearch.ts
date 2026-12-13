import { ProfileWorkspace } from "../server/profileWorkspace";
import { SongResearch } from "../server/songResearch";

const workspace = new ProfileWorkspace();
const exported = new SongResearch(workspace).exportCompleted();
console.log(`Saved ${exported.songs.length} completed song analyses to ${workspace.file("exports/song-research.json")}`);
