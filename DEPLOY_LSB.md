# LSB Deployment Automation Script
# Voor gebruik met Claude Code

## OVERVIEW
This script automates the LSB app deployment from local SQLite to production-ready Postgres with authentication.

**Total automation: ~60%**
**Your manual steps: 4 browser UI actions**
**Estimated time: 3 hours (vs 6 hours manual)**

---

## PHASE 1: CODE PREPARATION (Automated)

### Task 1.1: Update Prisma Schema for Postgres

**FILE:** `prisma/schema.prisma`

**CHANGE:**
- Change `provider = "sqlite"` to `provider = "postgresql"`
- Change `url = env("DATABASE_URL")` to `url = env("POSTGRES_PRISMA_URL")`
- Change all `Int` IDs to `String` with `@default(cuid())`

**SPECIFIC CHANGES:**

```prisma
// BEFORE
datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model Lesson {
  id        Int      @id @default(autoincrement())
  title     String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  blocks    Block[]
}

model Block {
  id       Int     @id @default(autoincrement())
  lessonId Int
  lesson   Lesson  @relation(fields: [lessonId], references: [id], onDelete: Cascade)
  title    String
  body     String  @default("")
  minutes  Int     @default(0)
  section  String  @default("core")
  order    Int
}

// AFTER
datasource db {
  provider = "postgresql"
  url      = env("POSTGRES_PRISMA_URL")
}

model Lesson {
  id        String   @id @default(cuid())
  userId    String
  title     String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  blocks    Block[]

  @@index([userId])
}

model Block {
  id       String  @id @default(cuid())
  lessonId String
  lesson   Lesson  @relation(fields: [lessonId], references: [id], onDelete: Cascade)
  title    String
  body     String  @default("")
  minutes  Int     @default(0)
  section  String  @default("core")
  order    Int
}
```

**VERIFY:** Run `npx prisma format` to check syntax

---

### Task 1.2: Update TypeScript Types

**FILE:** `types/index.ts`

**CHANGE:** All ID fields from `number` to `string`

```typescript
// BEFORE
export interface Block {
  id: number;
  lessonId: number;
  title: string;
  body: string;
  minutes: number;
  section: "intro" | "core" | "closing";
  order: number;
}

export interface Lesson {
  id: number;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  blocks: Block[];
}

// AFTER
export interface Block {
  id: string;
  lessonId: string;
  title: string;
  body: string;
  minutes: number;
  section: "intro" | "core" | "closing";
  order: number;
}

export interface Lesson {
  id: string;
  userId: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  blocks: Block[];
}
```

---

### Task 1.3: Install Clerk Dependencies

**RUN:**
```bash
npm install @clerk/nextjs
```

**VERIFY:** Check package.json includes `"@clerk/nextjs": "^5.0.0"` (or latest)

---

### Task 1.4: Create Clerk Provider

**CREATE FILE:** `app/providers.tsx`

```typescript
'use client'

import { ClerkProvider } from '@clerk/nextjs'

export function Providers({ children }: { children: React.ReactNode }) {
  return <ClerkProvider>{children}</ClerkProvider>
}
```

---

### Task 1.5: Update Root Layout

**FILE:** `app/layout.tsx`

**ADD:** Clerk provider wrapper

```typescript
import { Providers } from './providers'
import './globals.css'

export const metadata = {
  title: 'Lesson Structuring Board',
  description: 'Turn messy lesson notes into structured lesson plans',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
```

---

### Task 1.6: Add Authentication to Main Page

**FILE:** `app/page.tsx`

**REPLACE ENTIRE FILE:**

```typescript
import { SignInButton, SignedIn, SignedOut, UserButton } from '@clerk/nextjs'
import { auth } from '@clerk/nextjs'
import { prisma } from "@/lib/prisma"
import Board from "@/components/Board"
import type { Lesson } from "@/types"

export const dynamic = "force-dynamic"

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">
            Lesson Structuring Board
          </h1>
          <div>
            <SignedOut>
              <SignInButton mode="modal">
                <button className="px-4 py-2 bg-black text-white rounded-md hover:bg-gray-800 transition">
                  Sign In
                </button>
              </SignInButton>
            </SignedOut>
            <SignedIn>
              <UserButton afterSignOutUrl="/" />
            </SignedIn>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main>
        <SignedOut>
          <div className="max-w-3xl mx-auto px-6 py-16 text-center">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Transform messy lesson notes into structured plans
            </h2>
            <p className="text-lg text-gray-600 mb-8">
              Sign in to start organizing your lessons with the Lesson Structuring Board.
            </p>
            <SignInButton mode="modal">
              <button className="px-6 py-3 bg-black text-white rounded-md hover:bg-gray-800 transition text-lg">
                Get Started Free
              </button>
            </SignInButton>
          </div>
        </SignedOut>

        <SignedIn>
          <BoardContent />
        </SignedIn>
      </main>
    </div>
  )
}

async function BoardContent() {
  const { userId } = auth()
  
  if (!userId) {
    return <div className="p-8 text-center">Authentication required</div>
  }

  let lesson = await prisma.lesson.findFirst({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: { blocks: { orderBy: { order: "asc" } } },
  })

  if (!lesson) {
    lesson = await prisma.lesson.create({
      data: { 
        userId,
        title: "My First Lesson" 
      },
      include: { blocks: true },
    })
  }

  return <Board initialLesson={lesson as unknown as Lesson} />
}
```

