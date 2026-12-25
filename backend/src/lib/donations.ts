import {
  DEFAULT_SUGGESTED_DONATION_AMOUNTS,
  DONATION_CONFIG_KEY,
  DonationConfigModel,
  type DonationConfigShape,
  type DonationPaymentMethodShape,
} from "../models/DonationConfig.js";

export const DEFAULT_DONATION_PAGE_TITLE = "Support Career Club STEC";
export const DEFAULT_DONATION_PAGE_INTRO =
  "All donations are voluntary and help support student workshops, career sessions, and campus events. Club membership is free and automatic for every STEC student.";

function textOrFallback(value: string | null | undefined, fallback: string): string {
  const trimmed = (value ?? "").trim();
  return trimmed !== "" ? trimmed : fallback;
}

function serializeAdminMethod(method: DonationPaymentMethodShape, index: number) {
  return {
    id: String(method._id),
    label: method.label,
    type: method.type,
    accountName: method.accountName ?? "",
    accountNumber: method.accountNumber ?? "",
    branchOrRouting: method.branchOrRouting ?? "",
    instructions: method.instructions ?? "",
    isActive: method.isActive !== false,
    order: index,
  };
}

function sortedMethods(doc: DonationConfigShape | null | undefined) {
  return [...(doc?.paymentMethods ?? [])].sort((a, b) => {
    const orderDiff = (a.order ?? 0) - (b.order ?? 0);
    return orderDiff !== 0 ? orderDiff : String(a._id).localeCompare(String(b._id));
  });
}

/** Admin shape: all payment methods (including hidden ones), never donor records. */
export function serializeDonationConfigAdmin(doc: DonationConfigShape | null | undefined) {
  const suggestedAmounts = doc
    ? [...(doc.suggestedAmounts ?? [])].filter((amount) => Number.isFinite(amount) && amount > 0)
    : [...DEFAULT_SUGGESTED_DONATION_AMOUNTS];

  return {
    donationsEnabled: doc?.donationsEnabled ?? true,
    pageTitle: textOrFallback(doc?.pageTitle, DEFAULT_DONATION_PAGE_TITLE),
    pageIntro: textOrFallback(doc?.pageIntro, DEFAULT_DONATION_PAGE_INTRO),
    suggestedAmounts,
    paymentMethods: sortedMethods(doc).map(serializeAdminMethod),
    updatedAt: doc?.updatedAt instanceof Date ? doc.updatedAt.toISOString() : null,
  };
}

/** Public shape: active methods only, sorted, and never any donor or admin data. */
export function serializeDonationConfigPublic(doc: DonationConfigShape | null | undefined) {
  const admin = serializeDonationConfigAdmin(doc);
  return {
    donationsEnabled: admin.donationsEnabled,
    pageTitle: admin.pageTitle,
    pageIntro: admin.pageIntro,
    suggestedAmounts: admin.suggestedAmounts,
    paymentMethods: admin.paymentMethods
      .filter((method) => method.isActive)
      .sort((a, b) => a.order - b.order)
      .map((method) => ({
        id: method.id,
        label: method.label,
        type: method.type,
        accountName: method.accountName,
        accountNumber: method.accountNumber,
        branchOrRouting: method.branchOrRouting,
        instructions: method.instructions,
        order: method.order,
        isActive: true,
      })),
  };
}

export async function getOrCreateDonationConfig(): Promise<DonationConfigShape> {
  const existing = await DonationConfigModel.findOne({ key: DONATION_CONFIG_KEY }).exec();
  if (existing) return existing;
  try {
    const created = await DonationConfigModel.create({
      key: DONATION_CONFIG_KEY,
      donationsEnabled: true,
      pageTitle: DEFAULT_DONATION_PAGE_TITLE,
      pageIntro: DEFAULT_DONATION_PAGE_INTRO,
      suggestedAmounts: [...DEFAULT_SUGGESTED_DONATION_AMOUNTS],
      paymentMethods: [],
    });
    return created.toObject() as DonationConfigShape;
  } catch {
    const again = await DonationConfigModel.findOne({ key: DONATION_CONFIG_KEY }).exec();
    if (again) return again;
    throw new Error("Could not load donation settings.");
  }
}
