import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountSecurity } from "@/features/profile/account-security";
import { AvatarUpload } from "@/features/profile/avatar-upload";
import { getAccountFlags } from "@/features/profile/flags";
import { MarketingToggle } from "@/features/profile/marketing-toggle";
import { ProfileForm } from "@/features/profile/profile-form";
import { getMyProfileDetails } from "@/features/profile/queries";
import { requireProfile } from "@/lib/auth";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Миний мэдээлэл", robots: { index: false } };

export default async function ProfilePage() {
  await requireProfile("/account/profile");
  const [details, flags] = await Promise.all([getMyProfileDetails(), getAccountFlags()]);
  if (!flags.profileExtended || !details) notFound();
  const today = formatDate(new Date(), "yyyy-MM-dd");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] font-bold sm:text-[34px]">Миний мэдээлэл</h1>
        <p className="text-sm text-muted-foreground">Бүртгүүлсэн: {formatDate(details.createdAt)}</p>
      </div>

      <section className="rounded border p-5">
        <AvatarUpload userId={details.id} name={details.fullName} url={details.avatarUrl} />
      </section>

      <ProfileForm profile={details} today={today} />

      <MarketingToggle optIn={!details.marketingOptOut} />

      <div id="account" className="scroll-mt-24">
        <AccountSecurity deletionRequestedAt={details.deletionRequestedAt} />
      </div>

      <p className="text-[13px] text-muted-foreground">
        Утасны дугаар солих бол <Link href="/contact" className="underline underline-offset-4">бидэнтэй холбогдоно уу</Link>.
      </p>
    </div>
  );
}
