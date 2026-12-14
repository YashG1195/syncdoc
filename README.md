# SyncDoc

Collaborative, block-based document editor. Monorepo:

- `/server` — Express, Mongoose, dotenv, cors, nodemon, Socket.io, Yjs
- `/client` — Vite + React, react-router-dom, axios

## Setup

1. Copy `server/.env.example` → `server/.env` (`MONGO_URI`, `JWT_SECRET`, `PORT`).
2. Copy `client/.env.example` → `client/.env` (`VITE_API_URL`).
3. Start MongoDB.
4. Install and run:

```bash
npm install
npm run install:all
npm run dev
```

- API / sockets: `http://localhost:5000` (`GET /api/health`)
- Client: `http://localhost:5173` — `/login`, `/documents`, `/documents/:id`

## Layout

```
server/
  index.js
  models/
  routes/          includes /api/health
  controllers/
  middleware/      auth + global error handler
  sockets/
  utils/           env, Mongo helper, Yjs AST
client/src/
  pages/
  components/
  hooks/
  services/        axios instance
  context/
```
