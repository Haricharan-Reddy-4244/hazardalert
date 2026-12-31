# HazardAlert — System Architecture

## High-Level Architecture

```mermaid
flowchart LR
  subgraph Client["React + Vite Frontend (Vercel)"]
    UI["Pages & Components\n(Tailwind CSS, Recharts, React Leaflet)"]
    AX["Axios Client\n(JWT Interceptor)"]
    SIO_C["Socket.IO Client"]
  end

  subgraph Server["Node.js + Express 5 Backend (Render)"]
    MW["Security Middleware\n(Helmet, CORS, Rate Limit,\nNoSQL Sanitizer, JWT, RBAC, Zod)"]
    CTRL["Controllers\n(Auth, Hazard, Vote, Admin, Notification)"]
    SVC["Services\n(Priority Engine, 0/1 Knapsack DP,\nLifecycle Machine, Socket 3x3 Rooms)"]
    UPL["Validated Uploads\n(Multer + Magic Bytes)"]
  end

  subgraph DB["MongoDB Atlas / Local MongoDB"]
    U[("users\nunique email")]
    H[("hazards\n2dsphere + text + priority")]
    V[("votes\nunique hazard+user")]
    N[("notifications\nuser+isRead")]
  end

  UI --> AX --> MW --> CTRL --> SVC
  CTRL --> UPL
  UI <--> SIO_C <--> SVC
  CTRL --> U & H & V & N
```

## Database Collections & Key Indexes

1. **`users`**: `name`, `email` (unique lowercase), `password` (bcrypt hash, `select: false`), `role` (`citizen` | `admin`), `phone`, `civicPoints`, `timestamps`.
2. **`hazards`**: `title`, `description`, `category` (8 enums), `severity` (4 enums), `status` (7 enums), `location` (GeoJSON `Point [lng, lat]`, `2dsphere` index), `address`, `imageUrl`, `reportedBy` (ref `User`), `confirmCount`, `disputeCount`, `priorityScore` (indexed `-1`), `priorityBand`, `priorityBreakdown`, `statusHistory[]`, `resolvedAt`.
3. **`votes`**: `hazard` (ref `Hazard`), `user` (ref `User`), `voteType` (`confirm` | `dispute`), `note`, **unique compound index `{ hazard: 1, user: 1 }`**.
4. **`notifications`**: `user` (ref `User`), `hazard` (ref `Hazard`), `type`, `message`, `isRead`, compound index `{ user: 1, isRead: 1, createdAt: -1 }`.

## Lifecycle State Machine

```mermaid
stateDiagram-v2
  [*] --> reported
  reported --> pending_verification
  reported --> verified
  reported --> disputed
  reported --> rejected
  pending_verification --> verified
  pending_verification --> in_progress
  pending_verification --> disputed
  pending_verification --> rejected
  verified --> in_progress
  verified --> resolved
  verified --> disputed
  verified --> rejected
  in_progress --> resolved
  in_progress --> disputed
  in_progress --> pending_verification
  disputed --> verified
  disputed --> pending_verification
  disputed --> rejected
  resolved --> pending_verification
  rejected --> pending_verification
```
