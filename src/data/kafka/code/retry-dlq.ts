/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ retry-dlq (TypeScript + Java) và output đã chạy thật.
export const retryDlq = {
  javaFile: "RetryDlqDemo.java",
  tsOutput: [
    "t= 0s orders           order-1 ✓ xử lý xong",
    "t= 1s orders           order-2 ✗ kho hết thời gian chờ → orders-retry-5s (chạy lại lúc t=6s)",
    "t= 2s orders           order-3 ✗ JSON sai định dạng → orders-retry-5s (chạy lại lúc t=7s)",
    "t= 3s orders           order-4 ✓ xử lý xong",
    "t= 6s orders-retry-5s  order-2 ✓ xử lý xong",
    "t= 7s orders-retry-5s  order-3 ✗ JSON sai định dạng → orders-retry-30s (chạy lại lúc t=37s)",
    "t=37s orders-retry-30s order-3 ✗ hết lượt thử → orders-dlq",
    "orders-dlq: order-3 (JSON sai định dạng, 3 lần) — chờ người xem xét / chạy lại thủ công",
  ],
  javaOutput: [
    "t= 0s orders           order-1 ✓ xử lý xong",
    "t= 1s orders           order-2 ✗ kho hết thời gian chờ → orders-retry-5s (chạy lại lúc t=6s)",
    "t= 2s orders           order-3 ✗ JSON sai định dạng → orders-retry-5s (chạy lại lúc t=7s)",
    "t= 3s orders           order-4 ✓ xử lý xong",
    "t= 6s orders-retry-5s  order-2 ✓ xử lý xong",
    "t= 7s orders-retry-5s  order-3 ✗ JSON sai định dạng → orders-retry-30s (chạy lại lúc t=37s)",
    "t=37s orders-retry-30s order-3 ✗ hết lượt thử → orders-dlq",
    "orders-dlq: order-3 (JSON sai định dạng, 3 lần) — chờ người xem xét / chạy lại thủ công",
  ],
  typescript: `/**
 * Retry không chặn (non-blocking): bản ghi lỗi được đẩy sang topic retry có độ trễ,
 * hết lượt thì vào DLQ. Topic chính vẫn chạy tiếp, không bị một bản ghi lỗi giữ lại.
 */
interface Job {
  at: number;
  topic: string;
  id: string;
  attempt: number;
}

const RETRY_TOPICS = ["orders-retry-5s", "orders-retry-30s"];
const DELAYS = [5, 30];
// Số lần xử lý thất bại của từng đơn: order-2 lỗi tạm thời 1 lần, order-3 là "poison pill"
const FAILS: Record<string, number> = { "order-2": 1, "order-3": 99 };
const REASON: Record<string, string> = { "order-2": "kho hết thời gian chờ", "order-3": "JSON sai định dạng" };

const queue: Job[] = ["order-1", "order-2", "order-3", "order-4"].map((id, i) => ({
  at: i,
  topic: "orders",
  id,
  attempt: 0,
}));
const dlq: string[] = [];

while (queue.length) {
  queue.sort((a, b) => a.at - b.at);
  const job = queue.shift()!;
  const head = \`t=\${String(job.at).padStart(2)}s \${job.topic.padEnd(16)} \${job.id}\`;
  if (job.attempt >= (FAILS[job.id] ?? 0)) {
    console.log(\`\${head} ✓ xử lý xong\`);
    continue;
  }
  if (job.attempt < RETRY_TOPICS.length) {
    const next = RETRY_TOPICS[job.attempt];
    const at = job.at + DELAYS[job.attempt];
    queue.push({ at, topic: next, id: job.id, attempt: job.attempt + 1 });
    console.log(\`\${head} ✗ \${REASON[job.id]} → \${next} (chạy lại lúc t=\${at}s)\`);
  } else {
    dlq.push(\`\${job.id} (\${REASON[job.id]}, \${job.attempt + 1} lần)\`);
    console.log(\`\${head} ✗ hết lượt thử → orders-dlq\`);
  }
}
console.log(\`orders-dlq: \${dlq.join("; ")} — chờ người xem xét / chạy lại thủ công\`);`,
  java: `import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

public class RetryDlqDemo {
    /**
     * Retry không chặn (non-blocking): bản ghi lỗi được đẩy sang topic retry có độ trễ,
     * hết lượt thì vào DLQ. Topic chính vẫn chạy tiếp, không bị một bản ghi lỗi giữ lại.
     */
    record Job(int at, String topic, String id, int attempt) {}

    static final List<String> RETRY_TOPICS = List.of("orders-retry-5s", "orders-retry-30s");
    static final int[] DELAYS = {5, 30};
    // Số lần xử lý thất bại của từng đơn: order-2 lỗi tạm thời 1 lần, order-3 là "poison pill"
    static final Map<String, Integer> FAILS = Map.of("order-2", 1, "order-3", 99);
    static final Map<String, String> REASON = Map.of("order-2", "kho hết thời gian chờ", "order-3", "JSON sai định dạng");

    public static void main(String[] args) {
        List<Job> queue = new ArrayList<>();
        List<String> ids = List.of("order-1", "order-2", "order-3", "order-4");
        for (int i = 0; i < ids.size(); i++) queue.add(new Job(i, "orders", ids.get(i), 0));
        List<String> dlq = new ArrayList<>();

        while (!queue.isEmpty()) {
            queue.sort(Comparator.comparingInt(Job::at));
            Job job = queue.remove(0);
            String head = "t=" + String.format("%2d", job.at()) + "s " + String.format("%-16s", job.topic()) + " " + job.id();
            if (job.attempt() >= FAILS.getOrDefault(job.id(), 0)) {
                System.out.println(head + " ✓ xử lý xong");
                continue;
            }
            if (job.attempt() < RETRY_TOPICS.size()) {
                String next = RETRY_TOPICS.get(job.attempt());
                int at = job.at() + DELAYS[job.attempt()];
                queue.add(new Job(at, next, job.id(), job.attempt() + 1));
                System.out.println(head + " ✗ " + REASON.get(job.id()) + " → " + next + " (chạy lại lúc t=" + at + "s)");
            } else {
                dlq.add(job.id() + " (" + REASON.get(job.id()) + ", " + (job.attempt() + 1) + " lần)");
                System.out.println(head + " ✗ hết lượt thử → orders-dlq");
            }
        }
        System.out.println("orders-dlq: " + String.join("; ", dlq) + " — chờ người xem xét / chạy lại thủ công");
    }
}`,
};
