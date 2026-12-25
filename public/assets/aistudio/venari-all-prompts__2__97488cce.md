# Build AI Agents That Find Clients and Build Their Websites

All prompts from this tutorial, in order. Copy and paste any prompt directly into your AI agent.

Total prompts: 42

---

## Usage & License

For your own personal and commercial projects.
**Not** allowed: reselling, repackaging, redistributing, or republishing these prompts
— on YouTube, Gumroad, paid courses, newsletters, or anywhere else.
Send people to komputermechanic.com instead.
Violations will be reported and taken down.

— Komputer Mechanic · https://komputermechanic.com

---

## Prompt 1

### Prompt 1 — The Contract

```
We are building Venari, a design search studio and website builder, in ~/venari. Rules
for every step from now on:
- One Python 3 server, server.py, standard library only (ThreadingHTTPServer). No
  framework, no pip packages. Helpers go in modules next to it.
- It binds 127.0.0.1:8886 and never anything public.
- Data lives in ~/venari/data: runs/, img/, sites/, clients/, uploads/, settings.json,
  keys.json (mode 600). Writes are atomic (temp file, then rename).
- Every /api/ answer is JSON. A problem is {"error": "one plain sentence"} with status
  400; never a crash, never a dropped connection.
- The studio page is a finished download that nobody edits. When I say "the template
  expects", read how the page calls that endpoint and match it exactly.
- Long work (searches, briefs, builds) runs in a background thread and is saved as it
  goes, so a restart never loses it and the page can poll.
Make the empty server, start it, and show me it answers.
```

## Prompt 2

### Prompt 2 — Bring In the Studio

```
I saved the studio template as ~/venari/studio.html. Serve it at / and /index.html. Also
serve:
- /live-version: {"v": a hash of studio.html}, so an open page reloads itself after an
  update;
- when serving /, add to the head a manifest link, an apple-touch-icon link and the
  apple-mobile-web-app-capable meta tags, and serve /icon-192.png and /icon-512.png;
- /img/<file> from data/img and /uploads/<file> from data/uploads (pictures only);
- a web app manifest at /manifest.webmanifest named Venari, so phones can add it to the
  home screen.
Then open the page, read its script and list every /api/ endpoint it calls, grouped by
screen. Keep that list in API.md: it is our checklist for the rest of the build.
```

## Prompt 3

### Prompt 3 — Talk to Your Hermes

```
Write ai.py, the only way Venari talks to a model. Everything goes through my Hermes, so
any model it can run works:
- ask(text, images=(), model=None) runs `hermes chat -Q -t todo -q <text> -m <model>
  --provider <provider>` with the chosen model (see prompt 4), drops any line starting
  with "session_id:" and returns the reply. One picture goes in with --image; several
  are joined into one numbered sheet with ffmpeg first. Text too long for a command line
  goes in a temp file, and Hermes is told to read it with its file tool.
- ask_json(text, images=()) asks for JSON only, finds the JSON in the reply, and if it
  does not parse, asks once more with the parse error. Raise a plain error after that.
- A timeout of 10 minutes, and a clear error if Hermes is missing or does not answer.
Test both with a real call, one with a picture.
```

## Prompt 4

### Prompt 4 — Settings and Connections

```
Build the Connections and Settings endpoints the template expects (see API.md):
- GET /api/connections: Mobbin, Netlify, SerpAPI and components (21st.dev, prompt 23),
  each {"connected": ...} plus the account details when there are any. Never send a key
  back to the page.
- POST /api/serpapi/connect {key}: check it with serpapi.com/account.json first, then
  save it in keys.json. /api/serpapi/disconnect removes it.
- GET /api/model: {models, providers, catalog, components} (components: see prompt 23).
  Hermes decides what can run: find its
  install directory in `hermes --version`, then with Hermes' own Python call
  hermes_cli.model_switch.list_authenticated_providers. catalog is {provider: [{id,
  name}]}, providers is {provider: name}. If that fails, use `hermes config get
  model.provider` and `model.default`.
- models is {builder: {provider, model}, light, heavy}.
- POST /api/model {builder: {provider, model}}: one model does every step, so light,
  heavy and builder all become this one. Any provider and model Hermes offers is valid.
  Answer {models}.
- GET /api/model/all: {providers: [{id, name}]}, every provider Hermes knows
  (hermes_cli.models.list_available_providers), for adding one with an API key.
- POST /api/model/add-key {provider, key}: `hermes auth add <provider> --type api-key
  --label <label> --api-key <key>`, then send a real test message. If it fails, remove
  that key again and say so. Answer {provider, catalog, providers}.
SerpAPI is only for finding clients (prompt 34). Pinterest and Research work without any
key; without SerpAPI the Clients page says so and points to Connections.
```

