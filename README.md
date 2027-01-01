# Morper

**Know the lore. Join the conversation.**

A local React and TypeScript guide to movies and web series. Search by title. The 12 featured movie guides are curated. Other movies and series get AI guides on demand using English Wikipedia, Wikidata, TVmaze and optional Reddit discussions. No paid AI account is needed.

## Run locally

Use Node.js 24 and npm. In PowerShell, run the following from this directory.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the address printed by Vite. The default is http://localhost:5173. Use Ctrl+K to search. Choose a movie or series, then select a mode.

- **Web Series** searches [TVmaze](https://www.tvmaze.com/api) beyond the featured shows. LARP covers the selected season. For Catch-up, choose the episode you plan to watch. Only earlier aired regular episodes are eligible. Specials and missing summaries can leave gaps. Skip watched seasons or turn off earlier plot details. Deep dive adds older seasons. 
- Series data and adapted episode summaries come from TVmaze under [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/). For incomplete cast data, Morper looks for matching Wikipedia cast tables and checks names against the selected summaries.

- **LARP** requires confirmation before revealing the film. Standard includes the plot, characters, meme, theory, a summary of a linked Reddit thread and a conversation starter. Deep dive adds the remaining curated character notes and a quiz. The source section can load additional plot and cast excerpts.
- **Catch-up** filters earlier titles according to viewing history. Choose whether to include events from earlier films. In the lore map, select a character or topic to trace its connections. Use Seen it to remove a movie from current and future guides. Remove a watched mark under My List or in the setup screen.
- **My List** and watch history use browser local storage. They do not sync across devices. If storage is disabled, changes last for the current session.
- **On-demand guides** open both modes. Try The Matrix Reloaded or Toy Story 3. Use the bookmark to save these titles too. The first guide on a fresh machine downloads the quantized [MiniLM model](https://huggingface.co/Xenova/all-MiniLM-L6-v2) to `.local/models` (about 23 MB).

Try Avengers: Endgame with nothing selected. The essentials are The Avengers, Civil War and Infinity War. Mark Civil War as watched, filter for Steve Rogers, then switch to Deep dive to add background on his life before joining the team.

## Content and data

- `src/films.json` contains the curated briefings, source references and original fan discussion summaries. The summaries represent individual views. They are not live polls or a measure of consensus.
- `src/graph.ts` connects target movies with relevant earlier titles, characters and events. The graph is curated, with separate continuities and optional links. New films need human review of both their spoiler-free introductions and each dependency. Catch-up uses only the introductory field and earlier-film records. This is a UI spoiler boundary. The browser bundle contains full stories.
- `engine/library.mjs` uses the English [MediaWiki API](https://www.mediawiki.org/wiki/API:Main_page) and Wikidata film IDs, release dates, credited roles and predecessor relationships. It traces up to six prior titles, with the two most recent shown by default. It stops on uncertain links. Older movies, regional titles and crossovers can have missing data. Missing plots, casts or memes are flagged. Multiple searches may hit upstream rate limits. Retry after a minute.
- `engine/generate.mjs` and `engine/encoder.mjs` run local neural extractive summarization. MiniLM selects passages and matches characters, events and fan evidence. Some wording comes directly from the sources. Catch-up uses target metadata and only earlier-film plot text when enabled. No target plot or Reddit discussion goes into that mode. Cast credits can be expanded separately.
- `sources.mjs` serves both Vite dev and preview. Public records are cached in memory for an hour and on disk under `.local/wikimedia` for up to a day. Search queries are excluded from the disk cache. Guides without Reddit data can be reused for 30 minutes. Wikipedia passages link to the article and [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). On-demand posters use Wikipedia thumbnails.
- Posters and most backgrounds load from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB. The Dune spotlight is AI-generated. Review [TMDB attribution and licensing](https://developer.themoviedb.org/docs/faq) and artwork rights before public use.
- The local API sends title searches to Wikipedia and TVmaze. The Web Series tab searches only TVmaze. Opening discussion and reference links leaves Morper. External pages may include spoilers.

## Memes explained

Open any film or show in LARP, confirm spoilers and select **Memes**. Use the arrows to move between images. Select an image to enlarge it. Catch-up never requests memes or image analysis.

Morper looks up public [Imgflip](https://imgflip.com/) tags for the selected title. When results are scarce, it tries a more specific movie or TV tag and an available character name. It ranks posts by title, cast, release year and season clues, and combines the results with [Memegen](https://api.memegen.link/templates/) examples and featured images. The app credits each image and links to its source. Only static images are supported. A tag can be inaccurate and some titles have no suitable public images. Explicit later-season tags are filtered, but posts can still contain spoilers.

On Windows x64, install both local models from the project root with the following command. Adding vision to an existing writer installation uses about 1.55 GB of extra disk space.

```powershell
.\scripts\install-writer.ps1 -WithVision
```

The server starts [Qwen3-VL 2B Instruct](https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct-GGUF) on demand using the CPU. **The reference** gives the relevant scene or character background. **Why it’s funny** connects it to the fan's joke.

- Local Tesseract OCR reads English text from the pixels. Morper uses these clues, template names and tags to match a plot detail, character trait or TVmaze episode up to the selected season. A season and episode number identifies the source of that story detail. Fan edits can reuse footage from elsewhere.
- **AI image analysis** means the vision model inspected the actual image. It gets a short story reference and a question about the joke. Selected recurring jokes use hand-written story facts. For some, the model identifies a specific clue and Morper checks it against the image text before displaying a matching hand-written explanation. These are labeled **Matched to a Morper explanation**. Other punchlines are generated directly. The model never receives saved explanations, alt text or guide notes.
- The current meme gets priority. As soon as it finishes, Morper loads and analyzes the remaining memes one at a time while you read. A spinner beside the arrows indicates background work. Selecting a meme already in progress keeps that request running. Skipping ahead prioritizes your selection. Completed explanations are available immediately, and leaving the guide stops the queue.
- **Guide notes** are the fallback for reviewed examples. Failed analyses can be retried and do not block later memes. Small print, missing story data, unrelated tags and obscure references can lead to a missing or incorrect explanation. Set `MORPER_LOCAL_VISION=off` in your local environment to disable vision.

Title and character lookups go to Imgflip. The browser and local server request public images directly from Imgflip or Memegen. Images are processed in memory without a remote model or Reddit account. The server caches tag metadata for six hours, galleries for one hour and successful analyses for 12 hours. No meme image files are saved by the server.

## Internet Buzz

All LARP guides automatically look for fan discussions, interpretations, theories and memes. No account, Reddit API key or pasted text is needed. Opening a guide sends title and season searches through the local server to English Wikipedia and Movies & TV Stack Exchange. Science fiction and fantasy titles also use Science Fiction & Fantasy Stack Exchange.

MiniLM selects passages, which you can read while the optional local writer summarizes them. This feature never sends fan material to a remote writer. When the writer is off or a summary fails basic checks, Morper shows the selected source text instead. The source panel includes original links, authors and applicable licenses for Wikipedia and Stack Exchange. Summaries can make mistakes. Public source coverage varies by title and season, and discussions may contain later spoilers.

**Popular discussions** combines evidence in one AI recap for each movie or season. The server reads up to five matching Reddit threads from the independent [PullPush archive](https://pullpush.io/), with at most three archive calls in flight. A featured film’s known discussion can start during discovery. If the main community has no matches, the server checks other approved film communities or r/television. Each thread request asks for 100 comments ordered by archived score. Up to 72 usable comments per thread from distinct accounts enter the sample after filtering flagged content, obvious contact details, spam and explicit mentions of later seasons.

MiniLM ranks reactions, questions, theories and jokes. Morper groups similar claims, compares opposing views about the same subject and pairs questions with actual replies. It uses shared terms and the model’s similarity scores to connect these points to relevant Stack Exchange answers and Wikipedia passages. Independent questions and interpretations stay separate. Choose **See evidence** to inspect an individual finding or **Explore all sources** for the full breakdown inside Morper. A Reddit recap requires three distinct usable comments. Mentions measure this sample and cannot establish consensus. Edits or removals may be missing.

The server streams the first usable findings while other sources load, shares in-progress requests and caches finished public Reddit recaps in memory for 15 minutes. It caches directories for 30 minutes. Expanding a thread reuses the ranked highlights when available. The local [LFM2.5 350M](https://huggingface.co/LiquidAI/LFM2.5-350M-GGUF) model can add an opening sentence when it passes checks against both inputs. The extractive recap remains available during generation. Full original Reddit comments and account names stay out of public responses, completed caches and external AI services. Catch-up skips Internet Buzz entirely.

The backend caches selected passages and summaries in memory for up to an hour. It batches Stack Exchange answer lookups, observes the API backoff and stops requesting data during quota cooldowns. Unavailable sources do not block plot or character guides.

## Optional Reddit API connection

Open [Connections](http://127.0.0.1:5173/#connections) from the profile menu on the host computer. Reddit requires explicit approval for external API use. Review [Reddit’s Responsible Builder Policy](https://support.reddithelp.com/hc/en-us/articles/42728983564564-Responsible-Builder-Policy), [Data API guidance](https://support.reddithelp.com/hc/en-us/articles/16160319875092-Reddit-Data-API-Wiki) and [Data API Terms](https://redditinc.com/policies/data-api-terms). Reddit [closed new public API requests](https://www.reddit.com/r/redditdev/comments/1xulk8k/data_api_migration_reminder_register_your_apps/) on October 31, 2026. Morper's [editable inquiry](http://127.0.0.1:5173/reddit-request.html) asks r/Devvit about supported alternatives for a personal project. Neither the academic nor commercial request option fits this use.

After approval for this use, enter your Reddit username and confidential app client ID and secret on the Connections screen. Choose **Test and connect**. Morper checks a read-only search, then saves the app credentials in plain text in your user profile at `%LOCALAPPDATA%/Morper/reddit.json`. Use a private machine. **Remove saved credentials** deletes that file. Keep the server bound to loopback. No Reddit account password is needed. In-memory access tokens are renewed using the client credentials grant.

Alternatively set `MORPER_REDDIT_CLIENT_ID`, `MORPER_REDDIT_CLIENT_SECRET` and `MORPER_REDDIT_AGENT` in `.env.local` and restart Vite. The user agent should follow Reddit’s platform, app ID, version and username format. A legacy fixed `MORPER_REDDIT_TOKEN` with a user agent also works but expires. Saved UI credentials take precedence. Do not prefix secrets with VITE_ or commit them.

With approved credentials configured, Standard and Deep dive on-demand LARP guides request matching public posts and top replies. MiniLM ranks linked excerpts separately. Content from this optional official connection is excluded from the generative writer and server caches. Catch-up does not query Reddit. API behavior has been tested with simulated responses. Live verification requires approved credentials.

## Local generative writer

On this Windows x64 installation, [LiquidAI LFM2.5 1.2B Instruct](https://huggingface.co/LiquidAI/LFM2.5-1.2B-Instruct-GGUF) runs locally via [llama.cpp](https://github.com/ggml-org/llama.cpp/releases/tag/b13759). The runtime and model files are in the ignored `.local/writer` directory. To install them in a fresh checkout, run `.\scripts\install-writer.ps1` from PowerShell. It downloads about 1 GB including the smaller discussion model and verifies the files. Review the model license before redistribution. The model uses CPU, starts on demand on a loopback port and shuts down after 90 seconds idle. Set `MORPER_LOCAL_WRITER=off` to disable it.

On-demand LARP plot summaries and questions use the local writer. Catch-up uses it for eligible earlier-film recaps with earlier spoilers enabled. Standalone introductions, cast, fan excerpts and editorial guides retain their existing sources. Small models can mix up details. Use the expandable source excerpts to check the story.

### Optional external writer

Local MiniLM selects and organizes source passages. For rewritten prose, configure a JSON-capable OpenAI-compatible chat completions service in `.env.local`. Set `MORPER_AI_URL` to the full chat completions URL, `MORPER_AI_MODEL` to your model ID and `MORPER_AI_KEY` if the service requires it. Restart Vite. Use HTTPS for hosted endpoints. Plain HTTP is supported for localhost. Enabling this option sends selected story and character evidence or predecessor recaps to that service and may incur provider charges. Invalid or unavailable responses fall back to MiniLM. The optional writer was tested with simulated responses only.

## Verify

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

In a second terminal, run the browser test with Google Chrome installed. Set MORPER_URL to the preview address or omit it to use the dev server on port 5173.

```powershell
$env:MORPER_URL = "http://127.0.0.1:4173/"
npm.cmd run test:browser
npm.cmd run test:live
npm.cmd run test:series
npm.cmd run test:buzz
npm.cmd run test:memes
npm.cmd run test:prefetch
npm.cmd run test:vision
```

The prefetch check simulates slow responses to test background work, navigation and retries. The memes and vision browser checks need network access to the public sources. The vision check also needs the local model. It opens two titles outside the featured collection and waits for actual image analysis.

This is a local prototype. Serving only the static dist directory omits the live endpoints. Before public deployment, move the middleware to a production server with rate limits, configure approved provider access and review rights and attribution. Vite preview is only for local testing.

