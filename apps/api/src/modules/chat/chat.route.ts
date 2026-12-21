import { chatRequestSchema } from "@caterpro/shared";
import { Router, type Request, type Response } from "express";

import * as chatService from "./chat.service.js";

/**
 * `/api/v1/chats` — **CaterPro Assistant**, the AI chatbot.
 *
 *   POST /   conversation in → `{ data: { message } }` out
 *
 * Public on purpose: shoppers ask about packages before signing in (the
 * package browser is public too). The handler only validates + delegates —
 * `chat.service.ts` owns the Gemini call, the live-package system prompt,
 * per-IP rate limiting and error mapping. The Gemini key never leaves the
 * backend, and no conversation is stored server-side.
 */
export const chatRouter = Router();

chatRouter.post("/", async (req: Request, res: Response): Promise<void> => {
  const { messages } = chatRequestSchema.parse(req.body ?? {});
  const message = await chatService.reply(messages, req.ip ?? "unknown");
  res.json({ data: { message } });
});
