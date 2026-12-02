# Qbitslabs POS — Documentation

## Project docs

| Document                           | Purpose                                                                          |
| ---------------------------------- | -------------------------------------------------------------------------------- |
| [CONVENTIONS.md](./CONVENTIONS.md) | Frontend engineering rules: service layer, stores, UI components, page patterns. |
| [TESTING.md](./TESTING.md)         | Phase 1 verification report: typecheck/lint/test/build/packaging results.        |

## Phase 2 — Backend & database

| Document                                               | Purpose                                                         |
| ------------------------------------------------------ | --------------------------------------------------------------- |
| [DATABASE_DESIGN.md](./DATABASE_DESIGN.md)             | PostgreSQL schema: entities, conventions, migrations, seed.     |
| [BACKEND_ARCHITECTURE.md](./BACKEND_ARCHITECTURE.md)   | NestJS modules, request lifecycle, auth model, error contracts. |
| [API_CONTRACTS.md](./API_CONTRACTS.md)                 | Every REST endpoint, payloads, permissions, pagination.         |
| [ENVIRONMENT_SETUP.md](./ENVIRONMENT_SETUP.md)         | Postgres/Supabase setup, env vars, first-run commands.          |
| [FRONTEND_INTEGRATION.md](./FRONTEND_INTEGRATION.md)   | API client, service swap, DTO mapping, enabling the API.        |
| [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md) | What's done, what's pending, Phase 2b roadmap.                  |

Project-level documentation lives in the root [README.md](../README.md).
