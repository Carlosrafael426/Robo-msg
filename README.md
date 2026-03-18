# WhatsApp Sellers Bot

Automated Node.js bot that reads seller data from a Google Sheets spreadsheet and sends personalized WhatsApp messages using `whatsapp-web.js`.

## ✅ Features

- Reads seller rows from the **Sellers** sheet in Google Sheets
- Sends personalized WhatsApp messages via **whatsapp-web.js**
- Persists WhatsApp session to avoid repeated QR scanning
- Updates sheet status (`PENDING`, `SENT`, `ERROR`) and notes
- Adds delays between messages (10–20 seconds by default)

## 📦 Project Structure

- `index.js` – entry point, orchestration logic
- `services/sheets.js` – Google Sheets read/write helpers
- `services/whatsapp.js` – WhatsApp client initialization & send logic
- `utils/formatter.js` – helpers for message building, phone validation, delays
- `.env` – runtime configuration

## 🚀 Setup

### 1) Install dependencies

```bash
npm install
```

### 2) Google Sheets API setup

1. Go to the [Google Cloud Console](https://console.cloud.google.com/)
2. Create or select a project
3. Enable the **Google Sheets API**
4. Create a **Service Account** (IAM & Admin → Service Accounts)
5. Create and download a JSON key for the service account
6. Save that file as `credentials.json` in the project root
7. Share your Google Sheet with the service account email (e.g., `my-service@...iam.gserviceaccount.com`) with `Editor` access

### 3) Configure `.env`

Copy `.env.example` to `.env` and set:

- `GOOGLE_SHEETS_SPREADSHEET_ID` – your Google Sheet ID (from the URL)
- `GOOGLE_APPLICATION_CREDENTIALS` – path to the JSON key (default `./credentials.json`)
- `SHEET_NAME` – name of the sheet/tab to use (default: `Sellers`)
- `SESSION_FILE_PATH` – where WhatsApp session data is stored (directory, e.g. `./whatsapp-session`)
- `MESSAGE_TEMPLATE` – your outgoing message template
- `DRY_RUN` – set to `true` to log actions without sending messages (does not mark rows as SENT)
- `MAX_RETRIES` – number of retry attempts for sending message failures (default: 3)
- `RETRY_DELAY_MS` – milliseconds to wait between retries (default: 3000)
- `DELAY_MIN` / `DELAY_MAX` – seconds between each send (randomized)

### 4) Configure the Spreadsheet

Create a sheet named **Sellers** with headers in row 1:

| A | B | C | D | E | F | G | H |
|---|---|---|---|---|---|---|---|
| Seller Name | Phone Number | Store Name | Status | Custom Message | Last Sent | Notes | Attachment |


- Rows with `Status` = `PENDING` will be processed
- Phone numbers should include country code (e.g., `5511999999999`)
- `Attachment` may contain a local file path or an HTTP(S) URL (optional)

### 5) Run the bot

```bash
npm start
```

On first run, you will be asked to scan a QR code in the terminal.

## 🛠 How it works

1. Reads all rows in **Sellers**
2. Filters by `Status === "PENDING"`
3. Validates phone numbers and skips empty/malformed numbers
4. Builds a message using:
   - `{seller_name}`
   - `{store_name}`
5. Sends the message via WhatsApp
6. Updates the sheet (status, timestamp, notes)

## ⏱️ Notes

- Messages will **not** be re-sent for rows already marked `SENT` or `ERROR`
- The delay between messages is randomly chosen between `DELAY_MIN` and `DELAY_MAX` seconds
- If a row contains a `Custom Message`, that message will be sent instead of the default template

## 🧰 Troubleshooting

- If WhatsApp login fails, delete the session folder (default `./whatsapp-session/`) and restart to re-scan the QR code.
- If Google Sheets access fails, confirm the sheet is shared with the service account email and the spreadsheet ID is correct.
- If you see repeated failures, check the `reports/` folder for a generated CSV containing error details.
