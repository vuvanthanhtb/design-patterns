/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "Cheatsheet Redis — 12 khái niệm cốt lõi";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOg({
    eyebrow: "Tra cứu nhanh · Redis",
    title: "Cheatsheet Redis",
    subtitle: "Mục đích, đánh đổi chính và khi nào nên dùng từng khái niệm",
    meta: "TypeScript · Java",
    chips: [
      { label: "Nền tảng", category: "redis-core" },
      { label: "Bền vững & mở rộng", category: "redis-ha" },
      { label: "Ứng dụng thực tế", category: "redis-patterns" },
    ],
  });
}
