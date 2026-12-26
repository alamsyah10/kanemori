# Working on Kanemori

Start with the behavior you want to change. For example, the field that selects an allocation belongs to the transaction form. The rule that determines how much money remains belongs to the ledger calculation. Those changes have different tests.

## Find the right file

| Task | Start here | Check |
| --- | --- | --- |
| Change startup, initial ledger selection or a startup error | [main.tsx](../src/main.tsx) | Personal and example ledgers reopen separately |
| Add a page or dialog | [navigation.ts](../src/app/navigation.ts), [App.tsx](../src/app/App.tsx), [AppShell.tsx](../src/app/AppShell.tsx) | Desktop tabs, mobile dock and the current pay period |
| Change a screen | [Dashboard](../src/pages/Dashboard.tsx), [Transactions](../src/pages/Transactions.tsx), [Calendar](../src/pages/Calendar.tsx) or [Reports](../src/pages/Reports.tsx) | [UI tests](../tests/ui.spec.ts) |
| Change an account or a purchase | [AccountForm](../src/accounts/AccountForm.tsx), [EntryForm](../src/transactions/EntryForm.tsx) | Save, reopen and delete a test record |
| Change a recurring edit | [editEntries.ts](../src/transactions/editEntries.ts) | [Entry editing tests](../tests/editEntries.test.ts) |
| Change an allocation or forecast | [domain.ts](../src/domain.ts) for the calculation, [BudgetPanel](../src/components/BudgetPanel.tsx) for display | [Domain tests](../tests/domain.test.ts) and both screens that display the allocation |
| Change a backup or import | [BackupSettings](../src/settings/BackupSettings.tsx), [storage.ts](../src/storage.ts), [excel.ts](../src/excel.ts) | Round-trip an old backup and test a failed import |
| Change Google sign-in or the file picker | [DriveConnection](../src/settings/DriveConnection.tsx) and [picker.ts](../src/sync/picker.ts) | [Two-account browser test](../tests/family.spec.ts) |
| Change synchronization | [useSync.ts](../src/sync/useSync.ts), [provider.ts](../src/sync/provider.ts), [merge.ts](../src/sync/merge.ts) | [Private sync](../tests/sync.test.ts) and [family sync](../tests/family.test.ts) |
| Change offline updates | [updates.ts](../src/updates.ts), [offline.mjs](../scripts/offline.mjs) | [Update tests](../tests/updates.spec.ts) with the production build |

## Trace one purchase

1. **Open the editor.** The dashboard and reports reuse the same budget panel. Its **Catat** button creates a draft with the allocation ID, account and category already selected.
2. **Edit the draft.** The form owns temporary input. The save handler calls `saveEntry` with the original list, draft and recurrence options. The function returns a new list. It has no UI or database dependency.
3. **Commit locally.** The app passes the edited book to `commit`. Storage validates the book, checks the saved revision inside the IndexedDB transaction and writes the next revision. The app closes the editor only after a successful save.
4. **Recalculate.** The app calls `overview(book, range)`. A linked expense reduces both cash and the remaining allocation. The same expense must affect available funds only once. Test this rule in the domain layer.
5. **Sync when connected.** The hook schedules work after local changes and pauses for edits. A connection error leaves the local book available for a retry.

## Design choices

### Build screens by composition

The app owns the selected page, the visible dialog and the current ledger. The shell renders navigation around its children. Each page owns its display state, such as a search filter or selected calendar day. Keep a new control with the feature that uses it. Move it into [components](../src/components) when a second screen needs the same behavior.

### Keep decisions separate from effects

Use plain TypeScript functions for calculations and edits. Pass dates and ledger values as inputs when testing a rule. React hooks own effects such as timers and browser listeners. Keep IndexedDB transactions in storage. The app needs a single place that can reject a stale write from another tab.

### Select a sync strategy at connection time

The [private Drive provider](../src/sync/drive.ts) and [family provider](../src/sync/family.ts) implement `SyncProvider`. Each supplies a polling interval and a `sync(local)` operation. The hook can use either one without checking its class.

| Provider | Interval while visible | Concurrent edits |
| --- | --- | --- |
| Private Drive | 60 seconds | Surface competing snapshots for review |
| Family | 30 seconds | Merge independent records against the common snapshot and surface conflicts |

The family provider checks the Google document revision before writing. A merged book is committed locally before the next upload. Keep these steps in order so an interrupted upload can resume. The settings components handle connection prompts, import previews and user choices.

## Review a change

- Run `npm ci` on a clean checkout. Run `npm test`, then `npm run build`. Install Chromium once with `npx playwright install chromium` and run `npm run test:browser`. The browser suite serves the contents of the most recent build.
- For a narrow change, run a focused test first. For example, `npm test -- tests/editEntries.test.ts` exercises recurrence rules.
- CSS follows the import order in [style.css](../src/style.css). Check both viewport sizes if a selector or its order changes.
- Document any schema change and how older JSON backups, linked family ledgers and offline clients will behave. Use fictional data in tests.
- Keep a structural change separate from a change in accounting behavior. The [roadmap](../ROADMAP.md) includes the late-payment case that still needs a product decision.
