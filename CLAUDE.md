# CLAUDE.md — Hello World Anforderungs-Tool (Learning Project)

> **How to use this file:**
> 1. Create an empty folder on your machine, e.g. `C:\Dev\hello-anforderungen`
> 2. Open that folder in **VS Code**
> 3. Save this file as `CLAUDE.md` in the folder root
> 4. Open **Claude Code** (terminal: `claude` command) inside this folder
> 5. Tell Claude: *"Read CLAUDE.md and walk me through it step by step. Stop after each phase so I can verify it works before moving on."*
> 6. Claude will read this file and execute it phase by phase, waiting for your confirmation between phases.

---

## Goal of this project

Build the **simplest possible web app** that demonstrates the full data flow:

```
Browser (Frontend)  <->  API (Backend)  <->  Database
```

The app will let you:
- Type a requirement title and description into a form
- Click submit -> it saves to the database
- See a list of all submitted requirements below the form
- Reload the page -> the list is still there (because it's in the database)

**That's it.** No login, no styling beyond basic readability, no extra features. The point is to *understand the data flow*, not to ship a product.

This uses the same tech stack we'll use for the real project, so everything you learn carries over.

---

## Tech Stack

| Layer | Technology | What it does |
|---|---|---|
| Frontend | **Next.js 14 + React + TypeScript** | The browser UI |
| Backend | **Next.js API Routes** | The server endpoints |
| Database | **PostgreSQL** | Where data is stored |
| ORM | **Prisma** | Translates JS code <-> database queries |
| Styling | Plain CSS (minimal) | Just enough to be readable |

Everything runs locally on your laptop. No cloud, no deployment.

---

## Prerequisites -- verify these BEFORE starting

Open a terminal in VS Code (`Ctrl + o` on German keyboard, or `View -> Terminal`) and run each command. If any fail, install that tool first.

```bash
node --version       # Should show v20.x or higher
npm --version        # Should show 10.x or higher
git --version        # Any recent version
psql --version       # Should show PostgreSQL 14+ (16 preferred)
```

### If something is missing, install it:

**Node.js 20 LTS** -> https://nodejs.org/ (download "LTS" installer)

**PostgreSQL 16** -> https://www.postgresql.org/download/windows/
- During install, **remember the password** you set for the `postgres` user. You'll need it.
- Default port is `5432` -- keep it.
- Install pgAdmin too (it comes bundled) -- useful for inspecting the database visually.

**Git** -> https://git-scm.com/downloads

**VS Code extensions to install:**
- "Prisma" by Prisma
- "ESLint" by Microsoft

---

## Phases -- Claude executes these in order, pausing between each

> **Instructions to Claude reading this file:**
> Execute each phase sequentially. After completing a phase, STOP and tell the user:
> *"Phase X complete. Please verify [specific thing], then say 'continue' to proceed."*
> Do NOT proceed to the next phase until the user confirms.
> Explain what each command and file does in plain language -- the user is learning.

---

### Phase 1 -- Initialize the Next.js project

**Goal:** Create the Next.js scaffold.

```bash
npx create-next-app@latest . --typescript --eslint --app --no-src-dir --no-tailwind --import-alias "@/*"
```

When prompted:
- "Would you like to use Turbopack?" -> **No**
- If asked to overwrite existing files (because CLAUDE.md is here) -> **Yes**, but immediately afterwards Claude must restore CLAUDE.md from git or recreate it.

**Better approach:** create the project in a subfolder and then move files up:
```bash
npx create-next-app@latest temp-init --typescript --eslint --app --no-src-dir --no-tailwind --import-alias "@/*"
# Then Claude moves contents of temp-init/ up one level and deletes temp-init/
```

**After this phase, the user should see** these new files/folders:
- `app/` (the frontend pages)
- `package.json` (lists dependencies)
- `tsconfig.json` (TypeScript config)
- `next.config.js` or `next.config.mjs`

**Verification step for user:**
```bash
npm run dev
```
Open http://localhost:3000 in browser. You should see the Next.js welcome page. Press `Ctrl+C` in terminal to stop.

> PAUSE. Confirm the welcome page loads before continuing.

---

### Phase 2 -- Set up PostgreSQL database

**Goal:** Create an empty database for this app to use.

Open a NEW terminal (keep the first one for the dev server later).

```bash
psql -U postgres
```

Enter the password you set when installing PostgreSQL.

Inside the `psql` prompt, run:

```sql
CREATE DATABASE hello_anforderungen;
\q
```

**What this does:** Creates an empty database called `hello_anforderungen`. We don't create tables yet -- Prisma will do that in the next phase.

**Verification:** Run `psql -U postgres -l` and confirm `hello_anforderungen` appears in the list.

> PAUSE. Confirm the database exists before continuing.

---

### Phase 3 -- Install and configure Prisma

**Goal:** Connect the app to the database and define the data model.

```bash
npm install prisma --save-dev
npm install @prisma/client
npx prisma init --datasource-provider postgresql
```

This creates:
- `prisma/schema.prisma` -- where we define our data model
- `.env` -- where the database connection string lives

**Edit `.env`:**

Replace the auto-generated `DATABASE_URL` line with:

```
DATABASE_URL="postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/hello_anforderungen?schema=public"
```

Replace `YOUR_POSTGRES_PASSWORD` with the actual password.

**Edit `prisma/schema.prisma`:**

Replace the entire file with:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Requirement {
  id          Int      @id @default(autoincrement())
  title       String
  description String
  status      String   @default("OPEN")
  createdAt   DateTime @default(now())
}
```

**What this defines:** A single table `Requirement` with id, title, description, status, and timestamp.

**Run the migration:**

```bash
npx prisma migrate dev --name init
```

This creates the table in PostgreSQL based on the schema.

**Verification:**
```bash
npx prisma studio
```
A browser tab opens at http://localhost:5555 showing your database. The `Requirement` table should be there, empty. Close it (Ctrl+C in terminal) when done.

> PAUSE. Confirm the table exists in Prisma Studio before continuing.

---

### Phase 4 -- Create the Prisma client helper

**Goal:** A single shared instance of the database client.

Create file `lib/prisma.ts`:

```typescript
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ log: ["query"] });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

