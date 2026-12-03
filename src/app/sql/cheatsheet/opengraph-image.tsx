/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "Cheatsheet SQL — 12 khái niệm cốt lõi";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOg({
    eyebrow: "Tra cứu nhanh · SQL",
    title: "Cheatsheet SQL",
    subtitle: "Mục đích, đánh đổi chính và khi nào nên dùng từng khái niệm",
    meta: "TypeScript · Java",
    chips: [
      { label: "Truy vấn & chỉ mục", category: "sql-query" },
      { label: "Giao dịch & đồng thời", category: "sql-tx" },
      { label: "Thiết kế & mở rộng", category: "sql-design" },
    ],
  });
}
