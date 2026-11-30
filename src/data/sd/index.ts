/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { blockLessons } from "./blocks";
import { caseLessons } from "./cases";
import { dataLessons } from "./data";
import type { FlowCourse } from "@/lib/arch/types";
import type { SdGroup, SdLesson } from "./types";

export type { SdGroup, SdLesson } from "./types";

export const SD_GROUPS: Record<
  SdGroup,
  { label: string; vi: string; blurb: string }
> = {
  blocks: {
    label: "Building blocks",
    vi: "Khối nền tảng",
    blurb:
      "Các thành phần có mặt trong hầu hết hệ thống lớn: cân bằng tải, cache, CDN, giới hạn tần suất.",
  },
  data: {
    label: "Data at scale",
    vi: "Dữ liệu quy mô lớn",
    blurb:
      "Nhân bản, chia nhỏ và truyền dữ liệu giữa nhiều máy — cùng những đánh đổi không tránh được.",
  },
  cases: {
    label: "Case studies",
    vi: "Bài toán thực tế",
    blurb:
      "Ghép các khối nền tảng để thiết kế những hệ thống quen thuộc từ đầu tới cuối.",
  },
};

export const SD_GROUP_NUM: Record<SdGroup, string> = {
  blocks: "01",
  data: "02",
  cases: "03",
};

/** Toàn bộ nội dung là hằng số trong mã nguồn — không gọi API. */
export const SD_LESSONS: SdLesson[] = [
  ...blockLessons,
  ...dataLessons,
  ...caseLessons,
];

export function getSdLesson(slug: string) {
  const index = SD_LESSONS.findIndex((l) => l.slug === slug);
  if (index === -1) return null;
  return {
    lesson: SD_LESSONS[index],
    index,
    prev: SD_LESSONS[index - 1] ?? null,
    next: SD_LESSONS[index + 1] ?? null,
  };
}

/** Cấu hình trình phát bài học dùng chung với khoá Kiến trúc. */
export const SD_COURSE: FlowCourse = {
  base: "/system-design",
  progress: "sd",
  cat: "sd",
  doneLabel: "khoá System Design",
  diagramTitle: "Sơ đồ hệ thống",
};
