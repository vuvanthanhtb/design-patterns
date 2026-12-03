/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { designLessons } from "./design";
import { queryLessons } from "./query";
import { txLessons } from "./tx";
import type { FlowCourse } from "@/lib/arch/types";
import type { SqlGroup, SqlLesson } from "./types";

export type { SqlGroup, SqlLesson } from "./types";

export const SQL_GROUPS: Record<
  SqlGroup,
  { label: string; vi: string; blurb: string }
> = {
  query: {
    label: "Queries & indexes",
    vi: "Truy vấn & chỉ mục",
    blurb:
      "B+Tree, chỉ mục kết hợp, thuật toán JOIN và bộ tối ưu truy vấn: CSDL tìm dữ liệu nhanh thế nào và vì sao đôi khi lại chậm.",
  },
  tx: {
    label: "Transactions & concurrency",
    vi: "Giao dịch & đồng thời",
    blurb:
      "WAL, mức cô lập, MVCC, khoá và deadlock: cách CSDL giữ dữ liệu đúng khi máy sập và khi nhiều giao dịch chạy cùng lúc.",
  },
  design: {
    label: "Schema & scaling",
    vi: "Thiết kế & mở rộng",
    blurb:
      "Chuẩn hoá, N+1, phân trang và phân vùng: những quyết định thiết kế ảnh hưởng trực tiếp tới hiệu năng ứng dụng.",
  },
};

export const SQL_GROUP_NUM: Record<SqlGroup, string> = {
  query: "01",
  tx: "02",
  design: "03",
};

/** Toàn bộ nội dung là hằng số trong mã nguồn — không gọi API. */
export const SQL_LESSONS: SqlLesson[] = [
  ...queryLessons,
  ...txLessons,
  ...designLessons,
];

export function getSqlLesson(slug: string) {
  const index = SQL_LESSONS.findIndex((l) => l.slug === slug);
  if (index === -1) return null;
  return {
    lesson: SQL_LESSONS[index],
    index,
    prev: SQL_LESSONS[index - 1] ?? null,
    next: SQL_LESSONS[index + 1] ?? null,
  };
}

/** Cấu hình trình phát bài học dùng chung với khoá Kiến trúc. */
export const SQL_COURSE: FlowCourse = {
  base: "/sql",
  progress: "sql",
  cat: "sql",
  doneLabel: "khoá SQL",
  diagramTitle: "Sơ đồ SQL",
};
