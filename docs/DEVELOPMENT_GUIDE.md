# Development Guide — CarePulse HMS

## Windows Environment Notes
- On environments where `C:\WINDOWS\system32\node` precedes `C:\Program Files\nodejs`, prepend Node.js before running npm commands:
  ```powershell
  $env:PATH = "C:\Program Files\nodejs;" + $env:PATH
  ```
- Start local MongoDB via Docker Desktop (`docker compose up -d mongo`) or configure `MONGODB_URI` to MongoDB Atlas in `server/.env`.

## Workflow & Conventions
- Run `npm run typecheck` and `npm run lint` before committing.
- Use feature branches (`feat/<module>`) and meaningful conventional commits (`feat(auth): ...`, `fix(security): ...`).
- Never commit `.env` files, real patient records, or secret tokens.
