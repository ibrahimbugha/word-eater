# Word Eater server (accounts, paid access, online play)

Run on Render as a Node web service:

- Build command: `cd server && npm install`
- Start command: `cd server && node server.js`
- Health check path: `/health`

Environment variables (set them in the Render dashboard, never in the code):

- `DATABASE_URL`: PostgreSQL connection string. For a database outside Render, add `?sslmode=require`.
- `ADMIN_PASSWORD`: your admin password, 12 characters or more.
- `NODE_ENV`: `production`

The admin screen is at `/admin`.
