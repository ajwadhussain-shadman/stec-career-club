import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCardLoading, AuthPageLayout } from "@/components/auth/AuthPageLayout";
import { LoginPage } from "@/components/auth/LoginPage";

export const metadata: Metadata = {
 title: { absolute: "Sign In | Career Club STEC" },
 description:
  "Sign in to your Career Club STEC account with Google or email and password.",
};

export default function LoginRoutePage() {
 return (
  <Suspense
   fallback={
    <AuthPageLayout>
     <AuthCardLoading label="Loading sign in" />
    </AuthPageLayout>
   }
  >
   <LoginPage />
  </Suspense>
 );
}
