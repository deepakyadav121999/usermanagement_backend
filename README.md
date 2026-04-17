# User Management Portal (Backend)

Node.js + Express + MongoDB backend for a **User Management System** with:

- JWT Authentication
- Role-based access control (RBAC): `admin`, `manager`, `user`
- User lifecycle: create, update, deactivate (soft delete), view
- Audit fields: `createdAt`, `updatedAt`, `createdBy`, `updatedBy`

## Setup

1. Install dependencies

```bash
npm install
```

2. Create `.env`

Copy `.env.example` to `.env` and fill in values:

```bash
cp .env.example .env
```

3. Start server

```bash
npm run dev
```

API runs at `http://localhost:5000` by default.

## Connect Frontend

- **Backend base URL**: set your frontend API base to `http://localhost:5000`
- **CORS**: set `CORS_ORIGIN` in backend `.env` to your frontend origin (example `http://localhost:3000`)
- **Auth header**: send JWT as:
  - `Authorization: Bearer <token>`

Example frontend login request:

```js
await fetch(`${API_BASE_URL}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});
```

## API Endpoints

### Auth

- `POST /api/auth/register`
  - Body: `{ name, email, password }`
  - Creates a new user with default role `user`
  - Returns: `{ token, user }`

- `POST /api/auth/login`
  - Body: `{ email, password }`
  - Returns: `{ token, user }`
  - Blocks login if user `status` is `inactive`

### Users (Protected)

- `GET /api/users/profile/me` (any logged-in)
- `PUT /api/users/profile/me` (any logged-in)
  - Body: `{ name?, password? }` (role cannot be changed here)

### Users (Admin / Manager)

- `GET /api/users?page=1&limit=10&search=deepak&role=user&status=active`
  - Admin: can query all roles
  - Manager: list is restricted to **non-admin users**
  - Returns paginated: `{ items, page, limit, total, pages }`

- `GET /api/users/:id`
  - Populates audit fields (`createdBy`, `updatedBy`)
  - Manager cannot fetch an admin user’s detail

- `PUT /api/users/:id`
  - Admin: can update `name`, `email`, `role`, `status`
  - Manager: can update `name`, `email`, `status` for **non-admin users** (cannot change role)

### Users (Admin only)

- `POST /api/users`
  - Body: `{ name, email, role?, status?, password? }`
  - If `password` is omitted, API returns `generatedPassword` once in the response.

- `DELETE /api/users/:id`
  - Soft deactivates user (`status=inactive`)

## Notes

- Never commit real secrets. Keep `.env` local and only commit `.env.example`.