**What this does:** Exports a single `prisma` object the rest of the app uses to talk to the database. The `log: ["query"]` setting prints every SQL query to the terminal -- great for learning what's happening under the hood.

> PAUSE. Confirm the file is created before continuing.

---

### Phase 5 -- Build the backend API

**Goal:** Two endpoints -- one to list requirements, one to create them.

Create file `app/api/requirements/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/requirements -> returns all requirements
export async function GET() {
  const requirements = await prisma.requirement.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(requirements);
}

// POST /api/requirements -> creates a new requirement
export async function POST(request: NextRequest) {
  const body = await request.json();

  if (!body.title || !body.description) {
    return NextResponse.json(
      { error: "Title and description are required" },
      { status: 400 }
    );
  }

  const created = await prisma.requirement.create({
    data: {
      title: body.title,
      description: body.description,
    },
  });

  return NextResponse.json(created, { status: 201 });
}
```

> PAUSE. Confirm the file is created before continuing.

---

### Phase 6 -- Build the frontend page

**Goal:** A page with a form (to submit) and a list (to display).

Replace the contents of `app/page.tsx` with:

```typescript
"use client";

import { useEffect, useState } from "react";

type Requirement = {
  id: number;
  title: string;
  description: string;
  status: string;
  createdAt: string;
};

export default function HomePage() {
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadRequirements() {
    const res = await fetch("/api/requirements");
    const data = await res.json();
    setRequirements(data);
  }

  useEffect(() => {
    loadRequirements();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const res = await fetch("/api/requirements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description }),
    });

    if (res.ok) {
      setTitle("");
      setDescription("");
      await loadRequirements();
    } else {
      alert("Failed to save requirement");
    }

    setLoading(false);
  }

  return (
    <main style={{ maxWidth: 600, margin: "2rem auto", padding: "0 1rem", fontFamily: "system-ui, sans-serif" }}>
      <h1>Hello Anforderungs-Tool</h1>
      <p>Submit a requirement, see it stored in the database.</p>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "2rem" }}>
        <input
          type="text"
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          style={{ padding: "0.5rem", fontSize: "1rem" }}
        />
        <textarea
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          rows={3}
          style={{ padding: "0.5rem", fontSize: "1rem" }}
        />
        <button type="submit" disabled={loading} style={{ padding: "0.5rem", fontSize: "1rem" }}>
          {loading ? "Saving..." : "Submit"}
        </button>
      </form>

      <h2>All Requirements ({requirements.length})</h2>
      {requirements.length === 0 ? (
        <p>No requirements yet. Submit one above.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0 }}>
          {requirements.map((r) => (
            <li key={r.id} style={{ border: "1px solid #ccc", padding: "1rem", marginBottom: "0.5rem", borderRadius: "4px" }}>
              <strong>#{r.id} -- {r.title}</strong> <em>({r.status})</em>
              <p style={{ margin: "0.25rem 0" }}>{r.description}</p>
              <small style={{ color: "#666" }}>{new Date(r.createdAt).toLocaleString()}</small>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
```

