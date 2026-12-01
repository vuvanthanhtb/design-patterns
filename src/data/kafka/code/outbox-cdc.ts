/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ outbox-cdc (TypeScript + Java) và output đã chạy thật.
export const outboxCdc = {
  javaFile: "OutboxCdcDemo.java",
  tsOutput: [
    "① Ghi kép (dual write)",
    "  DB    INSERT order-1 ✓",
    "  Kafka send created:order-1 ✓",
    "  DB    INSERT order-2 ✓",
    "  app sập trước khi gửi Kafka",
    "  → DB có 2 đơn, Kafka có 1 sự kiện: kho không bao giờ giữ hàng cho order-2",
    "② Outbox + CDC",
    "  tx: INSERT orders + INSERT outbox → COMMIT (×2); app sập sau đó cũng không sao",
    "  connector đọc binlog[0] → publish evt-1",
    "  connector đọc binlog[1] → publish evt-2",
    "  connector sập trước khi lưu vị trí (đang lưu: 1)",
    "  khởi động lại từ 1 → publish lại evt-2",
    "  inventory nhận evt-2 lần 2 → bỏ qua (đã xử lý)",
    "  → DB có 2 đơn, topic có 3 bản ghi, kho giữ hàng: order-1, order-2",
  ],
  javaOutput: [
    "① Ghi kép (dual write)",
    "  DB    INSERT order-1 ✓",
    "  Kafka send created:order-1 ✓",
    "  DB    INSERT order-2 ✓",
    "  app sập trước khi gửi Kafka",
    "  → DB có 2 đơn, Kafka có 1 sự kiện: kho không bao giờ giữ hàng cho order-2",
    "② Outbox + CDC",
    "  tx: INSERT orders + INSERT outbox → COMMIT (×2); app sập sau đó cũng không sao",
    "  connector đọc binlog[0] → publish evt-1",
    "  connector đọc binlog[1] → publish evt-2",
    "  connector sập trước khi lưu vị trí (đang lưu: 1)",
    "  khởi động lại từ 1 → publish lại evt-2",
    "  inventory nhận evt-2 lần 2 → bỏ qua (đã xử lý)",
    "  → DB có 2 đơn, topic có 3 bản ghi, kho giữ hàng: order-1, order-2",
  ],
  typescript: `/** Hai cách đưa sự kiện "đơn đã tạo" từ order-service sang Kafka. */
class Db {
  orders: string[] = [];
  binlog: string[] = []; // nhật ký thay đổi của DB — CDC (Debezium) đọc từ đây

  /** Mọi lệnh trong một giao dịch: hoặc ghi hết, hoặc không ghi gì. */
  tx(order: string, event: string | null) {
    this.orders.push(order);
    if (event) this.binlog.push(event); // dòng INSERT vào bảng outbox
  }
}

// ① Ghi kép: lưu DB rồi gửi Kafka — hai hệ thống, không có giao dịch chung
{
  const db = new Db();
  const kafka: string[] = [];
  console.log("① Ghi kép (dual write)");
  for (const id of ["order-1", "order-2"]) {
    db.tx(id, null);
    console.log(\`  DB    INSERT \${id} ✓\`);
    if (id === "order-2") {
      console.log("  app sập trước khi gửi Kafka");
      break;
    }
    kafka.push(\`created:\${id}\`);
    console.log(\`  Kafka send created:\${id} ✓\`);
  }
  console.log(\`  → DB có \${db.orders.length} đơn, Kafka có \${kafka.length} sự kiện: kho không bao giờ giữ hàng cho order-2\`);
}

// ② Transactional outbox + CDC
{
  const db = new Db();
  const topic: string[] = [];
  console.log("② Outbox + CDC");
  db.tx("order-1", "evt-1 created:order-1");
  db.tx("order-2", "evt-2 created:order-2");
  console.log(\`  tx: INSERT orders + INSERT outbox → COMMIT (×\${db.orders.length}); app sập sau đó cũng không sao\`);

  let saved = 0; // vị trí binlog connector đã lưu (offset của Kafka Connect)
  for (let pos = saved; pos < db.binlog.length; pos++) {
    topic.push(db.binlog[pos]);
    console.log(\`  connector đọc binlog[\${pos}] → publish \${db.binlog[pos].split(" ")[0]}\`);
    if (pos === 1) {
      console.log(\`  connector sập trước khi lưu vị trí (đang lưu: \${saved})\`);
      break;
    }
    saved = pos + 1;
  }
  for (let pos = saved; pos < db.binlog.length; pos++) {
    topic.push(db.binlog[pos]);
    console.log(\`  khởi động lại từ \${saved} → publish lại \${db.binlog[pos].split(" ")[0]}\`);
  }

  const seen = new Set<string>();
  const reserved: string[] = [];
  for (const evt of topic) {
    const [id, body] = evt.split(" ");
    if (seen.has(id)) {
      console.log(\`  inventory nhận \${id} lần 2 → bỏ qua (đã xử lý)\`);
      continue;
    }
    seen.add(id);
    reserved.push(body.split(":")[1]);
  }
  console.log(\`  → DB có \${db.orders.length} đơn, topic có \${topic.length} bản ghi, kho giữ hàng: \${reserved.join(", ")}\`);
}`,
  java: `import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class OutboxCdcDemo {
    /** Hai cách đưa sự kiện "đơn đã tạo" từ order-service sang Kafka. */
    static class Db {
        final List<String> orders = new ArrayList<>();
        final List<String> binlog = new ArrayList<>(); // nhật ký thay đổi của DB — CDC (Debezium) đọc từ đây

        /** Mọi lệnh trong một giao dịch: hoặc ghi hết, hoặc không ghi gì. */
        void tx(String order, String event) {
            orders.add(order);
            if (event != null) binlog.add(event); // dòng INSERT vào bảng outbox
        }
    }

    public static void main(String[] args) {
        // ① Ghi kép: lưu DB rồi gửi Kafka — hai hệ thống, không có giao dịch chung
        {
            Db db = new Db();
            List<String> kafka = new ArrayList<>();
            System.out.println("① Ghi kép (dual write)");
            for (String id : List.of("order-1", "order-2")) {
                db.tx(id, null);
                System.out.println("  DB    INSERT " + id + " ✓");
                if (id.equals("order-2")) {
                    System.out.println("  app sập trước khi gửi Kafka");
                    break;
                }
                kafka.add("created:" + id);
                System.out.println("  Kafka send created:" + id + " ✓");
            }
            System.out.println("  → DB có " + db.orders.size() + " đơn, Kafka có " + kafka.size()
                + " sự kiện: kho không bao giờ giữ hàng cho order-2");
        }

        // ② Transactional outbox + CDC
        {
            Db db = new Db();
            List<String> topic = new ArrayList<>();
            System.out.println("② Outbox + CDC");
            db.tx("order-1", "evt-1 created:order-1");
            db.tx("order-2", "evt-2 created:order-2");
            System.out.println("  tx: INSERT orders + INSERT outbox → COMMIT (×" + db.orders.size()
                + "); app sập sau đó cũng không sao");

            int saved = 0; // vị trí binlog connector đã lưu (offset của Kafka Connect)
            for (int pos = saved; pos < db.binlog.size(); pos++) {
                topic.add(db.binlog.get(pos));
                System.out.println("  connector đọc binlog[" + pos + "] → publish " + db.binlog.get(pos).split(" ")[0]);
                if (pos == 1) {
                    System.out.println("  connector sập trước khi lưu vị trí (đang lưu: " + saved + ")");
                    break;
                }
                saved = pos + 1;
            }
            for (int pos = saved; pos < db.binlog.size(); pos++) {
                topic.add(db.binlog.get(pos));
                System.out.println("  khởi động lại từ " + saved + " → publish lại " + db.binlog.get(pos).split(" ")[0]);
            }

            Set<String> seen = new HashSet<>();
            List<String> reserved = new ArrayList<>();
            for (String evt : topic) {
                String[] parts = evt.split(" ");
                if (seen.contains(parts[0])) {
                    System.out.println("  inventory nhận " + parts[0] + " lần 2 → bỏ qua (đã xử lý)");
                    continue;
                }
                seen.add(parts[0]);
                reserved.add(parts[1].split(":")[1]);
            }
            System.out.println("  → DB có " + db.orders.size() + " đơn, topic có " + topic.size()
                + " bản ghi, kho giữ hàng: " + String.join(", ", reserved));
        }
    }
}`,
};
