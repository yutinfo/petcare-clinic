import { getSalesTaxReport, salesTaxCsv } from "@/modules/reporting";
import { ForbiddenError, UnauthenticatedError } from "@/modules/shared";
import { getStaffContext } from "@/server/staff-context";

export async function GET(req: Request, { params }: { params: Promise<{ branch: string }> }) {
  const { branch } = await params;
  const month = new URL(req.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return new Response("month ต้องเป็นรูปแบบ YYYY-MM", { status: 400 });
  }
  try {
    const ctx = await getStaffContext(branch);
    const report = await getSalesTaxReport(ctx, month);
    // BOM ให้ Excel อ่านภาษาไทยเป็น UTF-8
    return new Response("﻿" + salesTaxCsv(report), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="sales-tax-${branch.toUpperCase()}-${month}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof UnauthenticatedError) return new Response("ต้องเข้าสู่ระบบ", { status: 401 });
    if (err instanceof ForbiddenError) return new Response("ไม่มีสิทธิ์รายงานการเงิน", { status: 403 });
    throw err;
  }
}
