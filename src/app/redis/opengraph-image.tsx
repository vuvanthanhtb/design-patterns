/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { OG_SIZE, renderOg } from "@/lib/og";

export const alt =
  "Redis — 12 bài từ kiểu dữ liệu tới Cluster, khoá phân tán với sơ đồ động";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOg({
    eyebrow: "Khoá học 05 · 12 bài",
    title: "Redis",
    subtitle:
      "Kiểu dữ liệu, persistence, Sentinel, Cluster, cache, lock · sơ đồ động · TypeScript & Java",
    meta: "TypeScript · Java",
    chips: [
      { label: "4 Nền tảng", category: "redis-core" },
      { label: "4 Bền vững & mở rộng", category: "redis-ha" },
      { label: "4 Ứng dụng thực tế", category: "redis-patterns" },
    ],
  });
}
