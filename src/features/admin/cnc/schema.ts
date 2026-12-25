import { z } from "zod";

const whole = (min: string, max: number, tooMuch: string) => z.number({ error: min }).int(min).positive(min).max(max, tooMuch);

export const cncQuoteSchema = z.object({
  id: z.guid(),
  amount: whole("Дүнгээ оруулна уу", 1_000_000_000, "Дүн хэт их байна"),
  leadDays: whole("Хэдэн өдөрт хийхээ оруулна уу", 365, "365 өдрөөс ихгүй"),
  validDays: whole("Хэдэн хоног хүчинтэйг оруулна уу", 60, "60 хоногоос ихгүй"),
  note: z.string().trim().max(1000, "Тэмдэглэл 1000 тэмдэгтээс хэтэрсэн байна"),
});
export type CncQuoteInput = z.input<typeof cncQuoteSchema>;