## Prompt 5

### Prompt 5 — Searches

```
Build searches. A search is data/runs/<id>.json (id: date-time plus 4 random letters):
idea, type, flow ("designs" always), sources, status, stage (searching, questions,
answer, done, stopped, error), qa (thinking, answer, done, stopped, error), rounds,
scouts, loved, own, rejected, asked, answers, builds.
- POST /api/runs {idea, sources, type, words, own, free, skipQuestions, client, lang,
  picker, refs}: create it. type is business, shop, app, landing, portfolio or booking.
  own=true means the person brings their own pictures, so it goes straight to the
  picks. free=true means no search and no picks: the builder designs it. skipQuestions
  skips the questions. client ties it to that client. lang is the studio's language.
  picker is "judge" or "me". refs is {urls, rebuild}. Own and free searches start at
  stage "done" with one empty round.
- GET /api/runs: {runs, mobbin: {connected}, serpapi: {connected}}, every search newest
  first, with id, title, idea, at, builds, state (working, waiting, done, stopped),
  "what"
  (one short line on what it needs now) and how far it got.
- GET /api/runs/<id>: the whole search.
- POST /api/runs/<id>/rename {title}, POST /api/runs/<id>/stop {what: search, qa or
  brief}, POST /api/runs/delete {ids} (to a trash kept 30 days).
Match the fields the template reads.
```

## Prompt 6

### Prompt 6 — The Plan and the Scouts

```
When a search starts, plan it with ask_json: a 3 to 4 sentence brief (who it is for, the
feel, the one action), the kind of business in 2 to 4 plain words, and six scouts. Each
scout covers one part of the page or the feel (hero, main action, proof, the offer, a
style search, one bolder wild card), with a source and a search query. Pinterest queries
are what a person types: the first is exactly "website for" plus the business; the
others vary plain wording ("bakery website design", "bakery homepage"), with at most one
plain style word. No designer jargon. Show the scouts in the search as they work: name,
angle, query, status.
```

## Prompt 7

### Prompt 7 — Pinterest Scouts

```
Pinterest scouts search Pinterest directly, the way its own search page does, with no
account or key: GET https://www.pinterest.com/resource/BaseSearchResource/get/ with
source_url /search/pins/?q=<query> and data {"options": {"query", "scope": "pins",
"page_size": 25}}, a browser User-Agent and X-Requested-With: XMLHttpRequest. Take each
pin's 736x image, skip video pins. Download up to 20 images per scout (JPEG via ffmpeg, at most
700x1600 for the model) into data/img as pin-<hash>.jpg, skipping tiny ones. Then the
scout looks at its pictures (ask_json with the images) and keeps the 5 that best help
THIS project, each with "take" (what to borrow, in a few words) and "why" (one
sentence). Only pins that show a website design count: never a phone app, logo, poster
or a plain photo. A find is {id, site, url, img, take, why, source}.
```

## Prompt 8

### Prompt 8 — Research Scouts

