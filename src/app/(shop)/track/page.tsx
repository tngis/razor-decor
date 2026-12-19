import type { Metadata } from "next";
import { Container } from "@/components/ui/misc";
import { TrackForm } from "@/features/orders/track-form";

export const metadata: Metadata = { title: "Захиалга шалгах" };

export default function TrackPage() {
  return (
    <Container className="flex flex-col items-center gap-6 py-14">
      <div className="flex w-full max-w-sm flex-col gap-2">
        <h1 className="text-[34px] font-bold">Захиалга шалгах</h1>
        <p className="text-muted-foreground">Бүртгэлгүй захиалсан бол утас, захиалгын дугаараараа явцаа харна уу.</p>
      </div>
      <TrackForm />
    </Container>
  );
}
