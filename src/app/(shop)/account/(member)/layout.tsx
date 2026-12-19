import { Container } from "@/components/ui/misc";
import { AccountNav } from "@/features/account/account-nav";

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <Container className="flex flex-col gap-8 py-8 md:flex-row md:py-10">
      <AccountNav />
      <div className="min-w-0 flex-1">{children}</div>
    </Container>
  );
}
