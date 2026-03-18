const fs = require('fs');
const qrcode = require('qrcode-terminal');
const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');

function createWhatsAppClient(sessionFilePath) {
  return new Client({
    authStrategy: new LocalAuth({
      dataPath: sessionFilePath || './whatsapp-session',
    }),
    puppeteer: {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    },
  });
}

async function initWhatsApp(sessionFilePath) {
  const client = createWhatsAppClient(sessionFilePath);

  client.on('qr', (qr) => {
    console.log('\n[whatsapp] QR code generated. Scan it with WhatsApp on your phone:');
    qrcode.generate(qr, { small: true });
    console.log('If the QR is not readable, try resizing your terminal or run the script again.');
  });

  client.on('authenticated', () => {
    console.log('[whatsapp] Authenticated successfully.');
  });

  client.on('auth_failure', (msg) => {
    console.error('[whatsapp] Authentication failure:', msg);
  });

  client.on('disconnected', (reason) => {
    console.warn('[whatsapp] Disconnected:', reason);
  });

  await client.initialize();

  // Wait until the client is fully ready before proceeding.
  await new Promise((resolve) => {
    if (client.info && client.info.wid) {
      return resolve();
    }

    client.on('ready', () => {
      console.log('[whatsapp] Client is ready.');
      resolve();
    });
  });

  return client;
}

async function loadAttachment(attachmentPathOrUrl) {
  if (!attachmentPathOrUrl) return null;

  const isUrl = /^https?:\/\//i.test(attachmentPathOrUrl);

  if (isUrl) {
    const res = await fetch(attachmentPathOrUrl);
    if (!res.ok) {
      throw new Error(`Failed to download attachment: ${res.status} ${res.statusText}`);
    }

    const buffer = Buffer.from(await res.arrayBuffer());
    const contentType = res.headers.get('content-type') || 'application/octet-stream';
    const base64 = buffer.toString('base64');

    return new MessageMedia(contentType, base64);
  }

  const filePath = attachmentPathOrUrl;
  if (!fs.existsSync(filePath)) {
    throw new Error(`Attachment file not found: ${filePath}`);
  }

  return MessageMedia.fromFilePath(filePath);
}

async function sendWhatsAppMessage(client, phoneNumber, message, attachmentPathOrUrl) {
  const chatId = `${phoneNumber}@c.us`;

  if (attachmentPathOrUrl) {
    const media = await loadAttachment(attachmentPathOrUrl);
    return client.sendMessage(chatId, media, { caption: message });
  }

  return client.sendMessage(chatId, message);
}

module.exports = {
  initWhatsApp,
  sendWhatsAppMessage,
};
