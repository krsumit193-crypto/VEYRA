# VEYRA 💗

[![CI](https://github.com/krsumit193-crypto/VEYRA/actions/workflows/ci.yml/badge.svg)](https://github.com/krsumit193-crypto/VEYRA/actions/workflows/ci.yml)
![Java](https://img.shields.io/badge/Java-21-orange?logo=openjdk)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1-green?logo=springboot)
![License: MIT](https://img.shields.io/badge/License-MIT-blue)

> Meet someone who remembers.

VEYRA is an AI story-chat app. Pick a world, step into the scene, and talk to a
character who remembers what you said.

It is a single Spring Boot app: the Java backend serves the frontend, exposes the
story catalog, and talks to OpenRouter for character replies. There is no account,
no database server and no build step for the frontend — just open the page.

### What makes it feel different

- **She remembers.** Pin any line to story memory and it is injected into later
  prompts. Pins are saved in the browser *and* in `data/chats.json`, so clearing
  site data no longer wipes them.
- **Scene-first replies.** Every answer is a short italic narration, then dialogue,
  then an emotion — not a plain chatbot paragraph.
- **It keeps living.** A new persona, with its own portrait, is generated every
  night at 11 PM IST and joins the catalog automatically.
- **Your chat survives.** Conversations are stored locally and on the server; the
  newer copy wins on open, and the two are merged by message id.

---

## ✨ Features

### 💬 Chat & persona

- AI roleplay chat with a separate persona, setting and scenario per story
- 18 bundled story worlds, plus one new persona generated every day
- English, Hindi and Hinglish replies (language selector in the chat header)
- Reply length selector (Short / Normal / Long) with matching server prompts
- Tone picker (Flirty / Playful / Soft / Bold / Moody) that shapes the next reply
- Emoji picker, message timestamps and ✓✓ read indicators
- Typing indicator with retry on failure
- Quote any message by double-clicking it
- Tap the chat header for a character profile: persona, personality, genres,
  setting and the current scene
- Follow-up suggestion chips after every reply
- Per-message emoji reactions, saved with the conversation
- Voice input via the Web Speech API (mic button, live transcript, graceful fallback)
- Read-aloud for any reply with `SpeechSynthesis` (Indian English voice for
  Hinglish, Hindi voice for Devanagari), tap again to stop
- Typewriter reveal for new replies (skipped when reduced motion is on)

### 🧠 Memory & continuity

- **Story memory pins** — pin a message, and she keeps that detail in later replies
  (up to 8 pins are used in the prompt, 20 are stored)
- Pins are persisted server-side and restored after a browser reset
- One-tap **story recap**: message counts, top moods, last lines and pinned memory
- Recent **mood trail** (last six emotions) beside the chat header
- Conversations saved per story in `localStorage` and synced to `data/chats.json`
- `Clear chat` removes the local copy, the server copy and its pins
- Full transcript copy, or download the chat as `.txt`

### 🏠 Home & catalog

- Cinematic home page with a rotating story spotlight, "Tonight's picks" and a
  "Pick up where you left off" rail
- The continue rail sorts by real recency and falls back to the server copy, so it
  still fills after a browser reset
- Sections: **Top 5**, **Romance**, **Mystery**, **Drama**, **Thriller**, **Late Night**
- Hash-routed pages — Home / Stories / Create / About — instead of one long scroll
- Genre tabs inside Stories, plus search by title, hook or genre
- Save stories as bookmarks and filter them from the **Saved** tab
- Bookmarks are synced to `data/bookmarks.json`, so saved stories survive a reset
- "Last activity" meta on every card (message count + relative time)
- Auto-growing multiline composer (Enter sends, Shift+Enter adds a line)
- In-chat search with `Ctrl+F`, match counter and previous/next jumping
- Responsive dark UI that respects `prefers-reduced-motion`

---

## 🧱 Tech stack

- **Java 21** + **Spring Boot 4**
- `RestClient` → OpenRouter chat completions and image generation
- Plain HTML / CSS / JavaScript served from `src/main/resources/static`
- Maven wrapper included
- File-backed storage (`data/*.json`) — no database to install

---

## 📁 Project structure

```
pom.xml
src/main/java/com/veyra/veyrabackend/
  ChatController.java     POST /chat, GET/POST/DELETE /chats/{storyId}
  ChatService.java        prompt building + OpenRouter call + response parsing
  ChatStore.java          data/chats.json: messages + pinned memories
  ChatMemory.java         pinned-memory model
  BookmarkStore.java      data/bookmarks.json: saved story ids
  BookmarkController.java GET/PUT /bookmarks
  StoryController.java    GET /stories, POST /stories/daily
  StoryCatalog.java       bundled catalog + generated stories from data/
  Story.java              story + persona model
  StorySummary.java       public shape returned by GET /stories
  StoryProfile.java       public character profile for the chat header
  Persona.java
  DailyStoryJob.java      scheduler: one new persona every day at 11 PM
  DailyStoryService.java  writes the new persona with the LLM
  AvatarService.java      generates the portrait (SVG fallback)
  WebConfig.java          CORS + serves generated images
src/main/resources/
  application.properties  config
  stories.json            bundled story catalog (source of truth)
  static/                 index.html, script.js, style.css, images/
src/test/java/com/veyra/veyrabackend/
  ChatStoreTest.java      persistence, caps, id validation, deletes
  ChatServiceTest.java    prompt blocks, parsing, tone and memory handling
  BookmarkStoreTest.java  saved-story persistence and sanitization
  DailyStoryTest.java
  DailyStoryJobTest.java
  VeyraBackendApplicationTests.java
data/                     created at runtime (gitignored)
  stories.json            daily generated stories
  images/                 daily generated portraits
  chats.json              saved conversations + pins
  bookmarks.json          saved story ids
```

---

## 🚀 Getting started

### Prerequisites

- JDK 21+
- An [OpenRouter](https://openrouter.ai/) API key (needed for replies and daily generation)

### Run

```powershell
# Windows PowerShell
$env:OPENROUTER_API_KEY="your_key_here"
.\mvnw.cmd spring-boot:run
```

```bash
# macOS / Linux
export OPENROUTER_API_KEY=your_key_here
./mvnw spring-boot:run
```

Open <http://localhost:8080>. The frontend is served by Spring Boot, so there is
nothing else to start. The catalog and UI load without a key; only replies and
generated personas need one.

### Tests

```bash
./mvnw test
```

The suite has 67 tests. Every push and pull request runs it in CI
(`.github/workflows/ci.yml`).

### Troubleshooting

| Symptom | What to do |
|---|---|
| `403 Key limit exceeded` | Raise the key's usage limit in OpenRouter, or use a key without a hard limit |
| `429 free-models-per-day` | Free models are exhausted for today; wait or set a paid `OPENROUTER_MODEL` |
| Replies come back empty | The free router picked a reasoning-only model; set `OPENROUTER_MODEL` to a concrete model |
| Portrait is an SVG placeholder | Image generation failed (key limit/model); fix the key, then `POST /stories/avatars` |
| A chat restarts from the opening line | Make sure the app can write to `VEYRA_DATA_DIR`, and that you open the same server URL |

---

## ⚙️ Configuration

| Property | Env var | Default |
|---|---|---|
| `openrouter.api.key` | `OPENROUTER_API_KEY` | empty |
| `openrouter.model` | `OPENROUTER_MODEL` | `openrouter/free` |
| `openrouter.image.model` | `OPENROUTER_IMAGE_MODEL` | `google/gemini-2.5-flash-image` |
| `veyra.daily.cron` | `VEYRA_DAILY_CRON` | `0 0 23 * * *` (11 PM) |
| `veyra.daily.zone` | `VEYRA_DAILY_ZONE` | `Asia/Kolkata` |
| `veyra.data.dir` | `VEYRA_DATA_DIR` | `data` |
| `veyra.admin.token` | `VEYRA_ADMIN_TOKEN` | empty (manual trigger disabled) |

The data directory holds `stories.json` (daily-generated personas), `images/`
(generated portraits), `chats.json` (saved conversations and pins) and
`bookmarks.json` (saved story ids). It is git-ignored; back it up if you want to
keep the chats. Clearing browser site data no longer resets a conversation or the
Saved tab, because VEYRA reloads both from the server on the next open.

`openrouter/free` is rate-limited. It also sometimes picks a reasoning-only model
that spends the whole token budget thinking and returns an empty `content` field.
VEYRA sends `reasoning: {"effort":"none"}` with every chat and story-generation
request to avoid that; if replies still fail often, set `OPENROUTER_MODEL` to a
paid/less busy model.

Image generation needs a model that returns images (the default does). If it fails,
VEYRA writes a local SVG portrait instead, so a story is never left without a
picture.

---

## 🔌 API

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | Liveness check |
| `GET` | `/stories` | Public story catalog |
| `GET` | `/stories/{storyId}/profile` | Character profile for the chat header |
| `POST` | `/stories/daily` | Generate today's persona (admin token) |
| `POST` | `/stories/avatars` | Generate missing portraits (admin token) |
| `POST` | `/chat` | Generate a persona reply |
| `GET` | `/chats` | Chat summaries for the home rails |
| `GET` | `/chats/{storyId}` | Saved conversation + pins |
| `POST` | `/chats/{storyId}` | Save the conversation |
| `POST` | `/chats/{storyId}/memories` | Save pinned memories |
| `DELETE` | `/chats/{storyId}` | Remove the conversation and pins |
| `GET` | `/bookmarks` | Saved story ids |
| `PUT` | `/bookmarks` | Replace saved story ids |

### `GET /stories`

Returns the public story catalog used by the frontend. The list stays
lightweight; persona and scene details load separately for the profile sheet.

```json
[
  {
    "id": "story1",
    "title": "The Girl in Seat 27",
    "section": "Top 5",
    "genres": ["Mystery", "Romance", "Drama"],
    "featuredRank": 1,
    "avatar": "images/seat27.png",
    "hook": "She sits beside you every day, but you've never seen her face.",
    "openingMessage": "finally tumne mujhe notice kia.",
    "status": "Online",
    "backgroundClass": "bg-seat27",
    "createdOn": "2026-11-25",
    "newToday": false
  }
]
```

`createdOn` is the date the persona was generated. `newToday` is true only for the
persona generated today in the configured daily zone; the frontend marks that card
with a **NEW TODAY** badge and shows it first in its section.

### `GET /stories/{storyId}/profile`

Opens when the reader taps the chat header. Returns the character name, age,
personality, setting and current scenario, while prompt-only fields (speech style,
boundaries) stay server-side. Unknown ids return `404`.

```json
{
  "id": "story1",
  "title": "The Girl in Seat 27",
  "avatar": "images/seat27.png",
  "status": "Online",
  "section": "Top 5",
  "genres": ["Mystery", "Romance", "Drama"],
  "hook": "She sits beside you every day, but you've never seen her face.",
  "openingMessage": "finally tumne mujhe notice kia.",
  "characterName": "Meera",
  "characterAge": 21,
  "personality": "Observant, quietly teasing, guarded at first but warm once she trusts you.",
  "setting": "A quiet college classroom after the last lecture.",
  "scenario": "You finally sit beside her and try to find out who she really is."
}
```

### `POST /stories/daily`

Manual trigger for the daily generator. Requires `X-Veyra-Admin: <token>` matching
`veyra.admin.token`; returns `403` when no token is configured.

### `POST /stories/avatars`

Regenerates portraits for every story that still uses a bundled placeholder. Same
admin token. Use it once after adding an image key to fill the whole catalog with
generated portraits.

### `POST /chat`

```json
{
  "message": "kya kar rahi ho?",
  "storyId": "story1",
  "language": "hin",
  "length": "normal",
  "tone": "flirty",
  "memories": [
    "Uska favourite song 'Tum Hi Ho' hai."
  ],
  "history": [
    { "type": "ai", "text": "finally tumne mujhe notice kia.", "action": "" }
  ]
}
```

`tone` accepts `auto` (default), `flirty`, `playful`, `soft`, `bold` or `moody`.
`memories` is an optional list of pinned message snippets (max 8 are used), which
are added to the system prompt as canon.

Response:

```json
{
  "action": "She looks up, a small smile forming.",
  "reply": "Kuch nahi... tumhara wait kar rahi thi.",
  "emotion": "soft"
}
```

`storyId` is preferred. `story` (title) is still accepted as a fallback for older
clients.

### `GET /chats`

Returns one summary per saved conversation, newest first. The home rail and the
per-card last-activity label use this when the browser has no local chat copy.

```json
[
  {
    "storyId": "story1",
    "updatedAt": "2026-12-09T14:53:01.580Z",
    "messageCount": 12,
    "lastText": "finally tumne mujhe notice kia.",
    "lastType": "ai",
    "lastTime": "10:51 PM"
  }
]
```

### `GET /chats/{storyId}`

Returns the saved conversation for a story. The frontend calls this on open and
merges it with the local copy, so a chat continues after the browser is closed or
site data is cleared.

```json
{
  "storyId": "story1",
  "updatedAt": "2026-12-09T14:53:01.580Z",
  "messages": [
    {
      "id": "m123",
      "type": "ai",
      "text": "finally tumne mujhe notice kia.",
      "action": "",
      "emotion": "warm",
      "reaction": "",
      "time": "10:51 PM"
    }
  ],
  "memories": [
    {
      "id": "m123",
      "type": "ai",
      "text": "finally tumne mujhe notice kia.",
      "action": ""
    }
  ],
  "memoriesUpdatedAt": "2026-12-09T14:53:02.100Z"
}
```

`memories` holds the pinned snippets (max 20). If the browser has no local pins, the
server copy is restored, so clearing site data keeps them.

### `POST /chats/{storyId}`

Saves the full conversation (last 300 messages, each text capped at 4000 chars).
Body: `{ "messages": [ ... ] }`. Pinned memories are kept as they are.

### `POST /chats/{storyId}/memories`

Replaces the pinned memories for a story. Body: `{ "memories": [ ... ] }`. Called
when a message is pinned or unpinned, so a later chat sync never wipes them.

### `DELETE /chats/{storyId}`

Removes the saved conversation and its pinned memories. Used by **Clear chat**,
which then stores only the opening line.

### `GET /bookmarks`

Returns the saved story ids and the time they last changed.

```json
{
  "storyIds": ["story1", "story4"],
  "updatedAt": "2026-12-09T14:53:02.100Z"
}
```

### `PUT /bookmarks`

Replaces the saved story ids. Body: `{ "storyIds": [ ... ] }`. Ids are deduped,
validated and capped at 100.

---

## 🌙 Daily personas (automatic)

Every day at **11:00 PM IST** `DailyStoryJob` runs:

1. `DailyStoryService` asks the LLM for one new original story world (title, hook,
   opening line, persona, setting, scenario, and a one-line look description).
2. It puts the story in the section with the fewest stories (**Romance**,
   **Mystery**, **Drama**, **Thriller** or **Late Night**).
3. `AvatarService` generates a portrait and stores it in `data/images/`. If image
   generation fails, it writes an SVG portrait instead.
4. The story is saved to `data/stories.json` and appears on the site immediately.

If the app was closed at 11 PM, the next start catches up on the **missed days**, not
just the latest one — up to three personas are backfilled, each stamped with its own
date. A fresh install does not backfill history: it only adds today when 11 PM has
already passed. If a generation fails (bad key or rate limit), catch-up stops instead
of retrying every remaining day. Change the schedule with `VEYRA_DAILY_CRON` and
`VEYRA_DAILY_ZONE`.

---

## ➕ Adding a persona by hand

Bundled stories live in **`src/main/resources/stories.json`**. Generated ones go to
`data/stories.json` and are merged on top.

1. Add a new entry under `"stories"` (for example `"story19"`).
2. Fill in:
   - `id`, `title`
   - `section` — one of `Top 5`, `Romance`, `Mystery`, `Drama`, `Thriller`, `Late Night`
   - `genres` — free-form tags shown on the card
   - `featuredRank` — `1`–`5` for **Top 5**, otherwise `null`
   - `avatar` — path under `static/images/`
   - `hook` — one line for the card
   - `openingMessage` — first chat bubble
   - `status` — usually `"Online"`
   - `backgroundClass` — one of `bg-seat27`, `bg-317`, `bg-fake`, `bg-rival`, `bg-remembers`, `bg-summer`
   - `character` — `name`, `age`, `gender`, `personality`, `backstory`, `speechStyle`, `boundaries`
   - `setting`, `scenario`, `openingBeat`
3. Drop the avatar image into `src/main/resources/static/images/`.
4. Restart the app.

That is it:

- The frontend loads `GET /stories` and renders the card automatically.
- A story appears only in the section named by its `section` field, so no story is repeated across sections.
- The chat prompt automatically receives the new persona, setting and scenario.

No frontend or Java changes are needed for a new persona.

---

## 🔐 Privacy & data

- No accounts, analytics or tracking. Everything runs on your machine.
- Chat prompts (persona, recent history and pinned memories) are sent to OpenRouter
  to generate the reply; nothing else leaves the app.
- Browser state lives under `localStorage` keys `veyra_chat_*`, `veyra_chat_ts_*`,
  `veyra_memory_*`, `veyra_memory_ts_*`, `veyra_saved_stories`, `veyra_saved_ts`,
  `veyra_language`, `veyra_reply_length` and `veyra_tone`.
- Server state lives in `data/` and is git-ignored. Delete `data/chats.json` to
  forget every saved conversation, and `data/bookmarks.json` to clear saved stories.
- API keys come from environment variables and are never committed.

---

## 📝 Notes

- Chat history is file-backed, not in a SQL database: `localStorage` is the fast
  local copy and `data/chats.json` is the durable one.
- The **More** (⋮) button's clear action removes the current conversation and its pins.
- `data/` is git-ignored: generated stories and portraits are runtime content, not source.
- The Python/FastAPI prototype is no longer part of this repository. The Java backend
  is the only backend.

---

## 📄 License

MIT — see [LICENSE](LICENSE).
