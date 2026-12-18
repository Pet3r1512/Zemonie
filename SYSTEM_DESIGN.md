# Zemonie — System Design

Zemonie is a Gen Z–focused money management app. It is a **pnpm monorepo** with two
workspaces, both deployed to **Cloudflare Workers**:

- `client/` — React SPA (Vite + TanStack Router + React Query + Tailwind v4).
- `server/` — Hono + tRPC API (Better-Auth, Zod, Prisma + Neon PostgreSQL).

See `PROJECT_STRUCTURE.md` for the full folder/route/API map.

## High-level architecture

```mermaid
flowchart TB
    user([User])

    subgraph browser[Browser]
        spa["Vite ReactJS<br/>TanStack Router · React Query · Tailwind v4"]
    end

    subgraph cf[Cloudflare]
        clientWorker["Client Worker<br/>www.zemonie.site"]
        subgraph serverWorker["Server Worker — api.zemonie.site"]
            hono[Hono app]
            trpc["tRPC routers<br/>(+ Zod validation)"]
            auth["Better-Auth<br/>(User authentication)"]
            crypto["AES-GCM encryption<br/>(amounts + transaction descriptions)"]
            cron["Cron jobs<br/>(recurring budgets & transactions)"]
        end
    end

    db[("Neon PostgreSQL")]
    brevo["Brevo<br/>(Sending emails service)"]

    user --> spa
    spa --> clientWorker
    spa -->|"HTTPS /api/trpc/* (session cookie)"| hono
    hono --> trpc
    trpc --> auth
    trpc --> crypto
    trpc -->|"Prisma (Neon adapter)"| db
    cron --> db
    auth -->|"verify / reset / welcome emails"| brevo
```

> **Dev vs Prod routing**
>
> - **Dev:** Vite proxy forwards `/api/*` to the local server worker on `localhost:8787`.
> - **Prod:** `www.zemonie.site` → client worker, `api.zemonie.site` → server worker.
>   Auth session cookies are shared across the `zemonie.site` subdomains.
> - A cron job pings the server every ~15 min to keep the database warm.

> **Local containers**
>
> `docker-compose.yml` runs the same code without Wrangler: the client is built with Vite
> and served by Nginx (`client/Dockerfile`), and the server runs through a Node adapter
> (`server/src/docker.ts`) using `@hono/node-server`. This path is intended for local or
> self-hosted use; production remains on Workers. Cloudflare `scheduled()` cron jobs are
> not executed by the Node adapter.

---

## Request flow — "Add transaction"

This path exercises the auth guard, Zod validation, and AES-GCM encryption of
both the transaction amount and description before the row is persisted.

```mermaid
sequenceDiagram
    actor User
    participant SPA as React SPA<br/>(useMutation)
    participant API as Server Worker<br/>(Hono + tRPC)
    participant Auth as Better-Auth
    participant Crypto as crypto.ts<br/>(AES-GCM)
    participant DB as Neon PostgreSQL

    User->>SPA: fill form, submit

    Note over SPA: react-hook-form validation<br/>invalid → inline field errors, no request sent

    SPA->>API: POST /api/trpc/transactions.addTransaction<br/>(input + session cookie)

    API->>Auth: validate session
    Auth-->>API: userId
    API->>API: Zod validate input
    API->>Crypto: writeAmount(amount) + writeDescription(description)
    Crypto-->>API: encrypted strings (iv:cipher)
    API->>DB: create transaction + upsert balance
    DB-->>API: rows
    API-->>SPA: { newTransaction, newBalance }

    alt response ok
        SPA->>SPA: invalidate queries (transactions, balance, …)
        SPA->>User: toast.success · close dialog · UI updates
    else error
        SPA->>SPA: createNewTransaction throws → toast.error()<br/>form stays mounted for retry
    end
```

---

## Data at rest — amount and transaction-description encryption

