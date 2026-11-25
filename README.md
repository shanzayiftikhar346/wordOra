# WordOra

WordOra is a document and spreadsheet editor that runs in the browser. You write documents
with a ribbon like Microsoft Word, put spreadsheets with formulas inside them, save documents
in your account, share them with a link, and export them.

You can use WordOra without an account (as a **guest**) or with one:

| | Guest | Signed in |
|---|---|---|
| Where documents are kept | In this browser only (local storage) | On the WordOra server (MongoDB) |
| Available on other devices | No | Yes |
| Sharing links and server-side version history | No | Yes |

Guest documents are not copied to the server automatically. After you sign in, the dashboard
offers to import the guest documents of that browser.

## What is in it

- **Documents:** rich text editing (Quill 2), ribbon tabs, tables, images, lists, page setup,
  headers and footers, find and replace, and autosave with a status next to the title.
- **Spreadsheets** inside a document: formulas, cell formatting and number formats, inserting
  and deleting rows and columns, sorting, filtering, CSV import and export, resizing by
  dragging its edges and corners (click its frame to select it), and ready-made
  templates (budget, expenses, attendance, grades, invoice, project tracker, inventory, sales).
- **File menu:** New, Open, Save, Save As (a copy in WordOra, or a download to your computer),
  Version history, Share, Export (DOCX, PDF), Print, Account.
- **Dashboard:** recent, starred and trashed documents, search, sorting, templates.
- **Accounts:** sign up, log in, password reset, settings.

Press `Ctrl + /` (`⌘ + /` on a Mac) in the editor for the keyboard shortcut list.

## Technology

- Frontend: React 19, Vite, Quill 2, React Router 7
- Backend: Node.js, Express 5, MongoDB (Mongoose)
- Login: password hashing, HTTP-only cookie, rate limiting on the login routes
- Documents are cleaned on the server (an HTML allow-list) before they are saved
- Export: `docx` for Word files, `html2pdf.js` for PDF

## Requirements

- Node.js 20 or newer (the project is tested with Node 22)
- A MongoDB database. A free MongoDB Atlas cluster works, or a local MongoDB

## Setup

```bash
# 1. Frontend packages (in the project folder)
npm install

# 2. Backend packages
cd server
npm install
cp .env.example .env     # then edit .env, see below
cd ..
```

### Environment variables (`server/.env`)

| Variable | What it is |
|---|---|
| `PORT` | Port of the API. Default `5001` (the frontend proxy expects this) |
| `NODE_ENV` | `development` or `production` |
| `MONGODB_URI` | Your MongoDB connection string |
| `JWT_SECRET` | A long random string used to sign login cookies |
| `CLIENT_ORIGIN` | Address of the website, `http://localhost:5173` in development |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Optional. Without them, password reset links are printed in the server terminal |

Make a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**Never commit `server/.env`.** It is listed in `.gitignore`. Only `server/.env.example`,
which has placeholder values, belongs in Git. If a real connection string or secret was ever
shared or committed, change the database password and the `JWT_SECRET`.

## Running it

Use two terminals.

```bash
# Terminal 1: the API (http://localhost:5001)
cd server
npm run dev

# Terminal 2: the website (http://localhost:5173)
npm run dev
```

The website sends every `/api` request to the API (see `vite.config.js`). Open
http://localhost:5173. Without the API running, guest mode still works, because it only
uses the browser.

## Commands

Frontend (project folder):

| Command | What it does |
|---|---|
| `npm run dev` | Start the website with hot reload |
| `npm run build` | Build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Check the code with ESLint |
| `npm test` | Run the automated tests: spreadsheet formulas, row/column operations, formats, templates and guest storage |

Backend (`server` folder):

| Command | What it does |
|---|---|
| `npm run dev` | Start the API and restart when files change |
| `npm start` | Start the API |
| `npm run test:sanitizer` | Check the HTML cleaning rules |
| `npm run test:api` | Smoke test of the API (needs the API and the database running) |

The API is described in [`server/API.md`](server/API.md).

## Production build

```bash
npm run build          # creates dist/
cd server
NODE_ENV=production npm start
```

Serve `dist/` from a web server and send `/api` to the Node API, or put both behind one
domain. Set `CLIENT_ORIGIN` to the address of the website, and use HTTPS so the login cookie
can be marked secure.

## Project layout

```
src/
  components/spreadsheet/   grid, formula engine, formats, row/column operations
  pages/                    Dashboard, Editor (ribbon, File menu), Login, Signup, Settings, Shared
  services/                 documentStore (guest browser storage or the API), sessions, settings
  utils/                    export (DOCX, PDF), print, notifications, helpers
server/
  src/                      Express app: routes, controllers, models, middleware
  scripts/                  sanitizer test and API smoke test
```

Documents are read and written through `src/services/documentStore.js`. It uses browser
storage for guests and the API for signed-in users, so the rest of the app does not need to
know which one is in use.

## Spreadsheet notes

- Formulas are read by a small parser in `formulaEngine.js`. They are never run as JavaScript.
- Supported functions: SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, ABS, ROUND, ROUNDUP, ROUNDDOWN,
  INT, MOD, POWER, SQRT, IF, AND, OR, NOT, IFERROR, COUNTIF, SUMIF, AVERAGEIF, CONCAT,
  CONCATENATE, LEFT, RIGHT, MID, LEN, TRIM, UPPER, LOWER, PROPER, TODAY, NOW, DATE, YEAR,
  MONTH, DAY.
- A sheet holds up to 200 rows and 52 columns.
- A spreadsheet is saved inside its document, as `data-wo-sheet` on the sheet element.

## Known gaps

- Spreadsheets live inside documents. There is no separate spreadsheet page yet.
- No XLSX import or export (CSV only), no charts, one worksheet per spreadsheet.
- Spreadsheet edits are not part of the editor's undo history.
- The editor and spreadsheet are not yet adapted for phone screens.
