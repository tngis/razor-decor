import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/features/auth/auth-form";

export const metadata: Metadata = { title: "Нууц код сэргээх", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <AuthForm mode="forgot" />
    </Suspense>
  );
}
