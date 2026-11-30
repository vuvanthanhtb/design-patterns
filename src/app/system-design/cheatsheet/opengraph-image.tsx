/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "Cheatsheet System Design — 12 khái niệm thiết kế hệ thống";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOg({
    eyebrow: "Tra cứu nhanh · System Design",
    title: "Cheatsheet System Design",
    subtitle: "Mục đích, đánh đổi chính và khi nào nên dùng từng khái niệm",
    meta: "TypeScript · Java",
    chips: [
      { label: "Khối nền tảng", category: "sd-blocks" },
      { label: "Dữ liệu quy mô lớn", category: "sd-data" },
      { label: "Bài toán thực tế", category: "sd-cases" },
    ],
  });
}
