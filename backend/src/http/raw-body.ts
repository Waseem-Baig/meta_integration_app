import express, { type Request } from "express";

export interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

export const rawBodyMiddleware = express.json({
  verify: (req: RawBodyRequest, _res, buf) => {
    req.rawBody = buf;
  },
});
