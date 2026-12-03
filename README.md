# ija-booking

Access Database via:
mysql -u ija_user -p'22441Ggaa1!' ija_booking


How to integrate chatbot to other websites:
Integration: Add this script to any website (head office, branch sites) with the correct data-website-id. For example:
html

<script src="https://booking.ijadevelopers.com/chatbot.js" data-website-id="1" data-api-url="https://booking.ijadevelopers.com/api/chatbot"></script>

# Development

Start the backend:
bash
cd backend
npm install
npm run migrate   # apply SQL migrations from ./migrations
npm run seed      # seed menu products from frontend/src/data/menu.json
npm run dev       # or: node src/app.js (backend listens on :4000)

Health check: curl http://localhost:4000/health  (alias) or http://localhost:4000/api/health

Start the frontend:
bash
cd frontend
npm install
npm run dev       # runs on http://localhost:3001 (port pinned; see below)

Port notes:
- Frontend dev runs on port 3001 (NEXT_PUBLIC_API_URL=http://localhost:4000)
- Backend CORS allows: http://localhost:3000, http://localhost:3001, http://localhost:3002
- Before starting, optionally check: lsof -nP -iTCP:$PORT -sTCP:LISTEN
- If port 3000 is occupied (Java/Elasticsearch), the frontend will use 3001
- If npm install fails with ENOTEMPTY, run: rm -rf node_modules && npm install