Monetary `amount` fields (balances, transactions, budgets) and transaction
`description` fields are stored **encrypted** with AES-256-GCM
(`server/src/lib/crypto.ts`):

- A random 12-byte IV is generated per write and prepended to the ciphertext
  (`iv:cipher`, base64). Identical amounts or descriptions therefore never
  produce identical ciphertext.
- GCM's authentication tag means any tampering with the stored value causes
  decryption to **fail** rather than silently return corrupted data.
- `writeAmount(number)` / `readAmount()` and `writeDescription(string)` /
  `readDescription()` wrap the encrypt/decrypt primitives for the persistence
  pipeline. See `server/src/lib/crypto.test.ts` for round-trip, IV-uniqueness,
  and tamper-detection tests.

Encryption uses a shared `ENCRYPTION_KEY` managed by the server. This is
encryption at rest, **not end-to-end encryption**: the server can decrypt amounts
and descriptions for normal application behavior, including analytics and
returning transaction details to the client.

---

## PlantUML sources

The diagrams above use Mermaid so they render directly on GitHub. The equivalent
PlantUML sources are kept here for editing on <https://www.plantuml.com/plantuml/uml/>
(paste between `@startuml`/`@enduml`).

<details>
<summary>Architecture (PlantUML)</summary>

```plantuml
@startuml Zemonie-Architecture
title Zemonie — Architecture (monorepo on Cloudflare Workers)

skinparam componentStyle rectangle
skinparam shadowing false

actor "User" as user

node "Browser" as browser {
  [React SPA\n(TanStack Router, React Query,\nTailwind v4)] as spa
}

cloud "Cloudflare" {
  node "Client Worker\n(www.zemonie.site)" as clientWorker {
    [Static assets / SPA host] as clienthost
  }
  node "Server Worker\n(api.zemonie.site)" as serverWorker {
    [Hono app] as hono
    [tRPC routers\n(+ Zod validation)] as trpc
    [Better-Auth] as auth
    [AES-GCM crypto\n(amounts + transaction descriptions)] as crypto
    [Cron: recurring\nbudgets & transactions] as cron
  }
}

database "Neon\nPostgreSQL" as db
cloud "Brevo\n(transactional email)" as brevo

user --> spa
spa --> clienthost
spa --> hono : "HTTPS /api/trpc/*\n(session cookie)"
hono --> trpc
trpc --> auth
trpc --> crypto
trpc --> db : "Prisma\n(Neon adapter)"
cron --> db
auth --> brevo : "verify / reset\n/ welcome emails"

note bottom of serverWorker
  Dev: Vite proxy forwards
  /api/* -> localhost:8787
end note
@enduml
```

</details>

<details>
<summary>Add Transaction sequence (PlantUML)</summary>

```plantuml
@startuml Zemonie-AddTransaction
title Add Transaction — request flow

actor User
participant "React SPA\n(React Query useMutation)" as SPA
participant "Server Worker\n(Hono + tRPC)" as API
participant "Better-Auth" as Auth
participant "crypto.ts\n(AES-GCM)" as Crypto
database "Neon\nPostgreSQL" as DB

User -> SPA : fill form, submit

note over SPA
  react-hook-form validation
  invalid -> inline errors, no request
end note

SPA -> API : POST /api/trpc/transactions.addTransaction\n(input, cookie)

API -> Auth : validate session
Auth --> API : userId
API -> API : Zod validate input
API -> Crypto : writeAmount(amount) + writeDescription(description)
Crypto --> API : encrypted strings (iv:cipher)
API -> DB : create transaction + upsert balance
DB --> API : rows
API --> SPA : { newTransaction, newBalance }

alt response ok
  SPA -> SPA : invalidate queries (transactions, balance, ...)
  SPA -> User : toast.success, close dialog, UI updates
else error
  SPA -> SPA : throws → toast.error(); form stays mounted (retry)
end
@enduml
```

</details>
