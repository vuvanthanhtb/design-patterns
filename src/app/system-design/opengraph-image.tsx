/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { OG_SIZE, renderOg } from "@/lib/og";

export const alt =
  "System Design — 12 bài thiết kế hệ thống lớn với sơ đồ luồng dữ liệu động";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOg({
    eyebrow: "Khoá học 03 · 12 bài",
    title: "System Design",
    subtitle:
      "Load balancer, cache, sharding, CAP, news feed, chat · sơ đồ động · TypeScript & Java",
    meta: "TypeScript · Java",
    chips: [
      { label: "4 Khối nền tảng", category: "sd-blocks" },
      { label: "4 Dữ liệu quy mô lớn", category: "sd-data" },
      { label: "4 Bài toán thực tế", category: "sd-cases" },
    ],
  });
}