```
Add the Research source. It finds the best websites of this kind of business in one of
three ways, chosen per search (researchMode):
- "web": Hermes searches the web with its own search tool. Run Hermes' own Python (from
  its install directory) on tools.web_tools.web_search_tool, with your Hermes home.
  Needs Hermes 0.22 or newer (`hermes --version`).
- "ai": the model names about 20 real businesses of this kind known for great websites,
  with their addresses. Ones that do not open drop out.
- "both": both lists; each find keeps foundBy "web" or "ai".
Skip directories like Yelp, Tripadvisor, Facebook, Instagram, Pinterest and Wikipedia,
open up to 8 in a real browser (Playwright, installed with npx, 1440x900, wait for
fonts) and save the first screen as a picture. A design director (ask_json with the
pictures) rates each from 1 to 10 for how premium it looks and keeps the best three as
finds with source "websites".
GET /api/runs also answers web: {ready: true, hermes: "0.22.7", webOk, minHermes:
"0.22"}; webOk is false on an older Hermes, and the page then offers only "ai".
POST /api/runs and POST /api/runs/<id>/again take researchMode.
```

## Prompt 9

### Prompt 9 — Mobbin Scouts

```
Add Mobbin as a source. Connect it from the Connections card (Mobbin's own sign-in; keep
the tokens in data/mobbin.json, mode 600, and refresh them when they expire). A Mobbin
scout searches website sections with its query (one kind of section in plain words, the
way Mobbin tags them: "hero section with full-bleed photography"), downloads the section
images to data/img, and picks 5 like the Pinterest scouts. Without Mobbin connected the
source is greyed out with "Connect Mobbin in Connections first".
```

## Prompt 10

### Prompt 10 — The Judge

```
When every scout is done, a design director judges all the finds together (ask_json with
the pictures, in order): pick the 5 best references for THIS project. Five different
sites or pins that together cover the page (a hero, the main action, proof, the offer,
the feel), not five heroes. For each: section (two or three words), take, special (what
makes it special), why (how it fits). Save the round with every candidate and the picks.
Address the person as "you". If the person chose to pick themselves, show every find.
```

## Prompt 11

### Prompt 11 — Love, Your Own Pictures, and Find More

```
Picks:
- POST /api/runs/<id>/love {id, on}: love or unlove a find; at most 5 loved.
- POST /api/runs/<id>/own {name, data}: a picture the person brings (a data URL, max 12
  MB). Save it as a JPEG in data/img, make it a find with source "own", and love it
  while there is room.
- POST /api/runs/<id>/site {url}: a website the person names. Open it with Playwright,
  save the first screen, make it a find with source "websites", love it while there is
  room. Refuse local or private addresses.
- Both answer {own, loved}; these finds stay in the search's own list, not in a round.
- POST /api/runs/<id>/again: a new round. Everything shown and not loved counts as a no
  and never comes back; the plan aims at the parts of the page not loved yet. Changing
  the loved designs marks the brief as stale.
```

## Prompt 12

### Prompt 12 — Questions About the Picks

```
After the picks, ask the questions the brief still needs (ask_json with the loved
pictures). 4 to 6 questions with 3 to 5 short options each, in this order: one that
names what the picks have in common and asks whether to keep it; what exactly to take
from one or two of the picks; who it is for (multi); the one thing a visitor must do;
what it must contain (multi); anything they do not want. Never ask about colours or
fonts: the picks show the look. No "Other" option: there is always a box for own words.
POST /api/runs/<id>/questions {lang} writes them, in the studio's language;
/api/runs/<id>/answer saves the answers; at most one round of follow-ups when an answer
is vague. /api/runs/<id>/qa-done ends the questions. Stop works on these too.
```

## Prompt 13

### Prompt 13 — The Creative Brief

```
POST /api/runs/<id>/brief writes the creative brief (ask with the loved pictures): #
title; ## The project (who it is for, the one action); ## The feel; ## The page, section
by section, in the order the references show; ## What to take from each reference; ##
Rules. The references ARE the look: name the colours you see, the kind of type, the
photos (how many, how big, their light), density. Keep the person's own words; never
present something as their wish unless they said it. No example headlines. Plain
English, no em dashes. POST /api/runs/<id>/brief-text saves an edit; /api/runs/<id>/type
changes what is being made and rewrites the brief.
```

## Prompt 14

### Prompt 14 — Websites on Disk

```
Every website lives in data/sites/<lead>/v<n>/ (lead: one number per search or client,
v1, v2... for each version). Serve them at /concepts/<lead>/v<n>/... with the right
content types, and a cover picture at /cover/<lead>/v<n>.jpg (the first screen, taken
with Playwright after a build). Each version has a job.json: status, stage, seconds,
builder, photos, language, done, ok, error, note.
```

