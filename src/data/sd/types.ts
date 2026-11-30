/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { ArchLesson } from "@/lib/arch/types";

export type SdGroup = "blocks" | "data" | "cases";

/** Bài System Design dùng chung định dạng "sơ đồ hệ thống + luồng chạy" với khoá Kiến trúc. */
export type SdLesson = ArchLesson<SdGroup>;
