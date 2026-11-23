# WordOra API reference

All paths start with `/api`. Requests that change data must be sent as JSON
(`Content-Type: application/json`). Login is a secure cookie, set by register and login.
Errors always look like `{ "message": "..." }` (validation errors also have `"field"`).

## Accounts  (`/api/auth`)
| Method | Path | Body | Notes |
|---|---|---|---|
| POST | /auth/register | fullName, email, password, username? | Signs in. Creates the Welcome document |
| POST | /auth/login | email, password, remember? | remember = 30 days |
| POST | /auth/logout | - | Clears the cookie |
| GET | /auth/me | - | Current user |
| PATCH | /auth/profile | fullName?, username? | At least one |
| PATCH | /auth/password | currentPassword, newPassword | Signs out other devices |
| POST | /auth/forgot-password | email | Same answer for every email. Link printed in the server window |
| POST | /auth/reset-password/:token | password | Link works once, 1 hour |
| DELETE | /auth/account | password | Deletes the account and ALL its documents, versions and settings |

## Documents  (`/api/documents`, login needed, own documents only)
| Method | Path | Body / query | Notes |
|---|---|---|---|
| GET | /documents | ?view=all\|recent\|starred\|trash &search= &sort= &limit= | No content in the list. Also returns counts |
| POST | /documents | title?, type?, content? | Create |
| POST | /documents/import | documents: [{title, type, content, starred, trashed, createdAt, modifiedAt, openedAt, page}] (1-100) | Imports files and the one-time browser import |
| GET | /documents/export/all | - | Everything as JSON (download all) |
| DELETE | /documents/trash | - | Empty the trash |
| DELETE | /documents/all | confirm: true | Delete every document |
| GET | /documents/:id | - | With content |
| PATCH | /documents/:id/title | title | Rename |
| PUT | /documents/:id/content | content, title?, autosave?, baseModifiedAt?, force? | Save. Not allowed in the trash. If baseModifiedAt is older than the saved version the answer is 409 with code "conflict" (use force: true to overwrite) |
| PATCH | /documents/:id/opened | - | Sets "last opened" |
| PATCH | /documents/:id/page | paper?, orientation?, margin?, scale? | Print setup |
| PATCH | /documents/:id/star | starred? | Without a value it switches |
| PATCH | /documents/:id/trash | - | |
| PATCH | /documents/:id/restore | - | |
| DELETE | /documents/:id | - | Forever. Only from the trash |
| POST | /documents/:id/duplicate | title?, content? | Save a copy |
| GET | /documents/:id/versions | - | History list |
| GET | /documents/:id/versions/:versionId | - | One version with content |
| POST | /documents/:id/versions/:versionId/restore | - | Saves the current state first |
| POST | /documents/:id/share | regenerate? | Read-only link |
| DELETE | /documents/:id/share | - | Turns the link off |

Sort values: `modified`, `opened`, `created`, `nameAsc`, `nameDesc`.
If `sort` is missing, the Recent view uses `opened` and other views use the user's saved default.

## Settings  (`/api/settings`)
| Method | Path | Body |
|---|---|---|
| GET | /settings | - |
| PATCH | /settings | any of: autoSave, defaultSort, editorFont, editorFontSize, showTips, printPaper, printOrientation |

## Public
| Method | Path | Notes |
|---|---|---|
| GET | /shared/:token | Title and content of a shared document. No login |