## Prompt 15

### Prompt 15 — The Build

```
POST /api/runs/<id>/venari {photos, language, languages, urls, uploads, directions,
fresh, components, video} builds a new version in the background, in two steps.
First an art director (ask_json with the loved pictures and the brief) writes
DIRECTION.md: one idea, the first screen, every section with its composition, the fonts,
the exact colours, the photo look, a motion plan and one signature moment. The picks set
the style. Without picks, or with fresh=true, the art director chooses its own colours,
type and layout. Each new version is told what earlier ones did and takes another way.
Then the builder: my Hermes, `hermes -z <prompt> --yolo -m <model> --provider
<provider>`
in the version folder, with the model chosen in Settings at that moment and its own
clean Hermes home per build (a copy of my config and sign-in, no memory or past
sessions), so builds never learn from each other. The prompt starts with: "You are a
senior UX/UI designer and front-end developer at a world-class design studio. You design
and build websites that business owners are proud to pay for." Then the brief, the loved
pictures (copied into _inspiration/), the business facts and: build DIRECTION.md, in the
style of the picks but as its own website; exact alignment, no empty boxes; content
grows with the screen from a phone to a 2560px monitor; never copy logos, names or text;
no invented reviews, quotes, awards or numbers; no placeholder a visitor could see;
forms
thank the visitor and send nothing yet. 90 minutes at most: if a finished page exists
then, keep it with a note. If the model cannot start, end with a plain error, never ok.
```

## Prompt 16

### Prompt 16 — The Builder Looks at Its Work

```
Give the builder a tool: tools/look in its folder. It opens the page like a visitor
(Playwright, desktop 1440x900, a wide 1920 screen and phone 390x844), scrolls down step
by step and saves look/desktop-1.png, look/wide-1920-1.png, look/phone-1.png... The
brief
tells the builder to run it and check its own screenshots before it says it is done.
Copy gsap, ScrollTrigger, lenis and three.js into each folder's vendor/ so it can use
them without a network.
```

## Prompt 17

### Prompt 17 — Real Fonts

```
Give every build real fonts. The art director names a display and a body family in
DIRECTION.md; fetch them from the Fontsource catalogue (api.fontsource.org) as woff2
into
the folder's vendor/fonts/, write vendor/fonts/fonts.css with @font-face rules and the
variables --font-display and --font-body, and cache the files in data/fonts so a family
is fetched once. Tell the builder to use only installed families.
```

## Prompt 18

### Prompt 18 — Design Suggestions

```
Design checks suggest and never rebuild on their own: a rework costs a long, expensive
run. After a build, a design director compares the screenshots with the loved pictures
(ask_json): does it carry their style as its own website, not a copy of one picture?
Each
finding becomes a suggestion on the version: suggestions: [{id, from, text}], worded so
it can be sent as a change. POST /api/websites/review {build} runs the same check on a
finished version in the background (reviewing, reviewStage, reviewed in the answer).
Only
real breakage is fixed by itself: a broken page, untrue claims, the copy check.
```

## Prompt 19

### Prompt 19 — Rebuild an Uploaded Design

```
On the Build step a person can upload screenshots (/api/inspiration/upload, max 3). The
first one is the design to rebuild, not inspiration: save it as design.png in the
version folder and tell the builder to build THIS design as a real website: its layout,
colours, typography, photography and every section, on desktop and phone, with this
business's own words and facts, never its logo or text. Measure the design's colours
from its pixels (ffmpeg to raw RGB, count, keep the main neutrals and accents as hex)
and put the exact values in the prompt. The builder checks its screenshots against
design.png before it says it is done. Other screenshots and website links stay
inspiration.
```

## Prompt 20

### Prompt 20 — Copy That Sounds Human

```
After the build, read the text a visitor sees (from the page in the browser) and look
for AI-sounding copy: stock words (elevate, unlock, seamless, curated, journey...), em
dashes, "not just X but Y", invented numbers. If there are any, one more Hermes turn
rewrites ONLY those words, keeping the design exactly. Check again and keep the result.
```

