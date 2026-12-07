"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useState } from "react";
import { EmptyState, Panel, TableShell, Toolbar } from "@/components/staff/ui";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { OwnerSearchHit } from "@/modules/crm";

export function ClientSearch({
  branch,
  initialQuery,
  hits,
}: {
  branch: string;
  initialQuery: string;
  hits: OwnerSearchHit[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);

  useEffect(() => {
    const t = setTimeout(() => {
      const url =
        query.trim().length >= 2
          ? `/${branch}/clients?q=${encodeURIComponent(query.trim())}`
          : `/${branch}/clients`;
      router.replace(url);
    }, 220);
    return () => clearTimeout(t);
  }, [branch, query, router]);

  return (
    <div className="space-y-3">
      <Toolbar>
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ค้นชื่อ เบอร์ หรือรหัส"
          aria-label="ค้นหาลูกค้า"
          className="max-w-md flex-1"
          autoFocus
        />
      </Toolbar>
      {query.trim().length < 2 ? (
        <EmptyState title="พิมพ์อย่างน้อย 2 ตัวอักษร" hint="ลองเบอร์โทร ชื่อเจ้าของ หรือชื่อสัตว์ เช่น ข้าวปุ้น" />
      ) : hits.length === 0 ? (
        <EmptyState title="ไม่พบลูกค้า" hint="ไปเคาน์เตอร์รับสัตว์เพื่อสร้างลูกค้าใหม่ได้ในหน้าเดียว">
          <Link href={`/${branch}/reception`} className={buttonVariants({ variant: "coral", size: "sm" })}>
            สร้างลูกค้าใหม่
          </Link>
        </EmptyState>
      ) : (
        <Panel title={`ผลค้นหา · ${hits.length}`} flush>
          <TableShell>
            <table className="data-table">
              <thead>
                <tr>
                  <th>รหัส</th>
                  <th>ชื่อ</th>
                  <th>เบอร์โทร</th>
                  <th className="hidden md:table-cell">สัตว์เลี้ยง</th>
                  <th className="num">เปิด</th>
                </tr>
              </thead>
              <tbody>
                {hits.map((owner) => (
                  <tr key={owner.id}>
                    <td className="whitespace-nowrap text-stone-500">{owner.code}</td>
                    <td>
                      <Link
                        href={`/${branch}/clients/${owner.id}`}
                        className="font-medium text-ink hover:text-teal hover:underline"
                      >
                        {owner.displayName}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap tabular-nums text-stone-600">{owner.phone ?? "—"}</td>
                    <td className="hidden text-stone-600 md:table-cell">
                      {owner.pets.length === 0 ? (
                        <span className="text-stone-400">—</span>
                      ) : (
                        owner.pets.map((pet, idx) => (
                          <Fragment key={pet.id}>
                            {idx > 0 ? <span className="text-stone-400"> · </span> : null}
                            <Link href={`/${branch}/pets/${pet.id}`} className="hover:text-teal hover:underline">
                              {pet.name}
                            </Link>
                          </Fragment>
                        ))
                      )}
                    </td>
                    <td className="num">
                      <Link
                        href={`/${branch}/clients/${owner.id}`}
                        className={buttonVariants({ variant: "outline", size: "sm" })}
                      >
                        เปิด
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        </Panel>
      )}
    </div>
  );
}
