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
  getSqlLesson,
  SQL_COURSE,
  SQL_GROUP_NUM,
  SQL_GROUPS,
  SQL_LESSONS,
} from "@/data/sql";
import { SQL_CODE } from "@/data/sql/code";
import {
  absoluteUrl,
  fitDescription,
  fitTitle,
  ORGANIZATION,
  pageMetadata,
  SITE,
  codeSamples,
} from "@/lib/site";

type Params = PageProps<"/sql/[slug]">["params"];

export function generateStaticParams() {
  return SQL_LESSONS.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/sql/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const found = getSqlLesson(slug);
  if (!found) return { title: "Không tìm thấy", robots: { index: false } };
  const p = found.lesson;
  return pageMetadata({
    // "Tên (tên Việt) · Loại" — rút gọn khi vượt 65 ký tự
    title: fitTitle([`${p.name} (${p.viName}) · SQL`, `${p.name} · SQL`]),
    description: fitDescription(
      p.intent,
      "Sơ đồ SQL động, ví dụ TypeScript và Java.",
    ),
    path: `/sql/${slug}`,
    type: "article",
    image: {
      url: `/sql/${slug}/og.png`,
      alt: `${p.name} (${p.viName}) — SQL · sơ đồ luồng dữ liệu, TypeScript và Java`,
    },
    section: "SQL",
    keywords: [
      p.name,
      p.viName,
      `sql ${p.name.toLowerCase()}`,
      `${p.name} TypeScript`,
      `${p.name} Java`,
    ],
  });
}

/** Đọc params trong <Suspense> (Cache Components); mọi slug được prerender lúc build. */
export default function SqlLessonPage({ params }: PageProps<"/sql/[slug]">) {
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
  const found = getSqlLesson(slug);
  if (!found) notFound();
  const { lesson, index, prev, next } = found;
  const siblings = SQL_LESSONS.filter((x) => x.group === lesson.group);
  const url = absoluteUrl(`/sql/${slug}`);
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      ...codeSamples(url, lesson.name, [
        { language: "TypeScript", runtime: "Node.js 22+", file: `${slug}.ts` },
        {
          language: "Java",
          runtime: "Java 21+",
          file: SQL_CODE[slug].javaFile,
        },
      ]),
      {
        "@type": "LearningResource",
        "@id": `${url}#lesson`,
        name: `${lesson.name} — ${lesson.viName}`,
        description: lesson.intent,
        url,
        image: absoluteUrl(`/sql/${slug}/og.png`),
        inLanguage: SITE.language,
        learningResourceType: "Lesson",
        educationalLevel: "Intermediate",
        isAccessibleForFree: true,
        teaches: `SQL: ${lesson.name}`,
        about: [
          { "@type": "Thing", name: "SQL" },
          { "@type": "Thing", name: lesson.name },
        ],
        author: { "@type": "Person", name: SITE.author },
        provider: ORGANIZATION,
        dateModified: SITE.updated,
        isPartOf: {
          "@type": "Course",
          "@id": absoluteUrl("/sql#course"),
          name: "SQL — 12 bài từ chỉ mục tới phân vùng",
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
            name: "SQL",
            item: absoluteUrl("/sql"),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: SQL_GROUPS[lesson.group].vi,
            item: absoluteUrl(`/sql#${lesson.group}`),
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
        course={SQL_COURSE}
        example={SQL_CODE[slug]}
        groupLabel={SQL_GROUPS[lesson.group].vi}
        groupNum={SQL_GROUP_NUM[lesson.group]}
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
