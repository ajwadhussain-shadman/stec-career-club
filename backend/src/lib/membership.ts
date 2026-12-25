import { mongoDb } from "./mongo.js";

/**
 * Idempotent startup-safe backfill: every approved account is a club member
 * automatically (no separate membership application or fee required).
 * Returns the number of user records updated.
 */
export async function backfillApprovedMembers(): Promise<number> {
  const result = await mongoDb.collection("user").updateMany(
    { status: "APPROVED", isClubMember: { $ne: true } },
    { $set: { isClubMember: true, updatedAt: new Date() } },
  );
  return result.modifiedCount;
}
