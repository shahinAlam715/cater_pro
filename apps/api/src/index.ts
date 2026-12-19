// import { createApp } from "./app.js";
// import { getEnv } from "./config/env.js";
// import { closeDb, connectDb } from "./lib/db.js";
// import { logger } from "./lib/logger.js";
// /**
//  * API entrypoint: validate env -> connect MongoDB -> start Express
//  * with graceful shutdown.
//  */
// async function main(): Promise<void> {
//   const env = getEnv();
//   logger.info(`Connecting to MongoDB…`);
//   await connectDb();
//   logger.info("MongoDB connected.");

//   const app = createApp();

//   const server = app.listen(env.PORT, () => {
//     logger.info(`CaterPro API listening on http://localhost:${env.PORT}`);
//     logger.info(`Health check: http://localhost:${env.PORT}/api/health`);
//   });

//   let shuttingDown = false;
//   const shutdown = (signal: string): void => {
//     if (shuttingDown) return;
//     shuttingDown = true;
//     logger.info(`${signal} received — shutting down…`);

//     const forceExit = setTimeout(() => {
//       logger.error("Forced shutdown after 10s grace period.");
//       process.exit(1);
//     }, 10_000);
//     forceExit.unref();

//     server.close(() => {
//       void closeDb().finally(() => {
//         logger.info("Shutdown complete.");
//         process.exit(0);
//       });
//     });
//   };

//   process.on("SIGINT", () => shutdown("SIGINT"));
//   process.on("SIGTERM", () => shutdown("SIGTERM"));
// }

// main().catch((error: unknown) => {
//   logger.error("API failed to start.", error);
//   process.exit(1);
// });

import app from "./app.js";
import { connectToMongoDB, disconnectFromMongoDB } from "./config/db.js";

const PORT = Number(process.env.PORT ?? 5000);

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