/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { coreLessons } from "./core";
import { patternLessons } from "./patterns";
import { reliabilityLessons } from "./reliability";
import type { FlowCourse } from "@/lib/arch/types";
import type { KafkaGroup, KafkaLesson } from "./types";

export type { KafkaGroup, KafkaLesson } from "./types";

export const KAFKA_GROUPS: Record<
  KafkaGroup,
  { label: string; vi: string; blurb: string }
> = {
  core: {
    label: "Core concepts",
    vi: "Nền tảng",
    blurb:
      "Topic, partition, producer, consumer group và offset — bộ khung mà mọi tính năng khác của Kafka dựa vào.",
  },
  reliability: {
    label: "Reliability",
    vi: "Độ tin cậy",
    blurb:
      "Sao chép, xác nhận ghi, giao dịch và dọn log: Kafka giữ dữ liệu an toàn thế nào và đánh đổi gì.",
  },
  patterns: {
    label: "In practice",
    vi: "Ứng dụng thực tế",
    blurb:
      "Xử lý luồng, retry/DLQ, outbox + CDC và quản lý schema khi đưa Kafka vào hệ thống thật.",
  },
};

export const KAFKA_GROUP_NUM: Record<KafkaGroup, string> = {
  core: "01",
  reliability: "02",
  patterns: "03",
};

/** Toàn bộ nội dung là hằng số trong mã nguồn — không gọi API. */
export const KAFKA_LESSONS: KafkaLesson[] = [
  ...coreLessons,
  ...reliabilityLessons,
  ...patternLessons,
];

export function getKafkaLesson(slug: string) {
  const index = KAFKA_LESSONS.findIndex((l) => l.slug === slug);
  if (index === -1) return null;
  return {
    lesson: KAFKA_LESSONS[index],
    index,
    prev: KAFKA_LESSONS[index - 1] ?? null,
    next: KAFKA_LESSONS[index + 1] ?? null,
  };
}

/** Cấu hình trình phát bài học dùng chung với khoá Kiến trúc. */
export const KAFKA_COURSE: FlowCourse = {
  base: "/kafka",
  progress: "kafka",
  cat: "kafka",
  doneLabel: "khoá Kafka",
  diagramTitle: "Sơ đồ Kafka",
};
