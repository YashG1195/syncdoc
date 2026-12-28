# Two-Window Live Collaboration Demo Flow

## 1. Start the Application

```powershell
npm run dev
```

This starts the Express + Socket.io backend (`http://localhost:5000`) and Vite frontend (`http://localhost:5173`).

## 2. Open Two Browser Windows

1. **Window A (Normal Browser)**: Register or log in as User A (e.g., `Priya`), create a new document, and open it in the editor (`/documents/:id`).
2. **Window B (Incognito / Private Window)**: Register or log in as User B (e.g., `Alex`) and open the same document URL (after User B is added as a collaborator or using a shared document).

## 3. Verify Presence & Soft Block Locking

1. Observe the **Presence Bar** in the top-right header of both windows showing color-coded avatars for both `Priya` and `Alex`.
2. In **Window A**, click into the first paragraph block.
3. In **Window B**, confirm that the same block displays a colored border and a `"Priya is editing…"` badge, and its structural buttons (`↑`, `↓`, `×`) are disabled.
4. Type in **Window A** and verify live character-by-character synchronization in **Window B** while the **Sync Debug** panel increments **Incoming deltas**, **Last delta size**, **Total received**, and **Last update**.

## 4. Verify Cursor & Focus Preservation Under Burst Updates

1. In **Window B**, focus a paragraph block, type `"hello world"`, and place the cursor in the middle (between `"hello"` and `"world"`).
2. Click **Simulate Remote Burst** in the **Sync Debug** panel (or paste/type rapidly in **Window A**).
3. Continue typing in **Window B**: focus remains on the active input and the cursor stays at the expected offset relative to the incoming remote deltas.
