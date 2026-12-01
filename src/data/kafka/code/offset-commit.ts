/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ offset-commit (TypeScript + Java) và output đã chạy thật.
export const offsetCommit = {
  javaFile: "OffsetCommitDemo.java",
  tsOutput: [
    "① Xử lý rồi mới commit (at-least-once)",
    "  sập ở offset 2, khởi động lại từ committed=2",
    "  đã xử lý 7 lần: pay-0 pay-1 pay-2 pay-2 pay-3 pay-4 pay-5",
    "  trùng: pay-2 · mất: không",
    "② Commit rồi mới xử lý (at-most-once)",
    "  sập ở offset 2, khởi động lại từ committed=3",
    "  đã xử lý 5 lần: pay-0 pay-1 pay-3 pay-4 pay-5",
    "  trùng: không · mất: pay-2",
    "③ At-least-once + consumer idempotent (bỏ qua id đã thấy)",
    "  sập ở offset 2, khởi động lại từ committed=2",
    "  đã xử lý 6 lần: pay-0 pay-1 pay-2 pay-3 pay-4 pay-5",
    "  trùng: không · mất: không",
  ],
  javaOutput: [
    "① Xử lý rồi mới commit (at-least-once)",
    "  sập ở offset 2, khởi động lại từ committed=2",
    "  đã xử lý 7 lần: pay-0 pay-1 pay-2 pay-2 pay-3 pay-4 pay-5",
    "  trùng: pay-2 · mất: không",
    "② Commit rồi mới xử lý (at-most-once)",
    "  sập ở offset 2, khởi động lại từ committed=3",
    "  đã xử lý 5 lần: pay-0 pay-1 pay-3 pay-4 pay-5",
    "  trùng: không · mất: pay-2",
    "③ At-least-once + consumer idempotent (bỏ qua id đã thấy)",
    "  sập ở offset 2, khởi động lại từ committed=2",
    "  đã xử lý 6 lần: pay-0 pay-1 pay-2 pay-3 pay-4 pay-5",
    "  trùng: không · mất: không",
  ],
  typescript: `/** Partition chứa 6 lệnh thanh toán; consumer lưu vị trí đã xử lý vào __consumer_offsets. */
const LOG = ["pay-0", "pay-1", "pay-2", "pay-3", "pay-4", "pay-5"];
const CRASH_AT = 2; // lần chạy đầu sập khi đang ở offset 2

/**
 * Chạy consumer 2 lần (lần đầu sập ở CRASH_AT, lần sau đọc tiếp từ offset đã commit).
 * mode "after"  : xử lý xong mới commit (mỗi 2 bản ghi) → at-least-once
 * mode "before" : commit trước rồi mới xử lý            → at-most-once
 */
function run(mode: string, dedupe: boolean): string[] {
  let committed = 0;
  const effects: string[] = []; // việc đã thực sự làm (trừ tiền…)
  const seen = new Set<string>(); // bảng processed_ids trong DB — còn nguyên sau khi sập
  const handle = (msg: string) => {
    if (dedupe && seen.has(msg)) return;
    seen.add(msg);
    effects.push(msg);
  };
  for (let o = committed; o < LOG.length; o++) {
    if (mode === "before") {
      committed = o + 1;
      if (o === CRASH_AT) break; // đã commit nhưng chưa kịp xử lý
      handle(LOG[o]);
    } else {
      handle(LOG[o]);
      if (o === CRASH_AT) break; // đã xử lý nhưng chưa kịp commit
      if ((o + 1) % 2 === 0) committed = o + 1;
    }
  }
  const resume = committed;
  for (let o = resume; o < LOG.length; o++) handle(LOG[o]);
  console.log(\`  sập ở offset \${CRASH_AT}, khởi động lại từ committed=\${resume}\`);
  return effects;
}

function report(title: string, mode: string, dedupe: boolean) {
  console.log(title);
  const effects = run(mode, dedupe);
  const dup = effects.filter((m, i) => effects.indexOf(m) !== i);
  const lost = LOG.filter((m) => !effects.includes(m));
  console.log(\`  đã xử lý \${effects.length} lần: \${effects.join(" ")}\`);
  console.log(\`  trùng: \${dup.join(" ") || "không"} · mất: \${lost.join(" ") || "không"}\`);
}

report("① Xử lý rồi mới commit (at-least-once)", "after", false);
report("② Commit rồi mới xử lý (at-most-once)", "before", false);
report("③ At-least-once + consumer idempotent (bỏ qua id đã thấy)", "after", true);`,
  java: `import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class OffsetCommitDemo {
    /** Partition chứa 6 lệnh thanh toán; consumer lưu vị trí đã xử lý vào __consumer_offsets. */
    static final List<String> LOG = List.of("pay-0", "pay-1", "pay-2", "pay-3", "pay-4", "pay-5");
    static final int CRASH_AT = 2; // lần chạy đầu sập khi đang ở offset 2

    /**
     * Chạy consumer 2 lần (lần đầu sập ở CRASH_AT, lần sau đọc tiếp từ offset đã commit).
     * mode "after"  : xử lý xong mới commit (mỗi 2 bản ghi) → at-least-once
     * mode "before" : commit trước rồi mới xử lý            → at-most-once
     */
    static List<String> run(String mode, boolean dedupe) {
        int committed = 0;
        List<String> effects = new ArrayList<>(); // việc đã thực sự làm (trừ tiền…)
        Set<String> seen = new HashSet<>(); // bảng processed_ids trong DB — còn nguyên sau khi sập
        java.util.function.Consumer<String> handle = msg -> {
            if (dedupe && seen.contains(msg)) return;
            seen.add(msg);
            effects.add(msg);
        };
        for (int o = committed; o < LOG.size(); o++) {
            if (mode.equals("before")) {
                committed = o + 1;
                if (o == CRASH_AT) break; // đã commit nhưng chưa kịp xử lý
                handle.accept(LOG.get(o));
            } else {
                handle.accept(LOG.get(o));
                if (o == CRASH_AT) break; // đã xử lý nhưng chưa kịp commit
                if ((o + 1) % 2 == 0) committed = o + 1;
            }
        }
        int resume = committed;
        for (int o = resume; o < LOG.size(); o++) handle.accept(LOG.get(o));
        System.out.println("  sập ở offset " + CRASH_AT + ", khởi động lại từ committed=" + resume);
        return effects;
    }

    static void report(String title, String mode, boolean dedupe) {
        System.out.println(title);
        List<String> effects = run(mode, dedupe);
        List<String> dup = new ArrayList<>();
        for (int i = 0; i < effects.size(); i++) {
            if (effects.indexOf(effects.get(i)) != i) dup.add(effects.get(i));
        }
        List<String> lost = LOG.stream().filter(m -> !effects.contains(m)).toList();
        System.out.println("  đã xử lý " + effects.size() + " lần: " + String.join(" ", effects));
        System.out.println("  trùng: " + (dup.isEmpty() ? "không" : String.join(" ", dup))
            + " · mất: " + (lost.isEmpty() ? "không" : String.join(" ", lost)));
    }

    public static void main(String[] args) {
        report("① Xử lý rồi mới commit (at-least-once)", "after", false);
        report("② Commit rồi mới xử lý (at-most-once)", "before", false);
        report("③ At-least-once + consumer idempotent (bỏ qua id đã thấy)", "after", true);
    }
}`,
};
