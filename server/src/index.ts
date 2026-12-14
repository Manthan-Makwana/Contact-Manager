import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { Contact } from './models/Contact.js';
import { purgeExpiredTrash } from './utils/trashCleanup.js';

const PORT = Number(process.env.PORT) || 4000;
const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/contactx';

async function syncBackwardCompatibleIndexes() {
  try {
    // Drop legacy global email_1 unique index if it exists from pre-multi-user schema
    const indexes = await Contact.collection.indexes();
    const legacyEmailIdx = indexes.find((idx) => idx.name === 'email_1');
    if (legacyEmailIdx) {
      await Contact.collection.dropIndex('email_1');
    }
    await Contact.syncIndexes();
  } catch (err) {
    console.warn('Index sync warning:', err);
  }
}

async function startServer() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log(`Connected to MongoDB at ${MONGODB_URI}`);

    await syncBackwardCompatibleIndexes();

    const purged = await purgeExpiredTrash();
    if (purged > 0) {
      console.log(`Purged ${purged} expired contact(s) from Trash.`);
    }

    // Periodic 30-day Trash cleanup every 6 hours
    const cleanupTimer = setInterval(() => {
      purgeExpiredTrash().catch((err) =>
        console.error('Scheduled trash cleanup error:', err)
      );
    }, 6 * 60 * 60 * 1000);
    cleanupTimer.unref();

    const app = createApp();
    app.listen(PORT, () => {
      console.log(`ContactX API listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start ContactX server:', err);
    process.exit(1);
  }
}

startServer();
