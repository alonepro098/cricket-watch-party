# 🏏 Cricket Watch Party

A full-stack real-time web application built for friends to watch live cricket matches together in private synchronized rooms with peer-to-peer voice, optional camera, live chat, and floating cricket boundary reactions.

---

## ⚡ Tech Stack

- **Framework**: [Next.js 14](https://nextjs.org/) (App Router) + TypeScript
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) with a cricket pitch & stadium dark theme
- **Real-Time Engine**: [Socket.IO](https://socket.io/) (chat, presence, typing indicators, floating reactions, room sync)
- **Voice & Video**: [WebRTC](https://webrtc.org/) peer-to-peer mesh (server acts strictly as a lightweight signaling relay; zero media stored or recorded)
- **Database & ORM**: PostgreSQL with [Prisma ORM](https://www.prisma.io/)
- **Presence & Cache**: [Redis](https://redis.io/) (ioredis) with automatic resilient in-memory fallback
- **Authentication**: JWT authentication with HTTP-only cookies, bcryptjs hashing, and instant guest sessions

---

## 🌟 Key Features

### 1. 🛡️ Admin Panel
- **Dedicated Admin Authentication**: Separate `ADMIN` role with access control.
- **Match API Key Management**: Configure and save cricket match API keys securely server-side before each match. API keys are never exposed to the client. Warning banner appears if an API key is missing.
- **Match Fixtures & Schedule**: Curated live and upcoming matches with one-click watch party room creation.
- **Active Rooms Overview**: Real-time monitor of running rooms, stream types, invite codes, and termination controls.
- **User Moderation**: View all users, promote to `HOST` or `ADMIN`, or suspend/ban accounts.

### 2. 👥 User Experience
- **Frictionless Guest Access**: Open any invite link (e.g. `/room/IND-AUS-2025`) and join immediately with a nickname. No forced registration!
- **Persistent Identity**: Optional signup/login for users who want to host and track their own rooms.
- **Video Player Area**:
  - Accepts direct stream feeds (MP4, WebM), HLS (`.m3u8`), or provider iframe embed widgets (e.g., YouTube, licensed sports providers).
  - Syncs across room members.
- **Voice Channel**:
  - Join voice channel with one click.
  - Microphone mute/unmute.
  - Optional **Push-to-Talk** (Hold `Space` to talk).
- **Camera (Privacy-First)**:
  - Purely optional camera toggle.
  - No forced camera, no video recordings, no screenshots.
  - Peer-to-peer media transmission directly between browser clients.
- **Floating Reactions**:
  - Tap cricket emojis (🏏 Shot!, 6️⃣ SIX, 4️⃣ FOUR, ☝️ WICKET!, 🔥 Fire, 👏 Clap) to float animated cheers across the video player!
- **Real-time Chat**:
  - Socket.IO chat with auto-scroll, host crowns, typing indicators, and rate limiting.

### 3. 👑 Host Room Moderation
- **Lock Room**: Prevent new participants from entering during crucial overs.
- **Password Protection**: Restrict access to a private group password.
- **Mute All**: Instantly silence viewers during commentary.
- **Toggle Camera Permission**: Allow or block camera streaming in the room.
- **Kick User**: Expel unruly viewers from the room.
- **Transfer Host**: Pass the room host crown to another friend.
- **Live Stream Switching**: Change the match feed URL or embed on the fly.

### 4. 🔒 Privacy & Error Resilience
- **WebRTC Permission Denied Fallback**: If a viewer denies microphone or camera access, they are not blocked. Text chat and match streaming continue seamlessly.
- **Database & Redis Resiliency**: Built-in in-memory fallback stores guarantee the app runs smoothly both with or without local PostgreSQL/Redis servers during development or demo testing.

---

## 📁 Project Structure

```
cricket-watch-party/
├── prisma/
│   ├── schema.prisma          # Database schema (User, Room, Message, RoomMember, SystemSetting)
│   └── seed.ts                # Database seed script for default admin and demo room
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── admin/         # Admin API routes (config, matches, users, rooms)
│   │   │   ├── auth/          # Authentication routes (login, register, me, logout, guest)
│   │   │   └── rooms/         # Room creation & verification routes
│   │   ├── admin/             # Admin console page
│   │   ├── login/             # User sign-in page
│   │   ├── register/          # User sign-up page
│   │   ├── room/[code]/       # Live cricket watch party room page
│   │   ├── globals.css        # Tailwind styles & cricket animations
│   │   ├── layout.tsx         # Root layout with navigation
│   │   └── page.tsx           # Home landing page & room explorer
│   ├── components/
│   │   ├── ChatPanel.tsx      # Real-time chat & reactions bar
│   │   ├── FloatingReactions.tsx # Floating animated boundary emojis
│   │   ├── HostControlsModal.tsx # Host moderation & settings modal
│   │   ├── Navbar.tsx         # Header with branding and session info
│   │   ├── ParticipantGrid.tsx# Peer camera & audio indicator bubbles
│   │   └── VideoPlayer.tsx    # Responsive player (Embed/HLS/MP4)
│   └── lib/
│       ├── auth.ts            # JWT tokens & bcrypt password utilities
│       ├── cricket-api.ts     # Server-side cricket API key handler
│       ├── db.ts              # Resilient database layer (Prisma + fallback)
│       ├── prisma.ts          # Singleton Prisma client
│       ├── redis.ts           # Redis client with in-memory fallback
│       ├── socket-client.ts   # Socket.IO client singleton
│       ├── types.ts           # Shared TypeScript interfaces
│       └── useWebRTC.ts       # Peer-to-peer WebRTC mesh signaling hook
├── server.ts                  # Integrated HTTP + Next.js + Socket.IO server
├── tailwind.config.ts         # Custom cricket pitch colors & animations
├── tsconfig.json              # TypeScript configuration
├── package.json               # Dependencies & scripts
└── .env.example               # Example environment variables
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js**: v20 or later (`node -v`)
- **npm** or **pnpm**
- *(Optional)* **PostgreSQL** database
- *(Optional)* **Redis** server

### 1. Installation
Clone the repository and install dependencies:
```bash
npm install
```

### 2. Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Ensure `.env` contains:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/cricket_watch_party?schema=public"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="cricket_watch_party_secure_jwt_token_secret_key_2025"
ADMIN_DEFAULT_EMAIL="admin@cricketparty.local"
ADMIN_DEFAULT_PASSWORD="admin_cricket_secure_2025!"
PORT=3000
NEXT_PUBLIC_APP_URL="http://localhost:3000"
CRICKET_MATCH_API_KEY="cricket_live_api_demo_key_xyz987"
```

### 3. Database Setup (Prisma)
Generate the Prisma Client:
```bash
npx prisma generate
```

Push schema to PostgreSQL:
```bash
npx prisma db push
```

Seed the default Admin account and initial match room:
```bash
npx tsx prisma/seed.ts
```

*Default Admin Credentials:*
- **Email**: `admin@cricketparty.local`
- **Password**: `admin_cricket_secure_2025!`

### 4. Running the Application
Start the development server (runs Next.js App Router and the Socket.IO WebRTC signaling server simultaneously on port 3000):
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🧪 Testing the Watch Party Experience

1. **Guest Testing**:
   - Open [http://localhost:3000](http://localhost:3000).
   - Enter code `IND-AUS-2025` or click **Join Room** on the active room card.
   - Enter any nickname (e.g., `DhoniFan7`) to join immediately.
2. **Multi-Peer Testing (Voice / Cam / Chat)**:
   - Open a private / incognito browser window or a second tab.
   - Join with another nickname (e.g., `KohliFan18`).
   - Click **Join Voice** to test low-latency microphone audio.
   - Click any cricket emoji (🏏, 6️⃣, 4️⃣, ☝️) in the chat panel to observe floating animations in real-time across both screens.
3. **Admin Testing**:
   - Navigate to `/login` and sign in with `admin@cricketparty.local` / `admin_cricket_secure_2025!`.
   - Open the **Admin Panel** to configure the cricket match API key, view active viewer counts, or spawn a new match room.

---

## 🚢 Production Deployment

### ▲ Vercel Deployment (Recommended for Web Frontend)

1. Push this repository to your GitHub account (or import `alonepro098/cricket-watch-party` in Vercel).
2. In the Vercel Dashboard, click **Add New Project** → **Import** your repository.
3. In **Environment Variables**, add:
   - `DATABASE_URL`: Your PostgreSQL connection string (from [Neon](https://neon.tech), [Supabase](https://supabase.com), or [Vercel Postgres](https://vercel.com/docs/storage/vercel-postgres)).
   - `JWT_SECRET`: A secure random secret string (e.g. `cricket_secure_jwt_token_2025`).
   - `ADMIN_DEFAULT_EMAIL`: `admin@cricketparty.local`
   - `ADMIN_DEFAULT_PASSWORD`: Your chosen admin password.
   - `CRICKET_MATCH_API_KEY`: *(Optional)* Your cricket sports provider API key.
   - `NEXT_PUBLIC_SOCKET_URL`: *(Optional)* If deploying the WebSocket server separately on a persistent platform like Railway/Render.
4. Click **Deploy**. Vercel will automatically run `npm install` (which executes `postinstall: prisma generate`) and `next build` smoothly!

### 🐳 Full Server / Docker Deployment
To run the integrated HTTP + Socket.IO server:
```bash
npm run build
npm run start
```

### Dockerfile
```dockerfile
FROM node:20-alpine AS runner
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npx prisma generate
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "start"]
```

---

## ⚖️ Legal & Disclaimer
Cricket Watch Party is a real-time room communication platform that connects peers for private chat and synchronized viewing. The platform does not host, store, or redistribute copyrighted broadcast content. Streams are loaded exclusively via admin-configured API stream URLs or licensed embed players provided by the room operator.

