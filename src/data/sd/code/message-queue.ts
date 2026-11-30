/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ message-queue (TypeScript + Java) và output đã chạy thật.
export const messageQueue = {
  javaFile: "MessageQueueDemo.java",
  tsOutput: [
    "producer → publish 5 job, API trả 202 ngay · hàng đợi: 5",
    "tick 1 worker-1 ← email#1 (lần 1) ✓ ack",
    "tick 1 worker-2 ← email#2 (lần 1) ✓ ack",
    "       hàng đợi: [email#3, email#4, email#5]",
    "tick 2 worker-1 ← email#3 (lần 1) ✗ lỗi → trả lại hàng đợi",
    "tick 2 worker-2 ← email#4 (lần 1) ✗ lỗi → trả lại hàng đợi",
    "       hàng đợi: [email#5, email#3, email#4]",
    "tick 3 worker-1 ← email#5 (lần 1) ✓ ack",
    "tick 3 worker-2 ← email#3 (lần 2) ✗ lỗi → trả lại hàng đợi",
    "       hàng đợi: [email#4, email#3]",
    "tick 4 worker-1 ← email#4 (lần 2) ✓ ack",
    "tick 4 worker-2 ← email#3 (lần 3) ✗ lỗi lần 3 → dead-letter queue",
    "       hàng đợi: []",
    "xong 4 · dead-letter 1 (email#3)",
  ],
  javaOutput: [
    "producer → publish 5 job, API trả 202 ngay · hàng đợi: 5",
    "tick 1 worker-1 ← email#1 (lần 1) ✓ ack",
    "tick 1 worker-2 ← email#2 (lần 1) ✓ ack",
    "       hàng đợi: [email#3, email#4, email#5]",
    "tick 2 worker-1 ← email#3 (lần 1) ✗ lỗi → trả lại hàng đợi",
    "tick 2 worker-2 ← email#4 (lần 1) ✗ lỗi → trả lại hàng đợi",
    "       hàng đợi: [email#5, email#3, email#4]",
    "tick 3 worker-1 ← email#5 (lần 1) ✓ ack",
    "tick 3 worker-2 ← email#3 (lần 2) ✗ lỗi → trả lại hàng đợi",
    "       hàng đợi: [email#4, email#3]",
    "tick 4 worker-1 ← email#4 (lần 2) ✓ ack",
    "tick 4 worker-2 ← email#3 (lần 3) ✗ lỗi lần 3 → dead-letter queue",
    "       hàng đợi: []",
    "xong 4 · dead-letter 1 (email#3)",
  ],
  typescript: `interface Job { id: string; attempts: number }

const MAX_ATTEMPTS = 3;
const queue: Job[] = [];
const deadLetter: Job[] = [];
let done = 0;

// Gửi email: #3 sai địa chỉ (luôn lỗi), #4 lỗi mạng thoáng qua ở lần đầu
function sendEmail(job: Job): boolean {
  if (job.id === "email#3") return false;
  if (job.id === "email#4" && job.attempts === 1) return false;
  return true;
}

// Producer: đẩy việc vào hàng đợi rồi trả lời người dùng ngay, không chờ gửi xong
for (let i = 1; i <= 5; i++) queue.push({ id: \`email#\${i}\`, attempts: 0 });
console.log(\`producer → publish 5 job, API trả 202 ngay · hàng đợi: \${queue.length}\`);

let tick = 0;
while (queue.length > 0) {
  tick++;
  for (const worker of ["worker-1", "worker-2"]) {
    const job = queue.shift();
    if (!job) break;
    job.attempts++;
    let result: string;
    if (sendEmail(job)) {
      done++;
      result = "✓ ack";
    } else if (job.attempts < MAX_ATTEMPTS) {
      queue.push(job); // nack → quay lại cuối hàng đợi để thử lại
      result = "✗ lỗi → trả lại hàng đợi";
    } else {
      deadLetter.push(job);
      result = \`✗ lỗi lần \${MAX_ATTEMPTS} → dead-letter queue\`;
    }
    console.log(\`tick \${tick} \${worker} ← \${job.id} (lần \${job.attempts}) \${result}\`);
  }
  console.log(\`       hàng đợi: [\${queue.map((j) => j.id).join(", ")}]\`);
}
console.log(\`xong \${done} · dead-letter \${deadLetter.length} (\${deadLetter.map((j) => j.id).join(", ")})\`);`,
  java: `import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.stream.Collectors;

public class MessageQueueDemo {
    static final int MAX_ATTEMPTS = 3;

    // Gửi email: #3 sai địa chỉ (luôn lỗi), #4 lỗi mạng thoáng qua ở lần đầu
    static boolean sendEmail(Job job) {
        if (job.id.equals("email#3")) return false;
        if (job.id.equals("email#4") && job.attempts == 1) return false;
        return true;
    }

    public static void main(String[] args) {
        Deque<Job> queue = new ArrayDeque<>();
        List<Job> deadLetter = new ArrayList<>();
        int done = 0;

        // Producer: đẩy việc vào hàng đợi rồi trả lời người dùng ngay, không chờ gửi xong
        for (int i = 1; i <= 5; i++) queue.addLast(new Job("email#" + i));
        System.out.println("producer → publish 5 job, API trả 202 ngay · hàng đợi: " + queue.size());

        int tick = 0;
        while (!queue.isEmpty()) {
            tick++;
            for (String worker : List.of("worker-1", "worker-2")) {
                Job job = queue.pollFirst();
                if (job == null) break;
                job.attempts++;
                String result;
                if (sendEmail(job)) {
                    done++;
                    result = "✓ ack";
                } else if (job.attempts < MAX_ATTEMPTS) {
                    queue.addLast(job); // nack → quay lại cuối hàng đợi để thử lại
                    result = "✗ lỗi → trả lại hàng đợi";
                } else {
                    deadLetter.add(job);
                    result = "✗ lỗi lần " + MAX_ATTEMPTS + " → dead-letter queue";
                }
                System.out.println("tick " + tick + " " + worker + " ← " + job.id + " (lần " + job.attempts + ") " + result);
            }
            System.out.println("       hàng đợi: [" + queue.stream().map(j -> j.id).collect(Collectors.joining(", ")) + "]");
        }
        System.out.println("xong " + done + " · dead-letter " + deadLetter.size() + " ("
                + deadLetter.stream().map(j -> j.id).collect(Collectors.joining(", ")) + ")");
    }
}

class Job {
    final String id;
    int attempts = 0;
    Job(String id) { this.id = id; }
}`,
};
