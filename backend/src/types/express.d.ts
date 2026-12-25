import type { AdminUser } from "../middleware/requireAdmin.js";

declare global {
  namespace Express {
    interface Locals {
      adminUser?: AdminUser;
    }
  }
}

export {};
