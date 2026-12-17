# Folio — Personal Thesis Workspace

A sleek, minimalist, local-first web app for managing your thesis or dissertation — built with React, TypeScript, Vite, and Tailwind CSS.

All of your notes, paper reviews, time logs, and thesis drafts are stored **locally on your computer** (`data/workspace.json` and `data/thesis-draft.pdf`) so your work stays private and persists across restarts and browsers.

## Features

- **Nested Folders with Custom Colors & Minimalist Icons**: Organize your work into nested subfolders across 5 specialized folder types:
  - **Paper Review**: Title, Author, Tags, Markdown Summary (Write / Split / Preview), plus **Completed** and **To Complete** reading sections.
  - **Meeting Log**: Date, Title, Attendees, Summary, and To Do.
  - **Guides**: Title and Markdown content for checklists, lab notes, and references.
  - **Deadlines & Tasks**: Title, Date, Subtitle, completion toggles, and countdown badges.
  - **TODOs**: Name, Estimated Time, Tags, Priority (`Low`, `Medium`, `High`, `Urgent`), and filters.
- **Obsidian-Style Knowledge Graph & Mind Map**:
  - Automatic connected graph linking notes by `#tags`, parsed authors, `[[wiki-links]]`, and custom Mind-Map links.
  - Switch between **Force Graph** and **Radial Mind Map** layouts, plus **1-Hop / 2-Hop Local Graph** focus.
  - Clickable `[[Wiki-Links]]` in Markdown, **Backlinks & Connections** panel, and **`Ctrl+K` / `Cmd+K` Quick Switcher**.
- **Visualizations & Vault Analytics**: Word counts, topic tag distribution, most-reviewed authors, workspace composition donut chart, tag co-occurrence matrix, and unlinked/orphan notes.
- **Time Worked & Time To Work**: Live focus timer, manual session logging, customizable total thesis hour goal, remaining hours progress bar, and automatic time summation from open TODOs.
- **Thesis Text Studio**:
  - **Write Sections**: Chapter-by-chapter serif writing canvas with word count goals, status tracking, and one-click `.md` export.
  - **Section Blueprint**: Plan what each section should include alongside target word counts.
  - **Current Draft PDF**: Upload and preview your compiled thesis PDF inline (stored on disk in `data/thesis-draft.pdf`).
- **Local-First Persistence & Backups**: Auto-saves atomically to `data/workspace.json` with rolling daily backups in `data/backups/`, plus manual JSON Export/Import.

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended)

### Install & Run

```bash
git clone <your-repo-url>
cd ThesisTool
npm install
npm run dev
```

Then open **http://127.0.0.1:5173/** in your browser.

On Windows, you can also double-click `start-thesis-tool.bat` after running `npm install` to launch the server and open your browser automatically.

## Privacy Note

Your personal thesis data is stored in the `data/` folder, which is ignored by `.gitignore` so it is never pushed to Git.