---

### Task 1.7: Create Environment Template

**CREATE FILE:** `.env.example`

```bash
# Database (from Vercel Postgres)
POSTGRES_PRISMA_URL="postgresql://..."

# Clerk Authentication (from clerk.com)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
```

---

### Task 1.8: Update .gitignore

**FILE:** `.gitignore`

**ENSURE THESE LINES EXIST:**
```
.env.local
.env
dev.db
prisma/dev.db
```

---

### Task 1.9: Create Middleware for Protected Routes

**CREATE FILE:** `middleware.ts` (in project root)

```typescript
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isPublicRoute = createRouteMatcher(['/sign-in(.*)', '/sign-up(.*)'])

export default clerkMiddleware((auth, request) => {
  if (!isPublicRoute(request)) {
    auth().protect()
  }
})

export const config = {
  matcher: [
    // Skip Next.js internals and all static files
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
}
```

---

### Task 1.10: Git Commit Changes

**RUN:**
```bash
git add .
git commit -m "Prepare LSB for production: Postgres + Clerk auth"
```

**VERIFY:** Run `git status` - should show clean working tree

---

## 🛑 CHECKPOINT 1: Manual Browser Steps Required

### YOU MUST DO (15 minutes):

#### Step A: Create GitHub Repository
1. Go to github.com
2. Click "+" → "New repository"
3. Name: `lsb-production`
4. Public or Private (your choice)
5. Click "Create repository"
6. **COPY** the repository URL (looks like: `https://github.com/USERNAME/lsb-production.git`)

#### Step B: Create Vercel Account + Database
1. Go to vercel.com
2. Sign up with GitHub
3. Click "Storage" → "Create Database"
4. Choose "Postgres"
5. Name: `lsb-db`
6. Region: Europe West (or closest to you)
7. Click "Create"
8. **COPY** the `POSTGRES_PRISMA_URL` from the `.env.local` tab

#### Step C: Create Clerk Account
1. Go to clerk.com
2. Sign up (free)
3. Create application: "LSB Production"
4. Enable: Google social login
5. Go to "API Keys"
6. **COPY** both:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - `CLERK_SECRET_KEY`

#### Step D: Create .env.local File
Create this file with the values you copied:

```bash
POSTGRES_PRISMA_URL="postgresql://default:xxxxx@xxxxx.eu-central-1.aws.neon.tech/verceldb?sslmode=require"
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_xxxxx"
CLERK_SECRET_KEY="sk_test_xxxxx"
```

**TELL ME:** "Done with manual steps" when ready

---

## PHASE 2: GIT & DEPLOYMENT (Automated)

### Task 2.1: Push to GitHub

**RUN:**
```bash
# Add GitHub remote (USE YOUR REPO URL FROM CHECKPOINT 1)
git remote add origin https://github.com/USERNAME/lsb-production.git

# Push to GitHub
git branch -M main
git push -u origin main
```

**VERIFY:** Check GitHub - code should be there

---

### Task 2.2: Test Locally with Postgres

**RUN:**
```bash
# Generate Prisma client
npx prisma generate

# Push schema to database
npx prisma db push

# Start dev server
npm run dev
```

**VERIFY:** 
- Open localhost:3000
- Sign in button appears
- Can click through to Google login
- After login, see the Board

**IF ERRORS:** Debug and fix before proceeding

**WHEN WORKING:** Stop server (Ctrl+C)

---

### Task 2.3: Commit Working State

**RUN:**
```bash
git add .
git commit -m "Verified: Postgres + Clerk working locally"
git push
```

---

## 🛑 CHECKPOINT 2: Vercel Deployment (Manual + Automated)

### YOU MUST DO (10 minutes):

#### Step A: Connect Vercel to GitHub
1. Go to vercel.com dashboard
2. Click "Add New..." → "Project"
3. Import your `lsb-production` repository
4. **DON'T** click Deploy yet!