## Prompt 21

### Prompt 21 — Photos

```
The Build step asks how the photos are made: none (the design carries the page: type,
layout, drawn shapes), the person's own photos (uploaded, saved in assets/own/, listed
in
OWN-PHOTOS.md; the builder uses only these), or AI photos through Higgsfield (the
builder
decides how many, 12 at most, and writes the prompts in the look of the picks).
Connect Higgsfield from its card in Connections, signed in with the person's own
account:
- GET /api/connections also has higgsfield: {signedIn, email, credits}.
- POST /api/higgsfield/login: the first time, download Higgsfield's hf tool from its
  official GitHub release (higgsfield-ai/cli, this system's archive, checked against
  checksums.txt), run `hf auth login` and answer {url}, the sign-in link it prepares.
  Run hf with a PATH where open, xdg-open and rundll32 do nothing: hf opens a browser
  itself, on a sign-in file we read and delete, and the person gets a dead tab.
- POST /api/higgsfield/finish {url}: when the browser lands on a localhost address this
  server cannot receive, the person pastes it and we pass it to the waiting hf.
- POST /api/higgsfield/logout signs out.
Generate AI photos before the build with `hf`, using nano_banana_pro, save them in
assets/, list them in the brief with what each shows, and record photosMade in job.json.
Without a sign-in, refuse: "AI photos need Higgsfield. Connect it in Connections, or
choose another option." Say what it costs before it runs. GET
/api/runs/<id>/photo-options answers {"library": 0}: there is no photo library.
```

## Prompt 22

### Prompt 22 — Languages

```
The Build step picks the website's language and up to three more. The builder writes
every visible word in the main language; with more languages it adds a small language
switcher that swaps every text (the translations kept in one file), remembers the
choice, and sets <html lang>. Legal pages too.
```

## Prompt 23

### Prompt 23 — Interactive Pieces

```
Optional 21st.dev components: when the person turns them on at Build, the builder may
search 21st.dev for components (hero, gallery, carousel, text effects...) with its
command line tool (npm @21st-dev/cli), install them into a small shared React kit, and
bundle them with
esbuild into vendor/islands.js that the page loads. After the build, check that at least
five are really on the page, and that they are pieces a visitor sees working (a
carousel, tilt cards, an animated headline), not plain buttons or inputs.
The Connections card: POST /api/components/connect {token} (the key from 21st.dev/mcp).
On the first connect, install the tool into data/21st-cli (npm install --prefix
data/21st-cli @21st-dev/cli, with the npm next to the Node.js you use), then run one real
search with the key and save it in data/21st-token (mode 600) only if that works.
/api/components/disconnect removes the key. GET /api/model answers components: true only
when the tool and the key are there; otherwise the Build step offers Connect 21st.dev,
and a build asking for it is refused.
```

## Prompt 24

### Prompt 24 — A Short Video

```
Optional at Build: one or two short looping videos (5 to 10 seconds) made through
Higgsfield from a still the builder chooses, saved in assets/ as mp4 (and a poster
frame). The page autoplays them muted, inline, looping. The build waits for them before
it is ready. Say what it costs before it starts.
```

## Prompt 25

### Prompt 25 — Every Version in One Place

```
GET /api/websites: {websites: [...]}, every version of every search, newest first, with
what the template reads (build like "1-v3", title, type, at, url, stage, done, ok,
error,
note, photos, language, builder, seconds, run, preview (the Netlify link), changes,
repurposedFrom, repurposedTitle, saved, usedFor, suggestions, suggestionsApplied as
{ids,
in}). Revisions are
grouped under the version they change. Keep the status fresh from each job.json while a
build runs.
- POST /api/designs/save {build, saved}: keep or remove a design in Saved designs
  (data/saved-designs.json). usedFor lists the clients a design was reused for.
- GET /api/websites/download?build=: every file of that version as a zip.
```

## Prompt 26

### Prompt 26 — Change a Version

