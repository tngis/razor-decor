import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/features/auth/auth-form";

export const metadata: Metadata = { title: "Бүртгүүлэх", robots: { index: false } };

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <AuthForm mode="register" />
    </Suspense>
  );
}
