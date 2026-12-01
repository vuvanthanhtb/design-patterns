/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { OG_SIZE, renderOg } from "@/lib/og";

export const alt =
  "Apache Kafka — 12 bài từ partition tới exactly-once với sơ đồ luồng dữ liệu động";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOg({
    eyebrow: "Khoá học 04 · 12 bài",
    title: "Apache Kafka",
    subtitle:
      "Partition, consumer group, ISR, exactly-once, Streams, outbox · sơ đồ động · TypeScript & Java",
    meta: "TypeScript · Java",
    chips: [
      { label: "4 Nền tảng", category: "kafka-core" },
      { label: "4 Độ tin cậy", category: "kafka-reliability" },
      { label: "4 Ứng dụng thực tế", category: "kafka-patterns" },
    ],
  });
}
