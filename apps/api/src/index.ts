

import app from "./app.js";
import { connectToMongoDB, disconnectFromMongoDB } from "./config/db.js";

// Default matches the web client (lib/api.ts), README, and the old env.ts
// schema — all say 4000. Override with PORT when needed.
const PORT = Number(process.env.PORT ?? 4000);

async function main(): Promise<void> {
  // Connect first: if Mongo is unreachable we fail fast instead of accepting
  // traffic we cannot serve.
  await connectToMongoDB();

  const server = app.listen(PORT, () => {
    console.log(`CaterPro API listening on http://localhost:${PORT}`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} received — shutting down…`);

    const forceExit = setTimeout(() => {
      console.error('Forced shutdown after 10s grace period.');
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    server.close(() => {
      void disconnectFromMongoDB()
        .catch(() => undefined)
        .finally(() => {
          console.log('Shutdown complete.');
          process.exit(0);
        });
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((error: unknown) => {
  console.error("API failed to start.", error);
  process.exit(1);
});