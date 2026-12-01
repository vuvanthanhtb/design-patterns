/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ acks-idempotence (TypeScript + Java) và output đã chạy thật.
export const acksIdempotence = {
  javaFile: "AcksIdempotenceDemo.java",
  tsOutput: [
    "acks=0   : producer báo thành công · leader sập → MẤT đơn-9",
    "acks=1   : producer báo thành công · leader sập → MẤT đơn-9",
    "acks=all : producer báo thành công · leader sập → CÒN đơn-9",
    "enable.idempotence=false",
    "  PID 7 seq 0 đơn-1 (ok) → ghi @ 0",
    "  PID 7 seq 1 đơn-2 (mất ack) → ghi @ 1",
    "  PID 7 seq 1 đơn-2 (retry) → ghi @ 2",
    "  PID 7 seq 2 đơn-3 (ok) → ghi @ 3",
    "  log: [đơn-1, đơn-2, đơn-2, đơn-3]",
    "enable.idempotence=true",
    "  PID 7 seq 0 đơn-1 (ok) → ghi @ 0",
    "  PID 7 seq 1 đơn-2 (mất ack) → ghi @ 1",
    "  PID 7 seq 1 đơn-2 (retry) → DUPLICATE → bỏ qua, vẫn trả ack",
    "  PID 7 seq 2 đơn-3 (ok) → ghi @ 2",
    "  log: [đơn-1, đơn-2, đơn-3]",
  ],
  javaOutput: [
    "acks=0   : producer báo thành công · leader sập → MẤT đơn-9",
    "acks=1   : producer báo thành công · leader sập → MẤT đơn-9",
    "acks=all : producer báo thành công · leader sập → CÒN đơn-9",
    "enable.idempotence=false",
    "  PID 7 seq 0 đơn-1 (ok) → ghi @ 0",
    "  PID 7 seq 1 đơn-2 (mất ack) → ghi @ 1",
    "  PID 7 seq 1 đơn-2 (retry) → ghi @ 2",
    "  PID 7 seq 2 đơn-3 (ok) → ghi @ 3",
    "  log: [đơn-1, đơn-2, đơn-2, đơn-3]",
    "enable.idempotence=true",
    "  PID 7 seq 0 đơn-1 (ok) → ghi @ 0",
    "  PID 7 seq 1 đơn-2 (mất ack) → ghi @ 1",
    "  PID 7 seq 1 đơn-2 (retry) → DUPLICATE → bỏ qua, vẫn trả ack",
    "  PID 7 seq 2 đơn-3 (ok) → ghi @ 2",
    "  log: [đơn-1, đơn-2, đơn-3]",
  ],
  typescript: `/**
 * Phần 1 — acks: producer coi là "thành công" ở thời điểm nào?
 * Leader sập ngay sau khi producer nhận ack; follower lên làm leader mới.
 */
function acksScenario(acks: string): string {
  const leader: string[] = [];
  const follower: string[] = [];
  let acked = false;
  if (acks === "0") acked = true; // gửi đi là xong, không chờ gì
  if (acked) return verdict(acks, follower); // leader sập trước khi ghi
  leader.push("đơn-9");
  if (acks === "1") acked = true; // leader ghi vào log của mình là ack
  if (acked) return verdict(acks, follower); // sập trước khi follower kịp chép
  follower.push("đơn-9"); // acks=all: chờ mọi bản sao trong ISR
  return verdict(acks, follower);
}

function verdict(acks: string, newLeaderLog: string[]): string {
  const kept = newLeaderLog.includes("đơn-9");
  return \`acks=\${acks.padEnd(3)} : producer báo thành công · leader sập → \${kept ? "CÒN" : "MẤT"} đơn-9\`;
}

for (const a of ["0", "1", "all"]) console.log(acksScenario(a));

/**
 * Phần 2 — retry gây trùng. Broker ghi xong nhưng ack bị rớt mạng → producer gửi lại.
 * enable.idempotence: mỗi producer có PID, mỗi bản ghi có số thứ tự (seq);
 * broker bỏ qua seq đã ghi.
 */
class Broker {
  idempotent: boolean;
  log: string[] = [];
  lastSeq = new Map<number, number>();

  constructor(idempotent: boolean) {
    this.idempotent = idempotent;
  }

  append(pid: number, seq: number, value: string): string {
    if (this.idempotent) {
      const last = this.lastSeq.get(pid) ?? -1;
      if (seq <= last) return "DUPLICATE → bỏ qua, vẫn trả ack";
      this.lastSeq.set(pid, seq);
    }
    this.log.push(value);
    return \`ghi @ \${this.log.length - 1}\`;
  }
}

for (const idem of [false, true]) {
  const broker = new Broker(idem);
  console.log(\`enable.idempotence=\${idem}\`);
  const sends: [number, string, string][] = [
    [0, "đơn-1", "ok"],
    [1, "đơn-2", "mất ack"],
    [1, "đơn-2", "retry"],
    [2, "đơn-3", "ok"],
  ];
  for (const [seq, value, note] of sends) {
    const r = broker.append(7, seq, value);
    console.log(\`  PID 7 seq \${seq} \${value} (\${note}) → \${r}\`);
  }
  console.log(\`  log: [\${broker.log.join(", ")}]\`);
}`,
  java: `import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class AcksIdempotenceDemo {
    /**
     * Phần 1 — acks: producer coi là "thành công" ở thời điểm nào?
     * Leader sập ngay sau khi producer nhận ack; follower lên làm leader mới.
     */
    static String acksScenario(String acks) {
        List<String> leader = new ArrayList<>();
        List<String> follower = new ArrayList<>();
        boolean acked = false;
        if (acks.equals("0")) acked = true; // gửi đi là xong, không chờ gì
        if (acked) return verdict(acks, follower); // leader sập trước khi ghi
        leader.add("đơn-9");
        if (acks.equals("1")) acked = true; // leader ghi vào log của mình là ack
        if (acked) return verdict(acks, follower); // sập trước khi follower kịp chép
        follower.add("đơn-9"); // acks=all: chờ mọi bản sao trong ISR
        return verdict(acks, follower);
    }

    static String verdict(String acks, List<String> newLeaderLog) {
        boolean kept = newLeaderLog.contains("đơn-9");
        return "acks=" + String.format("%-3s", acks) + " : producer báo thành công · leader sập → "
            + (kept ? "CÒN" : "MẤT") + " đơn-9";
    }

    /**
     * Phần 2 — retry gây trùng. Broker ghi xong nhưng ack bị rớt mạng → producer gửi lại.
     * enable.idempotence: mỗi producer có PID, mỗi bản ghi có số thứ tự (seq);
     * broker bỏ qua seq đã ghi.
     */
    static class Broker {
        final boolean idempotent;
        final List<String> log = new ArrayList<>();
        final Map<Integer, Integer> lastSeq = new HashMap<>();

        Broker(boolean idempotent) {
            this.idempotent = idempotent;
        }

        String append(int pid, int seq, String value) {
            if (idempotent) {
                int last = lastSeq.getOrDefault(pid, -1);
                if (seq <= last) return "DUPLICATE → bỏ qua, vẫn trả ack";
                lastSeq.put(pid, seq);
            }
            log.add(value);
            return "ghi @ " + (log.size() - 1);
        }
    }

    record Send(int seq, String value, String note) {}

    public static void main(String[] args) {
        for (String a : List.of("0", "1", "all")) System.out.println(acksScenario(a));

        for (boolean idem : new boolean[] {false, true}) {
            Broker broker = new Broker(idem);
            System.out.println("enable.idempotence=" + idem);
            List<Send> sends = List.of(
                new Send(0, "đơn-1", "ok"),
                new Send(1, "đơn-2", "mất ack"),
                new Send(1, "đơn-2", "retry"),
                new Send(2, "đơn-3", "ok"));
            for (Send s : sends) {
                String r = broker.append(7, s.seq(), s.value());
                System.out.println("  PID 7 seq " + s.seq() + " " + s.value() + " (" + s.note() + ") → " + r);
            }
            System.out.println("  log: [" + String.join(", ", broker.log) + "]");
        }
    }
}`,
};
