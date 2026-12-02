# Environment Setup — Qbitslabs POS

## 1. PostgreSQL (pick one)

### Option A — Local PostgreSQL (already installed on this machine)

PostgreSQL 18 service is running. You need the `postgres` password (set at install time).

```powershell
# create the database once, using psql with your password:
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h 127.0.0.1 -c "CREATE DATABASE reynav_pos;"
```

### Option B — Supabase (hosted Postgres)

1. Create a project at supabase.com → Project Settings → Database → Connection string.
2. Use the **transaction pooler** URL (port 6543) or direct URL (5432):
   `postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres`
3. Put it in `DATABASE_URL` — everything else is identical.

## 2. API environment

```powershell
cd "S:\Qbitslabs POS\Scratch\qbitslabs-pos\backend"
copy .env.example .env     # then edit .env
```

| Variable                                   | Required | Description                                                            |
| ------------------------------------------ | -------- | ---------------------------------------------------------------------- |
| `DATABASE_URL`                             | ✅       | Postgres connection string (local or Supabase)                         |
| `PORT`                                     |          | API port, default `3000`                                               |
| `NODE_ENV`                                 |          | `development` / `production`                                           |
| `API_PREFIX`                               |          | default `api/v1`                                                       |
| `CORS_ORIGINS`                             |          | comma-separated; default `http://localhost:5173,http://localhost:4173` |
| `JWT_SECRET`                               | ✅ prod  | long random string — **never commit real value**                       |
| `JWT_EXPIRES_IN`                           |          | default `8h`                                                           |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | dev      | seed credentials (ignored in production unless `SEED_ALLOW_PROD=1`)    |

## 3. First-time setup

```powershell
cd "S:\Qbitslabs POS\Scratch\qbitslabs-pos\backend"
npm install                              # backend deps (incl. prisma CLI)
copy .env.example .env     # then edit .env
```

## 4. Run

```powershell
# terminal 1 — API
cd backend
npm run start:dev        # http://localhost:3000/api/v1  ·  docs http://localhost:3000/api/docs

# terminal 2 — frontend with API enabled
cd ..\frontend
copy .env.example .env   # VITE_API_URL=http://localhost:3000/api/v1
npm run dev:web          # http://localhost:5173
```

Without `VITE_API_URL` the frontend silently uses mock services — zero config needed for demos.

## 5. Verify

```powershell
curl http://localhost:3000/api/v1/health
# {"data":{"status":"ok","db":true,...}}

# login (seeded admin)
curl -X POST http://localhost:3000/api/v1/auth/login `
  -H "Content-Type: application/json" `
  -d '{"email":"admin@reynav.local","password":"ChangeMe123!"}'
```

## 6. Scripts cheat-sheet

Run from `backend/`:

| Command                   | Action                                    |
| ------------------------- | ----------------------------------------- |
| `npm run start:dev`       | API dev server (tsx watch)                |
| `npm run build`           | compile API → `backend/dist`              |
| `npm run test`            | Jest unit tests                           |
| `npm run typecheck`       | `tsc --noEmit`                            |
| `npm run prisma:generate` | regenerate Prisma client                  |
| `npm run prisma:migrate`  | `prisma migrate dev` (create+apply)       |
| `npm run prisma:deploy`   | `prisma migrate deploy` (apply committed) |
| `npm run prisma:seed`     | seed dev data                             |
| `npm run prisma:studio`   | Prisma Studio GUI                         |
