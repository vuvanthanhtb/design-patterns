/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { Rich } from "@/components/Rich";
import { KAFKA_GROUPS, KAFKA_LESSONS } from "@/data/kafka";
import { absoluteUrl, breadcrumb, pageMetadata, SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Cheatsheet Apache Kafka: 12 khái niệm · Học trực quan",
  description:
    "Bảng tra cứu nhanh 12 khái niệm Apache Kafka: partition, consumer group, ISR, acks, transactions, compaction… cùng mục đích, đánh đổi và khi nào dùng.",
  path: "/kafka/cheatsheet",
});

const mainEntity = {
  "@type": "ItemList",
  name: "12 khái niệm Apache Kafka",
  itemListElement: KAFKA_LESSONS.map((l, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: l.name,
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
      { name: "Cheatsheet", path: "/kafka/cheatsheet" },
    ]),
  ],
};

export default function KafkaCheatsheet() {
  return (
    <div className="overview">
      <JsonLd data={structuredData} />
      <section className="card hero hero-sm">
        <p className="crumb">Tra cứu nhanh · Apache Kafka</p>
        <h1>Cheatsheet Apache Kafka</h1>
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
            {KAFKA_LESSONS.map((l, i) => (
              <tr key={l.slug}>
                <td className="muted">{String(i + 1).padStart(2, "0")}</td>
                <td>
                  <Link href={`/kafka/${l.slug}`} className="sheet-name">
                    {l.name}
                  </Link>
                  <div className="muted">{l.viName}</div>
                </td>
                <td>
                  <span className={`chip chip-cat cat-kafka-${l.group}`}>
                    {KAFKA_GROUPS[l.group].vi}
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
