/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { MetadataRoute } from "next";
import { ARCH_LESSONS } from "@/data/arch";
import { KAFKA_LESSONS } from "@/data/kafka";
import { ML_LESSONS } from "@/data/ml";
import { SD_LESSONS } from "@/data/sd";
import { PATTERNS } from "@/data/patterns";
import { REDIS_LESSONS } from "@/data/redis";
import { SQL_LESSONS } from "@/data/sql";
import { absoluteUrl, SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(SITE.updated);
  const entries: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "monthly", priority: 1 },
    {
      url: absoluteUrl("/patterns"),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: absoluteUrl("/architecture"),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: absoluteUrl("/architecture/cheatsheet"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: absoluteUrl("/system-design"),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: absoluteUrl("/system-design/cheatsheet"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    { url: absoluteUrl("/kafka"), changeFrequency: "monthly", priority: 0.9 },
    {
      url: absoluteUrl("/kafka/cheatsheet"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    { url: absoluteUrl("/redis"), changeFrequency: "monthly", priority: 0.9 },
    {
      url: absoluteUrl("/redis/cheatsheet"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    { url: absoluteUrl("/sql"), changeFrequency: "monthly", priority: 0.9 },
    {
      url: absoluteUrl("/sql/cheatsheet"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    { url: absoluteUrl("/ml"), changeFrequency: "monthly", priority: 0.9 },
    {
      url: absoluteUrl("/ml/cheatsheet"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: absoluteUrl("/cheatsheet"),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    ...PATTERNS.map((p) => ({
      url: absoluteUrl(`/patterns/${p.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.9,
      images: [absoluteUrl(`/patterns/${p.slug}/og.png`)],
    })),
    ...ARCH_LESSONS.map((l) => ({
      url: absoluteUrl(`/architecture/${l.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.85,
      images: [absoluteUrl(`/architecture/${l.slug}/og.png`)],
    })),
    ...SD_LESSONS.map((l) => ({
      url: absoluteUrl(`/system-design/${l.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.85,
      images: [absoluteUrl(`/system-design/${l.slug}/og.png`)],
    })),
    ...KAFKA_LESSONS.map((l) => ({
      url: absoluteUrl(`/kafka/${l.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.85,
      images: [absoluteUrl(`/kafka/${l.slug}/og.png`)],
    })),
    ...REDIS_LESSONS.map((l) => ({
      url: absoluteUrl(`/redis/${l.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.85,
      images: [absoluteUrl(`/redis/${l.slug}/og.png`)],
    })),
    ...SQL_LESSONS.map((l) => ({
      url: absoluteUrl(`/sql/${l.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.85,
      images: [absoluteUrl(`/sql/${l.slug}/og.png`)],
    })),
    ...ML_LESSONS.map((l) => ({
      url: absoluteUrl(`/ml/${l.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.8,
      images: [absoluteUrl(`/ml/${l.slug}/og.png`)],
    })),
  ];
  return entries.map((e) => ({ ...e, lastModified }));
}
