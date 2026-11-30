/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { ExampleCode } from "@/lib/types";
import { loadBalancer } from "./load-balancer";
import { caching } from "./caching";
import { cdn } from "./cdn";
import { rateLimiter } from "./rate-limiter";
import { replication } from "./replication";
import { sharding } from "./sharding";
import { messageQueue } from "./message-queue";
import { capTheorem } from "./cap-theorem";
import { urlShortener } from "./url-shortener";
import { uniqueId } from "./unique-id";
import { newsFeed } from "./news-feed";
import { chatSystem } from "./chat-system";

export const SD_CODE: Record<string, ExampleCode> = {
  "load-balancer": loadBalancer,
  caching: caching,
  cdn: cdn,
  "rate-limiter": rateLimiter,
  replication: replication,
  sharding: sharding,
  "message-queue": messageQueue,
  "cap-theorem": capTheorem,
  "url-shortener": urlShortener,
  "unique-id": uniqueId,
  "news-feed": newsFeed,
  "chat-system": chatSystem,
};
