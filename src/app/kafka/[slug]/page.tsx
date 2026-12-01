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
  getKafkaLesson,
  KAFKA_COURSE,
  KAFKA_GROUP_NUM,
  KAFKA_GROUPS,
  KAFKA_LESSONS,
} from "@/data/kafka";
import { KAFKA_CODE } from "@/data/kafka/code";
import {
  absoluteUrl,
  fitDescription,
  fitTitle,
  ORGANIZATION,
  pageMetadata,
  SITE,
  codeSamples,
} from "@/lib/site";

type Params = PageProps<"/kafka/[slug]">["params"];

export function generateStaticParams() {
  return KAFKA_LESSONS.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/kafka/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const found = getKafkaLesson(slug);
  if (!found) return { title: "Không tìm thấy", robots: { index: false } };
  const p = found.lesson;
  return pageMetadata({
    // "Tên (tên Việt) · Loại" — rút gọn khi vượt 65 ký tự
    title: fitTitle([
      `${p.name} (${p.viName}) · Kafka`,
      `${p.name} · Apache Kafka`,
    ]),
    description: fitDescription(
      p.intent,
      "Sơ đồ Kafka động, ví dụ TypeScript và Java.",
    ),
    path: `/kafka/${slug}`,
    type: "article",
    image: {
      url: `/kafka/${slug}/og.png`,
      alt: `${p.name} (${p.viName}) — Apache Kafka · sơ đồ luồng dữ liệu, TypeScript và Java`,
    },
    section: "Apache Kafka",
    keywords: [
      p.name,
      p.viName,
      `kafka ${p.name.toLowerCase()}`,
      `${p.name} TypeScript`,
      `${p.name} Java`,
    ],
  });
}

/** Đọc params trong <Suspense> (Cache Components); mọi slug được prerender lúc build. */
export default function KafkaLessonPage({
  params,
}: PageProps<"/kafka/[slug]">) {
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
  const found = getKafkaLesson(slug);
  if (!found) notFound();
  const { lesson, index, prev, next } = found;
  const siblings = KAFKA_LESSONS.filter((x) => x.group === lesson.group);
  const url = absoluteUrl(`/kafka/${slug}`);
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      ...codeSamples(url, lesson.name, [
        { language: "TypeScript", runtime: "Node.js 22+", file: `${slug}.ts` },
        {
          language: "Java",
          runtime: "Java 21+",
          file: KAFKA_CODE[slug].javaFile,
        },
      ]),
      {
        "@type": "LearningResource",
        "@id": `${url}#lesson`,
        name: `${lesson.name} — ${lesson.viName}`,
        description: lesson.intent,
        url,
        image: absoluteUrl(`/kafka/${slug}/og.png`),
        inLanguage: SITE.language,
        learningResourceType: "Lesson",
        educationalLevel: "Intermediate",
        isAccessibleForFree: true,
        teaches: `Apache Kafka: ${lesson.name}`,
        about: [
          { "@type": "Thing", name: "Apache Kafka" },
          { "@type": "Thing", name: lesson.name },
        ],
        author: { "@type": "Person", name: SITE.author },
        provider: ORGANIZATION,
        dateModified: SITE.updated,
        isPartOf: {
          "@type": "Course",
          "@id": absoluteUrl("/kafka#course"),
          name: "Apache Kafka — 12 bài từ nền tảng tới thực tế",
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
            name: "Apache Kafka",
            item: absoluteUrl("/kafka"),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: KAFKA_GROUPS[lesson.group].vi,
            item: absoluteUrl(`/kafka#${lesson.group}`),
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
        course={KAFKA_COURSE}
        example={KAFKA_CODE[slug]}
        groupLabel={KAFKA_GROUPS[lesson.group].vi}
        groupNum={KAFKA_GROUP_NUM[lesson.group]}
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
