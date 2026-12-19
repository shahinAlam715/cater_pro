import express, { type Request, type Response } from 'express';

export const Servicerouter = express.Router({ caseSensitive: true, strict: true });

Servicerouter.get('/', (req: Request, res: Response) => {
  res.send('all service is avialble here');
});

// mount the router on an app
