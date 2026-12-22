import { Container } from "@/components/ui/misc";
import { AccountNav } from "@/features/account/account-nav";
import { getAccountFlags } from "@/features/profile/flags";

export default async function AccountLayout({ children }: LayoutProps<"/account">) {
  const flags = await getAccountFlags();
  return (
    <Container className="flex max-w-5xl flex-col gap-8 py-8 md:flex-row md:py-10">
      <AccountNav profile={flags.profileExtended} notifications={flags.notifications} points={flags.loyaltyPoints} />
      <div className="min-w-0 flex-1">{children}</div>
    </Container>
  );
}
