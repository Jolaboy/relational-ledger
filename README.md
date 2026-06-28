# E-Commerce Transaction Engine & Analytical Ledger (`relational-ledger`)

A strict, **ACID-compliant** ledger data architecture optimized for transactional
integrity at scale. Financial records are modeled declaratively with **Prisma ORM**
on **PostgreSQL**, with dynamic indexing, PgBouncer connection pooling, automated
read-replicas, and a vector-semantics search layer — engineered to scale
read/write throughput without write-lock collisions or connection throttling.

## System Stack

| Layer                | Technology              | Role                                                        |
| -------------------- | ----------------------- | ----------------------------------------------------------- |
| System of record     | **PostgreSQL**          | OLTP ledger, strict ACID, `Decimal(18,4)` monetary precision |
| ORM / schema         | **Prisma ORM**          | Declarative relational modeling & migrations                |
| Connection pooling   | **PgBouncer**           | Transaction-mode pooling — prevents connection throttling   |
| Hot cache            | **Redis**               | Idempotency keys, balance caching                           |
| Analytical mirror    | **ClickHouse**          | Columnar store for high-volume ledger analytics             |
| Search engine        | **pgvector**            | Vector-semantics search over merchant records               |

## Database Topology

- **Connection Pooling:** PgBouncer (pooled `DATABASE_URL` + direct `DIRECT_URL`)
- **Read Replicas:** Automated read/analytical routing via `@prisma/extension-read-replicas`
- **Search Engine:** Vector Semantics (pgvector)
- **Migrations:** Zero-Downtime Safe (migration engine uses the non-pooled direct URL)

```mermaid
erDiagram
    MERCHANT_ACCOUNT ||--o{ TRANSACTION : "Executes Ledger Postings"
    MERCHANT_ACCOUNT {
        uuid id PK
        string legalName "Indexed search vector"
        decimal ledgerBalance "Decimal(18,4) precision"
        vector embedding "pgvector semantic search"
        datetime createdAt
        datetime updatedAt
    }
    TRANSACTION {
        uuid id PK
        uuid merchantId FK
        decimal amount "Decimal(18,4) monetary value"
        enum direction "CREDIT | DEBIT"
        enum status "PENDING | SETTLED | REJECTED"
        datetime createdAt
        datetime completedAt
    }
```

## Project Structure

```
relational-ledger/
├── prisma/
│   ├── schema.prisma   # Database topology, index optimizations, enums, pgvector
│   └── seed.ts         # Performance stress-testing data population (single ACID tx)
├── src/
│   └── client.ts       # Prisma client with PgBouncer pool + read-replica routing
├── prisma.config.ts    # Prisma datasource/migrations configuration
├── tsconfig.json
├── package.json
├── .env.example
└── README.md
```

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Copy `.env.example` to `.env` and set your connection strings (pooled `DATABASE_URL`
via PgBouncer, direct `DIRECT_URL`, comma-separated `REPLICA_URLS`, plus
`REDIS_URL` / `CLICKHOUSE_URL`).

```bash
cp .env.example .env
```

### 3. Apply migrations & generate the client

Migrations run against the **direct** (non-pooled) connection for zero-downtime safety:

```bash
npm run prisma:migrate -- --name init_ledger_core
```

### 4. (Optional) Seed stress-test data

```bash
npm run db:seed
```

## NPM Scripts

| Script                    | Description                                            |
| ------------------------- | ------------------------------------------------------ |
| `npm run prisma:generate` | Generate the Prisma client                             |
| `npm run prisma:migrate`  | Create & apply a dev migration (direct URL)            |
| `npm run prisma:deploy`   | Apply migrations in production / CI                     |
| `npm run prisma:studio`   | Open Prisma Studio                                      |
| `npm run db:seed`         | Populate stress-test ledger data inside one ACID tx    |

## Connection & Replica Routing

`src/client.ts` exposes a singleton Prisma client. Writes and migrations go through
the PgBouncer-pooled primary, while `SELECT` traffic is automatically load-balanced
across the replicas listed in `REPLICA_URLS` — keeping analytical/reporting reads
off the transactional primary to avoid connection throttling.

```ts
import { db } from "./src/client";

const merchants = await db.merchantAccount.findMany(); // routed to a read-replica
await db.transaction.create({ data: { /* ... */ } });   // routed to the primary
```

