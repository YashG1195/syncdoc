# SyncDoc

Collaborative, block-based document editor. Monorepo:

- `/server` — Node.js, Express, Mongoose, Socket.io, Yjs
- `/client` — React + Vite

Documents are an AST of blocks (`paragraph`, `heading`, `codeBlock`, `list`). Real-time sync uses Yjs: a `Y.Array` of block `Y.Map`s, each with a `Y.Text` content field. MongoDB stores the Yjs binary state plus a structured AST projection.

## Setup

1. Copy env values into `server/.env` (see `.env.example`).
2. Start MongoDB locally.
3. Install and run:

```bash
npm install
npm run install:all
npm run dev
```

- API / sockets: `http://localhost:5000`
- Client: `http://localhost:5173`

Register an account, create a document, then open the same URL in another browser to collaborate.

## Layout

```
server/src/
  routes/        HTTP routers (JSON only)
  controllers/   async/await request handlers
  models/        Mongoose schemas
  socket/        Yjs room + awareness handlers
  middleware/
  utils/
client/src/
  pages/
  components/    editor, blocks, chrome
  context/
  hooks/
  socket/
```
