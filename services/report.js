const fs = require('fs');
const path = require('path');

function escapeCsvValue(value) {
  if (value == null) return '';
  const str = String(value);
  // Escape double quotes by doubling
  const escaped = str.replace(/"/g, '""');
  // If contains comma/newline/quote, wrap in quotes
  if (/[",\n]/.test(str)) {
    return `"${escaped}"`;
  }
  return escaped;
}

function formatCsvRow(values) {
  return values.map(escapeCsvValue).join(',');
}

async function writeErrorCsv(errors) {
  if (!errors || !errors.length) return null;

  const reportsDir = path.resolve(process.cwd(), 'reports');
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filePath = path.join(reportsDir, `errors-${timestamp}.csv`);

  const header = formatCsvRow(['seller_name', 'phone', 'error', 'timestamp']);
  const lines = [header];

  for (const row of errors) {
    lines.push(
      formatCsvRow([
        row.sellerName,
        row.phone,
        row.errorMessage,
        row.timestamp,
      ])
    );
  }

  fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
  return filePath;
}

module.exports = {
  writeErrorCsv,
};
