# Word Eater handoff (2026-12-01)

Read this first in a new chat. No passwords or connection strings belong in this file.

## Goal
Vocabulary game (28 words, Units 4-6) for school friends only. Target launch: 2026-12-02, with only what is already built.
Payment happens in person at school (no online payment). The owner says parent and school approved selling.

## Prices
- Full game: 100 ليرة or 1 bronze
- Online add-on: 75 ليرة or 1 bronze (needs the full game)
- Bundle: 150 ليرة, or 1 bronze + 50 ليرة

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

## Still to do
1. Owner: reset the Neon database password and put the new DATABASE_URL into Render himself, without sending it in chat (not confirmed yet).
2. Owner: later change ADMIN_PASSWORD in Render himself, to a random one that was never sent in chat.
3. Test account creation and login on the live server (not tested yet): create test1 with Full game + Online.
4. Before selling: demo shows 11 words; paid shows 28; a second device is refused; online works between two devices; phone and voice work (typing as backup); accounts stay after a restart; admin unlock/reset/turn off work.
5. After tests pass: make the repo private, confirm Render still deploys, unpublish GitHub Pages (saved copies can remain). Then take payments.

## How to work with the owner
Short, casual, mostly English. After each feature: a 3-5 line why and one quiz question. Commit and push after every change.