> PAUSE. Confirm the file is created before continuing.

---

### Phase 7 -- Run the app and watch the data flow

**Goal:** Run everything and observe.

```bash
npm run dev
```

Open http://localhost:3000.

**Try this experiment to really understand:**

1. Open the page. Open browser DevTools (`F12`) -> **Network** tab.
2. Reload the page. You'll see a request to `/api/requirements` -- click it, see the JSON response.
3. Submit a new requirement. Watch the Network tab:
   - One `POST` to `/api/requirements`
   - Then a `GET` to `/api/requirements`
4. Look at the **VS Code terminal** running `npm run dev`. You'll see the SQL queries Prisma is running.
5. Open a second terminal: `npx prisma studio`. Look at the `Requirement` table. The data is really there.
6. Stop the dev server (Ctrl+C). Restart it. Reload the page. **The data is still there** -- that's the database doing its job.

> PAUSE. Celebrate. You've built a full-stack app.

---

### Phase 8 -- Optional: explore further

Once the basic app works, here are small experiments to deepen understanding. Ask Claude to walk you through any of these:

- **Add a delete button** for each requirement (new `DELETE` endpoint, button in UI)
- **Add a status dropdown** to change OPEN -> IN_PROGRESS -> DONE (new `PATCH` endpoint)
- **Add input validation** -- minimum title length, max description length
- **Break something on purpose** -- stop PostgreSQL, see what error the app gives. Restart it, recover.
- **Look at the SQL** -- open `prisma/migrations/` and read the auto-generated SQL file. That's what Prisma created for you.

---

## Final folder structure

After all phases, the project should look like this:

```
hello-anforderungen/
+-- CLAUDE.md                       <- this file
+-- .env                            <- database password (DO NOT COMMIT)
+-- .gitignore
+-- package.json
+-- tsconfig.json
+-- next.config.js
|
+-- app/
|   +-- layout.tsx                  <- app shell (auto-generated)
|   +-- page.tsx                    <- the main UI we wrote
|   +-- api/
|       +-- requirements/
|           +-- route.ts            <- the backend endpoints we wrote
|
+-- lib/
|   +-- prisma.ts                   <- shared database client
|
+-- prisma/
|   +-- schema.prisma               <- data model
|   +-- migrations/                 <- auto-generated SQL
|
+-- node_modules/                   <- installed dependencies (ignored by git)
```

---

## What to take away from this project

After completing this, you should be able to explain in plain words:

1. **What is a frontend?** The code that runs in the browser (React components in `app/page.tsx`).
2. **What is a backend?** The code that runs on the server (API routes in `app/api/.../route.ts`).
3. **What is a database?** Persistent storage that survives restarts (PostgreSQL with the `Requirement` table).
4. **What is an ORM?** A translator between your JavaScript code and SQL (Prisma).
5. **What is the data flow?** Browser sends HTTP request -> Backend handles it -> Database is queried -> Response goes back to browser -> UI updates.
6. **Why are these separated?** Security (database password never reaches the browser), scalability (multiple users hit the same backend), and maintainability.

---

## Common issues and fixes

| Problem | Fix |
|---|---|
| `psql: command not found` | PostgreSQL bin folder isn't in PATH. Add it to system PATH. |
| Prisma can't connect to DB | Check `.env` password is correct. Check PostgreSQL service is running. |
| Port 3000 already in use | Another app is using it. Either stop that app or run `npm run dev -- -p 3001`. |
| `prisma migrate dev` fails | Database doesn't exist or password is wrong. Re-check phase 2 and the `.env` file. |
| Changes to `schema.prisma` don't take effect | Run `npx prisma migrate dev --name describe-change` after every schema edit. |
