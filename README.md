# WAX Weekly — Redesign & Development Plan

> **50 reference songs · 50 similar tracks per seed · 50 semantic searches · 50 weekly discoveries**

**Status:** Proposed development plan · December 2026  
**Repository:** [WAX](https://github.com/kaseymallette/wax)  
**Website:** [waxweekly.com](https://waxweekly.com/)

<a href="https://open.spotify.com/playlist/6HUbyxqohmh81lUfmpS4m6?si=d6bbc735251e4f1a"><img src="users/kasey/images/profile-mix.png" alt="Wax Weekly - Kasey - Profile Mix cover art, featuring five profile records around a central WAX record" width="420"></a>

## Purpose

WAX is a personal, noncommercial music discovery agent. Instead of organizing recommendations around fixed genres or trying to reproduce historical listening behavior, WAX begins with a small, deliberately curated collection of songs that express different aspects of the listener's identity.

The aim is to discover music the listener enjoys and has not heard before, regardless of genre, release date or whether a recommendation perfectly fits the name of its source profile. The profiles are discovery mechanisms, not a universal taxonomy or a classification exercise for the listener.

The redesigned WAX will publish one Spotify playlist of 50 songs each week, with ten discoveries originating from each of five profiles. The website will preserve those five groups and an archive of every weekly pressing.

The local app is the working environment: load the five reference CSVs from the paths in the user YAML, generate and review the profile mix, optionally publish it to Spotify, run song research and profile synthesis, discover candidates, and record listening feedback. It stores the source data, analyses, calculations, run history and feedback locally.

The website presents finished results exported from the local app. Initially, it shows the completed profile mix and lets visitors explore each of the five reference profiles. Clicking the Feminist record, for example, opens a page about its ten reference songs, the LLM’s source-grounded findings, and the resulting profile description. Weekly discoveries and their archive can be published as those results become available. Reference configuration, research jobs, calculations and evaluation controls belong in the local app.

## Development

Develop on `v3`, preserving the previous implementation on `v2`. Build the local app workflow first. The website can present the finished profile mix and completed reference analyses after Phase I; weekly discovery pages and archives follow the first pressing from Phase II.

| Phase | Objective | Deliverable |
| --- | --- | --- |
| I | Understand the reference music | 50 individual analyses, five profile analyses, cross-profile synthesis |
| II | Discover and evaluate music | First experimental pressing of 50 verified tracks, cost and evaluation records |
| III | Present and archive finished results | Profile mix, reference profile pages with research findings, and weekly discovery archives |

The December run is an experiment, not a commitment to a particular weekly release date. Existing WAX components can be reused where appropriate; inspect the current repository before deciding what to replace.

## Local app

Run `npm install`, then `npm run dev` from the repository root and open [the local studio](http://127.0.0.1:3000).

- **Profiles:** load the five Chosic CSVs configured in [the user YAML](users/kasey/config.yaml), inspect each ten-song collection, and edit profile names and colors. Update reference songs directly in `users/kasey/profiles/`, then choose **Refresh profiles**. Files also reload when you return to the app window.
- **Profile mix:** choose an opener, adjust Camelot weighting and contrast sequencing, generate and download the mix, and publish its saved order to the connected Spotify account. Regenerate the mix when its source songs or features change.
- **Research:** track progress per song, research or retry individual tracks, or choose **Research remaining songs**. Completed findings persist across sessions and are skipped automatically. Once a profile’s ten analyses are saved, synthesize its description.

The YAML stores profile colors, sequencing settings, Spotify playlist details, the research model, and the [cover path](users/kasey/images/profile-mix.png). Working analyses and run journals stay in ignored `users/kasey/research/`; publishing receipts stay in ignored `users/kasey/state/`.

Completed song research is also saved in one Git-tracked [song research export](users/kasey/exports/song-research.json), ready for the website. It keeps the full findings and source URLs with song identity, profile ID, model, prompt version and completion date; it excludes token usage, costs, search traces, run journals and archived versions. Each successful song analysis updates the file, replacing that song's previous entry. Run `npm run research:export` to rebuild it from saved results without paid API calls. Entries are sorted by track ID for stable diffs. A fresh checkout can read these exported findings without the ignored cache; a changed recording identity or research settings requires new research. Commit the export alongside code and reference updates when ready to version it.

Song dropdowns lead with the summary, lyrical themes and sound/rhythm/texture. Each primary section shows up to three findings, with the rest expandable. Background facts, interpretation, uncertainties and the complete source list sit in a secondary disclosure. Source pills link directly to the supporting pages; the export retains all underlying research.

The local app has a fourth **Summary** tab. Its song list follows the Research layout, with a saved status and a View summary or Add excerpts button per song, plus an overall saved count out of 50. Paste up to 200 characters of short lyric excerpts, separated by commas (no full verses or choruses), and choose **Generate executive summary** to combine them with saved research into a 2–3 sentence song takeaway. Selected imagery, metaphors, contradictions and supported social, cultural, political or philosophical commentary materially shape the interpretation, including perspectives absent from the original research. The summary connects that reading with documented vocal delivery, rhythm, instrumentation and dynamics, preserving ambiguity without forcing an ideological reading or claiming unverified artist intent. It uses recording-specific evidence without inventing sonic details when coverage is thin. Confidence, sexuality, wealth, status and pleasure are interpreted without default moral judgment or automatic praise, including their performative roles and how the music invites participation. The prompt does not require hidden insecurity, conflict or a deeper message where evidence is absent. It sends no playlist labels or listener interpretation, and the prompt forbids quoting lyrics or referring to the supplied excerpts. The API explicitly uses `store: false`, and lyrics are cleared from the form on submission or when you close a song, open another song, or leave the Summary tab. Lyrics are never written to local files, request logs, journals, or browser storage by this workflow. Accepted summaries retain the model identifier, generation timestamp, input fingerprint and evidence provenance without prompt version numbers or descriptive revision tags. Summary prompt history is maintained in Git. Only the generated summary and provenance are saved in `users/kasey/exports/summary.json`; run journals contain status and estimated usage costs. Each request has a $0.25 ceiling. Existing summaries appear when you reopen the app. The output is a model interpretation; review it before publishing.

To enable research, add `OPENAI_API_KEY` to the ignored root `.env` file and restart the app. The server uses [`gpt-6.1-sol`](https://developers.openai.com/api/docs/models/gpt-6.1-sol) with `medium` reasoning and OpenAI web search. Keys stay on the server. Brave Search remains planned for Phase II semantic discovery.

Research starts only when requested and works within the chosen run budget. The app saves each completed analysis and pauses when it cannot reserve another request. Cost figures are estimates; [provider billing](https://developers.openai.com/api/docs/pricing) is authoritative. Song research receives no profile labels; those are introduced during profile synthesis. See [research setup](#13-set-up-the-research-agent) for request limits and caching details.

Check changes with `npm run check`, `npm test`, and `npm run build`. Tests use temporary workspaces and mocked Spotify/OpenAI responses. Live research has been tried on “Better If Worse”; its saved findings remain available for review. Weekly discovery, listening-feedback screens, and website export are later stages.

## Phase I — Reference corpus and analysis

### 1.1 Import the five curated playlists

| Profile | Reference tracks | Reference CSV |
| --- | ---: | --- |
| Feminist | 10 | [Feminist.csv](users/kasey/profiles/Feminist.csv) |
| Intense | 10 | [Intense.csv](users/kasey/profiles/Intense.csv) |
| Eccentric | 10 | [Eccentric.csv](users/kasey/profiles/Eccentric.csv) |
| Confident | 10 | [Confident.csv](users/kasey/profiles/Confident.csv) |
| Introspective | 10 | [Introspective.csv](users/kasey/profiles/Introspective.csv) |
| **Total** | **50** | |

The [profile configuration](users/kasey/config.yaml) maps each profile to its reference CSV. CSV paths are relative to the configuration file. These versioned files are the starting reference snapshot for v3; the discovery pipeline will consume this configuration as it is implemented.

The reference playlists are exported manually using [Chosic’s Spotify Playlist Exporter](https://www.chosic.com/spotify-playlist-exporter/). The supplied CSVs contain BPM, Camelot, Energy, Dance and Valence for the sequencing code. WAX calculates Mood from the exported Energy, Dance and Valence values.

These are the listener's initial five choices, not mandatory categories for other users. Feminist has one explicit requirement: female vocals. Other profiles are flexible guides to discovery.

Capture a versioned, human-confirmed snapshot of titles, artists and profile assignments. Some playlists have changed during planning; confirm their final contents rather than relying on an earlier tracklist. Keep reference selections separate from recommendations. Use human-supplied reference data and independently licensed metadata for AI analysis; review Spotify's developer terms before any ingestion of Spotify-derived content into a model.

![Local app Profiles screen showing the five colored reference records and refresh control](images/setup-01-profiles.png)

### 1.2 Create the profile mix

**Wax Weekly - Kasey - Profile Mix**

[Listen on Spotify](https://open.spotify.com/playlist/6HUbyxqohmh81lUfmpS4m6?si=d6bbc735251e4f1a) · [Playlist CSV](users/kasey/playlists/profile-mix.csv)


All 50 reference songs, in playlist order. **Mood = Energy + Dance + Valence** (raw sum, 0–300); the sequencing algorithm standardizes this value internally.

![Local app Profile mix screen with cover art, opening-song selector, sequencing controls and Spotify publishing](images/setup-02-profile-mix.png)

#### How the profile mix is sequenced

The mix uses [`sequenceTracksNearestNeighbors`](server/dailyPlaylists.ts), which reuses the local app’s normalization and greedy nearest-neighbor ordering. All 50 reference songs form one candidate pool; the five profiles remain in the data but do not divide the listening order into separate groups.

**Nearest neighbors.** Start with the requested opening song, “Better If Worse.” Score every unused song against the current song, append the lowest-scoring candidate, remove it from the pool, and repeat until all 50 songs appear once. Equal scores are resolved by Spotify track ID for a repeatable result. Each choice considers the next transition; the algorithm does not search all possible complete playlist orders.

**Mood score.** The existing code calculates `Mood = Energy + Dance + Valence`, giving each component equal weight. With the supplied 0–100 features, the raw score ranges from 0 to 300. For “Better If Worse,” `81 + 54 + 48 = 183`, which is the value shown in the table. This is a composite sequencing feature, not a rating of happiness or an inferred emotional interpretation of the song.

Before scoring transitions, BPM and Mood are each standardized across the entire 50-song pool:

```text
BPM_z  = (BPM − mean BPM) / BPM standard deviation
Mood_z = (Mood − mean Mood) / Mood standard deviation

transition cost = √(ΔBPM_z² + ΔMood_z² + (0.5 × key penalty)²)
```

The code uses population standard deviations. If a feature is constant, its divisor becomes 1 and its differences remain zero. Standardization lets BPM and Mood contribute on comparable scales. The Camelot weight of `0.5` is an adjustable scale factor, not a claim that key accounts for 50% of the total score.

**Camelot distance.** [`camelot.ts`](server/camelot.ts) parses codes such as `8A` and measures the shortest circular distance between their numbers. The ring wraps from 12 to 1. During ordinary transitions, switching between A and B adds one step:

```text
number distance = min(|number₁ − number₂|, 12 − |number₁ − number₂|)
ordinary key penalty = number distance + (1 if A/B changes, otherwise 0)
```

For example, `8A → 8A` costs 0 key steps; `8A → 9A`, `8A → 8B`, and `12A → 1A` each cost 1. This initially favored nearby keys throughout the mix.

**Designing the jumps.** Listening preference introduced a different idea: a move such as `8A → 11A` can be welcome after a few similar transitions. The selected mix therefore uses a soft **“similar → similar → different”** pattern. The code keeps a count of consecutive transitions whose ordinary Camelot distance is 0 or 1. After two such transitions, it changes the key penalty for the next selection:

```text
contrast key penalty = min(|number distance − 3|, |number distance − 4|)
```

Three- and four-position jumps now have zero key penalty, in either direction. A/B changes add no penalty during this contrast step, so both `8A → 11A` and `8A → 11B` are eligible. BPM and Mood still contribute to the total cost and can outweigh the preference for a jump.

The count follows the transitions actually selected. A similar transition extends the streak; any transition with ordinary key distance above 1 resets it. If another similar song wins while contrast is preferred, the next selection continues to favor contrast. This creates a flexible rhythm rather than requiring a jump at every third transition. The opening keys illustrate it: `11A → 12A → 12B → 4B → 4A → 4A → 8A`.

The chosen configuration is:

```ts
sequenceTracksNearestNeighbors(tracks, "3TP8KZt9tJGyeBRVyDysp9", {
  camelotWeight: 0.5,
  harmonicPattern: "similar-similar-different",
});
```

The pattern is an explicit listening preference, not a learned model. Ordinary nearest neighbors remains the function’s default when the pattern option is omitted. Setting `camelotWeight: 0` restores BPM/Mood-only ordering. Missing or nonnumeric BPM, Energy, Dance, or Valence stops sequencing; a missing or invalid Camelot code disables key scoring and the pattern for the whole input pool. All 50 reference songs currently have valid keys. The sequence behavior is covered in [the nearest-neighbor tests](server/dailyPlaylists.test.ts) and [the Camelot tests](server/camelot.test.ts).

### Profile Mix tracklist

Song, artist, year, BPM, Camelot, mood, and profile.

[Listen to Wax Weekly - Kasey - Profile Mix on Spotify](https://open.spotify.com/playlist/6HUbyxqohmh81lUfmpS4m6)

<details>
<summary><strong>Explore the full playlist · 50 songs</strong></summary>

| # | Song | Artist | Year | BPM | Camelot | Mood | Profile |
| ---: | --- | --- | ---: | ---: | --- | ---: | --- |
| 1 | Better If Worse (with Matt Maeson) | HAFFWAY, Matt Maeson | 2026 | 124 | 11A | 183 | Introspective |
| 2 | Never Have I Ever | Rainbow Kitten Surprise | 2026 | 130 | 12A | 195 | Introspective |
| 3 | No Room in Frame | Death Cab for Cutie | 2015 | 125 | 12B | 180 | Introspective |
| 4 | .intoodeep. | Dead Poet Society | 2021 | 125 | 4B | 177 | Intense |
| 5 | Dirty Love | Mt. Joy | 2018 | 125 | 4A | 187 | Introspective |
| 6 | For I Am Death | The Pretty Reckless | 2026 | 139 | 4A | 188 | Intense |
| 7 | COMË N GO | Yeat | 2025 | 145 | 8A | 179 | Confident |
| 8 | BURNER PHONE | cleopatrick | 2025 | 136 | 9A | 181 | Intense |
| 9 | Landfill | Daughter | 2012 | 126 | 10A | 149 | Feminist |
| 10 | I Really Want You to Hate Me | MEG MYERS | 2013 | 124 | 6A | 156 | Feminist |
| 11 | Like a Boy | Ciara | 2006 | 132 | 5A | 185 | Feminist |
| 12 | exes | Tate McRae | 2023 | 137 | 4A | 200 | Confident |
| 13 | The Way She Looks | Two Feet | 2026 | 135 | 11A | 212 | Introspective |
| 14 | Hollywood Swinging | Kool &amp; The Gang | 1973 | 111 | 11A | 201 | Confident |
| 15 | Messy | Lola Young | 2024 | 111 | 11B | 200 | Feminist |
| 16 | Not a Mistake | NOMARKMORE | 2026 | 120 | 3B | 196 | Intense |
| 17 | Your Chaos | NOMARKMORE | 2025 | 124 | 2B | 184 | Intense |
| 18 | Weirdo | K.Flay | 2022 | 94 | 2B | 177 | Eccentric |
| 19 | Starburster | Fontaines D.C. | 2024 | 98 | 6B | 173 | Eccentric |
| 20 | When I'm Small | Phantogram | 2010 | 92 | 6B | 183 | Feminist |
| 21 | Youth | Glass Animals | 2016 | 96 | 8A | 216 | Introspective |
| 22 | Like That | Memphis Bleek | 2005 | 98 | 10A | 240 | Confident |
| 23 | Money Ain't A Thang | JAŸ-Z, Jermaine Dupri | 1998 | 100 | 11A | 242 | Confident |
| 24 | Trouble’s Coming | Royal Blood | 2021 | 112 | 12A | 228 | Intense |
| 25 | HIT ME HARDER | 3OH!3 | 2025 | 123 | 3A | 226 | Eccentric |
| 26 | Snap Out Of It | Arctic Monkeys | 2013 | 130 | 4A | 224 | Eccentric |
| 27 | Words As Weapons | Seether | 2014 | 110 | 4A | 210 | Intense |
| 28 | Piece of Me | Britney Spears | 2007 | 115 | 1B | 219 | Confident |
| 29 | Purple Hat | SOFI TUKKER | 2019 | 94 | 11B | 217 | Eccentric |
| 30 | Come Baby Come | K7 | 1993 | 106 | 10B | 211 | Confident |
| 31 | Life's a Dream | Modest Mouse | 2026 | 109 | 11B | 162 | Introspective |
| 32 | Basic Instinct | The Acid | 2014 | 118 | 9B | 154 | Introspective |
| 33 | Everybody Supports Women | SOFIA ISELLA | 2023 | 110 | 8B | 130 | Feminist |
| 34 | Stem the Flow | Paris Paloma | 2026 | 129 | 11B | 166 | Feminist |
| 35 | Get Happy | Matt Maeson | 2023 | 168 | 11B | 164 | Introspective |
| 36 | LABOUR - the cacophony | Paris Paloma | 2024 | 168 | 10A | 161 | Feminist |
| 37 | Gunpowder &amp; Lead | Miranda Lambert | 2007 | 188 | 8B | 159 | Feminist |
| 38 | The Emptiness Machine | Linkin Park | 2024 | 184 | 9B | 215 | Intense |
| 39 | Running In Circles | Dead Poet Society | 2024 | 142 | 5B | 210 | Intense |
| 40 | Come Around | M.I.A., Timbaland | 2007 | 120 | 4B | 255 | Eccentric |
| 41 | MAD GAAL | BEAM | 2019 | 100 | 4A | 240 | Confident |
| 42 | Ugly Boy | Die Antwoord | 2014 | 102 | 3A | 210 | Eccentric |
| 43 | Vampire Bat | Glass Animals | 2025 | 90 | 4A | 221 | Eccentric |
| 44 | Cold Math (settling up) | The Cowboys | 2026 | 75 | 4A | 156 | Eccentric |
| 45 | King | Florence + The Machine | 2022 | 106 | 11A | 127 | Feminist |
| 46 | Embrace | WYATT | 2017 | 80 | 12A | 85 | Introspective |
| 47 | Backseat | Balu Brigada | 2025 | 126 | 3B | 138 | Eccentric |
| 48 | WHAAT | cleopatrick | 2026 | 180 | 3B | 187 | Intense |
| 49 | Crash Out | Tinashe | 2026 | 204 | 3B | 161 | Confident |
| 50 | Baby By Me | 50 Cent, Ne-Yo | 2009 | 190 | 5A | 180 | Confident |

</details>

### 1.3 Set up the research agent

Configure the LLM, search provider, structured response schemas, caching and run-level cost logging. Research each of the 50 songs independently before showing the model its assigned profile, to reduce label-driven rationalization.

Run research from the local app after the configured reference CSVs are loaded. The app provides an explicit start action, a configurable budget, progress, resumable jobs, and reviewable results with sources. Publishing the profile mix to Spotify is optional and does not gate research. Store research results locally; export the completed findings for the website to display.

Each song request allows at most three web-search tool calls and 6,000 output tokens. Before each request, the app reserves a conservative $4.40, then reconciles completed token and tool usage against the run budget. Interrupted or ambiguous requests retain their reservation in the journal. Failed analyses are not cached. Completed song analyses are cached by recording identity, model, reasoning setting and compatible analysis version. Prompt refinements keep saved work visible; Completed songs expose findings without a rerun button; an explicit API refresh can replace a song and archive its previous findings when needed. Each result records its prompt version, suggested query plan and returned search actions; profile descriptions also depend on their ten analyses and profile identity.

Song prompts include title, artist, album, release date and ISRC where available to identify the correct recording. They keep the background and lyrical context while giving sound and arrangement a dedicated search focus: instruments and textures, vocal delivery and interplay, groove and percussion, production character, and changes across the song. Recording-specific descriptions need source evidence; solo, stripped, live and featured-artist versions are distinguished. Technical terms are explained in plain listening language.

Supplied release metadata is context, so searches do not routinely re-verify dates, album names or ISRCs. Query terms omit ISRC and separate featured-artist tags from the clean title. The prompt assigns search attention to songwriting/interview context, a dedicated sound/arrangement search, then a targeted gap or broader original-song fallback. Entity conflicts can justify verification; another version’s arrangement is never transferred without evidence.

Each song analysis saves the following research, prioritizing artist interviews, official releases and substantive reviews:

| Research area | What we ask for |
| --- | --- |
| Summary | An overview of the song |
| Documented facts | Supported background and artist commentary |
| Lyrics and themes | Meaning, subject matter and recurring ideas, paraphrased |
| Sound, rhythm and texture | The pulse, downbeat, kick and bass relationship, rhythmic accents, electronic patterns, vocal delivery, guitar and piano textures, and arrangement changes where sources describe them |
| Interpretation | Emotional and aesthetic observations, distinguished from facts |
| Uncertainties | Missing information or unsupported conclusions |
| Sources | Page titles and URLs supporting the findings |

Keep documented facts, model interpretations and missing information distinct. Record sources and uncertainty. A text-only model's interpretation is not a measured audio feature or evidence that it listened to the recording.

### 1.4 Induce profile descriptions

For each playlist, synthesize its ten individual song analyses. Identify recurring qualities, internal variation, possible distinguishing features and promising directions for discovery. Then synthesize across all 50 songs to identify preferences shared across profiles.

Do not commit to a predefined feature space or numerical scoring rubric before reviewing these findings. The earlier candidate variables (groove, heaviness, experimentation, darkness, emotional intensity, etc.) are exploratory, not requirements. Use the resulting analyses to inform retrieval and evaluation, not to impose rigid genre or profile membership.

**Phase I exit:** 50 source-grounded analyses and five reusable profile descriptions, plus a cross-profile summary, ready to generate search queries.

## Phase II — Candidate discovery and experimentation

### 2.1 Run three independent retrieval streams

| Stream | Method | Initial scope |
| --- | --- | --- |
| Similarity | Last.fm `track.getSimilar` | 50 seeds × up to 50 similar tracks = up to 2,500 raw results |
| Recency | ListenBrainz fresh releases, with MusicBrainz track resolution where needed | Rolling preceding 30 days, relative to the run date |
| Semantic | LLM-generated queries executed through Brave Search | 10 queries per profile × 5 = 50 discovery searches |

**Last.fm:** Retrieve similar tracks for each seed. Keep the seed ID, source profile, result rank and similarity value where returned. Similarity results may overlap or contain familiar music; 2,500 is an upper bound before deduplication, not a promise of 2,500 unique songs. Cache and reuse eligible candidates within the applicable terms; there is no need to repeat unchanged retrieval every week.

**New releases:** Query the recent-release inventory, resolving albums and EPs into individual track candidates where possible. Use a 30-day window to allow for database delays. For the December prototype, use the actual run date and record the window. New to the catalogue is not the same as new to the listener; do not impose a release-date quota initially.

**Semantic search:** Generate ten targeted queries for each profile from Phase I's findings. Search for songs, reviews, curated lists and relevant artist commentary. Vary queries over time and capture query-to-candidate provenance. Semantic retrieval should be able to cross genre boundaries, rather than only seeking related artists. For example, a search for songs challenging gender double standards could discover both R&B and country.

API documentation: [Last.fm](https://www.last.fm/api) · [ListenBrainz](https://listenbrainz.readthedocs.io/en/latest/users/api/index.html) · [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API) · [Brave Search](https://brave.com/search/api/)

### 2.2 Build a unified candidate inventory

Normalize track and artist identifiers, deduplicate alternate releases where they represent the same recording, and preserve every retrieval path rather than discarding provenance. Keep seed relationships, release dates, query IDs, retrieval timestamps and source evidence. Filter the original reference tracks and previously recommended or known tracks where records permit. Do not assume the absence of a listening-history record proves a song is unheard.

**Candidate playlist and metadata export.** Resolve candidates to Spotify track IDs and publish the deduplicated, available tracks to a separate candidate staging playlist. The Last.fm stream contributes up to 2,500 raw results before deduplication; the full inventory also includes recent-release and semantic-search candidates. Keep the staging playlist separate from the final WAX Weekly pressing.

Export the candidate playlist manually through [Chosic’s Spotify Playlist Exporter](https://www.chosic.com/spotify-playlist-exporter/), then import BPM, Camelot, Energy, Dance and Valence into the inventory by Spotify track ID. Preserve each candidate’s existing profile and retrieval provenance when merging the CSV. Compare the exported IDs with the staging playlist to detect missing rows or incomplete features. Test Chosic’s coverage on the first full candidate pool; if an export limit prevents complete coverage, split the staging export into smaller playlists and merge by track ID.

The candidate publisher will need batching: Spotify’s [Add Items to Playlist endpoint](https://developer.spotify.com/personal/documentation/web-api/reference/add-items-to-playlist) accepts up to 100 items per request. The current publisher handles at most 100 tracks, so extend it for larger candidate pools and verify the saved track list before export. This is planned work; the 50-song profile mix publisher does not yet implement that larger-pool workflow.

Use inexpensive deterministic filtering before paid research. Test a lightweight LLM screening stage and reserve deeper song-level investigation for promising candidates. Cache eligible research findings and retain unused candidates for future runs, subject to source licensing and retention restrictions.

### 2.3 Select the first pressing

Use the profile analyses to guide the agent toward candidates the listener might enjoy. Select ten tracks originating from each profile, with female vocals required for Feminist. Do not require the listener to agree with a track's profile assignment. Enforce 50 distinct tracks across the final selection and verify Spotify availability before publication.

Retain the model's rationale and any ranking scores for analysis, but distinguish these from actual human preference. No quotas by genre, decade or retrieval source are agreed. If a stream is weak, log the limitation and experiment rather than quietly filling the playlist with unverified tracks.

### 2.4 Experiment with sequencing

Start with an inexpensive greedy nearest-neighbor sequence over the 50 selected tracks. The playlist is a single combined listening experience; the profiles are retained separately in the data.

Use the Chosic metadata already imported from the candidate staging playlist in Section 2.2. After selecting the final 50 tracks, sequence them with the existing code before publishing the WAX Weekly pressing. Re-export only if selected tracks were added after the candidate export or their required features are incomplete. Candidate retrieval can proceed before metadata enrichment; the imported features are then available for candidate evaluation and final sequencing.

| Feature | Proposed distance |
| --- | --- |
| BPM | Normalized tempo difference; consider half-time and double-time equivalence |
| Camelot key | Harmonic compatibility on the circular Camelot wheel, including compatible relative major/minor transitions |
| Mood (optional) | Difference between consistently defined mood features, if reliable data exists |

Reuse the profile mix’s BPM/Mood scoring and Camelot jump preference as the initial sequencing method, then adjust weights and starting track through listening. Check the Chosic export for missing values before sequencing. The current code requires numeric BPM, Energy, Dance and Valence; incomplete rows should be identified and corrected or re-exported before running it. A missing or invalid Camelot code falls back to BPM/Mood-only ordering for the whole input pool. Missing values must not be treated as zero or invented by the LLM. Sequencing remains separate from candidate discovery.

The current [50-song profile mix](users/kasey/playlists/profile-mix.csv) is the reference-song sequencing experiment, starting with “Better If Worse.” Its implemented BPM/Mood scoring and listener-directed Camelot jumps are described in [How the profile mix is sequenced](#how-the-profile-mix-is-sequenced). This reference mix is separate from the future weekly discovery selections.

### 2.5 Control recurring costs

Use free or low-cost retrieval where permitted, cache data responsibly, and spend paid inference/search primarily on query generation and candidate assessment. Track the number of calls, token usage, costs per stage and cost per successful discovery. Set a configurable hard budget and stop or degrade gracefully rather than exceeding it.

The working trial allocation discussed was 50 semantic discovery searches plus up to 150 deeper research searches per week, with a provisional $5 weekly API ceiling. At an illustrative $5 per 1,000 searches, 200 searches cost $1 before any credits. Inference, hosting and licensed data are additional. These are planning assumptions, not current price guarantees or measured operating costs. Verify provider pricing, rate limits, usage permissions (including research and model ingestion), caching and attribution before running. Do not commit API keys, restricted source data or full copyrighted lyrics to the public repository.

### 2.6 Evaluate the agent, not the listener

The listener provides only two binary responses per song:

1. **Acceptance:** Do I like this song? Yes / No.
2. **Familiarity:** Had I heard this song before WAX recommended it? Yes / No.

No profile-fit ratings, written reviews, or distinction between being tired of familiar songs and still liking them is required. Discovery is relative to the listener, not the release date. Unanswered responses remain missing.

For a fully evaluated set of N songs, define:

- **Acceptance rate** = liked / N.
- **Discovery rate** = previously unheard / N.
- **Discovery yield** = liked AND previously unheard / N (derived from the same two answers).

For partially evaluated sets, use the number of answered preference questions for acceptance, answered familiarity questions for discovery, and tracks with both answers for yield. Report those denominators and feedback coverage alongside each metric. Never count unanswered tracks as disliked or familiar.

| Hypothetical outcome | Previously unheard | Previously heard |
| --- | ---: | ---: |
| Liked | 30 | 5 |
| Disliked | 10 | 5 |

This example gives 35/50 acceptance (70%), 40/50 discovery (80%), and 30/50 discovery yield (60%).

Report metrics overall, by originating profile, by retrieval source and across weeks. Multi-source candidates should retain all source labels; source cohorts can overlap, so do not sum them as if mutually exclusive. A possible controlled experiment is to compare Last.fm-ranked candidates against candidates from the same retrieval pool evaluated by the LLM. Use comparable, ideally blinded selections and retain method labels internally. This is a future experiment, not a requirement for the first pressing or a claim of causal improvement. With one listener and 50 songs per run, results describe personal discovery and should not be generalized to all listeners.

**Phase II exit:** A first verified 50-song pressing, candidate provenance, actual cost logs, and an initial feedback process. The system has produced music before website work begins.

## Phase III — Website and publishing

### 3.1 Homepage: the musical personality orbit

![WAX Weekly homepage concept: five profile records arranged around a larger master record](assets/wax-home.png)

Six clickable vinyl records, not a grid of playlist cards. Initially, the central Profile Mix record represents the finished 50-song reference mix and links to its Spotify playlist. Five smaller records float in a loose orbit around it, each representing one reference profile and its ten songs. Each profile record opens its own page. Keep the dark record aesthetic, distinct label colors and subtle hover/focus motion. Make motion optional and maintain keyboard, touch and mobile accessibility.

### 3.2 Record interaction and weekly archive

![WAX record detail and weekly archive concept](assets/wax-detail.png)

Clicking the central record opens the complete profile mix tracklist and Spotify link. Clicking a profile record opens a page with its ten reference songs, the completed song-level research, source links, and the synthesized profile description. For example, the Feminist page explains what the LLM found about the ten songs that define that profile. The five pages belong to the same reference corpus and do not require five additional Spotify playlists.

When weekly discoveries are available, publish their finished tracklists and originating profile groups alongside an archive tab or week selector. Keep the reference profile pages available separately from each week’s discoveries. Store each pressing locally as an immutable selection snapshot and export its presentation data for the website. Historical track links should remain useful even after the current Spotify playlist is refreshed.

Publish one current WAX Weekly Spotify playlist containing 50 tracks. Refresh it each week rather than creating five or six playlists. The website retains the historical pressings even if Spotify only contains the current one.

### 3.3 Local evaluation and website export

![WAX weekly feedback and metric concept](assets/wax-feedback.png)

The local app provides two optional yes/no controls per discovered track: whether the listener liked it and whether it was already familiar. Store feedback locally and show acceptance, discovery and yield metrics in the app. The website receives finished presentation data: published mixes, tracklists, profile descriptions, song findings, sources and archive entries. Research execution, calculations and feedback editing remain in the local app.

The mockups are static reconstructions of the interactive concepts developed during planning, with illustrative track rows and example metrics. Layout, colors and UI details are proposed, not an implemented or tested frontend.

**Phase III exit:** The site displays the finished profile mix, offers five reference profile pages with their ten songs and research findings, and links to Spotify. Once discovery pressings are available, it also displays current and archived weekly results. The local app stores the underlying data, runs the calculations and research, and supports listening feedback. Confirm the pipeline and budget before automating weekly publication.

## Suggested persistent data

A minimal implementation can use the existing project's local storage if suitable. The local app owns these records and exports the finished material needed by the website. Decide the schema after inspecting the repository; the following are conceptual entities, not a mandated database design.

| Entity | Purpose |
| --- | --- |
| Reference tracks | Versioned, human-selected song/profile pairs |
| Song analyses | Source evidence, structured findings and analysis version |
| Profiles | Synthesized descriptions, constraints and query-generation context |
| Retrieval candidates | Normalized tracks, source paths and candidate evidence |
| Runs / pressings | Run date, configuration, model versions, costs and immutable 50-track selections |
| Feedback | Pressing/track IDs, nullable liked and previously-heard booleans |

## Portfolio positioning

WAX's interesting engineering work is hybrid retrieval and personalized ranking, not simply LLM playlist generation. The project can demonstrate API orchestration, candidate fusion, source-grounded research, human-defined personalization, cost-aware use of models, deterministic sequencing, measurable discovery outcomes and production delivery. Publish an architecture explanation and measured results after implementation; distinguish planned capabilities from delivered ones.

## Immediate checklist

- [ ] Create development branch and inspect reusable code.
- [ ] Confirm and snapshot all five current ten-song reference playlists.
- [ ] Set up LLM calls, research tools, structured outputs and cost logging.
- [ ] Analyze 50 individual songs, five profiles and cross-profile preferences.
- [ ] Run Last.fm 50 × 50, recent-release retrieval and 50 semantic searches.
- [ ] Deduplicate, research, evaluate and select ten tracks per profile.
- [ ] Verify Spotify availability and experiment with BPM/Camelot sequencing.
- [ ] Produce the December experimental pressing and record actual costs.
- [ ] Collect simple acceptance and discovery feedback.
- [ ] Redesign the website around six records and the weekly archive.

**Understand the music → discover the music → present the music.**
