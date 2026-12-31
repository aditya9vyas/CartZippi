# CartZippi | Web project handover

**Target release** 2 January 2027 · **Last checkpoint** 31 December 2026 · **State** Development authorized

Read this file first when changing accounts or resuming work. Keep it as the single project record. The user prefers English for project communication.

## Resume here

- Development started by owner request. No scheduled restart.
- **Live beta with accounts** https://cartzippi-aditya9vyas.web.app — see latest deployment entry below on `main` in https://github.com/aditya9vyas/CartZippi (verified private). Hosting and Firestore rules deployed. No billing enabled or money spent. This is an initial web release, with all ten full milestones still needing some work.
- **Working now** Mandatory sign-in and private account lists, editable quantities and offline shelf price, Google Shopping and seven store search links, limited dated retailer prices and optional entries separated by PIN, delivery fees, trip budgets, shopping checklist, suggested basket split, bill reconciliation, purchase history and pantry, receipt photo OCR for English totals and optional editable item review, barcode photo decoding and product lookup, voice search on supported browsers, Hindi toggle, large text, manual target alerts, PWA sign-in shell, family copy/share, import and merge, recorded price charts, estimated refill cues and monthly savings summary.
- **Account setup** Email/password and Google enabled on Spark. The hosted Google prompt was verified without entering credentials. Live email account and family tests passed both on a local build and on the hosted site. A signed-in user may explicitly copy guest list names and quantities. Session sign-in is separate from browser guest storage. Guard against stale writes via revision checks. Only one active family list is supported. Shared items are editable by the group, so replacement responses are cooperative, not binding authorization.
- **Next step** Prioritize the live pricing feasibility check and physical device verification. Keep the Spark plan free. Restore VITE_FIREBASE, VITE_AUTH=enabled and VITE_GOOGLE=enabled in .env.local for a fresh checkout. Do not store API secrets in the repo.
- **Pricing blocker** No live data credentials. Validate a permitted feed with Amul Ghee 1L and a specific AirPods variant across 452001 and 452010. Include source time, variant, fees, delivery and stock. Never send provider secrets to the client. Links currently open retailer searches. PIN filters saved offers only, customers must check deliverability at each store. No automatic retailer feeds or monitoring.
- **Known gaps** Single offline store per list. Order cost settings are scoped per list and PIN. Legacy unscoped fees migrated to the previously selected PIN only. Large splits have a search limit and show a warning when reached. Short opaque URLs need manual titles. Refill cues use at least three past purchases and appear on opening the product. OCR requires initial network and a clear photo, handles basic English lines with a trailing decimal amount. Product rows are reviewed in a new list and quantities are not inferred. Review results manually. Verify real devices, GPS, language coverage, browser notifications, Hindi speech and PWA installation. Automatic conflict merging, family media, detailed group administration and background notifications remain. Recheck Google OAuth completion with a consenting tester. Guest data is accessible in the same browser profile.
- **Open risks** Full live pricing, delivery checks and alerts may exceed free quotas. No retailer coverage is confirmed. The date is a target, not evidence of completion. Report blockers and any incomplete acceptance checks explicitly.

## Scope and constraints

Build the responsive website and installable PWA, publish source to a private GitHub repository and deploy a working HTTPS site. Android packaging, signing and Google Play publication are separate work for the owner's second account. Do not start those tasks in this phase.

Target ₹0 operating cost. ₹500 is the total one-time ceiling, not spending authorization. Ask before any purchase or paid billing. No subscriptions, automatic paid upgrades or recurring expenses. Stop or degrade gracefully at free limits. Never commit tokens, credentials, real receipts, customer records or exact locations.

Proposed stack only, pending validation — React, TypeScript, Firebase Auth and Firestore, Cloudflare Pages and Workers. Keep keys server-side. Keep hosting and data ownership independent of the Codex login. Record actual choices, dependencies, environment variable names without values, setup commands and deployment steps here as they are established.

## Release checklist

Check each milestone only after implementation and testing. Track partial completion underneath it. All ten are requested by the target date.

