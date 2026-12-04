# Word Eater handoff (2026-12-01)

Read this first in a new chat. No passwords or connection strings belong in this file.

## Goal
Vocabulary game (28 words, Units 4-6) for school friends only.
Arabic is the default (right to left) with an English switch on the home screen: every player text uses T(arabic, english); server messages are translated in server/shop.js (SERVER_AR), so add the Arabic there when you add a server message.
The free demo is the first 5 words (DEMO_WORDS in server/game.js). Demo players see a Pro bar on game screens and a closable popup after games. The paid version is called Pro. The admin screen stays in English. Target launch: 2026-12-02, with only what is already built.
Payment happens in person at school (no online payment). The owner says parent and school approved selling.

## Prices
(Decided 2026-12-02: every grade bundle below is sold separately, 100 ليرة / 1 bronze each. The Online add-on is bought once and covers every grade the player owns.)
- Full game: 100 ليرة or 1 bronze
- Online add-on: 75 ليرة or 1 bronze (needs the full game)
- Bundle: 150 ليرة, or 1 bronze + 50 ليرة
- Team plan (4 to 6 Pro accounts): 300 ليرة or 3 bronze
- Team online (whole team, needs the team plan): 100 ليرة. No bronze price given. Owner is considering merging it with the team plan.
- Teams need no special code: in admin, create each member's own account and tick Full game (+ Online if paid).

## Where it runs
- Paid server: https://word-eater.onrender.com (admin at /admin)
- Render: workspace tea-db1qpitg1s2s73bdpq00, service srv-dc7d48u8bjmc73fqnlgg (free, auto-deploys on push; sleeps when idle)
- Database: Neon free Postgres, project green-sky-95207293. The connection string lives only in Render's DATABASE_URL.
- Do not touch the Don't Eat Me database or services.
- Old free offline version: https://ibrahimbugha.github.io/word-eater/ (GitHub Pages)

## Code
- index.html: the whole game. server/game.js depends on exact text markers in it.
- server/: accounts, one-device lock, paid-word filtering, online rooms, admin. See server/README.md.
- Change the CACHE name in sw.js whenever static files change.
- The earlier server tests lived outside this repo, so a new chat may not have them.

## Added on 2026-12-01
- Hard Words (Pro): the 5 most-missed words. Competition (Pro): solo timed run of every round type, best score saved in the browser. Daily streak (free), saved in the browser. Photo hunt is now one CSS-drawn scene (also used in Match picture rounds).
- Online rooms take 2 to 6 players; the room owner starts. Included in the existing online add-on (the owner has not set a different price).
- Rooms have two modes, chosen by the room owner: everyone alone, or two teams (blue and red). Teams must be equal to start (1v1, 2v2, 3v3). Team points are stored on the room.
- The word list is complete at 28; the earlier "40 words" was a mistake.

## Later ideas (owner, 2026-12-02)
Build lists from the real English school book, because many students struggle with it. Needs the book pages or word lists from the owner.

## Odd One (added 2026-12-02)
"Find the odd one out" (اعثر على الدخيل), a school face-off round the owner remembered: tap-only, 10 rounds, Pro. Three words share a topic (4 topic lists for Grade 7 live in the game code), a word type, or a letter rule; one does not. Grade 9 has no topic lists yet, so it only gets type and letter rounds.

## Grades (added 2026-12-02)
The current 28 words are Grade 9. Word lines now end with `|pos|grade` (index.html WORDS). Grade 7 is in (45 words from the owner's printed sheet, 15 per unit 4/5/6; I picked the emoji clues, word types and example sentences, so the owner should check them). Grade 8 is still to come: paste it into WORDS with grade 8 and add a SENTENCE entry (with ___) for every new word, or Learn breaks. Accounts have a `grades` column (e.g. "8,9"); old paid accounts were migrated to "9" on start-up. The server only sends the grades an account owns (server/game.js pageFor); the demo is the first 5 Grade 9 words. Admin has one button per grade. The home screen shows a grade picker only when an account owns more than one grade. Online rooms play one grade: the one the room owner has selected, and joiners must own it. shop.js texts say "all N words" using the owned total, and the price screen still says "full game" (wording not decided).

## Grammar: Determiners (added 2026-12-04)
Grade 9 Unit 4, Pro. GAMES.Grammar in index.html: 18 original sentences, 10 per round, rule shown after each answer. The owner scanned a teacher's worksheet (T. Mautaz Rajab, Unit 4, pages 28-30); its sentences are NOT copied into this public repo and should not be without the teacher's permission. The 11 vocabulary words on it were already in WORDS. Still wanted: the Unit 4 reading text (Student Book p. 26-32) for a read-and-understand lesson.

## Learn and rule examples
Learn has 4 steps per word: three multiple-choice (English to Arabic, Arabic to English, pick the right spelling), then typing the word. Owner's latest rule: focus on knowing the word, not on typing. A close spelling (the same typo tolerance as the games, match()) counts as correct and the real spelling is shown. No forced retyping. The teacher follows the same rule. The owner does not want fill-in-the-blank. "Examples" (Pro) lists the words for each starts-with / ends-with / contains rule and can start a Word Hunt on that rule.

## Teacher (beta)
A built-in rule-based teacher (GAMES.Teacher in index.html), open to demo and Pro. It is not an AI model. The owner asked for Gemini; it was not added because the Gemini API terms (effective 2026-03-23) forbid apps likely to be used by under-18s, and Syria is not on Google's available-regions list.

## Tested locally on 2026-12-01 (real server, Postgres, Chromium at phone size)
Accounts, 11/28 words, second device refused, full online match, leaving, dead connection, account lock/unlock, device reset, restart, admin re-login, every offline game.
Not tested: the live Neon accounts, real phones, Safari, voice, sound.

Also tested after the Arabic update: Arabic default, English switch, 5-word demo, Pro reminders.

Tested after the 5 new features and team mode (local copy, all suites passed): streak across days, Hard Words, Practice competition, photo layout at 320 to 900 px, rooms of up to 6 browser windows including 3 vs 3. Also added after that: word-type rules (noun/verb/adjective/adverb) and the Listen and pick game (Pro, untested on real phones). Still untested: real phones, Safari, voice, sound.

## Still to do
1. Owner: reset the Neon database password and put the new DATABASE_URL into Render himself (not confirmed yet).
2. Owner: change ADMIN_PASSWORD in Render to one never sent in chat.
3. On the live site: create test1 and test2 (Full game + Online), play online on two real phones, try voice and sound, lock and unlock one.
4. After that: make the repo private, confirm Render still deploys, unpublish GitHub Pages. Then take payments.

## How to work with the owner
A message that starts with 1, 2, 3 or 4 means code only (unless it is answering a numbered list).
Short, casual, mostly English. After each feature: a 3-5 line why and one quiz question. Commit and push after every change.
