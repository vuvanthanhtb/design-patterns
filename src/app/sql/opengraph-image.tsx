/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { OG_SIZE, renderOg } from "@/lib/og";

export const alt =
  "SQL — 12 bài từ chỉ mục, giao dịch tới phân vùng với sơ đồ động";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOg({
    eyebrow: "Khoá học 06 · 12 bài",
    title: "SQL",
    subtitle:
      "B+Tree, JOIN, planner, WAL, MVCC, isolation, N+1, sharding · sơ đồ động · TypeScript & Java",
    meta: "TypeScript · Java",
    chips: [
      { label: "4 Truy vấn & chỉ mục", category: "sql-query" },
      { label: "4 Giao dịch & đồng thời", category: "sql-tx" },
      { label: "4 Thiết kế & mở rộng", category: "sql-design" },
    ],
  });
}
