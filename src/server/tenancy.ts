const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
const RESERVED_SLUGS = new Set(["www", "app"]);
const TENANT_SLUG = /^[a-z0-9-]{2,40}$/;

export function tenantSlugFromHost(hostHeader: string | null): string | null {
  if (!hostHeader) return null;
  const host = hostHeader.toLowerCase().replace(/:\d+$/, "");

  if (process.env.NODE_ENV !== "production" && LOCAL_HOSTS.has(host)) {
    const slug = process.env.DEV_TENANT_SLUG;
    return slug && TENANT_SLUG.test(slug) && !RESERVED_SLUGS.has(slug) ? slug : null;
  }

  const domain = process.env.APP_BASE_DOMAIN?.trim().toLowerCase();
  if (!domain || !host.endsWith(`.${domain}`)) return null;
  const slug = host.slice(0, -(domain.length + 1));
  return TENANT_SLUG.test(slug) && !RESERVED_SLUGS.has(slug) ? slug : null;
}

// "landing" = โฟลเดอร์ภาพใน public/ ของหน้าแรก ถ้าไม่ยกเว้นจะถูกมองเป็นสาขาแล้วเด้งไปหน้าล็อกอิน
const PUBLIC_FIRST = new Set(["login", "portal", "api", "landing"]);

export function isStaffAppPath(pathname: string): boolean {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return false;
  const first = parts[0]!.toLowerCase();
  if (PUBLIC_FIRST.has(first)) return false;
  return true;
}
