# Word Eater server (accounts, paid access, online play)

Run on Render as a Node web service:

- Build command: `cd server && npm install`
- Start command: `cd server && node server.js`
- Health check path: `/health`

Environment variables (set them in the Render dashboard, never in the code):

- `DATABASE_URL`: PostgreSQL connection string. For a database outside Render, add `?sslmode=require`.
- `ADMIN_PASSWORD`: your admin password, 12 characters or more.
- `NODE_ENV`: `production`
- `DEMO_ONLY`: set to `1` to run only the free demo before there is a database. It is ignored once `DATABASE_URL` is set.

The admin screen is at `/admin`.

- **Lock account:** the player is removed from online play at once, can't log in, and an open game page drops to the demo within about a minute. **Unlock account** brings it back (they log in again).
- **Reset device:** lets the player log in on a new phone or browser.
- **Grade 7 / 8 / 9 buttons:** give or take away a grade bundle. Players only get the words of grades they own. Removing the last grade also removes Online. Old accounts that had the full game count as Grade 9.
- **New owner panel (2026-12-02):** /admin now looks like the Mafia game's panel (dark, gold, Arabic RTL). Tap an account to give or take grades, switch Online, lock, reset the device or set a new password. A new account or new password opens a "copy login message" box, because the password is only known at that moment. There is a password generator and an account search.
