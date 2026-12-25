import { z } from "zod";
import { requiredText } from "./admin.validators.js";
import { objectIdStringSchema } from "./cms.validators.js";

/** Self-service student Department & Batch update. Role/status/scope fields are forbidden. */
export const meCohortUpdateSchema = z.strictObject({
  cohortId: objectIdStringSchema,
  studentId: requiredText(40).optional(),
});
