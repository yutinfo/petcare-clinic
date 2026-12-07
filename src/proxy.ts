import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { isStaffAppPath, tenantSlugFromHost } from "@/server/tenancy";

// Next 16 เปลี่ยนชื่อ middleware เป็น proxy (รันบน Node.js runtime)

const isProd = process.env.NODE_ENV === "production";

/**
 * CSP แบบ nonce: สคริปต์ที่รันได้ต้องมาจาก Next (ซึ่งใส่ nonce ให้เองเมื่ออ่านเจอใน header ของคำขอ)
 * ทำให้สคริปต์ที่ถูกฉีดเข้ามา (XSS) ไม่ถูกรัน · style ยังต้อง 'unsafe-inline' เพราะ React ใส่ style attribute
 */
function contentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isProd ? "" : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self'${isProd ? "" : " ws: wss:"}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isProd ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/**
 * Auth.js ตั้งชื่อคุกกี้เป็น `__Secure-authjs.session-token` เมื่อมองคำขอเป็น HTTPS
 * หลัง reverse proxy โปรโตคอลที่ proxy เห็นอาจเป็น http — ลองชื่อแบบ secure ก่อนแล้วค่อยแบบปกติ
 * (ทั้งสองแบบเป็น JWT ที่เข้ารหัสด้วย AUTH_SECRET จึงปลอมไม่ได้)
 */
async function readStaffToken(req: NextRequest) {
  const secret = process.env.AUTH_SECRET;
  return (
    (await getToken({ req, secret, secureCookie: true })) ??
    (await getToken({ req, secret, secureCookie: false }))
  );
}

export async function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = contentSecurityPolicy(nonce);

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const slug = tenantSlugFromHost(req.headers.get("host"));
  if (slug) requestHeaders.set("x-tenant-slug", slug);
  else requestHeaders.delete("x-tenant-slug");

  const path = req.nextUrl.pathname;
  let res: NextResponse;
  if (isStaffAppPath(path)) {
    const token = await readStaffToken(req);
    if (!token || token.kind !== "staff") {
      const login = req.nextUrl.clone();
      login.pathname = "/login";
      login.search = "";
      login.searchParams.set("from", path);
      res = NextResponse.redirect(login);
    } else {
      res = NextResponse.next({ request: { headers: requestHeaders } });
    }
  } else {
    res = NextResponse.next({ request: { headers: requestHeaders } });
  }

  res.headers.set("Content-Security-Policy", csp);
  return res;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
