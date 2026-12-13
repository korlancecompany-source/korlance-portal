import http from 'node:http';
import { createApp } from './app.js';
import { CONFIG } from './config.js';
import { ensureDatabaseSeeded } from './seed.js';
import { attachInterviewWebSocketServer } from './wsServer.js';

ensureDatabaseSeeded();

const app = createApp();
const server = http.createServer(app);
attachInterviewWebSocketServer(server);

server.listen(CONFIG.port, () => {
  console.log(`[KORLANCE API] Running on http://localhost:${CONFIG.port}`);
  console.log(`[KORLANCE WS ] Live interview WebSocket on ws://localhost:${CONFIG.port}/ws/interview`);
  console.log(`[KORLANCE DB ] SQLite database at ${CONFIG.dbPath}`);
});
