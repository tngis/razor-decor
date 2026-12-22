import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api";
import { MAX_SEARCH_LENGTH } from "@/lib/search";
import { globalSearch } from "@/features/search/api";

/**
 * Type-ahead search: `/api/search?q=…`. Public data only, so the CDN may keep
 * it briefly. It is excluded from src/proxy.ts for the same reason: a shared
 * response must never carry a refreshed session cookie.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  if (q.length > MAX_SEARCH_LENGTH) return jsonError("Хайх үг хэт урт байна");
  try {
    return NextResponse.json(await globalSearch(q), {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300" },
    });
  } catch (e) {
    console.error(e);
    return jsonError("Хайлт түр ажиллахгүй байна", 500);
  }
}
