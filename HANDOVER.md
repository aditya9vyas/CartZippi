# CartZippi | Web project handover

**Target release** 2 January 2027 · **Last checkpoint** 31 December 2026 · **State** Development authorized

Read this file first when changing accounts or resuming work. Keep it as the single project record. The user prefers English for project communication.

## Resume here

- Development started by owner request. No scheduled restart.
- Completed work includes scope planning and this handover. Local Git branch `main` was initialized. The uncommitted `public/` folder contains an early generic HTML draft, two SVGs and a licensed font. The referenced CSS and JavaScript are absent. No runnable app, verified features, remote, deployment, tests or configured services yet. No project spending recorded.
- **Verified release milestones** 0 of 10. This count measures verified outcomes, not hours. All unchecked items below remain in scope.
- **Initial plan** Inspect Git status and files, then validate permitted price sources on a grocery item and an electronics variant across two PIN codes. Record source coverage, freshness, availability, fees, costs and gaps here. Establish a private GitHub checkpoint. Continue independent UI and shopping work if a provider is blocked.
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
