/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArchLessonPlayer } from "@/components/arch/ArchLessonPlayer";
import { JsonLd } from "@/components/JsonLd";
import {
  getRedisLesson,
  REDIS_COURSE,
  REDIS_GROUP_NUM,
  REDIS_GROUPS,
  REDIS_LESSONS,
} from "@/data/redis";
import { REDIS_CODE } from "@/data/redis/code";
import {
  absoluteUrl,
  fitDescription,
  fitTitle,
  ORGANIZATION,
  pageMetadata,
  SITE,
  codeSamples,
} from "@/lib/site";

type Params = PageProps<"/redis/[slug]">["params"];

export function generateStaticParams() {
  return REDIS_LESSONS.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/redis/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const found = getRedisLesson(slug);
  if (!found) return { title: "Không tìm thấy", robots: { index: false } };
  const p = found.lesson;
  return pageMetadata({
    // "Tên (tên Việt) · Loại" — rút gọn khi vượt 65 ký tự
    title: fitTitle([`${p.name} (${p.viName}) · Redis`, `${p.name} · Redis`]),
    description: fitDescription(
      p.intent,
      "Sơ đồ Redis động, ví dụ TypeScript và Java.",
    ),
    path: `/redis/${slug}`,
    type: "article",
    image: {
      url: `/redis/${slug}/og.png`,
      alt: `${p.name} (${p.viName}) — Redis · sơ đồ luồng dữ liệu, TypeScript và Java`,
    },
    section: "Redis",
    keywords: [
      p.name,
      p.viName,
      `redis ${p.name.toLowerCase()}`,
      `${p.name} TypeScript`,
      `${p.name} Java`,
    ],
  });
}

/** Đọc params trong <Suspense> (Cache Components); mọi slug được prerender lúc build. */
export default function RedisLessonPage({
  params,
}: PageProps<"/redis/[slug]">) {
  return (
    <Suspense
      fallback={
        <div
          className="lesson"
          aria-busy="true"
          aria-label="Đang tải bài học"
        />
      }
    >
      <Lesson params={params} />
    </Suspense>
  );
}

async function Lesson({ params }: { params: Params }) {
  const { slug } = await params;
  const found = getRedisLesson(slug);
  if (!found) notFound();
  const { lesson, index, prev, next } = found;
  const siblings = REDIS_LESSONS.filter((x) => x.group === lesson.group);
  const url = absoluteUrl(`/redis/${slug}`);
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      ...codeSamples(url, lesson.name, [
        { language: "TypeScript", runtime: "Node.js 22+", file: `${slug}.ts` },
        {
          language: "Java",
          runtime: "Java 21+",
          file: REDIS_CODE[slug].javaFile,
        },
      ]),
      {
        "@type": "LearningResource",
        "@id": `${url}#lesson`,
        name: `${lesson.name} — ${lesson.viName}`,
        description: lesson.intent,
        url,
        image: absoluteUrl(`/redis/${slug}/og.png`),
        inLanguage: SITE.language,
        learningResourceType: "Lesson",
        educationalLevel: "Intermediate",
        isAccessibleForFree: true,
        teaches: `Redis: ${lesson.name}`,
        about: [
          { "@type": "Thing", name: "Redis" },
          { "@type": "Thing", name: lesson.name },
        ],
        author: { "@type": "Person", name: SITE.author },
        provider: ORGANIZATION,
        dateModified: SITE.updated,
        isPartOf: {
          "@type": "Course",
          "@id": absoluteUrl("/redis#course"),
          name: "Redis — 12 bài từ nền tảng tới thực tế",
        },
        position: index + 1,
        programmingLanguage: ["TypeScript", "Java"],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: SITE.name,
            item: absoluteUrl("/"),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Redis",
            item: absoluteUrl("/redis"),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: REDIS_GROUPS[lesson.group].vi,
            item: absoluteUrl(`/redis#${lesson.group}`),
          },
          { "@type": "ListItem", position: 4, name: lesson.name, item: url },
        ],
      },
    ],
  };
  return (
    <>
      <JsonLd data={structuredData} />
      <ArchLessonPlayer
        key={lesson.slug}
        lesson={lesson}
        course={REDIS_COURSE}
        example={REDIS_CODE[slug]}
        groupLabel={REDIS_GROUPS[lesson.group].vi}
        groupNum={REDIS_GROUP_NUM[lesson.group]}
        lessonInGroup={{
          n: siblings.findIndex((x) => x.slug === slug) + 1,
          of: siblings.length,
        }}
        prev={prev && { slug: prev.slug, name: prev.name }}
        next={next && { slug: next.slug, name: next.name }}
      />
    </>
  );
}
