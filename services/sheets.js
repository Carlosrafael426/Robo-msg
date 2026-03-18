const { google } = require('googleapis');
const path = require('path');

const SHEET_NAME = process.env.SHEET_NAME || 'Sellers';

function createSheetsClient() {
  const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!keyFile) {
    throw new Error('Missing GOOGLE_APPLICATION_CREDENTIALS in environment');
  }

  const auth = new google.auth.GoogleAuth({
    keyFilename: path.resolve(keyFile),
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  return google.sheets({ version: 'v4', auth });
}

async function getPendingSellers(spreadsheetId) {
  const sheets = createSheetsClient();
  const range = `${SHEET_NAME}!A2:H`;
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range,
  });

  const rows = response.data.values || [];

  return rows.map((row, index) => {
    // Columns: A=Seller Name, B=Phone Number, C=Store Name, D=Status,
    // E=Custom Message, F=Last Sent, G=Notes, H=Attachment (path or URL)
    const [sellerName, phoneNumber, storeName, status, customMessage, lastSent, notes, attachment] = row;

    return {
      excelRow: index + 2,
      sellerName: sellerName || '',
      phoneNumber: phoneNumber || '',
      storeName: storeName || '',
      status: (status || '').toString().trim().toUpperCase(),
      customMessage: customMessage || '',
      lastSent: lastSent || '',
      notes: notes || '',
      attachment: attachment || '',
      rawRow: row,
    };
  });
}

async function updateSellerRow(spreadsheetId, rowNumber, { status, lastSent, notes, customMessage }) {
  const sheets = createSheetsClient();
  const range = `${SHEET_NAME}!D${rowNumber}:G${rowNumber}`;

  // Columns: D=Status, E=Custom Message, F=Last Sent, G=Notes
  const values = [[status || '', customMessage || '', lastSent || '', notes || '']];

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range,
    valueInputOption: 'USER_ENTERED',
    requestBody: {
      values,
    },
  });
}

module.exports = {
  getPendingSellers,
  updateSellerRow,
};
