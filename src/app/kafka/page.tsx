/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { Metadata } from "next";
import Link from "next/link";
import { ArchDiagram } from "@/components/arch/ArchDiagram";
import { JsonLd } from "@/components/JsonLd";
import { KAFKA_GROUPS, KAFKA_LESSONS } from "@/data/kafka";
import type { KafkaGroup } from "@/data/kafka";
import {
  ORGANIZATION,
  SITE,
  absoluteUrl,
  breadcrumb,
  pageMetadata,
} from "@/lib/site";

const ORDER: KafkaGroup[] = ["core", "reliability", "patterns"];
const TITLE = "Apache Kafka: 12 bài từ partition tới exactly-once";
const DESC =
  "Khoá học Apache Kafka: topic, partition, consumer group, ISR, exactly-once, Kafka Streams, outbox + CDC… qua sơ đồ động, code TypeScript và Java chạy thật.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESC,
  path: "/kafka",
});

const mainEntity = {
  "@type": "Course",
  "@id": absoluteUrl("/kafka#course"),
  name: TITLE,
  description: DESC,
  url: absoluteUrl("/kafka"),
  inLanguage: SITE.language,
  isAccessibleForFree: true,
  educationalLevel: "Intermediate",
  teaches: "Apache Kafka: kiến trúc, độ tin cậy và các mẫu sử dụng thực tế",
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
  hasPart: KAFKA_LESSONS.map((l) => ({
    "@type": "LearningResource",
    name: `${l.name} — ${l.viName}`,
    url: absoluteUrl(`/kafka/${l.slug}`),
  })),
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    mainEntity,
    breadcrumb([
      { name: SITE.name, path: "/" },
      { name: "Apache Kafka", path: "/kafka" },
    ]),
  ],
};

export default function KafkaOverview() {
  return (
    <div className="overview">
      <JsonLd data={structuredData} />
      <section className="card hero">
        <p className="crumb">
          Khoá học 04 · {KAFKA_LESSONS.length} bài · TypeScript & Java
        </p>
        <h1>
          Học <mark>Apache Kafka</mark> bằng sơ đồ động
        </h1>
        <p className="subtitle">
          Từ topic, partition, consumer group tới replication, exactly-once và
          các mẫu dùng Kafka trong hệ thống thật. Mỗi bài là một sơ đồ có bản
          ghi, ack và lỗi chạy theo từng bước, kèm code TypeScript & Java mô
          phỏng cơ chế bên trong, chạy thật.
        </p>
        <div className="hero-actions">
          <Link
            href={`/kafka/${KAFKA_LESSONS[0].slug}`}
            className="btn btn-green"
          >
            Bắt đầu bài 01 →
          </Link>
          <Link href="/kafka/cheatsheet" className="btn">
            Xem cheatsheet
          </Link>
        </div>
      </section>

      {ORDER.map((g, gi) => (
        <section key={g} id={g} className="ov-group">
          <header>
            <span className={`dot cat-kafka-${g}`} />
            <h2>
              {String(gi + 1).padStart(2, "0")}. {KAFKA_GROUPS[g].vi}
            </h2>
            <span className="muted">{KAFKA_GROUPS[g].label}</span>
          </header>
          <p className="muted ov-blurb">{KAFKA_GROUPS[g].blurb}</p>
          <ul className="ov-grid">
            {KAFKA_LESSONS.map((l, i) =>
              l.group !== g ? null : (
                <li key={l.slug}>
                  <Link href={`/kafka/${l.slug}`} className="ov-card card">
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
