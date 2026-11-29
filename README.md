# SplitEasy

SplitEasy is a shared-expense tracker. The repository root contains the Week 1 standalone browser version. The Week 3 app is a React client in `client/` and an Express/MongoDB API in `server/`, with account authentication and private groups.

## Run Week 3 locally

1. Install Node.js 20.19 or newer.
2. Copy `server/.env.example` to `server/.env`. Set `MONGODB_URI` to your MongoDB Atlas connection string and replace `JWT_SECRET` with a random secret of at least 32 characters. Keep this file private; it is ignored by Git.
3. From the repository root, install dependencies:

   ```powershell
   npm install
   ```

4. Start the API and React development server together:

   ```powershell
   npm run dev
   ```

   The API is at `http://localhost:5000`; the React client is at `http://localhost:5173`. Vite forwards `/api` requests to the API.

## API

All routes except health, register, and login require `Authorization: Bearer <token>`. Passwords are hashed with bcrypt and never included in API responses. JWTs expire after seven days. Every group and its expenses are scoped to the authenticated owner.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check that the API is running |
| POST | `/api/auth/register` | Create account (`name`, `email`, `password`) and receive a token |
| POST | `/api/auth/login` | Sign in (`email`, `password`) and receive a token |
| GET | `/api/auth/me` | Get the authenticated user |
| GET | `/api/groups` | List your groups |
| POST | `/api/groups` | Create a group (`name`, 2–6 `members`) |
| DELETE | `/api/groups/:id` | Delete your group and its expenses |
| GET | `/api/groups/:id/expenses` | List group expenses |
| POST | `/api/groups/:id/expenses` | Add (`description`, `amount`, `paidBy`) |
| PUT | `/api/groups/:id/expenses/:expenseId` | Update a group expense |
| DELETE | `/api/groups/:id/expenses/:expenseId` | Delete a group expense |

Group member names are unique within each group (case-insensitive). An expense payer must be a member of that group. Group membership is stored directly on the group; there is no Person model. Missing/invalid tokens return 401, invalid input returns 400, and missing or another user's groups return 404.

Import `postman/SplitEasy Week 3.postman_collection.json` into Postman. Register or log in first; the collection saves the token and group/expense IDs from responses. To verify privacy, register a second account and confirm it cannot see or access the first account's group. Also try a request without a token and a login with the wrong password; expected statuses are 401.

## Data and deployment

MongoDB stores users, groups, and expenses. The React app saves only the JWT in browser local storage and clears it on logout or an expired/invalid session. Do not commit a real connection string or secret. For deployment, set `VITE_API_URL` to the deployed API URL and configure `CLIENT_ORIGIN` on the server. No payment processing is included.

The existing GitHub Pages URL still serves the Week 1 static page from the repository root. The Week 3 React app needs a deployed API and MongoDB connection before it can be used as a public full-stack app.
