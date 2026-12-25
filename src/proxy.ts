import { NextResponse, type NextRequest } from "next/server";
import { SIGNED_OUT } from "@/lib/signed-out";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const { response, user, supabase } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  // Guests open CNC quotes from an SMS link carrying a signed token (?t=).
  const guestCncLink = pathname.startsWith("/account/cnc/") && request.nextUrl.searchParams.has("t");
  const needsLogin = (pathname.startsWith("/account") && !guestCncLink) || pathname.startsWith("/admin");
  if (needsLogin && supabase && !user) {
    // A form of the admin left open since: the sign-in page is no answer to its action, and would cost it what is typed.
    if (pathname.startsWith("/admin") && request.headers.has("next-action")) return new NextResponse(SIGNED_OUT, { status: 401, headers: { "content-type": "text/plain" } });
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  // Admin area: operators and super admins only. Pages re-check per role.
  if (pathname.startsWith("/admin") && supabase && user) {
    const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    if (!data || (data.role !== "operator" && data.role !== "super_admin")) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    // Skip static assets, images, the payment/SMS webhooks and the CDN-cached search.
    "/((?!_next/static|_next/image|favicon.ico|api/qpay/callback|api/auth/sms-hook|api/wesend/webhook|api/search|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
