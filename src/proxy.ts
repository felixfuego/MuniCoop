import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export const proxy = auth((req) => {
  const { pathname } = req.nextUrl;
  const session = req.auth;

  if ((pathname.startsWith("/backoffice") || pathname.startsWith("/recibo")) && session?.user?.tipo !== "STAFF") {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if ((pathname.startsWith("/portal") || pathname.startsWith("/mi-recibo")) && session?.user?.tipo !== "SOCIO") {
    return NextResponse.redirect(new URL("/portal-login", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/backoffice/:path*", "/recibo/:path*", "/portal/:path*", "/mi-recibo/:path*"],
};
