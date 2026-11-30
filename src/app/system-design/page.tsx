/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { Metadata } from "next";
import Link from "next/link";
import { ArchDiagram } from "@/components/arch/ArchDiagram";
import { JsonLd } from "@/components/JsonLd";
import { SD_GROUPS, SD_LESSONS } from "@/data/sd";
import type { SdGroup } from "@/data/sd";
import {
  ORGANIZATION,
  SITE,
  absoluteUrl,
  breadcrumb,
  pageMetadata,
} from "@/lib/site";

const ORDER: SdGroup[] = ["blocks", "data", "cases"];
const TITLE = "System Design: 12 bài thiết kế hệ thống lớn";
const DESC =
  "Khoá học System Design: load balancer, cache, CDN, sharding, CAP, URL shortener, news feed, chat… qua sơ đồ động, code TypeScript và Java chạy thật.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESC,
  path: "/system-design",
});

const mainEntity = {
  "@type": "Course",
  "@id": absoluteUrl("/system-design#course"),
  name: TITLE,
  description: DESC,
  url: absoluteUrl("/system-design"),
  inLanguage: SITE.language,
  isAccessibleForFree: true,
  educationalLevel: "Intermediate",
  teaches: "Thiết kế hệ thống phân tán quy mô lớn với TypeScript và Java",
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
  hasPart: SD_LESSONS.map((l) => ({
    "@type": "LearningResource",
    name: `${l.name} — ${l.viName}`,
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
    ]),
  ],
};

export default function SdOverview() {
  return (
    <div className="overview">
      <JsonLd data={structuredData} />
      <section className="card hero">
        <p className="crumb">
          Khoá học 03 · {SD_LESSONS.length} bài · TypeScript & Java
        </p>
        <h1>
          Học <mark>System Design</mark> bằng sơ đồ động
        </h1>
        <p className="subtitle">
          Từ khối nền tảng (cân bằng tải, cache, CDN) tới dữ liệu quy mô lớn
          (replication, sharding, CAP) và các bài toán thực tế. Mỗi bài là một
          sơ đồ hệ thống có request, sự kiện và lỗi chạy theo từng bước, kèm
          code TypeScript & Java mô phỏng chạy thật.
        </p>
        <div className="hero-actions">
          <Link
            href={`/system-design/${SD_LESSONS[0].slug}`}
            className="btn btn-green"
          >
            Bắt đầu bài 01 →
          </Link>
          <Link href="/system-design/cheatsheet" className="btn">
            Xem cheatsheet
          </Link>
        </div>
      </section>

      {ORDER.map((g, gi) => (
        <section key={g} id={g} className="ov-group">
          <header>
            <span className={`dot cat-sd-${g}`} />
            <h2>
              {String(gi + 1).padStart(2, "0")}. {SD_GROUPS[g].vi}
            </h2>
            <span className="muted">{SD_GROUPS[g].label}</span>
          </header>
          <p className="muted ov-blurb">{SD_GROUPS[g].blurb}</p>
          <ul className="ov-grid">
            {SD_LESSONS.map((l, i) =>
              l.group !== g ? null : (
                <li key={l.slug}>
                  <Link
                    href={`/system-design/${l.slug}`}
                    className="ov-card card"
                  >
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
