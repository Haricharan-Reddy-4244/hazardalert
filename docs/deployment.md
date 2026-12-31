# Deployment Guide (MongoDB Atlas + Render + Vercel)

> **Status**: Configuration files (`render.yaml`, `frontend/vercel.json`) are prepared in this repo. Live cloud URLs will only be added to `README.md` **after** actual deployment and end-to-end verification.

## 1. Database — MongoDB Atlas (Free M0 Tier)
1. Create a free account at https://www.mongodb.com/atlas and deploy an **M0 Shared** cluster.
2. Under **Database Access**, create a database user with `readWrite` privileges on `hazardalert`.
3. Under **Network Access**, allow Render's outbound IPs (or `0.0.0.0/0` temporarily for assessment demo).
4. Copy the SRV connection string (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/hazardalert?retryWrites=true&w=majority`).
5. Put it in `backend/.env` as `MONGODB_URI` (never commit `.env`!).
6. Seed demo data locally against Atlas:
   ```bash
   cd backend
   npm run seed
   ```

## 2. Backend — Render (Free Web Service)
1. Push your `main` branch to GitHub (already merged from `feat/mern-migration`).
2. In Render, create **New → Web Service** (or import `render.yaml`).
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Set Environment Variables in Render dashboard:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your Atlas URI>`
   - `JWT_SECRET=<64+ char random hex string>`
   - `JWT_EXPIRES_IN=1d`
   - `ALLOWED_ORIGINS=https://<your-vercel-app>.vercel.app`
   - `MAX_UPLOAD_MB=5`
4. Verify `GET https://<your-render-app>.onrender.com/api/health` returns `"database": "connected"`.

> **Render ephemeral disk note**: Free Render instances reset the local `uploads/` folder on restarts/redeploys. For persistent production image storage, swap `backend/src/middleware/upload.js` to an object store (e.g., Cloudinary or S3).

## 3. Frontend — Vercel (Free Hobby Tier)
1. Import the GitHub repository into Vercel.
   - **Root Directory**: `frontend`
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
2. Add Environment Variables:
   - `VITE_API_URL=https://<your-render-app>.onrender.com/api`
   - `VITE_SOCKET_URL=https://<your-render-app>.onrender.com`
3. Redeploy if you changed `ALLOWED_ORIGINS` on Render to match the exact Vercel URL.

## 4. Post-Deployment Verification Checklist
- [ ] `GET /api/health` returns `200` and `database: connected`
- [ ] Register new citizen account → role is `citizen`, JWT works on reload
- [ ] Submit hazard with map coordinates → persists after full page refresh
- [ ] Verify duplicate vote returns `409`
- [ ] Login as seeded admin → `/admin` loads real MongoDB charts and status transitions save
- [ ] Verify CORS blocks unauthorized origins in production
- [ ] Verify no `.env` files or secrets exist in Git history
