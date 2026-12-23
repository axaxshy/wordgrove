# Wordgrove

A calm, single-user English vocabulary PWA with a Chinese learner interface. English is reserved for the material being learned: words, IPA, spelling input, and example sentences. It ships with 5,481 high-frequency CET-4/CET-6 words, schedules reviews with SM-2, and keeps every piece of learning data on the device.

There is no backend, account system, analytics, LLM, or runtime API. The production site is plain static files in `dist/` and uses relative URLs, so the same build works at a GitHub Pages project path or at a Cloudflare Pages root domain.

## What is included

- **Journey mode:** the Study tab is a five-node unit map. Each lesson contains about ten bite-sized words, unlocks the next node when cleared, tracks combo, and awards an automatic 20 XP perfect-clear bonus.
- **Adaptive scaffolding:** an unseen word is presented first as an introduction card with its meaning, audio, example, and example translation. The first lesson checks it only with recognition multiple choice. After successful spaced recall, contextual cloze, spelling, dictation, and word-tile sentence assembly unlock gradually. Sentence assembly also requires at least 80% of the example's surrounding words to have already been learned, mirroring Duolingo's "mostly known sentence + one new item" constraint.
- **Adaptive support fading:** sentence and cloze challenges are optional when they are generated as stretch tasks, so learners can skip without losing accuracy or XP. A missed sentence downgrades to cloze, a missed cloze downgrades to recognition choice, and missed spelling or dictation returns to choice before trying again. After a strong four-answer streak, one upcoming task can be upgraded only when local per-mode accuracy and vocabulary readiness support it.
- **Local difficulty calibration:** attempts and correct answers are stored per exercise type on-device. The Stats page shows these rates, and optional challenge selection uses them; no telemetry or network request is involved.
- **Contextual practice across the full deck:** all 5,481 bundled CET words keep their original coverage. A cloze is generated wherever the headword or a regular inflection occurs in the example (5,300+ entries); irregular or headword-absent examples can use word-tile sentence assembly once readiness conditions are met, so no word is dropped or forced into a broken blank.
- **Lesson queue:** due reviews come first, followed by unseen words up to the configurable per-lesson batch. The daily goal is a target rather than a ceiling: after clearing a lesson, an eager learner can immediately continue to the next one.
- **Four practice modes:** English → Chinese multiple choice, Chinese → English spelling, dictation, and flip-and-grade flashcards.
- **SM-2 scheduling:** each word stores its own ease, interval, repetition count, lapse count, and next-review date. A missed card resets and is reinserted into the current session.
- **Persistent learning state:** per-word progress, review dates, daily history, streak inputs, XP, daily goal, settings, custom decks, and even an unfinished session are saved in `localStorage`.
- **Deck library:** complete CET core deck (5,481), CET-4 (3,486), CET-6 (3,835), plus a user-imported JSON or CSV deck.
- **Progress views:** daily goal ring, streak, XP, accuracy, mastery distribution, and a seven-day trend.
- **Offline PWA:** manifest, generated app icons, Apple touch icon, service worker, precached app shell, and precached vocabulary JSON.
- **Speech:** pronunciation uses `window.speechSynthesis` when the browser exposes it. Dictation provides a sentence/meaning clue fallback when speech is unavailable.
- **Backup:** settings and progress can be exported as JSON from Settings.

The game layer stays deliberately local and pressure-free: no accounts, hearts, energy timers, ads, leaderboards, or social features. SM-2 still decides when each individual word returns, while the journey map groups practice into short, varied lessons. The daily goal controls the progress ring and streak only; it never locks the next lesson. The per-lesson new-word setting keeps each session comfortably sized, and completing a session immediately allows another batch. Completed nodes and best combo are stored separately for each deck.

## Run locally

Requirements: Node.js 20 or newer and pnpm 11.

```bash
pnpm install
pnpm dev
```

Production build:

```bash
pnpm test
pnpm build
pnpm preview
```

`pnpm build` type-checks, bundles with Vite, and generates `dist/sw.js` with a content-based cache version and the exact hashed asset list.

## Deploy

### GitHub Pages

1. Push the repository to GitHub with `main` as the default branch.
2. In **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source.
3. The included `.github/workflows/deploy.yml` tests, builds, and deploys on every push to `main`.

`vite.config.ts` sets `base: './'`, so no repository-name-specific base path is needed. Open the Pages URL in Safari on iPhone, tap **Share → Add to Home Screen**, and launch it once while online so the service worker finishes precaching.

### Cloudflare Pages

Create a Pages project connected to the repository with:

- **Build command:** `pnpm build`
- **Build output directory:** `dist`
- **Node version:** `22` (or another version supported by Vite 6)

`public/_headers` prevents stale caching of `sw.js` and `index.html`. No Functions, bindings, database, or environment variables are needed.

Any static file host works the same way: upload the contents of `dist/`.

## Custom vocabulary files

Open **Decks → Import a deck** and choose or drop a `.json` or `.csv` file. Processing stays in the browser. Every valid row needs all five required non-empty fields; an example translation is optional:

