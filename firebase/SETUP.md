# Little Stars Learning — secure setup (owner steps)

The new site no longer lists children publicly and no longer signs visitors in anonymously. Children sign in with a **Star Code + 6-digit PIN**. Each child is a Firebase Authentication email/password account (the PIN is the password; Firebase hashes it and rate-limits guesses — this site never stores a PIN). Admins are Firebase Auth users who also have a document `admins/<their uid>`.

This needs **no Cloud Functions, no paid plan and no new hosting** (Firebase free "Spark" plan is enough).

> **Nothing in this folder is deployed by GitHub Pages.** The rules in `firestore.rules` take effect only when *you* apply them. Until you do, children's data is protected only by whatever rules are in your project today.

## Status of verification
| Item | Status |
|---|---|
| Rules written | Yes — `firestore.rules` |
| Rules tested against the real Firestore rules engine | **No.** The Firebase emulator could not be downloaded in the sandbox where this was built. `tests/rules.test.mjs` is written but **has not been run**. |
| Rules deployed to your project | **No** (needs your login) |
| Site logic tested | Only against an in-memory stand-in for Firebase (simulated, not your real project) |

## One-time setup (do in this order)
1. **Backup is already made:** branch `backup/main-before-redesign-297dbea` holds the exact current production site.
2. **Firebase console → Authentication → Sign-in method:** make sure **Email/Password** is enabled (the admin login already uses it). Confirm **Settings → Authorized domains** includes `salishah22-cloud.github.io` (and `localhost` if you will run it locally).
3. **Make sure you have an admin account** (Authentication → Users). Copy its **User UID**.
4. **Firestore → Data → Start collection `admins`** → Document ID = that UID, add any field (e.g. `ok: true`). Only the console can create this document.
5. **Run the tests locally (strongly recommended before step 8):**
   `cd firebase && npm i -D @firebase/rules-unit-testing firebase firebase-tools && npx firebase emulators:exec --only firestore "node tests/rules.test.mjs"`
   Expect `29/29 passed`. If anything fails, do **not** publish the rules; tell me the output.
6. **Create secure logins for your existing children** (data is preserved): open the new site (after the merge in step 7, or locally with `python3 -m http.server` then `http://localhost:8000`), sign in as admin, and for each child press **Create login**. The page shows a Star Code and PIN **once** — write them down and give them to the family. The child's points and completed-task count are copied to the new record; the old record is set inactive (not deleted).
7. **Merge the Pull Request** (GitHub Pages then publishes the new site). The new site works with your current rules too, so there is no outage here.
8. **Apply the rules:** Firebase console → Firestore → Rules → paste `firestore.rules` → Publish (or `firebase deploy --only firestore:rules`). From this moment anonymous visitors can read nothing.
9. **Verify** (Rules Playground in the console, and the checklist below). Then disable **Anonymous** sign-in (Authentication → Sign-in method) — the new site does not use it.
10. **Restrict the web API key** (Google Cloud console → APIs & Services → Credentials) to HTTP referrers `https://salishah22-cloud.github.io/*`. It is a normal public web key, but restricting it is good practice.
11. Turn on **branch protection** for `main` (GitHub → Settings → Branches). It is currently unprotected.

## Verification checklist after step 8
- Open the site in a private window: the login screen shows **no names**.
- Wrong PIN → one generic message (it never says whether the code or the PIN was wrong).
- Child login → sees own points and tasks → submits a task → logs out → Back button / reload does **not** return to the child.
- Admin login → sees the request → approve → child's points rise.
- In the Rules Playground, a read of `children/<any id>` as *unauthenticated* and as *anonymous* must be **denied**.

## Known limits (be aware)
- **PINs are 6 digits** because Firebase requires at least 6 characters for a password. Protection comes from Firebase's rate-limiting, not PIN length.
- **PINs cannot be recovered or changed from the page** (that needs a server). "Reset login" creates a new Star Code + PIN and moves the child's points to it.
- The Star Code is an identifier, not a secret; the PIN is the secret. Do not put both on a visible poster.
- Session-only sign-in: closing the browser tab/window signs the person out.
- Per-child **local** progress (practice stars, pet, Special World writing) is stored in the browser under the child's id. After "Create login" a child starts with fresh local progress on that device (teacher points are kept online).
- Real Firebase end-to-end testing is the owner's step; this was not possible from the build sandbox.
