import { identityFromHeaders, authConfig } from "@/db/identity";
export async function GET(req: Request) {
  if (authConfig().SMARTKART_AUTH_MODE !== "access")
    return new Response(
      "Sign-in is temporarily unavailable. Continue shopping at /shop or contact the store administrator.",
      {
        status: 503,
        headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" },
      },
    );
  try {
    if (!(await identityFromHeaders(req.headers)))
      return new Response(
        "Sign-in is temporarily unavailable. Continue shopping at /shop or contact the store administrator.",
        { status: 401 },
      );
    const value = new URL(req.url).searchParams.get("return_to") ?? "/account";
    const target = new URL(value, req.url);
    const safe =
      value.startsWith("/") &&
      !value.startsWith("//") &&
      target.origin === new URL(req.url).origin &&
      !target.pathname.startsWith("/auth/");
    return Response.redirect(
      safe ? target.href : new URL("/account", req.url).href,
      303,
    );
  } catch {
    return new Response(
      "Sign-in verification failed. Sign out and try again.",
      { status: 401 },
    );
  }
}
