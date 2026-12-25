"use client";

import { formatDistanceToNowStrict } from "date-fns";
import { mn } from "date-fns/locale";
import { useSyncExternalStore } from "react";
import { formatDate } from "@/lib/format";

const never = () => () => {};

/** «2 өдрийн өмнө», with the date on hover. The server writes the date, so the page does not depend on when it was made. */
export function RelativeTime({ value }: { value: string }) {
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const date = formatDate(value);
  return (
    <time dateTime={value} title={date}>
      {inBrowser ? formatDistanceToNowStrict(new Date(value), { addSuffix: true, locale: mn }) : date}
    </time>
  );
}
