# Kanemori roadmap

Kanemori helps a household answer two questions. How much can we spend before payday? Will each account cover its next payment?

We keep the app usable offline on a phone or laptop. A personal ledger works without an account. Two people can share a ledger through their own Google accounts. The baseline setup requires no paid backend.

## Completed · Make the code easier to change

The [architecture guide](docs/architecture.md) describes A1 through A4. The [CI workflow](.github/workflows/ci.yml) implements A5. Keep structural changes and changes to financial rules in separate pull requests.

| Work | Completion check |
| --- | --- |
| A1 · Split the application shell and pages | The entry point loads the ledger and mounts React. An engineer can edit one page without reading the other three. |
| A2 · Separate form rendering from transaction edits | Recurring edits and deletions are testable without React. An edit to future plans leaves completed payments alone. |
| A3 · Give sync providers a common contract | Personal and family sync keep their own polling intervals. Settings, import and export can change independently of the sync loop. |
| A4 · Organize styles and document the code | An engineer can find the styles for an allocation, trace a save from form to storage and run the relevant tests. |
| A5 · Automate pull request checks | A clean checkout runs type checks, unit tests, a production build and browser tests with simulated Google APIs. No credentials or deployment permissions are required. |

**Review rule.** An existing personal ledger and a linked family ledger must still open with their original IDs. Test offline startup, Excel and JSON import, edits on two devices and a release arriving during an unsaved edit. Keep the storage schema, backup format and Google permissions stable during the refactor.

## Completed · Language preferences

- [x] L1 · Bundle Indonesian, English and Japanese translations for offline use. Keep the preference local to each browser.
- [x] L2 · Localize the interface, calendar, dates and number separators. Keep JPY amounts, saved values and user text unchanged. Test two languages on one shared family ledger.

## Completed · Google Drive connection

- [x] U2.1 · Hide host-provided Google settings, ask for the Drive passphrase next to the connection button and load sign-in only on request. Keep manual setup available for self-hosting. [Connection tests](tests/drive.spec.ts) cover the private flow and [family tests](tests/family.spec.ts) cover creation, joining and reconnection.

## Completed · Family onboarding

- [x] U3.1 · Offer personal setup, family creation and joining on an empty overview in all three languages. Show what will be shared or replaced before confirmation. [First-use tests](tests/landing.spec.ts) cover the offline choices. [Family tests](tests/family.spec.ts) cover creating a shared document, joining and cancelling without replacing local data.
- [x] U3.2 · Let the owner invite an Editor by email from Kanemori. Confirm the address and use the current family document only. [Sharing tests](tests/familySharing.test.ts) cover ownership, duplicate addresses and uncertain writes.
- [x] U3.3 · Open a file-specific invitation from the Drive notification or a copied link. Keep Google authorization and explicit replacement confirmation. [Link tests](tests/invitation.test.ts) cover malformed invitations.
- [x] U3.4 · Show the owner the current Drive access list and allow confirmed removal of a direct Editor grant. [Family tests](tests/family.spec.ts) cover owner and member views.

## Make balances easier to trust

### F1 · Settle a bill across payday

- [x] Retain the due date, actual payment date and funding allocation when a planned expense is paid in a later period.
- [x] Show the effect on the original allocation before saving. Keep the payment in the actual payment period.
- [x] Cover on-time, late, edited and cancelled payments in automated tests.

**Example.** Payday is the 25th. A ¥60,000 allocation already has ¥50,000 spent and ¥3,000 reserved for a payment due on the 24th. The uncommitted amount is ¥7,000. Paying that bill on the 25th should leave ¥7,000 uncommitted. The account balance falls once and available funds stay unchanged if nothing else changes.

### F2 · Close a pay period (next)

- [ ] Let the user carry a remainder forward, release it, reserve it as savings or keep it for an outstanding bill.
- [ ] Preview the next period and show which bills stay funded. Closing the same period twice must leave balances unchanged.
- [ ] Preserve the history behind each choice. Keep the current reservation until the user makes a choice.

### F3 · Separate available funds from the forecast

- [ ] Show the amount available from posted balances alongside the existing end-of-period forecast. Label expected income separately.
- [ ] Explain bills, fees, unspent allocations and reserved savings in the breakdown. Warn when an account will fall short before an incoming payment.
- [ ] Verify that posting expected income changes cash once, with no duplicate income in the forecast.

### F4 · Reconcile accounts

- [ ] Compare the ledger with a statement, wallet balance or cash count on a selected date.
- [ ] Offer to review recent transactions or record a dated adjustment with a reason. Keep the opening balance and original entries intact.
- [ ] Verify that cancelling changes nothing and matching the same balance again creates no adjustment.

## Then · Make daily household use faster

| Area | First useful outcome | How to check it |
| --- | --- | --- |
| Quick entry | Save favorite merchants with a default account, category and optional allocation. | Choose a favorite, enter an amount and save on a phone. Confirm the allocation is still valid this period. |
| Categories | Let households create, rename and archive categories. | Old entries remain searchable and totals survive a backup round trip. |
| Family activity | Show who made an edit, when it was saved locally and whether it reached Drive. | Make two offline edits and reconnect. Both devices agree on the entries and the pending count returns to zero. |
| Conflict resolution | Compare conflicting records and keep unrelated changes automatically. | Resolve two edits to one payment without losing a different purchase. Flag invalid references before saving. |
| Recovery | Offer encrypted, dated snapshots and a restore preview. | Restore a test snapshot in a clean browser and compare totals. A failed restore leaves the active ledger untouched. |

## Explore later

- **Planning** — Savings targets, card statement cycles, recurring subscriptions and a purchase simulator that leaves the real ledger unchanged.
- **Reports** — Compare completed pay periods and explain major changes in spending by category.
- **Accessibility** — Improve keyboard and screen reader flows and test dark mode in all three languages.
- **Import and currencies** — Review scanned receipts before saving. Record exchange rates and remittance fees explicitly for a second currency.
- **Privacy** — Evaluate encrypted local storage, including recovery and how to open a ledger offline.

## Keeping this list useful

Start each change with one concrete household scenario. Reference its roadmap ID in the issue or pull request. When it ships, move the outcome to the release notes and link the test that protects it. Revisit the order after a full pay cycle of use.