```
POST /api/websites/rebuild {build, text, changes, motion, c21} is the Rebuild window:
one new revision (changesOf) that can do any mix of three things:
- changes: make the person's words (text) exactly, keep everything else as it is.
- motion {parts: scroll/hover/hero, strength: subtle/bold}: add scroll reveals, hover
  effects or a livelier first screen; no movement for prefers-reduced-motion.
- c21: rebuild the sections with real 21st.dev components (prompt 23), at least five a
  visitor sees working, styled to this design.
Without changes the words stay word for word and text is only a note for the builder.
Refuse with a plain sentence when nothing is picked, or changes has no text.
After a revision, fact-check only sentences the old version did not have.
POST /api/websites/change {build, text, suggestions} applies the review's suggestions
(by id; remember them in suggestionsApplied) the same way, as a revision.
POST /api/websites/add-images adds AI photos to a version that has none, in its own
look.
POST /api/websites/own-photos {build, photos} puts the person's uploaded photos into a
new version. Every one of these uses the model chosen now, and a builder that changes
nothing ends with a plain error, never ok.
```

## Prompt 27

### Prompt 27 — Watch It While It Builds

```
A version that is still building can be opened: serve whatever the builder has written
so far, and let the template's "Watch next to your picks" view poll it.
GET /api/websites/<build>/activity: {steps: [{at, kind, text}], count}, newest first and
at most 60, so the page never looks like a black box. Read the builder's session from
its
Hermes home (state.db, table messages, role assistant): what it said (kind "said") and
each tool call in plain words (kind "did"). Keep the last reading in activity.json,
because that home is deleted when the build ends.
POST /api/websites/stop stops a build (kill the builder's whole process group) and keeps
what it made, marked as stopped.
```

## Prompt 28

### Prompt 28 — Delete and Restore

```
POST /api/websites/delete {builds} moves versions to the trash (data/trash) with the
date. GET /api/trash: {runs: [{id, title, deletedAt, websites}], websites: [{build, run,
title, version, deletedAt, img}]}. POST /api/trash/restore {runs: [ids], websites:
[builds]} puts them back. Empty the trash of anything older than 30 days once a day.
```

## Prompt 29

### Prompt 29 — Publish a Preview Link

```
Netlify: connect with a personal access token in Connections (check it with
api.netlify.com/api/v1/user, keep it in keys.json). POST /api/websites/publish {build}
creates a site the first time and deploys the version folder as a zip; the link is saved
as preview on the version. /api/websites/unpublish deletes that Netlify site.
```

## Prompt 30

### Prompt 30 — The Email to the Client

```
POST /api/websites/email {build, sender, price: {amount, currency, unit}}: answer {to,
subject, body, link}. Write a short, friendly email to the
business the website was made for (ask): what you made for them, the preview link, the
price if one was given, one clear next step. Signed with the sender's name. Plain words,
no hype, no em dashes. Return it for the person to copy; never send anything.
```

## Prompt 31

### Prompt 31 — Reuse a Design for a Client

```
POST /api/websites/repurpose {build, client, photos}: copy the version for another
business and run the builder with: keep the whole design (layout, colours, motion) and
change everything about the business to the client's real details (name, category, town,
phone, opening hours), the only facts it may state. photos "keep" leaves the photos
(free). photos "new" replaces every photo that suggests the old business through
Higgsfield, 12 at most; without Higgsfield refuse: "New photos need Higgsfield. Connect
it in Connections, or keep the photos." It uses the model chosen now, and a builder that
changes nothing ends with a plain error. The new version belongs to the client's search,
which starts from the old search's picks and brief.
```

## Prompt 32

### Prompt 32 — The Story of a Website

```
GET /api/websites/<build>/story: everything that made this version, for the Story view:
the idea, kind, sources, the scouts and their queries, the loved picks, the questions
and answers, the creative brief, the build choices, the builder, how long it took, and
the checks (suggestions, copy check). build_choices always exists and has an inspiration
list. Read it from the search and the version's job.json.
```

## Prompt 33

### Prompt 33 — Countries and Towns

