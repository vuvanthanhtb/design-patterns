/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { Metadata } from "next";
import Link from "next/link";
import { ArchDiagram } from "@/components/arch/ArchDiagram";
import { JsonLd } from "@/components/JsonLd";
import { SQL_GROUPS, SQL_LESSONS } from "@/data/sql";
import type { SqlGroup } from "@/data/sql";
import {
  ORGANIZATION,
  SITE,
  absoluteUrl,
  breadcrumb,
  pageMetadata,
} from "@/lib/site";

const ORDER: SqlGroup[] = ["query", "tx", "design"];
const TITLE = "SQL: 12 bài từ chỉ mục, giao dịch tới phân vùng dữ liệu";
const DESC =
  "Khoá học SQL: B+Tree, chỉ mục kết hợp, JOIN, query planner, WAL, isolation, MVCC, deadlock, N+1, phân trang, sharding… qua sơ đồ động, code TS và Java.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESC,
  path: "/sql",
});

const mainEntity = {
  "@type": "Course",
  "@id": absoluteUrl("/sql#course"),
  name: TITLE,
  description: DESC,
  url: absoluteUrl("/sql"),
  inLanguage: SITE.language,
  isAccessibleForFree: true,
  educationalLevel: "Intermediate",
  teaches:
    "SQL: chỉ mục, tối ưu truy vấn, giao dịch, đồng thời và thiết kế lược đồ",
  provider: ORGANIZATION,
  hasCourseInstance: {
    "@type": "CourseInstance",
    courseMode: "online",
    courseWorkload: "PT4H",
  },
  offers: {
    "@type": "Offer",
    price: 0,
    priceCurrency: "VND",
    category: "Free",
  },
  hasPart: SQL_LESSONS.map((l) => ({
    "@type": "LearningResource",
    name: `${l.name} — ${l.viName}`,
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
    ]),
  ],
};

export default function SqlOverview() {
  return (
    <div className="overview">
      <JsonLd data={structuredData} />
      <section className="card hero">
        <p className="crumb">
          Khoá học 06 · {SQL_LESSONS.length} bài · TypeScript & Java
        </p>
        <h1>
          Học <mark>SQL</mark> bằng sơ đồ động
        </h1>
        <p className="subtitle">
          Bên trong cơ sở dữ liệu quan hệ: chỉ mục B+Tree, thuật toán JOIN, bộ
          tối ưu truy vấn, WAL, mức cô lập, MVCC, khoá và các quyết định thiết
          kế như chuẩn hoá, N+1, phân trang, phân vùng. Mỗi bài là một sơ đồ
          chạy theo từng bước, kèm code TypeScript & Java mô phỏng, chạy thật.
        </p>
        <div className="hero-actions">
          <Link href={`/sql/${SQL_LESSONS[0].slug}`} className="btn btn-green">
            Bắt đầu bài 01 →
          </Link>
          <Link href="/sql/cheatsheet" className="btn">
            Xem cheatsheet
          </Link>
        </div>
      </section>

      {ORDER.map((g, gi) => (
        <section key={g} id={g} className="ov-group">
          <header>
            <span className={`dot cat-sql-${g}`} />
            <h2>
              {String(gi + 1).padStart(2, "0")}. {SQL_GROUPS[g].vi}
            </h2>
            <span className="muted">{SQL_GROUPS[g].label}</span>
          </header>
          <p className="muted ov-blurb">{SQL_GROUPS[g].blurb}</p>
          <ul className="ov-grid">
            {SQL_LESSONS.map((l, i) =>
              l.group !== g ? null : (
                <li key={l.slug}>
                  <Link href={`/sql/${l.slug}`} className="ov-card card">
                    <div className="ov-thumb">
                      <ArchDiagram
                        diagram={l.diagram}
                        id={`th-${l.slug}`}
                        title={`Sơ đồ ${l.name}`}
                      />
                    </div>
                    <div className="ov-body">
                      <div className="ov-meta">
                        <span className="num">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="chip chip-violet">
                          {l.flow.length + 4} bước
                        </span>
                      </div>
                      <h3>{l.name}</h3>
                      <p className="vi">{l.viName}</p>
                      <p className="intent">{l.intent}</p>
                    </div>
                  </Link>
                </li>
              ),
            )}
          </ul>
        </section>
      ))}
    </div>
  );
}
