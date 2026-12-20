// import cors from "cors";
// import express from "express";
// import { toNodeHandler } from "better-auth/node";

// import { getEnv } from "./config/env.js";
// import { getAuth } from "./lib/auth.js";
// import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
// import { tokenRouter } from "./modules/auth/token.routes.js";
// import { healthRouter } from "./modules/health/health.routes.js";
// import { rbacRouter } from "./modules/rbac/rbac.routes.js";
// import { usersRouter } from "./modules/users/users.routes.js";

// /**
//  * Express application factory.
//  *
//  * Middleware order matters:
//  *  1. CORS — must answer preflights for both REST and auth routes.
//  *  2. Better Auth handler — needs the raw request body, so it is mounted
//  *     BEFORE express.json().
//  *  3. Body parsers, routers, 404, central error handler.
//  *
//  * `createApp()` must be called after `connectDb()` because Better Auth is
//  * constructed lazily with the live database handle.
//  */
// export function createApp(): express.Express {
//   const env = getEnv();
//   const auth = getAuth();

//   const app = express();
//   app.disable("x-powered-by");

//   app.use(
//     cors({
//       origin: [env.WEB_ORIGIN],
//       credentials: true,
//       methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
//       allowedHeaders: ["Content-Type", "Authorization"],
//       maxAge: 600,
//     }),
//   );

//   // Better Auth: /api/auth/* (sign-up, sign-in, session, sign-out, ...)
//   app.all("/api/auth/*splat", toNodeHandler(auth));

//   app.use(express.json({ limit: "1mb" }));

//   // REST API
//   app.use("/api/health", healthRouter);
//   app.use("/api/token", tokenRouter);
//   app.use("/api/users", usersRouter);
//   app.use("/api/rbac", rbacRouter);

//   app.use("/api", notFoundHandler);
//   app.use(errorHandler);

//   return app;
// }


import cors from "cors";
import express, { type Express, type Request, type Response } from 'express';
import router from './route/server.js';

const app: Express = express();

// The browser calls the API cross-origin from the Next.js dev server, so CORS
// must answer preflights for the web origin with credentials (session cookies).
// WEB_ORIGIN mirrors the old config/env.ts default (see the commented block below).
app.use(
  cors({
    origin: [process.env.WEB_ORIGIN ?? "http://localhost:3000"],
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 600,
  }),
);

app.use('/api/v1', router);

app.get('/', (req: Request, res: Response) => {
  res.send('Hello World!');
});

export default app

