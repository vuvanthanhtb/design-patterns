/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { ExampleCode } from "@/lib/types";
import { bTreeIndex } from "./b-tree-index";
import { compositeIndex } from "./composite-index";
import { joins } from "./joins";
import { queryPlanner } from "./query-planner";
import { walRecovery } from "./wal-recovery";
import { isolationLevels } from "./isolation-levels";
import { mvcc } from "./mvcc";
import { locksDeadlock } from "./locks-deadlock";
import { normalization } from "./normalization";
import { nPlusOne } from "./n-plus-one";
import { pagination } from "./pagination";
import { partitioning } from "./partitioning";

export const SQL_CODE: Record<string, ExampleCode> = {
  "b-tree-index": bTreeIndex,
  "composite-index": compositeIndex,
  joins: joins,
  "query-planner": queryPlanner,
  "wal-recovery": walRecovery,
  "isolation-levels": isolationLevels,
  mvcc: mvcc,
  "locks-deadlock": locksDeadlock,
  normalization: normalization,
  "n-plus-one": nPlusOne,
  pagination: pagination,
  partitioning: partitioning,
};
