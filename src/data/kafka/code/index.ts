/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { ExampleCode } from "@/lib/types";
import { topicPartition } from "./topic-partition";
import { producer } from "./producer";
import { consumerGroup } from "./consumer-group";
import { offsetCommit } from "./offset-commit";
import { replicationIsr } from "./replication-isr";
import { acksIdempotence } from "./acks-idempotence";
import { transactions } from "./transactions";
import { logCompaction } from "./log-compaction";
import { kafkaStreams } from "./kafka-streams";
import { retryDlq } from "./retry-dlq";
import { outboxCdc } from "./outbox-cdc";
import { schemaRegistry } from "./schema-registry";

export const KAFKA_CODE: Record<string, ExampleCode> = {
  "topic-partition": topicPartition,
  producer: producer,
  "consumer-group": consumerGroup,
  "offset-commit": offsetCommit,
  "replication-isr": replicationIsr,
  "acks-idempotence": acksIdempotence,
  transactions: transactions,
  "log-compaction": logCompaction,
  "kafka-streams": kafkaStreams,
  "retry-dlq": retryDlq,
  "outbox-cdc": outboxCdc,
  "schema-registry": schemaRegistry,
};
