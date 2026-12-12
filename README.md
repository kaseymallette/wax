# WAX Weekly — Redesign & Development Plan

> **50 reference songs · 50 similar tracks per seed · 50 semantic searches · 50 weekly discoveries**

**Status:** Proposed development plan · December 2026  
**Repository:** [WAX](https://github.com/kaseymallette/wax)  
**Website:** [waxweekly.com](https://waxweekly.com/)

## 1. Purpose

WAX is a personal, noncommercial music discovery agent. Instead of organizing recommendations around fixed genres or trying to reproduce historical listening behavior, WAX begins with a small, deliberately curated collection of songs that express different aspects of the listener's identity.

The aim is to discover music the listener enjoys and has not heard before, regardless of genre, release date or whether a recommendation perfectly fits the name of its source profile. The profiles are discovery mechanisms, not a universal taxonomy or a classification exercise for the listener.

The redesigned WAX will publish one Spotify playlist of 50 songs each week, with ten discoveries originating from each of five profiles. The website will preserve those five groups and an archive of every weekly pressing.

## 2. Development order

Create a new development branch in the existing repository (suggested name: `feat/profile-discovery`) and preserve the current implementation. Do not redesign the website until the discovery pipeline has produced an initial playlist.

| Phase | Objective | Deliverable |
| --- | --- | --- |
| I | Understand the reference music | 50 individual analyses, five profile analyses, cross-profile synthesis |
| II | Discover and evaluate music | First experimental pressing of 50 verified tracks, cost and evaluation records |
| III | Present and archive discoveries | Redesigned website, Spotify integration, weekly archive and lightweight feedback |

The December run is an experiment, not a commitment to a particular weekly release date. Existing WAX components can be reused where appropriate; inspect the current repository before deciding what to replace.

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

These are the listener's initial five choices, not mandatory categories for other users. Feminist has one explicit requirement: female vocals. Other profiles are flexible guides to discovery.

Capture a versioned, human-confirmed snapshot of titles, artists and profile assignments. Some playlists have changed during planning; confirm their final contents rather than relying on an earlier tracklist. Keep reference selections separate from recommendations. Use human-supplied reference data and independently licensed metadata for AI analysis; review Spotify's developer terms before any ingestion of Spotify-derived content into a model.

### 1.2 Set up the research agent

Configure the LLM, search provider, structured response schemas, caching and run-level cost logging. Research each of the 50 songs independently before showing the model its assigned profile, to reduce label-driven rationalization.

Research may include:

- Lyrical meaning and themes, using permitted sources and paraphrased findings.
- Composition, instrumentation, rhythm, vocal delivery and production.
- Emotional and aesthetic qualities, influences, artist commentary and relevant reviews.
- Available factual metadata, including release dates and identifiers.

Keep documented facts, model interpretations and missing information distinct. Record sources and uncertainty. A text-only model's interpretation is not a measured audio feature or evidence that it listened to the recording.

### 1.3 Induce profile descriptions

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

Use inexpensive deterministic filtering before paid research. Test a lightweight LLM screening stage and reserve deeper song-level investigation for promising candidates. Cache eligible research findings and retain unused candidates for future runs, subject to source licensing and retention restrictions.

### 2.3 Select the first pressing

Use the profile analyses to guide the agent toward candidates the listener might enjoy. Select ten tracks originating from each profile, with female vocals required for Feminist. Do not require the listener to agree with a track's profile assignment. Enforce 50 distinct tracks across the final selection and verify Spotify availability before publication.

Retain the model's rationale and any ranking scores for analysis, but distinguish these from actual human preference. No quotas by genre, decade or retrieval source are agreed. If a stream is weak, log the limitation and experiment rather than quietly filling the playlist with unverified tracks.

### 2.4 Experiment with sequencing

Start with an inexpensive greedy nearest-neighbor sequence over the 50 selected tracks. The playlist is a single combined listening experience; the profiles are retained separately in the data.

| Feature | Proposed distance |
| --- | --- |
| BPM | Normalized tempo difference; consider half-time and double-time equivalence |
| Camelot key | Harmonic compatibility on the circular Camelot wheel, including compatible relative major/minor transitions |
| Mood (optional) | Difference between consistently defined mood features, if reliable data exists |

Start with BPM and Camelot, and experiment with weights and starting track later. Missing data must not be treated as zero or invented by the LLM. Verify a lawful, affordable source of audio features before implementation; use a simple deterministic fallback if coverage is inadequate. Sequencing is a secondary experiment, not a prerequisite for discovery.

The [50-song profile mix](users/kasey/playlists/profile-mix.csv) combines all five reference profiles, starting with “Better If Worse.” It uses standardized BPM and Mood (Energy + Dance + Valence), plus Camelot wheel distance weighted at `0.5`. The selected ordering adds a soft “similar → similar → different” preference: after two consecutive transitions with Camelot distance at most one, it favors a three- or four-number jump in either direction, allowing either A or B. During that contrast step, the key penalty is distance from the preferred jump sizes instead of distance from the current key. BPM and mood still contribute, so the pattern can be overridden. Any transition outside the similar range resets the streak.

The reusable nearest-neighbor function enables this preference with `harmonicPattern: "similar-similar-different"`; ordinary nearest neighbors remains its default. Setting `camelotWeight` to `0` restores BPM/mood-only ordering. If any key is missing or invalid, the entire input pool falls back to BPM/mood-only ordering. All 50 reference tracks currently have valid Camelot codes. Without a requested opener, the starting track is chosen nearest the BPM/mood center.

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

Six clickable vinyl records, not a grid of playlist cards. The central WAX Weekly record represents all 50 songs. Five smaller records float in a loose orbit around it, each representing ten discoveries from its associated profile. Keep the dark record aesthetic, distinct label colors and subtle hover/focus motion. Make motion optional and maintain keyboard, touch and mobile accessibility.

### 3.2 Record interaction and weekly archive

![WAX record detail and weekly archive concept](assets/wax-detail.png)

Clicking a record reveals its tracklist; the master record exposes all 50 tracks and the Spotify link. Profile records are views into the same weekly pressing, not five separate Spotify playlists. Use an archive tab or week selector to revisit the original record layout and tracklists of previous pressings. Store each pressing as an immutable selection snapshot; feedback can be updated independently. Historical track links should remain useful even after the current Spotify playlist is refreshed.

Publish one current WAX Weekly Spotify playlist containing 50 tracks. Refresh it each week rather than creating five or six playlists. The website retains the historical pressings even if Spotify only contains the current one.

### 3.3 Lightweight evaluation interface

![WAX weekly feedback and metric concept](assets/wax-feedback.png)

Two unobtrusive yes/no controls per track record whether the listener liked it and whether it was already familiar. Keep feedback optional and independent of the Spotify listening experience. Display aggregate metrics in a compact evaluation view rather than turning the homepage into a dashboard.

The mockups are static reconstructions of the interactive concepts developed during planning, with illustrative track rows and example metrics. Layout, colors and UI details are proposed, not an implemented or tested frontend.

**Phase III exit:** The site displays the actual current pressing, supports record selection and weekly archives, links to Spotify, and supports the two feedback fields if implemented in this phase. Confirm the pipeline and budget before automating weekly publication.

## Suggested persistent data

A minimal implementation can use the existing project's storage if suitable. Decide the schema after inspecting the repository; the following are conceptual entities, not a mandated database design.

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
