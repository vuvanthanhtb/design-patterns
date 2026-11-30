/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { Rich } from "@/components/Rich";
import { SD_GROUPS, SD_LESSONS } from "@/data/sd";
import { absoluteUrl, breadcrumb, pageMetadata, SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Cheatsheet System Design: 12 khái niệm · Học trực quan",
  description:
    "Bảng tra cứu nhanh 12 khái niệm System Design: load balancer, cache, sharding, CAP… cùng mục đích, đánh đổi chính và khi nào nên dùng.",
  path: "/system-design/cheatsheet",
});

const mainEntity = {
  "@type": "ItemList",
  name: "12 khái niệm System Design",
  itemListElement: SD_LESSONS.map((l, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: l.name,
    url: absoluteUrl(`/system-design/${l.slug}`),
  })),
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    mainEntity,
    breadcrumb([
      { name: SITE.name, path: "/" },
      { name: "System Design", path: "/system-design" },
      { name: "Cheatsheet", path: "/system-design/cheatsheet" },
    ]),
  ],
};

export default function SdCheatsheet() {
  return (
    <div className="overview">
      <JsonLd data={structuredData} />
      <section className="card hero hero-sm">
        <p className="crumb">Tra cứu nhanh · System Design</p>
        <h1>Cheatsheet System Design</h1>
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
            {SD_LESSONS.map((l, i) => (
              <tr key={l.slug}>
                <td className="muted">{String(i + 1).padStart(2, "0")}</td>
                <td>
                  <Link
                    href={`/system-design/${l.slug}`}
                    className="sheet-name"
                  >
                    {l.name}
                  </Link>
                  <div className="muted">{l.viName}</div>
                </td>
                <td>
                  <span className={`chip chip-cat cat-sd-${l.group}`}>
                    {SD_GROUPS[l.group].vi}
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
