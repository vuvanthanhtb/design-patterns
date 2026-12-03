/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { NextResponse, type NextRequest } from "next/server";

/**
 * Trang bài học stream phản hồi (Cache Components) nên luôn bắt đầu bằng 200.
 * Để slug sai trả đúng HTTP 404, kiểm tra slug ở đây — trước khi render.
 *
 * Proxy không nên import module dùng chung, nên danh sách slug được ghi cứng.
 * Giữ đồng bộ với src/data/{creational,structural,behavioral}.ts, src/data/arch/*.ts, src/data/sd/*.ts, src/data/kafka/*.ts, src/data/redis/*.ts, src/data/sql/*.ts và src/data/ml/lessons.ts.
 */
const PATTERN_SLUGS = new Set([
  "factory-method",
  "abstract-factory",
  "builder",
  "prototype",
  "singleton",
  "adapter",
  "bridge",
  "composite",
  "decorator",
  "facade",
  "flyweight",
  "proxy",
  "chain-of-responsibility",
  "command",
  "interpreter",
  "iterator",
  "mediator",
  "memento",
  "observer",
  "state",
  "strategy",
  "template-method",
  "visitor",
]);

const ARCH_SLUGS = new Set([
  "cheatsheet", // trang tĩnh /architecture/cheatsheet
  "layered",
  "mvc",
  "hexagonal",
  "clean-architecture",
  "microservices",
  "api-gateway",
  "event-driven",
  "service-mesh",
  "serverless",
  "cqrs",
  "event-sourcing",
  "saga",
  "circuit-breaker",
  "strangler-fig",
]);

const SD_SLUGS = new Set([
  "cheatsheet", // trang tĩnh /system-design/cheatsheet
  "load-balancer",
  "caching",
  "cdn",
  "rate-limiter",
  "replication",
  "sharding",
  "message-queue",
  "cap-theorem",
  "url-shortener",
  "unique-id",
  "news-feed",
  "chat-system",
]);

const KAFKA_SLUGS = new Set([
  "cheatsheet", // trang tĩnh /kafka/cheatsheet
  "topic-partition",
  "producer",
  "consumer-group",
  "offset-commit",
  "replication-isr",
  "acks-idempotence",
  "transactions",
  "log-compaction",
  "kafka-streams",
  "retry-dlq",
  "outbox-cdc",
  "schema-registry",
]);

const REDIS_SLUGS = new Set([
  "cheatsheet", // trang tĩnh /redis/cheatsheet
  "data-types",
  "event-loop",
  "transactions-lua",
  "ttl-eviction",
  "persistence",
  "replication",
  "sentinel",
  "cluster",
  "cache-aside",
  "distributed-lock",
  "rate-limiter",
  "streams",
]);

const SQL_SLUGS = new Set([
  "cheatsheet", // trang tĩnh /sql/cheatsheet
  "b-tree-index",
  "composite-index",
  "joins",
  "query-planner",
  "wal-recovery",
  "isolation-levels",
  "mvcc",
  "locks-deadlock",
  "normalization",
  "n-plus-one",
  "pagination",
  "partitioning",
]);

const ML_SLUGS = new Set([
  "cheatsheet", // trang tĩnh /ml/cheatsheet
  "gradient-descent",
  "linear-regression",
  "logistic-regression",
  "knn",
  "naive-bayes",
  "decision-tree",
  "random-forest",
  "svm",
  "neural-network",
  "k-means",
  "pca",
]);

/** Route metadata do Next.js sinh trong các khoá (ảnh chia sẻ của trang tổng quan). */
const RESERVED = new Set(["opengraph-image", "twitter-image"]);

export function proxy(request: NextRequest) {
  const [, course, slug = ""] = request.nextUrl.pathname.split("/");
  const known =
    course === "ml"
      ? ML_SLUGS
      : course === "architecture"
        ? ARCH_SLUGS
        : course === "system-design"
          ? SD_SLUGS
          : course === "kafka"
            ? KAFKA_SLUGS
            : course === "redis"
              ? REDIS_SLUGS
              : course === "sql"
                ? SQL_SLUGS
                : PATTERN_SLUGS;
  if (!known.has(slug) && !RESERVED.has(slug)) {
    // Rewrite tới một đường dẫn không có route → Next render not-found với status 404
    return NextResponse.rewrite(new URL("/__not-found", request.url));
  }
}

export const config = {
  matcher: [
    "/patterns/:slug",
    "/architecture/:slug",
    "/system-design/:slug",
    "/kafka/:slug",
    "/redis/:slug",
    "/sql/:slug",
    "/ml/:slug",
  ],
};
