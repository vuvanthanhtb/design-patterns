/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "Cheatsheet Apache Kafka — 12 khái niệm cốt lõi";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOg({
    eyebrow: "Tra cứu nhanh · Apache Kafka",
    title: "Cheatsheet Apache Kafka",
    subtitle: "Mục đích, đánh đổi chính và khi nào nên dùng từng khái niệm",
    meta: "TypeScript · Java",
    chips: [
      { label: "Nền tảng", category: "kafka-core" },
      { label: "Độ tin cậy", category: "kafka-reliability" },
      { label: "Ứng dụng thực tế", category: "kafka-patterns" },
    ],
  });
}
