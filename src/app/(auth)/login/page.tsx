import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/features/auth/auth-form";

export const metadata: Metadata = { title: "Нэвтрэх", robots: { index: false } };

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <AuthForm mode="login" />
    </Suspense>
  );
}
