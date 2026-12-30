# Kanemori

Kanemori is a personal finance app for people who budget from one payday to the next. It shows how much is left to spend after bills and savings.

Kanemori stores records in the browser. Once the production app has loaded, it can run offline. It tracks whole Japanese yen (JPY). The interface is available in Indonesian (default), English and Japanese.

![Kanemori dashboard showing a sample pay period, account balances, upcoming bills, and spending by category](docs/desktop.png)

## What it tracks

- **Accounts** — Keep bank accounts, cash, digital wallets, savings, and credit cards in one ledger.
- **Bills** — Schedule recurring payments, review due dates on a calendar, and mark payments as complete.
- **Transfers** — Move money between accounts and record the transfer fee separately.
- **Budgets** — Set money aside for a category and link purchases to that allocation.
- **Savings** — Reserve the positive balance left in a selected account after its planned payments.
- **Forecasts** — Review spending by category and projected balances over six pay periods.

## Run locally

Use Node.js 24 and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. On the first visit, choose **Mulai sekarang** to open a personal ledger or **Coba demo** to try a separate ledger with fictional transactions. You can record transactions locally without an account, API key or database service.

To try offline mode, build and serve the production app.

```sh
npm run build
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). A release archive that already includes `dist/` can run directly with `npm start` or `Mulai-Windows.cmd` on Windows.

> **Keep the same browser profile and site address for everyday use.** Development, local production, and hosted URLs use separate browser storage. Export a backup before switching between them.

## Using Kanemori

### Choose how to start

An empty personal ledger shows three choices on the overview screen after **Mulai sekarang**.

- **Gunakan sendiri** opens the account form. Enter a name and opening balance. This also works offline.
- **Buat buku keluarga** opens the owner guide. Choose a family passphrase and connect Google Drive. After sync, enter a Google account email to invite an Editor. Share the passphrase privately through a separate channel.
- **Gabung keluarga** opens the member guide. Use the passphrase from the owner and the Google account invited as an Editor. Select the original shared document in Drive.

To restore a backup or connect a personal Drive account, use the link below the choices. Existing users can still open **Pengaturan → Google Drive**. A linked family ledger skips these choices even when empty.

**Before sharing or joining**, back up any existing personal records. Creating a family ledger includes the entire current book. Joining replaces the local book after confirmation. Compare both ledgers’ account and entry counts in the prompt. Cancel to keep the current book.

Returning visitors go straight to their last ledger. Open **Pengaturan → Tentang Kanemori** or append `?welcome` to the app URL to revisit the public introduction without switching ledgers.

Open **Pengaturan → Bahasa** to choose **Bahasa Indonesia**, **English** or **日本語**. The language applies immediately and stays in this browser, even offline. Each family member can use a different language. Dates and number separators follow the interface language. Amounts remain in whole yen. Account names, transaction names and notes appear as entered. The Excel template retains its Indonesian sheet names and values so existing imports still work.

<img src="docs/phone.png" alt="Mobile dashboard with the transaction shortcut in the bottom navigation" width="270" align="right">

1. Select **Mulai sekarang**. If you are exploring the demo, open **Data contoh** and select **Buka data pribadi**.
2. Under **Rekening saya → Kelola** (manage accounts), add each account with its balance immediately before the first recorded transaction.
3. Set **Tanggal gajian** (payday) in settings. The default is the 25th, so a typical period runs from December 25 to January 24.
4. Select **Catat transaksi**, or tap **+** on mobile. Choose **Masuk** for income, **Keluar** for expenses, **Transfer** to move funds, or **Alokasi** to reserve a budget.
5. Set upcoming bills to **Rencana** (planned). Once paid, open the existing entry, choose **Tandai selesai hari ini**, confirm the account and date, and save. Kanemori records payments manually.
6. Open **Rincian saldo** for a breakdown of available funds or **Laporan** for spending and forecasts.

<br clear="right">

### How available funds work

**Dana bebas** is a forecast through the end of the selected pay period. It starts with recorded balances, adds expected income, then subtracts outstanding payments, fees, unspent allocations, and reserved savings. Overdue plans stay in the calculation until settled or removed. Check the actual account balance before spending expected income.

| Example | Effect |
| --- | --- |
| Transfer ¥10,000 with a ¥110 fee | The source account falls by ¥10,110 and the destination gains ¥10,000. Household spending increases by ¥110. |
| Spend ¥3,000 from a ¥20,000 grocery allocation | Select the allocation under **Gunakan alokasi**. The remaining budget is ¥17,000 and the purchase is counted once. |
| Reserve the remainder of an account with ¥80,000 and a ¥65,000 rent bill | Assign rent to that account and enable **Simpan sisa sebagai tabungan pribadi**. Kanemori reserves ¥15,000 without creating a withdrawal. |

The **Alokasi dana** panel on **Ringkasan** shows paid expenses, linked plans, and the remaining budget. Use **+ Catat** beside a current allocation to preselect it in the expense form. Click the allocation name to edit its amount. The daily guide divides the remaining budget by the days left in this pay period, including today, rounded down to whole yen.

**Tagihan** includes pending expenses and transfer fees. **Sisa alokasi** is the amount still reserved after both paid and planned purchases. A linked purchase moves money out of the remaining budget so it is counted once.

**Paying across payday (F1).** Open the planned expense, choose **Tandai selesai hari ini** and check the due date, payment date and remaining allocation before saving. You can edit the payment date or amount. Switching back to **Rencana** restores the due date. An earlier report still reserves the bill, but the payment only counts as spending in the period when it was paid.

Update all devices sharing a ledger before recording late payments. Existing books and backups still open. New paid bills may include an optional `dueDate` in JSON and a final **Jatuh tempo** column in Excel. Older clients can reject a cross-period link or discard the extra date. A previously removed allocation link cannot be reconstructed automatically.

Unused allocations carry forward. To release leftover funds, reduce the allocation to the amount already used. When recording credit card purchases individually, record the card repayment as a transfer to the card account.

## Backups and privacy

Kanemori stores both ledgers in IndexedDB. Local records are unencrypted. Clearing site data or losing access to the browser profile can erase them. Keep regular backups outside the browser.

- **JSON** preserves the ledger for backup and restore. Enter a passphrase of at least 12 characters before exporting to encrypt the file. A blank passphrase produces plain JSON.
- **Excel** exports unencrypted account and transaction tables. Import accepts Kanemori workbooks and the original Kalender Keuangan v2 layout with the **Transaksi** and **Saldo** sheets.
- **Restore** from **Pengaturan dan data → Impor**. Review the account and transaction counts before confirming. Import replaces the entire personal ledger on that device. Disconnect Drive first and back up the current ledger.

Keep financial records, backup files, passphrases, and credentials out of the repository and the `public/` and `dist/` directories. Use a dedicated, trusted origin for the app. Publishing the static app makes the interface accessible to visitors. Each browser maintains its own ledger.

## Deploy with Cloudflare Pages

Kanemori builds to static assets. Cloudflare Pages can build from a GitHub repository without a separate application server.

1. Push the source to GitHub with `package.json` and `package-lock.json` at the repository root.
2. In [Cloudflare](https://dash.cloudflare.com/), open **Workers & Pages → Create application**. Continue to **Pages**, select **Import an existing Git repository**, and connect GitHub.
3. Select the repository, choose **Begin setup**, and apply the settings below.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Root directory | Leave blank for the repository root |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node.js | 24 via `.node-version` or `NODE_VERSION=24` |

Choose **Save and Deploy**. Open the production URL on desktop and mobile. Future pushes to the production branch trigger a new build.

For mobile installation, open the HTTPS site in a supported browser and choose **Install app** or **Add to Home Screen**. Launch the installed app online once before using it offline.

The production app checks for a new version on launch, when you return to it, when you reconnect, and every five minutes while visible. After the download succeeds, each tab reloads automatically when it is safe. Open dialogs, hidden balances and active Google Drive sessions delay the reload. If Drive is connected, finish syncing and select **Muat ulang** in the update notice when convenient. Reconnect to Drive after reloading. A tab running a version from before automatic updates may need to be closed and reopened once. Keep site data intact to preserve your local ledger.

The included [GitHub Pages workflow](.github/workflows/pages.yml) is an optional, manually triggered deployment target. Cloudflare Pages works independently. See [Cloudflare Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/) and [build environment configuration](https://developers.cloudflare.com/pages/configuration/build-image/).

## Optional Google Drive sync

Opening the same URL on two devices does not synchronize their ledgers. For occasional transfers, export encrypted JSON and restore it on the other device. For ongoing sync, choose a shared family ledger or private sync for one account.

### Connect from Kanemori

1. In your personal ledger, open **Pengaturan → Google Drive**. Select private sync, create a family ledger or join an existing one.
2. Enter the ledger passphrase under **Frasa sandi enkripsi Drive** (at least 12 characters). Use the existing passphrase when reconnecting. This field is separate from the optional JSON backup passphrase. Changing sync modes clears the Drive field.
3. Choose **Hubungkan dengan Google**, **Buat buku keluarga**, **Pilih buku di Drive** or **Sambungkan kembali** as appropriate. Kanemori loads Google sign-in on demand. If the browser needs another click to open the popup, follow the prompt. Check for **Tersinkron** before switching devices.

If your host provides the Google settings, you can skip the Google Cloud instructions below. **Konfigurasi Google manual** appears only for missing configuration. Private sync, creation and reconnection use the OAuth client ID. Joining a shared document also needs a Google Picker key and a numeric project number.

### Shared family ledger for two Google accounts

Two people can add and edit transactions in the same ledger with their own Google accounts. Kanemori stores an encrypted snapshot in a normal Google Doc in the owner's Drive. Both people use Kanemori to read and edit the ledger. Let Kanemori manage the document contents, including the first line. Keep **General access** set to **Restricted**.

#### One-time setup for hosts

1. In one [Google Cloud project](https://console.cloud.google.com/), enable the **Google Drive API**, **Google Docs API**, and **Google Picker API**. Copy its numeric **Project number**.
2. In [Google Auth Platform](https://console.cloud.google.com/auth/overview), configure branding, choose **External** and add both Google accounts under **Audience → Test users** while testing. In **Data Access**, add `https://www.googleapis.com/auth/drive.file`. This scope covers files created or explicitly opened with this app. The separate private mode uses `drive.appdata`.
3. In **Clients**, create a **Web application** OAuth client with the exact site origin under **Authorized JavaScript origins**, e.g. `https://example.pages.dev`. Omit paths and trailing slashes. Keep the client ID. The popup flow needs no client secret.
4. In [Credentials](https://console.cloud.google.com/apis/credentials), create a dedicated browser API key. Restrict **Websites** to your app's origin with a wildcard path, e.g. `https://example.pages.dev/*`, and `https://docs.google.com/*` for the Picker iframe. Restrict the key to **Google Picker API** and **Google Drive API**. Follow the [Google Picker setup](https://developers.google.com/workspace/drive/picker/guides/web-picker-sample).
5. Set `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_PROJECT_NUMBER` and `VITE_GOOGLE_PICKER_KEY` from the same project at build time and redeploy. Configured values take precedence over old browser settings. Only missing fields use manual values from this browser. All Vite client variables are visible to visitors. Never put a client secret, access token, or ledger passphrase there.

#### Connect devices

- **Owner** — Back up the source ledger first. Choose **Buat buku keluarga** on an empty overview or **Keluarga · buat buku baru** in Google Drive settings. Enter a new family passphrase. Choose **Buat buku keluarga**, review the confirmation and sign in. This makes the entire current ledger available to the family.
- **Share once** — Wait for **Tersinkron**. In **Undang anggota keluarga**, enter the other Google account email, choose **Kirim undangan** and verify the address before confirming. Google Drive grants Editor access to the entire encrypted document and sends its own notification. The Drive notification includes a Kanemori link in the custom message. If it is missing, use **Salin tautan undangan** and send the link directly. For manual sharing, use **Buka dokumen di Drive**. If a request times out, check the Drive access list before retrying. Communicate the family passphrase privately. Never share a Google password.
- **All other devices** — Back up any existing local data. Open the Kanemori invitation link, choose **Gabung keluarga** on an empty overview or select **Keluarga · gabung buku** in Google Drive settings. Enter the same family passphrase. Choose **Lanjutkan dengan Google** or **Pilih buku di Drive** and select the original document with the invited account. Confirm the ledger counts. Joining replaces the device's entire local personal ledger. A Drive copy has a different ID and cannot be used for sync.
- **Daily use** — The app saves locally first. While connected, it checks after edits, on returning to the tab, and about every 30 seconds while visible. A form being edited pauses automatic sync. Wait for **Tersinkron** before closing the app. Reconnect with your own Google account and the family passphrase after reload or expiry. Use **Sinkronkan** for an immediate check.

An invitation link contains a document ID in the URL fragment. Treat it as private. It grants no Drive permissions, contains no passphrase and has no built-in expiry. Kanemori clears the fragment when opening the guide, limits the Picker to that file where supported and checks the selected ID. The normal Editor permission, decryption and replacement confirmation still apply. If you are using a demo or another linked family ledger, review your local data before switching.

#### Manage family access

After connecting as the file owner, open **Pengaturan → Google Drive → Akses buku keluarga**. Refresh to see current Google Drive permissions. An Editor can have permission before they open Kanemori. Use **Cabut akses** to remove a direct Editor grant after confirming the address. Kanemori checks the latest owner and permission details again before removal. Use Drive for inherited permissions, groups, broader sharing, ownership changes or grants whose origin is unclear. Keep general access Restricted. Kanemori limits these controls to owners within the app. Google Drive's own sharing settings still determine who can share outside the app.

Removing a direct permission cannot erase downloaded copies or cancel access through other grants. The link itself grants no access. Do not send the passphrase in the invitation. Use an independent private channel.

Separate edits are merged by record ID against the last common snapshot. If both people change the same record differently, a deletion conflicts with an edit, or the result would be invalid, sync stops. Download both versions before choosing a whole ledger. Those conflict downloads are unencrypted. Re-enter missing changes manually. A precondition on the [Docs revision](https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/batchUpdate) prevents concurrent writes from silently overwriting a newer revision. Retry sync after a rejected write.

This mode suits small household ledgers. The app limits snapshots to 12 MB of original JSON and 800,000 characters of encrypted document text. Keep independent encrypted JSON backups. The passphrase cannot be recovered. Local browser storage, including the merge baseline, is unencrypted. Lock your devices. **Putuskan** disconnects the session. To stop linking the local ledger, use **Pengaturan tautan → Lepas tautan keluarga** after disconnecting. Neither action revokes Google sharing. Review all Drive grants when removing an editor.

### Private sync for one Google account

Private sync stores encrypted snapshots in the Google Drive application data folder. Files in this folder cannot be shared with a second Google account.

<details>
<summary>Configure Drive and connect a second device</summary>

1. Enable the Google Drive API in a [Google Cloud project](https://console.cloud.google.com/). Configure the consent screen and add test users if the project is in testing. Request the `https://www.googleapis.com/auth/drive.appdata` scope.
2. Create an OAuth client of type **Web application**. Add each site origin under **Authorized JavaScript origins**, for example `https://example.pages.dev`. Omit paths and trailing slashes. Use the public client ID only. Never put an OAuth client secret in frontend code.
3. Back up both devices. On the first device, open your personal ledger, select **Pribadi** under **Google Drive** and enter your Drive passphrase. Select **Hubungkan dengan Google**. Wait for **Tersinkron**.
4. Start with an empty personal ledger on the second device. Use the same site, Google account and Drive passphrase. Importing separate copies on both devices can create a conflict.
5. Sync runs after edits and periodically while the app is active. Check the status before switching devices. Reconnect after reloading the page or when the Google session expires.

If both devices change independently, Kanemori prompts for one complete version. Download both versions before choosing and reapply any missing changes manually. Conflict downloads are unencrypted JSON. Kanemori cannot recover a lost passphrase.

See [OAuth client setup](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid) and [Drive application data](https://developers.google.com/workspace/drive/api/guides/appdata).

</details>

## Development

See the [architecture guide](docs/architecture.md) for a map of the code and a walkthrough of how a purchase is saved. The [roadmap](ROADMAP.md) lists planned improvements.

The frontend uses React, TypeScript, and Vite. Dexie manages IndexedDB and Zod validates ledger data. The calculation rules live in [src/domain.ts](src/domain.ts), with storage in [src/storage.ts](src/storage.ts) and spreadsheet support in [src/excel.ts](src/excel.ts).

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Vitest covers accounting rules, pay periods, encrypted backups, and sync with simulated Drive and Docs APIs. Playwright exercises the production build at desktop and mobile viewport sizes. Live Google authentication requires a configured OAuth client.

To exercise the hosted flow locally, set the three `VITE_GOOGLE_*` values above to test values (e.g. `12345-demo.apps.googleusercontent.com`, `12345`, `demo-key` respectively) in the same shell for the build and browser tests. Run `npm run build` followed by `npm run test:browser -- tests/drive.spec.ts tests/family.spec.ts`. Leave the values unset for manual setup or remove just the Picker key for partial setup. Rebuild after changing them. The tests intercept Google requests.

[Third-party notices](public/THIRD-PARTY-NOTICES.txt)
