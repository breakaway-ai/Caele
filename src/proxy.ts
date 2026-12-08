import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { dataMode } from "@/lib/env";
import { readSessionToken, SESSION_COOKIE } from "@/lib/auth/session";

const PUBLIC = new Set(["/", "/entrar", "/privacidad"]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (dataMode() === "mock") {
    const userId = await readSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
    if (!userId && pathname.startsWith("/app")) {
      const url = request.nextUrl.clone();
      url.pathname = "/entrar";
      return NextResponse.redirect(url);
    }
    if (userId && pathname === "/entrar") {
      const url = request.nextUrl.clone();
      url.pathname = "/app";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    if (pathname.startsWith("/app")) {
      const next = request.nextUrl.clone();
      next.pathname = "/entrar";
      next.search = "?error=" + encodeURIComponent("Faltan las variables de Supabase.");
      return NextResponse.redirect(next);
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (all) => {
        for (const { name, value } of all) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of all) response.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  if (!data.user && pathname.startsWith("/app")) {
    const next = request.nextUrl.clone();
    next.pathname = "/entrar";
    return NextResponse.redirect(next);
  }
  if (data.user && pathname === "/entrar") {
    const next = request.nextUrl.clone();
    next.pathname = "/app";
    return NextResponse.redirect(next);
  }
  if (!data.user && !PUBLIC.has(pathname) && !pathname.startsWith("/auth")) {
    const next = request.nextUrl.clone();
    next.pathname = "/entrar";
    return NextResponse.redirect(next);
  }
  return response;
}

export const config = {
  matcher: ["/((?!api/|_next/|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
