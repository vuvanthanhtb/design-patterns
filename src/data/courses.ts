/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { ARCH_GROUPS, ARCH_LESSONS } from "./arch";
import { KAFKA_GROUPS, KAFKA_LESSONS } from "./kafka";
import { CATEGORY_INFO } from "./meta";
import { REDIS_GROUPS, REDIS_LESSONS } from "./redis";
import { SQL_GROUPS, SQL_LESSONS } from "./sql";
import { ML_GROUPS, ML_LESSONS } from "./ml/lessons";
import { SD_GROUPS, SD_LESSONS } from "./sd";
import { NAV_INDEX } from "./nav";

/** Sổ đăng ký các khoá học — dùng cho sidebar, header, tìm kiếm, sitemap. */
export type CourseId =
  | "patterns"
  | "architecture"
  | "system-design"
  | "kafka"
  | "redis"
  | "sql"
  | "ml";

export interface CourseItem {
  slug: string;
  name: string;
  viName: string;
  group: string;
  intent: string;
  num: string;
  href: string;
  /** Khoá lưu tiến độ trong localStorage. */
  progressKey: string;
}

export interface Course {
  id: CourseId;
  title: string;
  short: string;
  tagline: string;
  overview: string;
  cheatsheet: string;
  languages: string;
  groups: { id: string; label: string; color: string }[];
  items: CourseItem[];
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const COURSES: Record<CourseId, Course> = {
  patterns: {
    id: "patterns",
    title: "Design Patterns",
    short: "Mẫu thiết kế GoF",
    tagline: "23 mẫu thiết kế GoF qua sơ đồ UML và sơ đồ tuần tự động.",
    overview: "/patterns",
    cheatsheet: "/cheatsheet",
    languages: "TypeScript · Java",
    groups: (["creational", "structural", "behavioral"] as const).map((c) => ({
      id: c,
      label: cap(CATEGORY_INFO[c].vi.replace("Nhóm ", "")),
      color: `var(--cat-${c})`,
    })),
    items: NAV_INDEX.map((p) => ({
      slug: p.slug,
      name: p.name,
      viName: p.viName,
      group: p.category,
      intent: p.intent,
      num: p.num,
      href: `/patterns/${p.slug}`,
      progressKey: p.slug,
    })),
  },
  architecture: {
    id: "architecture",
    title: "Architecture Patterns",
    short: "Mẫu kiến trúc",
    tagline:
      "14 mẫu kiến trúc phần mềm qua sơ đồ hệ thống có luồng dữ liệu động.",
    overview: "/architecture",
    cheatsheet: "/architecture/cheatsheet",
    languages: "TypeScript · Java",
    groups: (["app", "distributed", "data"] as const).map((g) => ({
      id: `arch-${g}`,
      label: ARCH_GROUPS[g].vi,
      color: `var(--cat-arch-${g})`,
    })),
    items: ARCH_LESSONS.map((l, i) => ({
      slug: l.slug,
      name: l.name,
      viName: l.viName,
      group: `arch-${l.group}`,
      intent: l.intent,
      num: String(i + 1).padStart(2, "0"),
      href: `/architecture/${l.slug}`,
      progressKey: `arch:${l.slug}`,
    })),
  },
  "system-design": {
    id: "system-design",
    title: "System Design",
    short: "Thiết kế hệ thống",
    tagline:
      "12 bài thiết kế hệ thống lớn: cân bằng tải, cache, sharding, CAP và các bài toán thực tế.",
    overview: "/system-design",
    cheatsheet: "/system-design/cheatsheet",
    languages: "TypeScript · Java",
    groups: (["blocks", "data", "cases"] as const).map((g) => ({
      id: `sd-${g}`,
      label: SD_GROUPS[g].vi,
      color: `var(--cat-sd-${g})`,
    })),
    items: SD_LESSONS.map((l, i) => ({
      slug: l.slug,
      name: l.name,
      viName: l.viName,
      group: `sd-${l.group}`,
      intent: l.intent,
      num: String(i + 1).padStart(2, "0"),
      href: `/system-design/${l.slug}`,
      progressKey: `sd:${l.slug}`,
    })),
  },
  kafka: {
    id: "kafka",
    title: "Apache Kafka",
    short: "Nền tảng streaming",
    tagline:
      "12 bài Kafka từ partition, consumer group tới replication, exactly-once và các mẫu dùng thực tế.",
    overview: "/kafka",
    cheatsheet: "/kafka/cheatsheet",
    languages: "TypeScript · Java",
    groups: (["core", "reliability", "patterns"] as const).map((g) => ({
      id: `kafka-${g}`,
      label: KAFKA_GROUPS[g].vi,
      color: `var(--cat-kafka-${g})`,
    })),
    items: KAFKA_LESSONS.map((l, i) => ({
      slug: l.slug,
      name: l.name,
      viName: l.viName,
      group: `kafka-${l.group}`,
      intent: l.intent,
      num: String(i + 1).padStart(2, "0"),
      href: `/kafka/${l.slug}`,
      progressKey: `kafka:${l.slug}`,
    })),
  },
  redis: {
    id: "redis",
    title: "Redis",
    short: "Kho dữ liệu trong RAM",
    tagline:
      "12 bài Redis từ kiểu dữ liệu, persistence tới Sentinel, Cluster và các mẫu cache, khoá phân tán.",
    overview: "/redis",
    cheatsheet: "/redis/cheatsheet",
    languages: "TypeScript · Java",
    groups: (["core", "ha", "patterns"] as const).map((g) => ({
      id: `redis-${g}`,
      label: REDIS_GROUPS[g].vi,
      color: `var(--cat-redis-${g})`,
    })),
    items: REDIS_LESSONS.map((l, i) => ({
      slug: l.slug,
      name: l.name,
      viName: l.viName,
      group: `redis-${l.group}`,
      intent: l.intent,
      num: String(i + 1).padStart(2, "0"),
      href: `/redis/${l.slug}`,
      progressKey: `redis:${l.slug}`,
    })),
  },
  sql: {
    id: "sql",
    title: "SQL",
    short: "Cơ sở dữ liệu quan hệ",
    tagline:
      "12 bài SQL từ chỉ mục B+Tree, JOIN, query planner tới giao dịch, MVCC, deadlock và phân vùng dữ liệu.",
    overview: "/sql",
    cheatsheet: "/sql/cheatsheet",
    languages: "TypeScript · Java",
    groups: (["query", "tx", "design"] as const).map((g) => ({
      id: `sql-${g}`,
      label: SQL_GROUPS[g].vi,
      color: `var(--cat-sql-${g})`,
    })),
    items: SQL_LESSONS.map((l, i) => ({
      slug: l.slug,
      name: l.name,
      viName: l.viName,
      group: `sql-${l.group}`,
      intent: l.intent,
      num: String(i + 1).padStart(2, "0"),
      href: `/sql/${l.slug}`,
      progressKey: `sql:${l.slug}`,
    })),
  },
  ml: {
    id: "ml",
    title: "Machine Learning",
    short: "Thuật toán ML",
    tagline: "11 thuật toán học máy nền tảng qua biểu đồ mô phỏng từng bước.",
    overview: "/ml",
    cheatsheet: "/ml/cheatsheet",
    languages: "Python",
    groups: (["foundation", "supervised", "unsupervised"] as const).map(
      (g) => ({
        id: g,
        label: cap(ML_GROUPS[g].vi.replace("Học ", "")),
        color: `var(--cat-${g})`,
      }),
    ),
    items: ML_LESSONS.map((l, i) => ({
      slug: l.slug,
      name: l.name,
      viName: l.viName,
      group: l.group,
      intent: l.intent,
      num: String(i + 1).padStart(2, "0"),
      href: `/ml/${l.slug}`,
      progressKey: `ml:${l.slug}`,
    })),
  },
};

/**
 * Thứ tự hiển thị: 01 Design Patterns · 02 Architecture Patterns · 03 System Design ·
 * 04 Apache Kafka · 05 Redis · 06 SQL · Machine Learning luôn đứng cuối.
 */
export const COURSE_LIST = [
  COURSES.patterns,
  COURSES.architecture,
  COURSES["system-design"],
  COURSES.kafka,
  COURSES.redis,
  COURSES.sql,
  COURSES.ml,
];

/** Khoá học ứng với đường dẫn hiện tại (mặc định: Design Patterns). */
export function courseFromPath(path: string): Course {
  const seg = path.split("/")[1];
  if (seg === "ml") return COURSES.ml;
  if (seg === "architecture") return COURSES.architecture;
  if (seg === "system-design") return COURSES["system-design"];
  if (seg === "kafka") return COURSES.kafka;
  if (seg === "redis") return COURSES.redis;
  if (seg === "sql") return COURSES.sql;
  return COURSES.patterns;
}

/** Slug bài học đang mở, nếu có. */
export function lessonFromPath(path: string): string | null {
  const m = path.match(
    /^\/(?:patterns|architecture|system-design|kafka|redis|sql|ml)\/([^/]+)$/,
  );
  return m && m[1] !== "cheatsheet" ? m[1] : null;
}
