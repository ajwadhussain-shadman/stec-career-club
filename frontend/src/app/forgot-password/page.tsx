import type { Metadata } from "next";
import { ForgotPasswordPage } from "@/components/auth/ForgotPasswordPage";

export const metadata: Metadata = {
 title: { absolute: "Forgot Password | Career Club STEC" },
 robots: { index: false, follow: false },
};

export default function ForgotPasswordRoutePage() {
 return <ForgotPasswordPage />;
}