#### Step B: Add Environment Variables
In Vercel project settings:

1. Click "Environment Variables"
2. Add these 3 variables (copy from your .env.local):
   - Name: `POSTGRES_PRISMA_URL`
     Value: `postgresql://default:...`
     Environments: ✅ Production, ✅ Preview, ✅ Development
   
   - Name: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
     Value: `pk_test_...`
     Environments: ✅ Production, ✅ Preview, ✅ Development
   
   - Name: `CLERK_SECRET_KEY`
     Value: `sk_test_...`
     Environments: ✅ Production, ✅ Preview, ✅ Development

3. Click "Save" on each

#### Step C: Configure Clerk Redirect URLs
1. Go to clerk.com dashboard
2. Your LSB app → "Paths"
3. Add these URLs (replace YOUR-APP with your Vercel URL):
   - Sign-in URL: `https://YOUR-APP.vercel.app/sign-in`
   - Sign-up URL: `https://YOUR-APP.vercel.app/sign-up`
   - After sign-in: `https://YOUR-APP.vercel.app`
   - After sign-up: `https://YOUR-APP.vercel.app`

#### Step D: Deploy
1. Back in Vercel
2. Click "Deploy"
3. Wait 2-3 minutes

**TELL ME:** Your Vercel deployment URL when ready

---

## PHASE 3: VERIFICATION (Automated)

### Task 3.1: Test Production Deployment

**I WILL:**
1. Open your Vercel URL
2. Click "Sign In"
3. Attempt Google login
4. Test creating a lesson
5. Test all features (import, blocks, export)

**REPORT:**
- ✅ What works
- ❌ What's broken
- 🔧 What needs fixing

---

### Task 3.2: Fix Any Deployment Issues

**IF ISSUES FOUND:**
- Review Vercel build logs
- Check error messages
- Fix code
- Push to GitHub (auto-redeploys)
- Re-test

**ITERATE** until everything works

---

## PHASE 4: FINAL POLISH (Automated)

### Task 4.1: Add Production Metadata

**FILE:** `app/layout.tsx`

**UPDATE metadata:**
```typescript
export const metadata = {
  title: 'Lesson Structuring Board | Ubuntu Systems',
  description: 'Transform messy lesson notes into structured, professional lesson plans. Built for educators and workshop facilitators.',
  keywords: 'lesson planning, education tools, workshop design, teaching resources',
}
```

---

### Task 4.2: Create README

**CREATE FILE:** `README.md`

```markdown
# Lesson Structuring Board

Transform messy lesson notes into structured, professional lesson plans.

## Features

- 📝 Import raw text and auto-structure into blocks
- 🎯 Organize lessons into Intro / Core / Closing sections
- ⏱️ Track timing for each block
- 🔄 Drag & drop to reorder
- 📤 Export to HTML, Markdown, JSON, or PDF
- 👤 User authentication with Google
- ☁️ Cloud-saved lessons

## Tech Stack

- Next.js 14
- Prisma + PostgreSQL
- Clerk Authentication
- Tailwind CSS
- dnd-kit

## Live App

🔗 [lessonboard.vercel.app](https://YOUR-APP.vercel.app)

## Development

```bash
npm install
npx prisma generate
npm run dev
```

## License

Proprietary - All rights reserved
```

---

### Task 4.3: Final Commit

**RUN:**
```bash
git add .
git commit -m "Production ready: metadata + README"
git push
```

---

## ✅ DEPLOYMENT COMPLETE!

Your LSB is now:
- ✅ Live at YOUR-APP.vercel.app
- ✅ Has Google authentication
- ✅ Uses Postgres database
- ✅ Saves per-user lessons
- ✅ Production-ready

---

## NEXT STEPS

### For Gumroad Launch:
1. Test the live app thoroughly
2. Record a 5-min demo video (screen recording)
3. Take screenshots for Gumroad page
4. Create product listing (see GUMROAD_SETUP.md)

**Ready to sell!** 🚀

---

## TROUBLESHOOTING

### "Clerk redirect mismatch"
- Check Clerk dashboard → Paths
- Ensure URLs match your Vercel deployment

### "Database connection error"
- Check POSTGRES_PRISMA_URL in Vercel
- Ensure database is running in Vercel Storage

### "Build failed"
- Check Vercel deployment logs
- Common: missing environment variables

### Need help?
Paste the error message and I'll debug it.

---

**Total Time Saved:** ~3 hours
**Your Involvement:** 4 manual UI steps + verification
**Automation:** All code changes, git operations, testing
