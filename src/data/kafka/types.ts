/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { ArchLesson } from "@/lib/arch/types";

export type KafkaGroup = "core" | "reliability" | "patterns";

/** Bài Kafka dùng chung định dạng "sơ đồ hệ thống + luồng chạy" với khoá Kiến trúc. */
export type KafkaLesson = ArchLesson<KafkaGroup>;
