# SplitEasy

SplitEasy is a full-stack shared-expense app. Create private groups, record shared expenses, and get a short list of who should pay whom to settle the group.

## Features

- Register and sign in with bcrypt-hashed passwords and seven-day JWT sessions.
- Create private groups with 2–6 members; a user can access only their own groups.
- Add, edit, list, and delete group expenses. Payers must belong to the group.
- See group totals, each member's share and balance, and suggested settlement payments.
- Mobile-friendly React interface; the API clears expired sessions with a 401 response.

## Run locally

1. Use Node.js 20.19 or newer.
2. Copy `server/.env.example` to `server/.env`. Set `MONGODB_URI` to your Atlas connection string and replace `JWT_SECRET` with a random secret of at least 32 characters. Keep `.env` private; it is ignored by Git.
3. Install dependencies from the repository root and start both apps:

   ```sh
   npm install
   npm run dev
   ```

   The API runs at `http://localhost:5000`; the React client runs at `http://localhost:5173`. Vite proxies `/api` to the API.

4. Run the automated settlement tests and build the client:

   ```sh
   npm test
   npm run build
   ```

## Deployment

The backend is configured for Render with [`render.yaml`](render.yaml). Connect the GitHub repository as a Blueprint, set `MONGODB_URI` and `CLIENT_URL`, and let Render generate `JWT_SECRET`. Set the Atlas Network Access rule to allow the Render service to connect; use a strong database user password.

For Vercel, import the same repository and set the project root to `client`. Use the Vite preset and `dist` output directory. Set `VITE_API_URL` to the Render service base URL (for example, `https://spliteasy-api.onrender.com`, without a trailing slash), deploy, then set `CLIENT_URL` on Render to the exact Vercel site URL and redeploy the backend. The API health endpoint is `/api/health`.

Render's free service can sleep when idle, so the first API request after a pause may take about a minute.

**Deployment status:** The Render Blueprint is ready, but the live frontend and backend links still need to be added after connecting the Atlas, Render, and Vercel accounts. Capture the deployed app's group and Settle Up screens and add them here after deployment.

## API

All routes except health, register, and login require `Authorization: Bearer <token>`. Password hashes are never returned.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Register (`name`, `email`, `password`) |
| POST | `/api/auth/login` | Sign in (`email`, `password`) |
| GET | `/api/auth/me` | Current account |
| GET | `/api/groups` | List your groups |
| POST | `/api/groups` | Create (`name`, `members`) |
| DELETE | `/api/groups/:id` | Delete a group and its expenses |
| GET | `/api/groups/:id/expenses` | List group expenses |
| POST | `/api/groups/:id/expenses` | Add an expense |
| PUT | `/api/groups/:id/expenses/:expenseId` | Edit an expense |
| DELETE | `/api/groups/:id/expenses/:expenseId` | Delete an expense |
| GET | `/api/groups/:id/settlements` | Return group total, shares, balances, and suggested payments |

Invalid/missing tokens return 401, invalid input returns 400, and groups not found or owned by another user return 404. Member names are strings stored on the group; no separate Person model is used.

## Settlement logic

The pure `calculateSettlements(members, expenses)` function converts amounts to cents, computes each member's share and balance, then repeatedly matches the largest debtor with the largest creditor. It returns no payments below one cent and clears all balances. Tests cover the three-person and four-person examples, already-even members, empty expenses, and cent rounding.

Run `npm test` from the repository root. Import [`postman/SplitEasy Week 3.postman_collection.json`](postman/SplitEasy%20Week%203.postman_collection.json) into Postman to exercise authentication, ownership, and expenses.

## Project layout

- `client/` - React and Vite frontend
- `server/` - Express API, MongoDB models, and settlement tests
- `app.js`, `index.html`, `styles.css` - Week 1 static prototype
