/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ transactions (TypeScript + Java) và output đã chạy thật.
export const transactions = {
  javaFile: "TransactionsDemo.java",
  tsOutput: [
    "app-1 xử lý p0,p1: tx1 COMMIT · offset=2",
    "app-1 ghi p2,p3 vào tx2 rồi treo (GC pause) — chưa commit",
    "app-2 khởi động với cùng transactional.id:",
    "  coordinator: epoch → 2, ABORT tx2 còn dở",
    "zombie app-1 tỉnh lại, commit tx2: PRODUCER_FENCED (epoch 1 < 2)",
    "app-2 đọc lại từ offset 2: tx3 COMMIT · offset=4",
    "read_uncommitted (6): p0→sổ +100, p1→sổ -30, p2→sổ +50, p3→sổ -20, p2→sổ +50, p3→sổ -20",
    "read_committed   (4): p0→sổ +100, p1→sổ -30, p2→sổ +50, p3→sổ -20",
  ],
  javaOutput: [
    "app-1 xử lý p0,p1: tx1 COMMIT · offset=2",
    "app-1 ghi p2,p3 vào tx2 rồi treo (GC pause) — chưa commit",
    "app-2 khởi động với cùng transactional.id:",
    "  coordinator: epoch → 2, ABORT tx2 còn dở",
    "zombie app-1 tỉnh lại, commit tx2: PRODUCER_FENCED (epoch 1 < 2)",
    "app-2 đọc lại từ offset 2: tx3 COMMIT · offset=4",
    "read_uncommitted (6): p0→sổ +100, p1→sổ -30, p2→sổ +50, p3→sổ -20, p2→sổ +50, p3→sổ -20",
    "read_committed   (4): p0→sổ +100, p1→sổ -30, p2→sổ +50, p3→sổ -20",
  ],
  typescript: `/**
 * Exactly-once "đọc → xử lý → ghi": đọc topic payments, ghi topic ledger,
 * và lưu offset đã đọc — cả ba nằm trong MỘT giao dịch Kafka.
 */
interface Rec {
  value: string;
  txn: number;
}

const payments = ["p0:+100", "p1:-30", "p2:+50", "p3:-20"];
const ledger: Rec[] = [];
const txnStatus = new Map<number, string>(); // ongoing | committed | aborted
let committedOffset = 0; // __consumer_offsets — chỉ đổi khi giao dịch commit
let currentEpoch = 0; // epoch của transactional.id "ledger-app"
let lastTxn = 0;

class TxProducer {
  epoch: number;
  txn = 0;
  pendingOffset = 0;

  constructor(epoch: number) {
    this.epoch = epoch;
  }

  begin() {
    this.txn = ++lastTxn;
    txnStatus.set(this.txn, "ongoing");
  }

  send(value: string) {
    ledger.push({ value, txn: this.txn });
  }

  sendOffsets(offset: number) {
    this.pendingOffset = offset;
  }

  commit(): string {
    // Coordinator kiểm tra epoch: bản cũ ("zombie") bị chặn
    if (this.epoch < currentEpoch) return \`PRODUCER_FENCED (epoch \${this.epoch} < \${currentEpoch})\`;
    txnStatus.set(this.txn, "committed");
    committedOffset = this.pendingOffset;
    return \`tx\${this.txn} COMMIT · offset=\${committedOffset}\`;
  }
}

/** initTransactions(): tăng epoch, huỷ giao dịch dở dang của transactional.id này. */
function initTransactions(): TxProducer {
  currentEpoch++;
  for (const [txn, s] of txnStatus) {
    if (s === "ongoing") {
      txnStatus.set(txn, "aborted");
      console.log(\`  coordinator: epoch → \${currentEpoch}, ABORT tx\${txn} còn dở\`);
    }
  }
  return new TxProducer(currentEpoch);
}

function processBatch(app: TxProducer, from: number, to: number) {
  app.begin();
  for (let o = from; o < to; o++) {
    const [id, amount] = payments[o].split(":");
    app.send(\`\${id}→sổ \${amount}\`);
  }
  app.sendOffsets(to);
}

const app1 = initTransactions();
processBatch(app1, 0, 2);
console.log(\`app-1 xử lý p0,p1: \${app1.commit()}\`);

processBatch(app1, committedOffset, 4);
console.log(\`app-1 ghi p2,p3 vào tx\${app1.txn} rồi treo (GC pause) — chưa commit\`);

console.log("app-2 khởi động với cùng transactional.id:");
const app2 = initTransactions();
console.log(\`zombie app-1 tỉnh lại, commit tx\${app1.txn}: \${app1.commit()}\`);

processBatch(app2, committedOffset, 4);
console.log(\`app-2 đọc lại từ offset 2: \${app2.commit()}\`);

const show = (recs: Rec[]) => recs.map((r) => r.value).join(", ");
console.log(\`read_uncommitted (\${ledger.length}): \${show(ledger)}\`);
const committed = ledger.filter((r) => txnStatus.get(r.txn) === "committed");
console.log(\`read_committed   (\${committed.length}): \${show(committed)}\`);`,
  java: `import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

public class TransactionsDemo {
    /**
     * Exactly-once "đọc → xử lý → ghi": đọc topic payments, ghi topic ledger,
     * và lưu offset đã đọc — cả ba nằm trong MỘT giao dịch Kafka.
     */
    record Rec(String value, int txn) {}

    static final List<String> payments = List.of("p0:+100", "p1:-30", "p2:+50", "p3:-20");
    static final List<Rec> ledger = new ArrayList<>();
    static final Map<Integer, String> txnStatus = new TreeMap<>(); // ongoing | committed | aborted
    static int committedOffset = 0; // __consumer_offsets — chỉ đổi khi giao dịch commit
    static int currentEpoch = 0; // epoch của transactional.id "ledger-app"
    static int lastTxn = 0;

    static class TxProducer {
        final int epoch;
        int txn = 0;
        int pendingOffset = 0;

        TxProducer(int epoch) {
            this.epoch = epoch;
        }

        void begin() {
            txn = ++lastTxn;
            txnStatus.put(txn, "ongoing");
        }

        void send(String value) {
            ledger.add(new Rec(value, txn));
        }

        void sendOffsets(int offset) {
            pendingOffset = offset;
        }

        String commit() {
            // Coordinator kiểm tra epoch: bản cũ ("zombie") bị chặn
            if (epoch < currentEpoch) return "PRODUCER_FENCED (epoch " + epoch + " < " + currentEpoch + ")";
            txnStatus.put(txn, "committed");
            committedOffset = pendingOffset;
            return "tx" + txn + " COMMIT · offset=" + committedOffset;
        }
    }

    /** initTransactions(): tăng epoch, huỷ giao dịch dở dang của transactional.id này. */
    static TxProducer initTransactions() {
        currentEpoch++;
        for (var e : txnStatus.entrySet()) {
            if (e.getValue().equals("ongoing")) {
                e.setValue("aborted");
                System.out.println("  coordinator: epoch → " + currentEpoch + ", ABORT tx" + e.getKey() + " còn dở");
            }
        }
        return new TxProducer(currentEpoch);
    }

    static void processBatch(TxProducer app, int from, int to) {
        app.begin();
        for (int o = from; o < to; o++) {
            String[] parts = payments.get(o).split(":");
            app.send(parts[0] + "→sổ " + parts[1]);
        }
        app.sendOffsets(to);
    }

    static String show(List<Rec> recs) {
        return recs.stream().map(Rec::value).collect(Collectors.joining(", "));
    }

    public static void main(String[] args) {
        TxProducer app1 = initTransactions();
        processBatch(app1, 0, 2);
        System.out.println("app-1 xử lý p0,p1: " + app1.commit());

        processBatch(app1, committedOffset, 4);
        System.out.println("app-1 ghi p2,p3 vào tx" + app1.txn + " rồi treo (GC pause) — chưa commit");

        System.out.println("app-2 khởi động với cùng transactional.id:");
        TxProducer app2 = initTransactions();
        System.out.println("zombie app-1 tỉnh lại, commit tx" + app1.txn + ": " + app1.commit());

        processBatch(app2, committedOffset, 4);
        System.out.println("app-2 đọc lại từ offset 2: " + app2.commit());

        System.out.println("read_uncommitted (" + ledger.size() + "): " + show(ledger));
        List<Rec> committed = ledger.stream().filter(r -> txnStatus.get(r.txn()).equals("committed")).toList();
        System.out.println("read_committed   (" + committed.size() + "): " + show(committed));
    }
}`,
};
