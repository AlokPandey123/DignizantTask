# Multi-Tenant Messaging Application

A real-time, multi-tenant messaging application (Slack-like) built with **React** (frontend) and **Node.js/Express** (backend), demonstrating strict tenant isolation, JWT authentication, and real-time communication via **Socket.IO**.

---

## Table of Contents

- [Setup Instructions](#setup-instructions)
- [Tech Stack Choices](#tech-stack-choices)
- [Project Architecture](#project-architecture)
- [Tenant Isolation Strategy](#tenant-isolation-strategy)
- [Socket.IO Real-Time Logic](#socketio-real-time-logic)
- [API Endpoints](#api-endpoints)
- [Assumptions & Trade-offs](#assumptions--trade-offs)

---

## Setup Instructions

### Prerequisites

- **Node.js** 18+ ([download](https://nodejs.org/))
- **MongoDB** running locally or via [MongoDB Atlas](https://www.mongodb.com/atlas) (free tier works)

### 1. Clone the Repository

```bash
git clone <repo-url>
cd TechTask
```

### 2. Backend Setup

```bash
cd backend
cp .env.example .env    # Then edit .env with your MongoDB URI & a strong JWT secret
npm install
npm run dev             # Starts on http://localhost:5000
```

### 3. Frontend Setup

```bash
cd frontend
cp .env.example .env    # Edit if your backend runs on a different port
npm install
npm run dev             # Starts on http://localhost:5173
```

### 4. Environment Variables

**Backend** (`backend/.env`):
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/multitenant-messaging
JWT_SECRET=your-secret-key-here
JWT_EXPIRES_IN=7d
```

**Frontend** (`frontend/.env`):
```
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

### 5. Usage Flow

1. Open `http://localhost:5173`
2. **Register** a new organization — this creates the org and your admin account
3. As admin, click **"Invite Member"** in the sidebar to create member accounts
4. **Create Channels** using the `+` button next to "Channels"
5. **Add members** to channels via the "Add Member" button in the channel header
6. Members log in and see only the channels they've been added to
7. **Send messages** — they appear in real-time for all online group members

---

## Tech Stack Choices

| Layer | Technology | Why |
|-------|-----------|-----|
| **Frontend** | React 19, Vite, TypeScript | Fast dev experience, type safety, modern tooling |
| **Styling** | Tailwind CSS 4 | Utility-first CSS — rapid UI development without custom CSS files |
| **Routing** | React Router v7 | Industry-standard client-side routing |
| **HTTP Client** | Axios | Interceptors for auto-attaching JWT and handling 401s globally |
| **Real-Time (Client)** | Socket.IO Client | Pairs with Socket.IO server; handles reconnection, fallback to polling |
| **Backend** | Node.js + Express | Lightweight, widely adopted, great ecosystem |
| **Database** | MongoDB + Mongoose | Flexible schema for multi-tenant data; `orgId` on every document makes tenant scoping simple |
| **Auth** | JWT + bcryptjs | Stateless auth; token carries `userId`, `orgId`, `role` — no session store needed |
| **Real-Time (Server)** | Socket.IO | Room-based broadcasting maps perfectly to group/channel messaging |
| **Validation** | express-validator | Declarative input validation on all routes |

---

## Project Architecture

```
backend/
├── src/
│   ├── config/db.js            # MongoDB connection
│   ├── middleware/auth.js       # JWT authenticate + adminOnly middleware
│   ├── models/
│   │   ├── Organization.js     # Tenant model
│   │   ├── User.js             # User with orgId, role, hashed password
│   │   ├── Group.js            # Channel with members array + orgId
│   │   └── Message.js          # Message with senderId, groupId, orgId
│   ├── routes/
│   │   ├── auth.js             # Register org+admin, register member, login
│   │   ├── groups.js           # CRUD groups, add members, list org users
│   │   └── messages.js         # Fetch & send messages
│   ├── socket/index.js         # Socket.IO auth, room management, real-time messaging
│   ├── utils/token.js          # JWT generation helper
│   └── server.js               # Express + Socket.IO entry point
├── .env.example
└── package.json

frontend/
├── src/
│   ├── components/
│   │   ├── Sidebar.tsx          # Channel list, navigation, invite/logout
│   │   ├── ChatArea.tsx         # Message display + input with socket integration
│   │   ├── CreateGroupModal.tsx # Admin: create new channel
│   │   ├── AddMemberModal.tsx   # Admin: add user to a channel
│   │   ├── InviteMemberModal.tsx# Admin: create new org member
│   │   └── ProtectedRoute.tsx   # Auth guard for routes
│   ├── context/AuthContext.tsx   # Auth state + socket lifecycle management
│   ├── pages/
│   │   ├── Login.tsx            # Login form
│   │   ├── Register.tsx         # Org + admin registration form
│   │   └── Chat.tsx             # Main layout (sidebar + chat)
│   ├── services/
│   │   ├── api.ts               # Axios instance with JWT interceptors
│   │   └── socket.ts            # Socket.IO client connect/disconnect
│   ├── types/index.ts           # TypeScript interfaces
│   └── App.tsx                  # Router setup
├── .env.example
└── package.json
```

---

## Tenant Isolation Strategy

Tenant isolation is enforced at **three levels** to ensure no cross-organization data leakage:

### 1. Database Level
- Every document (`User`, `Group`, `Message`) stores an `orgId` field referencing the `Organization` it belongs to
- **All queries** include `orgId` from the authenticated user's JWT — never from the request body
- A compound unique index on `{ email, orgId }` ensures email uniqueness is scoped per organization
- DB indexes on `orgId` enable efficient tenant-scoped queries

### 2. API Level
- The `authenticate` middleware extracts `{ userId, orgId, role }` from the JWT and attaches it to `req.user`
- Every protected route filters data using `req.user.orgId` — the client cannot override this
- The `adminOnly` middleware blocks non-admin users from create/invite operations
- Group membership is validated before allowing message read/write access
- The `/auth/register-member` endpoint requires admin authentication and uses `orgId` from the admin's JWT (not from the request body)

### 3. Socket Level
- Socket.IO connection requires a valid JWT via `socket.handshake.auth.token`
- The `join_group` event verifies **both** that the group belongs to the user's org **and** the user is a member
- Messages are emitted only to `group:{groupId}` rooms — never broadcast globally
- Unauthorized room join attempts are rejected with an error callback

---

## Socket.IO Real-Time Logic

### Connection Flow
```
1. User logs in → frontend receives JWT
2. Frontend calls connectSocket(token) → Socket.IO client connects with auth: { token }
3. Server middleware verifies JWT → attaches { userId, orgId, role } to socket
4. User opens a channel → client emits "join_group" with groupId
5. Server validates membership + org ownership → joins socket to room "group:{groupId}"
6. Messages sent via REST API trigger server-side io.to("group:{groupId}").emit("receive_message")
7. All connected group members receive the message instantly
```

### Events

| Event | Direction | Payload | Auth Check |
|-------|-----------|---------|------------|
| `join_group` | Client → Server | `groupId` | Verifies user is member + same org |
| `leave_group` | Client → Server | `groupId` | None (safe to leave) |
| `send_message` | Client → Server | `{ groupId, content }` | Verifies membership + saves to DB |
| `receive_message` | Server → Client | Full message object with sender info | Broadcast to room only |

### Room Naming Convention
- `org:{orgId}` — user auto-joins on connect (for potential org-wide features)
- `group:{groupId}` — user joins explicitly after verification

---

## API Endpoints

### Auth
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register-org-admin` | None | Create a new org + admin user |
| POST | `/auth/register-member` | Admin JWT | Create a member in the admin's org |
| POST | `/auth/login` | None | Login with email + password |

### Groups
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/groups` | Admin JWT | Create a new channel |
| GET | `/groups` | JWT | List channels the user belongs to |
| GET | `/groups/:groupId` | JWT | Get a single channel (must be member) |
| POST | `/groups/:groupId/members` | Admin JWT | Add a user to a channel |
| GET | `/groups/:groupId/members` | JWT | List channel members |
| GET | `/groups/users/org` | JWT | List all users in the org |

### Messages
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/groups/:groupId/messages?limit=50` | JWT | Fetch messages (must be member) |
| POST | `/groups/:groupId/messages` | JWT | Send a message (must be member) |

---

## Assumptions & Trade-offs

### Assumptions
1. **Single org per user** — a user belongs to exactly one organization. Cross-org accounts are not supported (by design for strict isolation).
2. **Email unique per org** — the same email can exist in different organizations but not within the same one.
3. **Admin creates members** — there's no self-registration for members. An admin must create member accounts and share credentials.
4. **MongoDB available locally** — the app expects a MongoDB instance at `localhost:27017` by default (configurable via `.env`).

### Trade-offs

| Decision | Rationale | Trade-off |
|----------|-----------|-----------|
| **Single database, orgId filtering** | Simpler deployment than database-per-tenant; all queries filter by orgId from JWT | Slightly less isolation than separate databases, but sufficient for this scope and simpler to manage |
| **Message send via REST + socket broadcast** | REST ensures the message is persisted before broadcast; avoids lost messages if socket disconnects | Slight latency vs. pure socket approach, but guarantees data consistency |
| **JWT in localStorage** | Simple to implement; works across page refreshes | Vulnerable to XSS (httpOnly cookies would be more secure in production) |
| **No pagination UI** | Backend supports cursor-based pagination (`?before=<id>&limit=50`), but the UI loads the latest 50 messages | Full pagination/infinite scroll would improve UX for channels with long history |
| **Admin-created passwords** | Simplifies the flow for a task-scoped application | In production, email-based invitations with self-set passwords would be more secure |
| **No message edit/delete** | Kept scope minimal as per requirements (text-only, stored with timestamps) | Could be added with soft deletes and edit history |
| **Tailwind utility classes** | Rapid UI development, no context-switching to CSS files | Verbose class names in JSX, but maintainable for this project size |

### Security Considerations
- Passwords are hashed with **bcryptjs** (12 rounds) before storage
- JWT secret should be a strong random string in production
- All user inputs are validated using **express-validator**
- Socket connections are authenticated — unauthenticated sockets are rejected
- The `password` field has `select: false` on the Mongoose schema — never returned in API responses unless explicitly requested