| Field | Accepted aliases |
| --- | --- |
| `word` | `term`, `vocabulary`, `name`, `单词` |
| `phonetic` | `ipa`, `ipa_uk`, `ipa_us`, `usphone`, `ukphone`, `pronunciation`, `音标` |
| `meaning` | `definition`, `translation`, `chinese`, `zh`, `释义`, `中文` |
| `part_of_speech` | `pos`, `partOfSpeech`, `词性` |
| `example` | `sentence`, `example_sentence`, `ex`, `例句` |
| `example_translation` (optional) | `example_zh`, `exampleZh`, `例句翻译`, `例句中文` |

CSV may use standard headers or the aliases above:

```csv
word,phonetic,meaning,part_of_speech,example,example_translation
lucid,ˈluːsɪd,清晰易懂的,adj.,She gave a lucid explanation.,她给出了清晰易懂的解释。
serene,səˈriːn,宁静的,adj.,"The lake was calm, serene, and still.",那片湖平静、安宁，水波不兴。
```

JSON may be a top-level array or `{ "words": [...] }`:

```json
[
  {
    "word": "lucid",
    "phonetic": "ˈluːsɪd",
    "meaning": "清晰易懂的",
    "part_of_speech": "adj.",
    "example": "She gave a lucid explanation.",
    "example_translation": "她给出了清晰易懂的解释。"
  }
]
```

Incomplete rows are skipped and reported. Importing a valid deck makes it the active deck; built-in decks remain available under **Decks**. The import limit is 8 MB, which comfortably fits the shipped 1.4 MB word file while staying within typical browser storage quotas.

## Data and privacy

The local storage key is `wordgrove.state.v1`. Nothing is sent anywhere:

- the bundled list is loaded from `./data/words.json`;
- custom files are parsed with `File.text()` and browser APIs;
- pronunciation uses device/browser voices;
- the service worker only handles same-origin GET requests;
- external links are not called by the app.

Clearing site data removes progress, so use **Settings → Export backup** first. The exported file contains the full local state and is never uploaded.

## Scheduling behavior

`src/lib/scheduler.ts` implements SM-2:

- grades `0–2` count as a miss: ease drops by 0.2 (minimum 1.3), repetitions and interval reset to zero, and the card is due immediately;
- grades `3–5` are Hard, Good, and Easy: the first successful interval is 1 day (2 for Easy), the second is 3, 6, or 7 days, and later intervals grow from the previous interval and current ease;
- missed cards are placed after two other cards in the live queue (or at the end of a short queue);
- mastery labels are derived from the stored interval and repetition count: Learning, Familiar (at least 7 days and 2 repetitions), and Mastered (at least 30 days and 3 repetitions).

Daily XP is 10 for the first correct answer on a word that day and 5 for a correct retry. The daily goal counts unique words answered, so retries do not inflate progress.

## PWA and offline notes

After `vite build`, `scripts/generate-sw.mjs` scans `dist/`, hashes its contents, and writes `dist/sw.js`. The worker:

- precaches the HTML shell, hashed JS/CSS, manifest, icons, and `data/words.json` during installation;
- serves the cached app shell for navigations;
- serves precached same-origin assets cache-first;
- removes older `wordgrove-*` caches when a new version activates.

The new worker waits for existing tabs to close before activating, which avoids mixing an old cached page with a new deployment’s hashed assets.

Service workers require HTTPS (or localhost). On iOS, installing from Safari and opening the installed app once while online ensures the offline cache belongs to the installed origin/context.

## Project map

```text
public/
  data/words.json             bundled CET vocabulary
  icons/                      PWA and Apple icons
  manifest.webmanifest
scripts/
  build-vocab.mjs             normalizes the curated source export
  generate-icons.mjs          renders PNG icons from SVG
  generate-sw.mjs             writes versioned dist/sw.js
src/
  components/                 Study, Session, Decks, Stats, Settings UI
  lib/
    scheduler.ts              SM-2 and mastery/streak helpers
    study.ts                  queue construction and answer persistence
    importer.ts               JSON/CSV parsing and aliases
    storage.ts                localStorage load/save/export
    speech.ts                 speechSynthesis wrapper
  types.ts
```

## Vocabulary source and licenses

The bundled file contains 5,481 entries filtered from the CET-4/CET-6 word books in [CozyLingo Open](https://github.com/litchixx-ob/cozylingo-open). Entries were normalized to the simple schema in `src/types.ts`; incomplete rows were omitted.

- Dataset: **CC BY 4.0**, attribution: **CozyLingo Open contributors**
- Headwords, IPA, definitions, and examples: Copyright © 2022–2026 **KyleBing**, **BSD-3-Clause**, via [`kylebing/english-vocabulary`](https://github.com/kylebing/english-vocabulary)
- Source snapshot details and full third-party terms: [`litchixx-ob/cozylingo-open`](https://github.com/litchixx-ob/cozylingo-open/blob/main/CONTENT_LICENSE.md)

The dataset is curated for high-frequency exam study rather than exhaustive dictionary coverage. It is community-compiled and may contain occasional wording or phonetic quirks; custom import is the escape hatch for replacing it.
