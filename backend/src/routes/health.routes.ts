import { Router } from "express";
import { env } from "../config/env.js";
import { isDatabaseConnected } from "../lib/mongo.js";

export const healthRouter: Router = Router();

healthRouter.get("/", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "ccs-backend",
    environment: env.NODE_ENV,
    database: isDatabaseConnected() ? "connected" : "disconnected",
    timezone: env.TZ,
    timestamp: new Date().toISOString(),
  });
});
