/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { Rich } from "@/components/Rich";
import { SQL_GROUPS, SQL_LESSONS } from "@/data/sql";
import { absoluteUrl, breadcrumb, pageMetadata, SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Cheatsheet SQL: 12 khái niệm · Học trực quan",
  description:
    "Bảng tra cứu nhanh 12 khái niệm SQL: B+Tree, JOIN, planner, WAL, isolation, MVCC, deadlock, N+1, sharding… cùng mục đích, đánh đổi và khi nào dùng.",
  path: "/sql/cheatsheet",
});

const mainEntity = {
  "@type": "ItemList",
  name: "12 khái niệm SQL",
  itemListElement: SQL_LESSONS.map((l, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: l.name,
    url: absoluteUrl(`/sql/${l.slug}`),
  })),
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    mainEntity,
    breadcrumb([
      { name: SITE.name, path: "/" },
      { name: "SQL", path: "/sql" },
      { name: "Cheatsheet", path: "/sql/cheatsheet" },
    ]),
  ],
};

export default function SqlCheatsheet() {
  return (
    <div className="overview">
      <JsonLd data={structuredData} />
      <section className="card hero hero-sm">
        <p className="crumb">Tra cứu nhanh · SQL</p>
        <h1>Cheatsheet SQL</h1>
        <p className="subtitle">
          Mục đích, đánh đổi chính và khi nào nên dùng từng khái niệm.
        </p>
      </section>
      <div className="card sheet">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Bài</th>
              <th>Nhóm</th>
              <th>Mục đích</th>
              <th>Đánh đổi chính</th>
              <th>Dùng khi</th>
            </tr>
          </thead>
          <tbody>
            {SQL_LESSONS.map((l, i) => (
              <tr key={l.slug}>
                <td className="muted">{String(i + 1).padStart(2, "0")}</td>
                <td>
                  <Link href={`/sql/${l.slug}`} className="sheet-name">
                    {l.name}
                  </Link>
                  <div className="muted">{l.viName}</div>
                </td>
                <td>
                  <span className={`chip chip-cat cat-sql-${l.group}`}>
                    {SQL_GROUPS[l.group].vi}
                  </span>
                </td>
                <td>{l.intent}</td>
                <td className="muted">{l.cons[0]}</td>
                <td className="muted">
                  <Rich text={l.whenToUse[0]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