- [ ] **1. Product and retailer search** Accept a name or supported product link. Match exact brand, variant, size and pack count. Target Amazon India, Flipkart, DMart Ready, BigBasket, JioMart, Blinkit, Zepto, Instamart and relevant specialist stores where permitted. Show source links, timestamps, stock, delivery estimates and all known fees. Distinguish estimates, unknowns and unavailable results. Never rank an unverified offer as a confirmed deliverable deal.
- [ ] **2. Location** Six-digit Indian PIN entry, skip, optional permission-based location lookup with editable PIN, saved delivery locations with consent and recalculation on change. Keep current store separate from home delivery. Explain third-party lookup and avoid retaining GPS coordinates.
- [ ] **3. Quick comparison** Optional shelf price and store after search, skip or disable prompt, edit later, multiple stores, quantities, normalized unit prices, final totals and savings in rupees and percent. Show transparent buy recommendations.
- [ ] **4. Accounts and privacy** Guest mode, email and Google sign-in, private histories, saved locations, wishlists and bills. Enforce ownership and explicit sharing on the server. Support history controls, export and deletion. Test access denial using two unrelated accounts and revoked members.
- [ ] **5. Pantry and planning** Save confirmed purchases until deleted. Keep price, quantity, brand, date, store and purchase frequency. Select previous items, add generic or new items, adjust quantities, reuse lists and move pending items forward. Include favourites and estimated budgets.
- [ ] **6. Shopping trips and baskets** Multiple trips, autosave, offline checklist, duplicate handling, budget and missing-item reminders. Compare the same full basket at each store, flag missing products and calculate hybrid alternatives with fees, minimums and discounts. Reconcile actual final bill against estimates. Save trip reports, savings dashboard and PDF export.
- [ ] **7. Family Hub** Invitation-only groups, roles, expiring invitations and revocation. Send lists to one person or the group, merge into a trip, live updates, shared pantry, assignments and notifications. Include product messages, photos, voice notes, links, shared bills and replacement approvals. Keep private records separate. Test reconnects and conflicting edits.
- [ ] **8. Scanning and accessibility** Barcode scanning, receipt OCR with editable review before saving, camera denial fallback, English and Hindi UI, voice search, simple mode with large controls, readable contrast and keyboard navigation.
- [ ] **9. Price tracking** Recorded price history, charts, target-price alerts with opt-in notification controls, discount context, repeat purchase reminders and best available recommendations. Label stale data. Verify quota and notification behaviour. Do not invent history.
- [ ] **10. Release** Responsive mobile and desktop layouts, installable PWA, offline lists, GitHub source, HTTPS deployment and production smoke tests. Test Android Chrome, iPhone and iPad Safari, desktop Chrome, Edge, Firefox and Safari where available. Record physical devices separately from emulators and untested environments.

Earlier ideas for later review include AI shopping guidance and image-based product recognition. Keep them separate from the required barcode and receipt scanning.

## Checkpoint procedure for every session

1. Read this file, inspect local changes and Git history, and reconcile any work completed since the previous note. Preserve unfinished edits. A quota interruption may happen before a final update.
2. Update this same file after each meaningful change and before a planned stop. Record partially completed items as well as tested results. Keep the latest state and next action at the top.
3. Append a dated log entry with completed work, changed files, checks and outcomes, outstanding bugs, blockers, remaining work, exact next step and latest known code commit. Record whether changes are local or pushed. Keep a safe Git checkpoint and verify the remote when authorized.
4. Before switching accounts, verify the latest files and this handover are saved. On the same Mac, reopen the existing Project2 folder. On a new machine, clone the private repository and restore credentials separately. Do not assume chat history transfers.
5. At release, record the repository and live URLs, revision, actual device coverage, test results, known limitations and remaining work. For the later Android owner, document web build commands, auth redirects, camera and notification dependencies, offline behaviour and backend configuration without secrets.

## Work log

### 31 December 2026 — Planning checkpoint
- Inspected the initial draft and Git state. Created HANDOVER.md only in this session's documentation step. No application tests run. No Git commits or remote at inspection.
- Remaining work covers all ten milestones. Await start authorization, then perform the pricing feasibility checks above.

