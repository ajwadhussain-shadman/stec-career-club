export type DonationPaymentType = "bkash" | "nagad" | "rocket" | "bank" | "other";
export type DonationDonorType = "STUDENT" | "ALUMNI" | "FACULTY" | "GUEST_SPONSOR";
export type DonationStatus = "PENDING" | "VERIFIED" | "REJECTED";

export interface DonationPaymentMethod {
 id: string;
 label: string;
 type: DonationPaymentType;
 accountName: string;
 accountNumber: string;
 branchOrRouting: string;
 instructions: string;
 isActive: boolean;
 order: number;
}

export interface PublicDonationConfig {
 donationsEnabled: boolean;
 pageTitle: string;
 pageIntro: string;
 suggestedAmounts: number[];
 paymentMethods: DonationPaymentMethod[];
}

export interface AdminDonationConfig {
 donationsEnabled: boolean;
 pageTitle: string;
 pageIntro: string;
 suggestedAmounts: number[];
 paymentMethods: DonationPaymentMethod[];
 updatedAt: string | null;
}

export interface AdminDonationRecord {
 id: string;
 userId: string | null;
 donorName: string;
 keepPrivate: boolean;
 donorType: DonationDonorType;
 email: string;
 phone: string;
 amount: number;
 paymentMethodId: string | null;
 paymentMethodLabel: string;
 transactionId: string;
 note: string;
 status: DonationStatus;
 adminNote: string;
 verifiedBy: string | null;
 verifiedAt: string | null;
 createdAt: string | null;
 updatedAt: string | null;
}

export interface DonationListResponse {
 items: AdminDonationRecord[];
 pagination: {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
 };
 summary: {
  verifiedTotalBdt: number;
  verifiedCount: number;
  pendingCount: number;
 };
}
