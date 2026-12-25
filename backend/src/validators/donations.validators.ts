import { z } from "zod";

const shortText = (max: number) => z.string().trim().max(max);
const requiredText = (max: number) => z.string().trim().min(1).max(max);

const amountSchema = z.number().finite().min(1, "Amount must be at least 1 BDT.").max(1_000_000, "Amount is too large.");

const suggestedAmountsSchema = z
  .array(z.number().int().min(1).max(1_000_000))
  .max(12)
  .refine((values) => new Set(values).size === values.length, {
    message: "Suggested amounts must not repeat.",
  });

export const publicDonationSchema = z.strictObject({
  donorName: requiredText(120),
  keepPrivate: z.boolean().default(true),
  donorType: z.enum(["STUDENT", "ALUMNI", "FACULTY", "GUEST_SPONSOR"]),
  email: z.union([z.literal(""), z.email()]).default(""),
  phone: shortText(40).default(""),
  amount: amountSchema,
  paymentMethodId: shortText(40).default(""),
  paymentMethodLabel: shortText(120).default(""),
  transactionId: requiredText(120),
  note: shortText(500).default(""),
});

const paymentMethodInputSchema = z.strictObject({
  id: z.string().trim().max(40).optional(),
  label: requiredText(80),
  type: z.enum(["bkash", "nagad", "rocket", "bank", "other"]),
  accountName: shortText(120).default(""),
  accountNumber: shortText(80).default(""),
  branchOrRouting: shortText(120).default(""),
  instructions: shortText(600).default(""),
  isActive: z.boolean().default(true),
});

export const donationConfigUpdateSchema = z
  .strictObject({
    donationsEnabled: z.boolean().optional(),
    pageTitle: shortText(160).optional(),
    pageIntro: shortText(1000).optional(),
    suggestedAmounts: suggestedAmountsSchema.optional(),
    paymentMethods: z.array(paymentMethodInputSchema).max(30).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const donationReviewSchema = z.strictObject({
  status: z.enum(["VERIFIED", "REJECTED"]),
  adminNote: shortText(1000).optional(),
});