### Development started
- Initial checkpoint c05158d pushed to private https://github.com/aditya9vyas/CartZippi. React/Vite, Firebase, ZXing and Tesseract installed. npm test passed three calculation tests. Pricing validation blocked by missing SerpApi credentials and retailer feeds. No live quotes verified for any PIN. Implement manual comparison and store links.
- React UI work in progress in src/main.jsx. Local price entry, fee and basket handling, lists, OCR and barcode components written. Firebase project cartzippi-aditya9vyas and Mumbai database created. Private web SDK config sourced via Firebase CLI into ignored .env.local. Next connect cloud accounts and verify UI.
- Guest release candidate built. npm run build, npm test and node tests/browser.mjs passed (Chrome 1366,390,320 including offline reload, Hindi, import, checkout). Fixed lost selected list on reload. Local Firestore emulator privacy and invite tests passed via npx firebase emulators:exec --only firestore --project demo-cartzippi 'node tests/rules.mjs'. npm audit --omit=dev found no vulnerabilities. No physical device tests yet.
- Identity Platform API refused free initialization. Billing remains off. Use Firebase Console Authentication Get started, enable free Email/Password then set VITE_AUTH=enabled, separately enable Google then VITE_GOOGLE=enabled. Do not switch to a billed plan. Account modules are gated until verified. Guest checklist transfer via share/copy and paste is available.

### 31 December 2026 — Live guest beta
- Deployed code 12d688f to free Firebase Hosting. Firestore access rules deployed. Repository visibility verified PRIVATE. Production tests passed at 1366, 390 and 320 CSS px including saved PIN, fees, price comparison, checkout, pantry, checklist transfer, language switch and offline reload. Synthetic receipt total and EAN-13 tested in Chrome. Physical device coverage remains outstanding.
- Rebuild using Node 26, npm ci, npm run dev or npm run build. prepare.js copies local Tesseract assets. For auth-enabled builds restore VITE_FIREBASE in ignored .env.local with the single-line JSON web SDK configuration from Firebase project settings. Auth flags are described above. Guest builds do not need credentials.
- Run npm test, npm run build and node tests/browser.mjs locally. For live tests run SITE=https://cartzippi-aditya9vyas.web.app node tests/browser.mjs and SITE=https://cartzippi-aditya9vyas.web.app node tests/scans.mjs. Chrome must be installed. Use npx firebase deploy --only hosting,firestore:rules --project cartzippi-aditya9vyas after tests. Check git status and latest origin/main before resuming. No Play Store work started.

### 31 December — Second development session
- Five core tests passed after scoping delivery costs per PIN and adding bounded minimum-aware basket allocation. Account settings still require owner sign-in to Firebase console. Added two-browser account and family integration test with demo-only emulators. Initial emulator test caught missing Auth emulator configuration. Verify before publishing.

- Fixed Firestore writes without a PIN and waiting for confirmed group membership. npm run test:family passed in isolated local Auth and Firestore emulators with two synthetic browser accounts, live collection, item addition, revocation, and logout. Production auth remains disabled pending Google sign-in to the Firebase console.
- Added family list merge, amount and savings summary by month, shelf price history by pack, refill cues and editable English OCR line review. Unit tests (8), local Chrome tests (1366, 390, 320), synthetic EAN-13 and receipt tests passed. Production verification pending.

### 31 December 2026 — Second deployment verified
- Live guest site https://cartzippi-aditya9vyas.web.app now serves source f9d5727. Private GitHub origin/main updated. Browser tests passed on the public URL at 1366, 390 and 320 px, including family merge, savings, price history and offline reload. Barcode and reviewed OCR line items through checkout passed with synthetic images.
- npm run test:family passed including expired invite denial, unauthorized invite creation denial, disconnected member reconnecting after a new item was added, revocation and logout. These tests use the emulator only. No real user data or billing involved.
- Next task is Google owner sign-in to the Firebase console, then free email/password and Google provider configuration. Do not request a password or OTP in chat. Keep VITE_AUTH and VITE_GOOGLE disabled until respective providers are connected and tested. Monitor the private account document size and add multi-device conflict handling before broad release. Live retailer data and automated price alerts remain blocked by absent provider integration. No Play Store work.

