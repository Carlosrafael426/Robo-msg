const { randomInt } = require('crypto');

/**
 * Sanitizes and validates a phone number (allows only digits).
 * Returns null if invalid.
 */
function normalizePhone(phone) {
  if (!phone) return null;
  const digits = String(phone).replace(/\D+/g, '');
  if (digits.length < 10 || digits.length > 15) return null;
  return digits;
}

/**
 * Simple placeholder replacement (e.g. {seller_name}).
 */
function formatMessage(template, variables = {}) {
  if (!template) return '';
  return template.replace(/\{(\w+)\}/g, (_, key) => {
    const value = variables[key];
    return value != null ? String(value) : '';
  });
}

function randomDelayMs(minMs = 10000, maxMs = 20000) {
  const min = Math.max(0, Math.floor(minMs));
  const max = Math.max(min, Math.floor(maxMs));
  return randomInt(min, max + 1);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = {
  normalizePhone,
  formatMessage,
  randomDelayMs,
  sleep,
};
