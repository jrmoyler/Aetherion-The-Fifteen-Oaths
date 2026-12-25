#!/usr/bin/env node
// Entry point: `npm start` (PORT, HOST, WORLD_PLAYERS, MAX_WORLDS, BOTS, DATA_DIR, STATIC_DIR... see README.md).
import { startServer } from './app.js';

const srv = await startServer();
let closing = false;
async function shutdown(sig) {
  if (closing) return;
  closing = true;
  console.log(`[aetherion] ${sig}: saving characters and shutting down`);
  const force = setTimeout(() => process.exit(1), 8000);
  try {
    await srv.close();
    process.exitCode = 0;
  } catch (error) {
    console.error('[aetherion] shutdown interrupted', error.message);
    process.exitCode = 1;
  } finally { clearTimeout(force); }
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