### 31 December 2026 — Production authentication
- Owner authorized the signed-in Firebase Gmail as the user-visible support email. Enabled Google and Email/Password via the Firebase Console and confirmed Spark at $0/month. Configured VITE_AUTH=enabled and VITE_GOOGLE=enabled locally. Keep .env.local out of Git.
- Built password reset, guest-list copy (names/quantities only), private revision checks, account deletion with reauthentication, and separate session-scoped login. Added tests/accounts.mjs. Both emulator and local preview against live Firebase passed creation, guest separation, private restore, two-person family sync, member removal, sign-out and account deletion. The two synthetic production users were removed. Publish and verify hosted provider screen next.

- Hosted authentication release fe30444 deployed with regression tests passing at 320/390/1366 widths plus OCR and barcode. Google sign-in reached its email-or-phone prompt. Added optional member nicknames, shared item quantity, notes, assignments and proposed alternatives. Local nickname isolation and two-user collaboration tests passed. VITE_AUTH and VITE_GOOGLE enabled. Firebase Console support address approved by owner.

### 31 December 2026 — Hosted accounts and family release
- Live revision d40214b at https://cartzippi-aditya9vyas.web.app and private GitHub. Both hosting and rules deployed. Test with npm run test:family for local-only isolated emulators. Hosted opt-in smoke check CZ_HOSTED=yes CZ_PRODUCTION_SMOKE=yes node tests/accounts.mjs creates two temporary email/password accounts and removes them. Hosted run passed guest isolation, explicit guest copy, restore on login, invitation, nickname, assignment, item collection, replacement approval, revocation, ending the group and deleting both accounts. No test users left from either production run.
- Google provider enabled. node tests/google.mjs confirmed the hosted account prompt only. Actual Google authorization, recovery email delivery, physical iPhone/Android testing and push notifications remain unverified. Emulator test also confirmed stale private writes are blocked. Users should export local changes before reloading after a conflict. Private account data currently fits in a single Firestore document, so plan pagination before broad roll-out. Guest storage is local and visible in the same browser profile.
- Family quick start: sign in on each device. Owner selects a list, opens Family, starts sharing and sends the 24-hour single-use code privately. Other signed-in member opens Family and joins. Members choose nicknames and use Details for assignment or proposing alternatives. One group list at a time. No photo/voice attachments or automated push yet. Automatic live retailer data, PIN verification and background price alerts remain outstanding. Still ₹0 expenditure.

### 31 December — Login-first update
- Owner now requires login on open, superseding guest mode. No guest entry. Authentication must succeed and profile loading must complete before App mounts. Session stays valid in the same tab on refresh. Fresh visits require internet to verify the private profile. Legacy guest lists remain available for explicit import after login. Navigation requests check the network before falling back to the installed shell.
- npm run test:app passed rule, account, family, responsive shopping and scan tests in local emulators. node tests/login.mjs passed initial, direct and offline signed-out visits at 1366/390/320. Next integrate automatic barcode and name pricing instead of manual online data entry.

### 31 December — Barcode comparison checkpoint
- Sign-in is required on fresh opens. Previous guest builds may need a hard reload. No paid service enabled.
- Search or scan 8901765126122 for Hauser Germany XO Ball Pen. Single blue pen ₹10 at 900cart and five pens ₹50 at Topperskit in the Dec 31 snapshot. Switching packs clears the price entered for the previous pack. A Flipkart 10-pack search result is separate from basket totals. Exact savings depend on fees, colour, pack and delivery eligibility. Google Shopping and Amazon open searches.
- Run npm run prices with network access before rebuilding to refresh the two supported retailers. Inspect src/prices.json and confirm listing details before publishing. The script only covers this one pen model. Flipkart reference is separate in src/main.jsx. No scheduled refresh or live marketplace lookup. Unknown barcodes go to Open Products, Food and Beauty Facts for product identification only. Photo decoding stays on device.
- Next priority is a permitted price feed for broad automated Google Shopping, Amazon India and Flipkart coverage with PIN verification. Keep secrets server-side and obtain owner approval before costs. Never treat missing data as free. Test on physical devices.
- Ten unit tests passed. Emulator tests covered access rules, account isolation, family, receipt and barcode. The new pen comparison was exercised at 1366, 390 and 320 pixels.
