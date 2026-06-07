---

### 📂 Repository: Relational Data Architecture (`transactional-ledger`)
Save the following markdown block directly as `README.md` in your **Relational Data Architecture** folder:

```markdown
# Transactional Ledger Infrastructure (`transactional-ledger`)

A strict, ACID-compliant ledger data architecture optimized for transactional integrity. This environment implements multi-table indexes and declarative relational schemas using Prisma ORM to scale database read/write queries without execution deadlocks.

## 📐 Architecture Topology

```mermaid
erDiagram
    MERCHANT_ACCOUNT ||--o{ TRANSACTION : "Executes Ledger Postings"
    MERCHANT_ACCOUNT {
        string id PK
        string legalName "Indexed Search Vector"
        decimal ledgerBalance "Precise Decimal 18-4 notation"
        datetime createdAt
    }
    TRANSACTION {
        string id PK
        string merchantId FK
        decimal amount "Precise monetary value"
        enum FlowDirection "CREDIT | DEBIT"
        enum ExecutionStatus "PENDING | SETTLED | REJECTED"
        datetime completedAt
    }

🛠️ System Stack & Core Dependencies
Database Management System: PostgreSQL Extended Stack

Object-Relational Mapper: Prisma ORM Engine

Integration Layer Runtime: Node.js v20+ / TypeScript Schema Matrix

📂 File Directory Structure
transactional-ledger/
├── prisma/
│   ├── schema.prisma       # Database topology modeling, index optimizations, and enums
│   └── seed.ts             # Performance stress testing data population loops
├── package.json
└── README.md

🚀 Setup & Declarative Relational Synchronization
1. Workspace Inception
mkdir transactional-ledger && cd transactional-ledger
npm init -y
npm install prisma @prisma/client typescript @types/node ts-node
npx prisma init --datasource-provider postgresql

2. Apply Relational Models
Update your auto-generated schema in prisma/schema.prisma with our compound indexing topology definition.

3. Push and Compile Schema Mutations
Configure your operational local database environment endpoint within your .env parameters file, then trigger the mapping migration pipeline:
# Push database changes and compile the client engine automatically
npx prisma migrate dev --name init_ledger_core

