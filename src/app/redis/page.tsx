/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { Metadata } from "next";
import Link from "next/link";
import { ArchDiagram } from "@/components/arch/ArchDiagram";
import { JsonLd } from "@/components/JsonLd";
import { REDIS_GROUPS, REDIS_LESSONS } from "@/data/redis";
import type { RedisGroup } from "@/data/redis";
import {
  ORGANIZATION,
  SITE,
  absoluteUrl,
  breadcrumb,
  pageMetadata,
} from "@/lib/site";

const ORDER: RedisGroup[] = ["core", "ha", "patterns"];
const TITLE = "Redis: 12 bài từ kiểu dữ liệu tới Cluster và khoá phân tán";
const DESC =
  "Khoá học Redis: kiểu dữ liệu, event loop, persistence, replication, Sentinel, Cluster, cache-aside, khoá phân tán… qua sơ đồ động, code TypeScript và Java.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESC,
  path: "/redis",
});

const mainEntity = {
  "@type": "Course",
  "@id": absoluteUrl("/redis#course"),
  name: TITLE,
  description: DESC,
  url: absoluteUrl("/redis"),
  inLanguage: SITE.language,
  isAccessibleForFree: true,
  educationalLevel: "Intermediate",
  teaches:
    "Redis: cấu trúc dữ liệu, độ bền, mở rộng và các mẫu sử dụng thực tế",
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
  hasPart: REDIS_LESSONS.map((l) => ({
    "@type": "LearningResource",
    name: `${l.name} — ${l.viName}`,
    url: absoluteUrl(`/redis/${l.slug}`),
  })),
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    mainEntity,
    breadcrumb([
      { name: SITE.name, path: "/" },
      { name: "Redis", path: "/redis" },
    ]),
  ],
};

export default function RedisOverview() {
  return (
    <div className="overview">
      <JsonLd data={structuredData} />
      <section className="card hero">
        <p className="crumb">
          Khoá học 05 · {REDIS_LESSONS.length} bài · TypeScript & Java
        </p>
        <h1>
          Học <mark>Redis</mark> bằng sơ đồ động
        </h1>
        <p className="subtitle">
          Từ kiểu dữ liệu, event loop đơn luồng tới persistence, Sentinel,
          Cluster và các mẫu dùng Redis hằng ngày: cache, khoá phân tán, giới
          hạn tần suất, Stream. Mỗi bài là một sơ đồ có lệnh, phản hồi và lỗi
          chạy theo từng bước, kèm code TypeScript & Java mô phỏng, chạy thật.
        </p>
        <div className="hero-actions">
          <Link
            href={`/redis/${REDIS_LESSONS[0].slug}`}
            className="btn btn-green"
          >
            Bắt đầu bài 01 →
          </Link>
          <Link href="/redis/cheatsheet" className="btn">
            Xem cheatsheet
          </Link>
        </div>
      </section>

      {ORDER.map((g, gi) => (
        <section key={g} id={g} className="ov-group">
          <header>
            <span className={`dot cat-redis-${g}`} />
            <h2>
              {String(gi + 1).padStart(2, "0")}. {REDIS_GROUPS[g].vi}
            </h2>
            <span className="muted">{REDIS_GROUPS[g].label}</span>
          </header>
          <p className="muted ov-blurb">{REDIS_GROUPS[g].blurb}</p>
          <ul className="ov-grid">
            {REDIS_LESSONS.map((l, i) =>
              l.group !== g ? null : (
                <li key={l.slug}>
                  <Link href={`/redis/${l.slug}`} className="ov-card card">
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