```
Download GeoNames once into data/geonames (cities1000.zip, countryInfo.txt,
admin1CodesASCII.txt, CC BY 4.0, credit "Places: GeoNames") and load it into a small
SQLite file. GET /api/places/countries: {countries: [{code, name, towns}]}. GET
/api/places/towns?country=<code>&q=&limit=: {towns: [{id, name, regionName,
population}]},
towns starting with the text first, biggest first.
```

## Prompt 34

### Prompt 34 — Find Clients

```
POST /api/clients/search {category, townId, location, pages} starts a background mission
and answers {id, done: false, started, steps: []}. GET /api/clients/search/<id>: {id,
done, steps: [{detail}], found, added, error}. Scout searches Google Maps through
SerpAPI (engine google_maps, the kind of business in that town). pages is 1 to 3,
default 1: each page is 20 businesses and one paid search. Keep local businesses, never
chains or other kinds of place. Merge duplicates by website, but never two clients that
have no website. Analyst opens each website (Playwright, first screen and the HTML) and
scores 0 to 100 how much it needs a new one, with the reasons (no online booking, not
mobile friendly, no reviews shown...) and finds an email on the site. Save clients in
data/clients. Show the mission's steps live; /api/clients/search/<id>/stop stops it.
```

## Prompt 35

### Prompt 35 — The Client List

```
GET /api/clients: {clients: [...], leftOut}, every client with name, website, category,
location, rating, reviews, email, phone, address, score, reason (a sentence), problems
(a
list), and run (its search). A client opens a detail view with all of it.
```

## Prompt 36

### Prompt 36 — Design a Website for a Client

```
POST /api/clients/<id>/design {fresh}: if the client has a search, answer that search.
If
not, create nothing and answer {draft: true, idea, client, name}, with the idea written
from their category and town. Pinterest, Mobbin and Research run only when the person
ticks them and starts: the page then calls POST /api/runs {client: id}, which puts their
name and real facts (phone, address, opening hours, rating) on the search and on every
build. fresh=true detaches the old search; it stays in the list under its own title.
Their website versions show in Websites under their name.
```

## Prompt 37

### Prompt 37 — Activity

```
Make Activity complete: every search with its state (working, waiting for you, ready,
stopped), what it needs now, how far it got, and when. The template filters and counts
them. A working search shows a moving step, never a still screen.
```

## Prompt 38

### Prompt 38 — Find More With Other Sources

```
POST /api/runs/<id>/again {sources, mode, picker} accepts new sources for the next round
and whether the judge picks or the person sees every find (picker "judge" or "me"). mode
"repick" runs no new search: the judge picks again from earlier finds. Refuse while a
search is running. A source that needs a connection
(Mobbin) is refused with the sentence the page shows.
```

## Prompt 39

### Prompt 39 — The Venari Agent

```
The round Venari button opens a chat. Give it its own Hermes profile (venari) whose SOUL
says it looks after this studio: it can read data/, the logs and API.md, explain what
happened to a search or a build, and restart the server. POST /api/venari/send {text,
page, context} saves the message, starts the reply in the background and answers at once
with {messages: [{role, text}], pending: true}. GET /api/venari answers the same and the
page polls it; no streaming. /api/venari/new starts a fresh one. Ignore any mention of
match-tool in context. Keep keys out of its replies.
```

## Prompt 40

### Prompt 40 — Keep It Running

```
Run Venari as a systemd user service (venari.service, restart on failure, started with
the machine; `loginctl enable-linger` so it keeps running after I log out). On restart,
mark any search or build that was working as stopped with a plain note, so nothing spins
forever.
```

## Prompt 41

### Prompt 41 — On All Your Devices

```
If Tailscale is installed and up, publish Venari on my tailnet only: `tailscale serve
--bg --https=8476 http://127.0.0.1:8886`, never on a port something else already uses.
Print the https link. On a phone: open it, Share, Add to Home Screen.
```

## Prompt 42

### Prompt 42 — The Final Check

```
Go through API.md and check every endpoint answers the way the template expects. Then do
one full run in the browser: an idea with "Use my own pictures", one picture, the
questions, the brief, a build without photos, its live activity, a change to that
version, Save design, and Recently deleted. Fix what fails and report each line as pass
or fail.
```
