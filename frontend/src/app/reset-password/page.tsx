import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCardLoading, AuthPageLayout } from "@/components/auth/AuthPageLayout";
import { ResetPasswordPage } from "@/components/auth/ResetPasswordPage";

export const metadata: Metadata = {
 title: { absolute: "Reset Password | Career Club STEC" },
 robots: { index: false, follow: false },
};

export default function ResetPasswordRoutePage() {
 return (
  <Suspense
   fallback={
    <AuthPageLayout>
     <AuthCardLoading label="Loading password reset" />
    </AuthPageLayout>
   }
  >
   <ResetPasswordPage />
  </Suspense>
 );
}
