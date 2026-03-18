require('dotenv').config();

const { getPendingSellers, updateSellerRow } = require('./services/sheets');
const { initWhatsApp, sendWhatsAppMessage } = require('./services/whatsapp');
const { writeErrorCsv } = require('./services/report');
const { normalizePhone, formatMessage, randomDelayMs, sleep } = require('./utils/formatter');

const SPREADSHEET_ID = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
const SESSION_FILE_PATH = process.env.SESSION_FILE_PATH || './whatsapp-session';
const MESSAGE_TEMPLATE = process.env.MESSAGE_TEMPLATE || '';
const DRY_RUN = String(process.env.DRY_RUN || '').toLowerCase() === 'true';
const DELAY_MIN = parseInt(process.env.DELAY_MIN, 10) || 10;
const DELAY_MAX = parseInt(process.env.DELAY_MAX, 10) || 20;
const RETRY_DELAY_MS = parseInt(process.env.RETRY_DELAY_MS, 10) || 3000;
const MAX_RETRIES = parseInt(process.env.MAX_RETRIES, 10) || 3;

async function sendWithRetries(client, phone, message, attachment, maxAttempts = MAX_RETRIES, retryDelayMs = RETRY_DELAY_MS) {
  let attempt = 0;
  while (attempt < maxAttempts) {
    attempt += 1;

    try {
      await sendWhatsAppMessage(client, phone, message, attachment);
      return;
    } catch (err) {
      console.warn(`Attempt ${attempt}/${maxAttempts} failed for ${phone}:`, err.message || err);
      if (attempt >= maxAttempts) {
        throw err;
      }
      await sleep(retryDelayMs);
    }
  }
}

if (!SPREADSHEET_ID) {
  console.error('Missing environment variable: GOOGLE_SHEETS_SPREADSHEET_ID');
  process.exit(1);
}

async function main() {
  console.log('Starting WhatsApp Sellers Bot...');

  const client = await initWhatsApp(SESSION_FILE_PATH);

  const allRows = await getPendingSellers(SPREADSHEET_ID);
  // Resume safely: do not reprocess already SENT rows. Keep processing rows that were in-progress.
  const pending = allRows.filter((row) => row.status === 'PENDING' || row.status === 'IN_PROGRESS');

  const errorRecords = [];

  if (!pending.length) {
    console.log('No pending rows found. Nothing to do.');
    process.exit(0);
  }

  console.log(`Found ${pending.length} pending row(s).`);

  for (const row of pending) {
    console.log('---------------------------');
    console.log(`Row ${row.excelRow} | Seller: ${row.sellerName}`);

    const phone = normalizePhone(row.phoneNumber);
    if (!phone) {
      console.warn('Skipping row: invalid or missing phone number.');
      errorRecords.push({
        sellerName: row.sellerName,
        phone: row.phoneNumber,
        errorMessage: 'Invalid or missing phone number',
        timestamp: new Date().toISOString(),
      });
      await updateSellerRow(SPREADSHEET_ID, row.excelRow, {
        status: 'ERROR',
        customMessage: row.customMessage,
        notes: 'Invalid or missing phone number',
        lastSent: new Date().toISOString(),
      });
      continue;
    }

    const template = row.customMessage || MESSAGE_TEMPLATE;
    const message = formatMessage(template, {
      seller_name: row.sellerName,
      store_name: row.storeName,
    });

    if (!message || !message.trim()) {
      console.warn('Skipping row: message template is empty.');
      errorRecords.push({
        sellerName: row.sellerName,
        phone: row.phoneNumber,
        errorMessage: 'Empty message template',
        timestamp: new Date().toISOString(),
      });
      await updateSellerRow(SPREADSHEET_ID, row.excelRow, {
        status: 'ERROR',
        customMessage: row.customMessage,
        notes: 'Empty message template',
        lastSent: new Date().toISOString(),
      });
      continue;
    }

    if (DRY_RUN) {
      console.log('[DRY RUN] Would send to', phone);
      console.log('[DRY RUN] Message:', message);
      if (row.attachment) {
        console.log('[DRY RUN] Attachment:', row.attachment);
      }
      continue; // do not update sheet in dry run
    }

    // Mark the row as in-progress so that a crash/restart does not resend already-sent messages.
    await updateSellerRow(SPREADSHEET_ID, row.excelRow, {
      status: 'IN_PROGRESS',
      customMessage: row.customMessage,
      notes: 'Sending in progress',
      lastSent: new Date().toISOString(),
    });

    try {
      console.log(`Sending message to ${phone}...`);
      await sendWithRetries(client, phone, message, row.attachment, MAX_RETRIES, RETRY_DELAY_MS);
      console.log('Message sent successfully.');
      await updateSellerRow(SPREADSHEET_ID, row.excelRow, {
        status: 'SENT',
        customMessage: row.customMessage,
        notes: 'Message sent successfully',
        lastSent: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Failed to send message:', error.message || error);
      errorRecords.push({
        sellerName: row.sellerName,
        phone,
        errorMessage: String(error.message || error),
        timestamp: new Date().toISOString(),
      });
      await updateSellerRow(SPREADSHEET_ID, row.excelRow, {
        status: 'ERROR',
        customMessage: row.customMessage,
        notes: String(error.message || error),
        lastSent: new Date().toISOString(),
      });
    }

    const delayMs = randomDelayMs(DELAY_MIN, DELAY_MAX);
    console.log(`Waiting ${Math.round(delayMs / 1000)}s before next message...`);
    await sleep(delayMs);
  }

  console.log('All pending rows processed.');

  if (errorRecords.length) {
    try {
      const reportPath = await writeErrorCsv(errorRecords);
      console.log(`Error report written to: ${reportPath}`);
    } catch (err) {
      console.error('Failed to write error CSV:', err);
    }
  }

  process.exit(0);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
