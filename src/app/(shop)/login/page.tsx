import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/misc";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = { title: "Нэвтрэх", robots: { index: false } };

export default function LoginPage() {
  return (
    <Container className="flex flex-col items-center gap-6 py-14 md:py-20">
      <div className="flex w-full max-w-sm flex-col gap-2">
        <h1 className="text-[34px] font-bold">Нэвтрэх / Бүртгүүлэх</h1>
        <p className="text-muted-foreground">Утасны дугаараараа нэвтэрч, худалдан авалт бүрээс 1% оноо цуглуулаарай.</p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
    </Container>
  );
}
