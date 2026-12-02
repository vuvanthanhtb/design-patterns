/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { ExampleCode } from "@/lib/types";
import { dataTypes } from "./data-types";
import { eventLoop } from "./event-loop";
import { transactionsLua } from "./transactions-lua";
import { ttlEviction } from "./ttl-eviction";
import { persistence } from "./persistence";
import { replication } from "./replication";
import { sentinel } from "./sentinel";
import { cluster } from "./cluster";
import { cacheAside } from "./cache-aside";
import { distributedLock } from "./distributed-lock";
import { rateLimiter } from "./rate-limiter";
import { streams } from "./streams";

export const REDIS_CODE: Record<string, ExampleCode> = {
  "data-types": dataTypes,
  "event-loop": eventLoop,
  "transactions-lua": transactionsLua,
  "ttl-eviction": ttlEviction,
  persistence: persistence,
  replication: replication,
  sentinel: sentinel,
  cluster: cluster,
  "cache-aside": cacheAside,
  "distributed-lock": distributedLock,
  "rate-limiter": rateLimiter,
  streams: streams,
};
