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
  getSdLesson,
  SD_COURSE,
  SD_GROUP_NUM,
  SD_GROUPS,
  SD_LESSONS,
} from "@/data/sd";
import { SD_CODE } from "@/data/sd/code";
import {
  absoluteUrl,
  fitDescription,
  fitTitle,
  ORGANIZATION,
  pageMetadata,
  SITE,
  codeSamples,
} from "@/lib/site";

type Params = PageProps<"/system-design/[slug]">["params"];

export function generateStaticParams() {
  return SD_LESSONS.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/system-design/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const found = getSdLesson(slug);
  if (!found) return { title: "Không tìm thấy", robots: { index: false } };
  const p = found.lesson;
  return pageMetadata({
    // "Tên (tên Việt) · Loại" — rút gọn khi vượt 65 ký tự
    title: fitTitle([
      `${p.name} (${p.viName}) · System Design`,
      `${p.name} · System Design`,
    ]),
    description: fitDescription(
      p.intent,
      "Sơ đồ hệ thống động, ví dụ TypeScript và Java.",
    ),
    path: `/system-design/${slug}`,
    type: "article",
    image: {
      url: `/system-design/${slug}/og.png`,
      alt: `${p.name} (${p.viName}) — thiết kế hệ thống · sơ đồ luồng dữ liệu, TypeScript và Java`,
    },
    section: "System Design",
    keywords: [
      p.name,
      p.viName,
      `${p.name} system design`,
      `${p.name} TypeScript`,
      `${p.name} Java`,
    ],
  });
}

/** Đọc params trong <Suspense> (Cache Components); mọi slug được prerender lúc build. */
export default function SdLessonPage({
  params,
}: PageProps<"/system-design/[slug]">) {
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
  const found = getSdLesson(slug);
  if (!found) notFound();
  const { lesson, index, prev, next } = found;
  const siblings = SD_LESSONS.filter((x) => x.group === lesson.group);
  const url = absoluteUrl(`/system-design/${slug}`);
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      ...codeSamples(url, lesson.name, [
        { language: "TypeScript", runtime: "Node.js 22+", file: `${slug}.ts` },
        {
          language: "Java",
          runtime: "Java 21+",
          file: SD_CODE[slug].javaFile,
        },
      ]),
      {
        "@type": "LearningResource",
        "@id": `${url}#lesson`,
        name: `${lesson.name} — ${lesson.viName}`,
        description: lesson.intent,
        url,
        image: absoluteUrl(`/system-design/${slug}/og.png`),
        inLanguage: SITE.language,
        learningResourceType: "Lesson",
        educationalLevel: "Intermediate",
        isAccessibleForFree: true,
        teaches: `Thiết kế hệ thống: ${lesson.name}`,
        about: [
          { "@type": "Thing", name: "System design" },
          { "@type": "Thing", name: lesson.name },
        ],
        author: { "@type": "Person", name: SITE.author },
        provider: ORGANIZATION,
        dateModified: SITE.updated,
        isPartOf: {
          "@type": "Course",
          "@id": absoluteUrl("/system-design#course"),
          name: "System Design — 12 bài thiết kế hệ thống",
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
            name: "System Design",
            item: absoluteUrl("/system-design"),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: SD_GROUPS[lesson.group].vi,
            item: absoluteUrl(`/system-design#${lesson.group}`),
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
        course={SD_COURSE}
        example={SD_CODE[slug]}
        groupLabel={SD_GROUPS[lesson.group].vi}
        groupNum={SD_GROUP_NUM[lesson.group]}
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
