# Lesson Structuring Board — LSB v0.1

Paste messy lesson notes → split into editable blocks → reorder → export clean lesson card.

---

## ⚠️ Node version requirement

This project targets **Node.js 16.x** on macOS 10.15+.

All dependencies are pinned to versions that run on Node 16:

| Package | Version | Why pinned |
|---|---|---|
| next | 14.2.29 | Last release supporting Node 16 |
| react / react-dom | 18.3.1 | Node 16 compatible |
| @prisma/client | 5.22.0 | Prisma 7 requires Node 18+ |
| prisma | 5.22.0 | Same |
| @prisma/adapter-libsql | 5.22.0 | Matches Prisma 5 |
| @libsql/client | 0.5.6 | Later versions use Node 18 fetch API |
| puppeteer | 21.11.0 | Last version supporting Node 16 |
| tailwindcss | 3.4.x | Tailwind 4 requires Node 18+ |

---

## Setup

```bash
# 1. Install dependencies  (skip Puppeteer's Chromium download for now)
PUPPETEER_SKIP_DOWNLOAD=true npm install

# 2. Create the database and run migrations
npx prisma migrate dev --name init

# 3. Generate Prisma client  (migrate already runs this, but run again if needed)
npx prisma generate

# 4. Start the dev server
npm run dev
```

Open **http://localhost:3000**

---

## PDF export — Puppeteer Chromium

The PDF button uses Puppeteer server-side when a Chromium binary is available.
To install it:

```bash
npx puppeteer browsers install chrome
```

**If Chromium fails to install** (common on macOS 10.15 — Chromium requires macOS 10.15.7+),
the PDF button falls back gracefully: it opens a print-ready HTML page in a new browser tab.
Use **File → Print → Save as PDF** there.

---

## Folder structure

```
lsb/
├── app/
│   ├── api/
│   │   ├── blocks/
│   │   │   ├── [id]/route.ts      PATCH (update) / DELETE a block
│   │   │   ├── reorder/route.ts   PATCH — bulk reorder by array of IDs
│   │   │   └── route.ts           POST — create a new block
│   │   ├── export/
│   │   │   └── route.ts           GET ?lessonId=&format=html|md|json|pdf
│   │   └── lessons/
│   │       ├── [id]/route.ts      GET / PATCH / DELETE lesson
│   │       └── route.ts           GET list / POST create + optional rawText import
│   ├── globals.css                Tailwind v3 directives + CSS custom properties
│   ├── layout.tsx
│   └── page.tsx                   Server component — loads/creates lesson, renders Board
│
├── components/
│   ├── BlockCard.tsx              Draggable card (dnd-kit sortable)
│   ├── Board.tsx                  3-column layout + all client state
│   └── LessonCardPreview.tsx     Right-column preview + export buttons
│
├── lib/
│   ├── exporters.ts               toMarkdown / toJSON / toPrintHTML — no AI
│   ├── parser.ts                  importToBlocks / cleanFormatting / removeExactDuplicates — regex only
│   └── prisma.ts                  PrismaClient singleton (Prisma 5 + libsql adapter)
│
├── prisma/
│   ├── schema.prisma
│   ├── migrations/                Created on first migrate
│   └── dev.db                     SQLite file (created on first migrate)
│
├── types/
│   └── index.ts                   Block / Lesson / Section TypeScript types
│
├── .env                           DATABASE_URL=file:./prisma/dev.db
├── next.config.mjs
├── tailwind.config.ts
└── postcss.config.js              Tailwind v3 PostCSS setup
```

---

## What each button does

### Left column — Raw Input
| Button | Action |
|---|---|
| **↓ Import to Blocks** | Splits textarea by blank lines and bullets using regex. Guesses Intro/Core/Closing from keywords. Removes exact duplicate lines/blocks. Saves to DB. |
| **⊞ Clean Formatting** | Normalizes bullet chars → `-`, strips `#` headings, collapses 3+ blank lines, trims trailing spaces. Operates on textarea only. |
| **⊟ Remove Exact Duplicates** | Removes identical lines from textarea. Exact match only — no fuzzy matching. |

### Middle column — Blocks
| Control | Action |
|---|---|
| **⠿ drag handle** | Drag to reorder. Order saved to DB on drop. |
| **Section dropdown** | Reassign block to Intro / Core / Closing. |
| **Title field** | Edit in-place. Auto-saved after 600ms. |
| **Minutes field** | Integer. Auto-saved after 600ms. |
| **▴ / ▾** | Collapse or expand the body textarea. |
| **⊟ Split** | Splits block at first blank line. Creates new blocks for each part. |
| **⊕ Merge** | Merges block with the one immediately below it. |
| **+ Add Block** | Appends a blank block at the end. |
| **✕ Delete** | Removes block from DB. |

### Right column — Lesson Card
| Button | Output |
|---|---|
| **HTML** | Print-ready standalone `.html` file. |
| **Markdown** | `.md` structured by section. |
| **JSON Backup** | Full data export for re-import. |
| **PDF / Print** | Server PDF via Puppeteer, or browser print fallback. |

---

## Hard constraints (enforced in code)

- No AI / LLM calls anywhere in the app
- Parser is pure regex — `lib/parser.ts`
- Forbidden words (`maybe`, `suggest`, `recommend`, `consider`, `crux`, `peak`, `climax`, `dramaturgy`) trigger an error on import
- No chat UI
- All persistence is local SQLite
