/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { coreLessons } from "./core";
import { patternLessons } from "./patterns";
import { haLessons } from "./ha";
import type { FlowCourse } from "@/lib/arch/types";
import type { RedisGroup, RedisLesson } from "./types";

export type { RedisGroup, RedisLesson } from "./types";

export const REDIS_GROUPS: Record<
  RedisGroup,
  { label: string; vi: string; blurb: string }
> = {
  core: {
    label: "Core concepts",
    vi: "Nền tảng",
    blurb:
      "Kiểu dữ liệu, event loop đơn luồng, giao dịch và hạn dùng của key — những gì làm Redis vừa nhanh vừa đơn giản.",
  },
  ha: {
    label: "Durability & scaling",
    vi: "Bền vững & mở rộng",
    blurb:
      "Lưu xuống đĩa, sao chép, tự chuyển đổi dự phòng và chia dữ liệu ra nhiều node: Redis sống sót và lớn lên thế nào.",
  },
  patterns: {
    label: "In practice",
    vi: "Ứng dụng thực tế",
    blurb:
      "Cache-aside, khoá phân tán, giới hạn tần suất và hàng đợi bằng Stream — các cách dùng Redis phổ biến nhất.",
  },
};

export const REDIS_GROUP_NUM: Record<RedisGroup, string> = {
  core: "01",
  ha: "02",
  patterns: "03",
};

/** Toàn bộ nội dung là hằng số trong mã nguồn — không gọi API. */
export const REDIS_LESSONS: RedisLesson[] = [
  ...coreLessons,
  ...haLessons,
  ...patternLessons,
];

export function getRedisLesson(slug: string) {
  const index = REDIS_LESSONS.findIndex((l) => l.slug === slug);
  if (index === -1) return null;
  return {
    lesson: REDIS_LESSONS[index],
    index,
    prev: REDIS_LESSONS[index - 1] ?? null,
    next: REDIS_LESSONS[index + 1] ?? null,
  };
}

/** Cấu hình trình phát bài học dùng chung với khoá Kiến trúc. */
export const REDIS_COURSE: FlowCourse = {
  base: "/redis",
  progress: "redis",
  cat: "redis",
  doneLabel: "khoá Redis",
  diagramTitle: "Sơ đồ Redis",
};
