/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { E, ev, fail, N, req, res } from "../arch/helpers";
import type { KafkaLesson } from "./types";

export const reliabilityLessons: KafkaLesson[] = [
  {
    slug: "replication-isr",
    name: "Replication & ISR",
    viName: "Sao chép và tập bản sao đồng bộ",
    group: "reliability",
    intent:
      "Mỗi partition có nhiều bản sao trên các broker khác nhau; chỉ những bản sao bắt kịp leader (ISR) mới được tính khi xác nhận ghi và khi bầu leader mới.",
    analogy:
      'Thư ký chính ghi biên bản, hai thư ký phụ chép theo. Biên bản chỉ được coi là "chốt" khi các thư ký phụ đang theo kịp đều đã chép. Ai chép chậm quá thì tạm không được tính.',
    problem:
      "Broker có thể chết bất cứ lúc nào. Chỉ có một bản dữ liệu thì mất luôn; có nhiều bản nhưng không biết bản nào đủ mới thì bầu leader sai sẽ mất dữ liệu đã xác nhận.",
    solution:
      '`replication.factor=3`: một **leader** nhận ghi, các **follower** chủ động fetch. **ISR** (in-sync replicas) gồm các bản sao không tụt quá `replica.lag.time.max.ms`. **High watermark** = offset nhỏ nhất đã có trên mọi bản sao trong ISR: consumer chỉ đọc tới HW và chỉ phần dưới HW là "committed". Leader chết → controller chọn leader mới **trong ISR**. Kết hợp `acks=all` + `min.insync.replicas=2` để ghi chỉ thành công khi có ít nhất 2 bản.',
    participants: [
      { name: "Leader (broker-1)", role: "Nhận ghi/đọc, theo dõi ISR và HW." },
      {
        name: "Follower (broker-2, 3)",
        role: "Fetch dữ liệu từ leader; ứng viên làm leader nếu ở trong ISR.",
      },
      { name: "Producer", role: "Ghi với `acks=all`." },
      { name: "Consumer", role: "Chỉ thấy bản ghi dưới high watermark." },
    ],
    whenToUse: [
      "Mọi topic production: replication.factor ≥ 3.",
      "Dữ liệu không được phép mất: acks=all + min.insync.replicas=2.",
    ],
    pros: [
      "Chịu được mất (RF − 1) broker mà không mất dữ liệu đã commit.",
      "Failover tự động, không cần người can thiệp.",
      "ISR tự co giãn theo tình trạng follower.",
    ],
    cons: [
      "Tốn gấp RF lần dung lượng và băng thông.",
      "acks=all làm tăng độ trễ ghi.",
      "ISR co còn 1 thì phải chọn: từ chối ghi hay chấp nhận rủi ro.",
    ],
    related: ["acks-idempotence", "topic-partition", "transactions"],
    diagram: {
      width: 800,
      height: 420,
      zones: [],
      nodes: [
        N("prod", "Producer", "client", 20, 182, {
          w: 140,
          sub: "acks=all",
        }),
        N("b1", "broker-1", "store", 280, 182, {
          w: 170,
          focal: true,
          sub: "leader P0",
        }),
        N("b2", "broker-2", "store", 610, 62, { w: 170, sub: "follower" }),
        N("b3", "broker-3", "store", 610, 302, { w: 170, sub: "follower" }),
        N("cons", "Consumer", "service", 280, 342, { w: 170 }),
      ],
      edges: [
        E("e1", "prod", "b1"),
        E("e2", "b1", "b2", "data", { fromAt: 196, toAt: 104, via: 530 }),
        E("e3", "b1", "b3", "data", { fromAt: 224, via: 530 }),
        E("e4", "b1", "cons", "data"),
        E("e5", "b2", "b3", "data"),
        E("e6", "prod", "b2", "sync", {
          fromSide: "top",
          toSide: "left",
          toAt: 76,
        }),
      ],
    },
    flow: [
      {
        title: "Ghi vào leader",
        text: "Producer gửi m0‥m2 tới leader của P0 trên broker-1. Leader nối vào log (LEO = 3) nhưng chưa trả ack vì `acks=all`.",
        hops: [req("e1", "m0, m1, m2")],
        badges: { b1: "LEO 3 · HW 0" },
      },
      {
        title: "Follower kéo dữ liệu",
        text: "broker-2 và broker-3 fetch và có đủ 3 bản ghi. Cả ISR đã có → HW = 3, leader trả ack cho producer.",
        hops: [
          ev("e2", "fetch → m0‥m2"),
          ev("e3", "fetch → m0‥m2"),
          res("e1", "ack (ISR đủ)"),
        ],
        badges: { b1: "ISR b1,b2,b3 · HW 3", b2: "LEO 3", b3: "LEO 3" },
      },
      {
        title: "broker-3 tụt lại → rời ISR",
        text: "broker-3 bị nghẽn, không fetch quá `replica.lag.time.max.ms` (30 s) → bị loại khỏi ISR. HW giờ chỉ phụ thuộc b1, b2.",
        hops: [
          req("e1", "m3, m4"),
          ev("e2", "fetch → m3, m4"),
          fail("e3", "chậm > 30s"),
        ],
        badges: {
          b1: "ISR b1,b2 · HW 5",
          b2: "LEO 5",
          b3: "LEO 3 · ngoài ISR",
        },
      },
      {
        title: "Consumer chỉ đọc tới HW",
        text: "Leader nhận m5 (LEO 6) nhưng broker-2 chưa kịp fetch → HW vẫn là 5. Consumer chỉ thấy m0‥m4.",
        hops: [req("e1", "m5"), req("e4", "fetch"), res("e4", "m0‥m4 (HW=5)")],
        badges: { b1: "LEO 6 · HW 5", b2: "LEO 5" },
      },
      {
        title: "Leader sập → chọn trong ISR",
        text: "broker-1 chết. Controller chọn broker-2 (trong ISR) làm leader, không chọn broker-3 vì nó thiếu dữ liệu. m5 nằm trên HW, chưa committed → bị cắt; producer chưa nhận ack nên sẽ gửi lại.",
        hops: [fail("e1", "m5: không có ack", true)],
        down: ["b1"],
        badges: { b2: "LEADER · LEO 5", b3: "LEO 3 · ngoài ISR" },
      },
      {
        title: "ISR thiếu → từ chối ghi",
        text: "ISR chỉ còn broker-2 (1 < `min.insync.replicas=2`) → ghi bị từ chối với `NOT_ENOUGH_REPLICAS` thay vì chấp nhận dữ liệu chỉ có một bản.",
        hops: [req("e6", "m5 (gửi lại)"), res("e6", "NOT_ENOUGH_REPLICAS")],
        down: ["b1"],
        badges: { b2: "LEADER · ISR b2" },
      },
      {
        title: "Bắt kịp → ghi tiếp",
        text: "broker-3 fetch từ leader mới, đủ 5 bản ghi → vào lại ISR. Giờ ISR = 2, lần gửi lại m5 thành công ở offset 5.",
        hops: [
          ev("e5", "fetch → m3, m4"),
          req("e6", "m5 lần nữa"),
          res("e6", "ack @ 5"),
        ],
        down: ["b1"],
        badges: { b2: "LEADER · ISR b2,b3", b3: "LEO 5" },
      },
    ],
  },
  {
    slug: "acks-idempotence",
    name: "Acks & Idempotent Producer",
    viName: "Xác nhận ghi và chống ghi trùng",
    group: "reliability",
    intent:
      "Chọn mức xác nhận ghi (`acks`) để cân bằng độ bền và độ trễ, và bật idempotent producer để việc gửi lại khi lỗi mạng không tạo bản ghi trùng.",
    analogy:
      "Gửi tiền qua bưu điện: không cần biên nhận (acks=0), biên nhận của quầy (acks=1), hay biên nhận sau khi cả kho lưu trữ đã nhận (acks=all). Mỗi phiếu có số thứ tự để quầy không nhận hai lần cùng một phiếu.",
    problem:
      'Producer chỉ biết ghi thành công qua ack. Ack quá sớm thì leader sập có thể làm mất bản ghi đã "thành công". Ack bị rớt mạng thì producer gửi lại — broker ghi thêm một bản trùng.',
    solution:
      "`acks=0`: không chờ gì. `acks=1`: chờ leader ghi vào log của nó. `acks=all`: chờ mọi bản sao trong ISR. **`enable.idempotence=true`** (mặc định từ Kafka 3.0): producer có **PID**, mỗi bản ghi mang **sequence number** theo partition; broker nhớ seq cuối cùng và bỏ qua bản gửi lại, vẫn trả ack. Không trùng, giữ thứ tự, kể cả khi retry.",
    participants: [
      {
        name: "Producer (PID 7)",
        role: "Đánh số thứ tự, retry khi không nhận ack.",
      },
      {
        name: "Leader",
        role: "Ghi, nhớ seq cuối của mỗi PID, trả ack theo `acks`.",
      },
      {
        name: "Follower",
        role: "Bản sao — quyết định dữ liệu còn hay mất khi leader sập.",
      },
    ],
    whenToUse: [
      "Dữ liệu quan trọng: `acks=all` + idempotence (mặc định hiện nay).",
      "Log/metric chấp nhận mất: `acks=1` hoặc `0` để giảm độ trễ.",
    ],
    pros: [
      "acks=all không mất bản ghi đã xác nhận khi leader sập.",
      "Idempotence loại trùng do retry mà không cần code thêm.",
      "Giữ thứ tự ngay cả khi có nhiều request đang bay.",
    ],
    cons: [
      "acks=all tăng độ trễ ghi.",
      "Idempotence chỉ chống trùng trong một phiên producer, một partition.",
      "App tự gửi lại (gọi `send` lần nữa) vẫn tạo trùng — cần giao dịch hoặc consumer idempotent.",
    ],
    related: ["replication-isr", "transactions", "producer"],
    diagram: {
      width: 820,
      height: 240,
      zones: [],
      nodes: [
        N("prod", "Producer", "client", 20, 80, {
          w: 160,
          focal: true,
          sub: "PID 7",
        }),
        N("leader", "Leader", "store", 320, 80, {
          w: 170,
          sub: "broker-1",
        }),
        N("f", "Follower", "store", 630, 80, { w: 170, sub: "broker-2" }),
      ],
      edges: [E("e1", "prod", "leader"), E("e2", "leader", "f", "data")],
    },
    flow: [
      {
        title: "acks=0: gửi là xong",
        text: "Producer không chờ phản hồi và coi như thành công. Leader sập trước khi kịp ghi → follower lên làm leader không có đơn-9: **mất**.",
        hops: [req("e1", "đơn-9 (không chờ)")],
        badges: {
          prod: "thành công?",
          leader: "sập ngay sau đó",
          f: "MẤT đơn-9",
        },
      },
      {
        title: "acks=1: leader ghi là ack",
        text: "Leader ghi vào log của nó rồi trả ack. Leader sập trước khi follower chép → leader mới không có đơn-9: vẫn **mất**.",
        hops: [
          req("e1", "đơn-9"),
          res("e1", "ack (leader ghi)"),
          fail("e2", "chưa kịp chép"),
        ],
        badges: { leader: "sập sau ack", f: "MẤT đơn-9" },
      },
      {
        title: "acks=all: chờ cả ISR",
        text: "Leader chỉ trả ack khi follower trong ISR đã chép. Leader sập sau đó → follower lên thay vẫn **còn** đơn-9.",
        hops: [
          req("e1", "đơn-9"),
          ev("e2", "chép đơn-9"),
          res("e1", "ack (ISR đủ)"),
        ],
        badges: { leader: "sập sau ack", f: "CÒN đơn-9" },
      },
      {
        title: "Retry gây trùng",
        text: "Không bật idempotence: broker đã ghi đơn-2 nhưng ack bị rớt mạng. Producer hết thời gian chờ và gửi lại → log có hai đơn-2.",
        hops: [
          req("e1", "seq 1 · đơn-2"),
          fail("e1", "ack bị rớt", true),
          req("e1", "retry · đơn-2"),
          res("e1", "ack"),
        ],
        badges: { leader: "đơn-1, đơn-2, đơn-2" },
      },
      {
        title: "Idempotent producer",
        text: "Bật `enable.idempotence`: broker nhớ seq cuối của PID 7 là 1. Bản gửi lại có seq 1 → DUPLICATE, bỏ qua nhưng vẫn trả ack. Log sạch: đơn-1, đơn-2, đơn-3.",
        hops: [
          req("e1", "PID 7 · seq 1"),
          fail("e1", "ack bị rớt", true),
          req("e1", "retry · seq 1"),
          res("e1", "DUPLICATE → vẫn ack"),
        ],
        badges: { leader: "lastSeq[7] = 1 · không trùng" },
      },
    ],
  },
  {
    slug: "transactions",
    name: "Transactions & Exactly-once",
    viName: "Giao dịch và xử lý đúng một lần",
    group: "reliability",
    intent:
      'Gộp "ghi kết quả ra topic" và "commit offset đầu vào" vào một giao dịch Kafka, để luồng đọc → xử lý → ghi có hiệu lực đúng một lần dù app sập hay bị treo.',
    analogy:
      'Kế toán chuyển chứng từ từ hộp "chờ" sang sổ cái: ghi sổ và đánh dấu chứng từ đã xử lý phải cùng một chữ ký. Người thay ca được cấp con dấu mới, con dấu cũ hết hiệu lực.',
    problem:
      'Ứng dụng đọc topic payments, ghi topic ledger, rồi commit offset. Sập giữa "đã ghi ledger" và "đã commit offset" → xử lý lại, ledger bị trùng. Tệ hơn, một instance bị treo (GC pause) có thể tỉnh dậy và ghi tiếp sau khi instance mới đã thay nó.',
    solution:
      "Producer khai báo `transactional.id`. `initTransactions()` tăng **epoch** và huỷ giao dịch dở của id đó. Trong `beginTransaction()` app ghi kết quả và gọi `sendOffsetsToTransaction()`; `commitTransaction()` ghi **commit marker** lên mọi partition. Instance cũ (epoch thấp) bị **fence**. Consumer đặt `isolation.level=read_committed` chỉ thấy bản ghi của giao dịch đã commit. Kafka Streams bật bằng `processing.guarantee=exactly_once_v2`.",
    participants: [
      { name: "ledger-app", role: "Đọc → xử lý → ghi trong một giao dịch." },
      {
        name: "Transaction coordinator",
        role: "Lưu trạng thái giao dịch, epoch; ghi commit/abort marker.",
      },
      { name: "payments / ledger", role: "Topic vào / ra." },
    ],
    whenToUse: [
      "Pipeline Kafka → Kafka (Streams, consume-transform-produce).",
      "Tiền, tồn kho: không chấp nhận trùng ở topic đầu ra.",
    ],
    pros: [
      "Exactly-once trong phạm vi Kafka mà không cần dedupe thủ công.",
      'Fencing chặn instance "zombie".',
      "Ghi nhiều partition/topic một cách nguyên tử.",
    ],
    cons: [
      "Không bao phủ tác động ngoài Kafka (gọi API, ghi DB).",
      "Thêm độ trễ: consumer read_committed chờ commit marker.",
      "Cấu hình và vận hành phức tạp hơn.",
    ],
    related: ["acks-idempotence", "offset-commit", "kafka-streams"],
    diagram: {
      width: 820,
      height: 420,
      zones: [],
      nodes: [
        N("inp", "payments", "queue", 20, 182, { w: 150, sub: "topic vào" }),
        N("app1", "ledger-app #1", "service", 290, 62, {
          w: 170,
          sub: "epoch 1",
        }),
        N("app2", "ledger-app #2", "service", 290, 302, {
          w: 170,
          sub: "epoch 2",
        }),
        N("coord", "Txn coordinator", "gateway", 620, 62, {
          w: 180,
          focal: true,
          sub: "epoch · marker",
        }),
        N("out", "ledger", "queue", 620, 302, { w: 180, sub: "topic ra" }),
      ],
      edges: [
        E("e1", "inp", "app1", "data", { via: 230 }),
        E("e2", "inp", "app2", "data", { via: 230 }),
        E("e3", "app1", "coord", "control"),
        E("e4", "app1", "out", "async", { fromAt: 104, toAt: 316, via: 525 }),
        E("e5", "app2", "coord", "control", {
          fromAt: 316,
          toAt: 104,
          via: 565,
        }),
        E("e6", "app2", "out", "async", { fromAt: 344, toAt: 344 }),
      ],
    },
    flow: [
      {
        title: "Giao dịch đầu tiên",
        text: "app #1 gọi `initTransactions()` (epoch 1), đọc p0, p1, ghi hai dòng sổ cái và offset 2 trong cùng giao dịch tx1 rồi commit.",
        hops: [
          req("e3", "initTransactions"),
          res("e3", "epoch 1"),
          ev("e1", "p0, p1"),
          req("e4", "tx1: +100, -30"),
          req("e3", "offset 2 + COMMIT"),
        ],
        ghost: ["app2"],
        badges: { coord: "tx1 COMMITTED", out: "tx1 ✓" },
      },
      {
        title: "Treo giữa giao dịch",
        text: "tx2: app #1 đọc p2, p3 và đã ghi kết quả vào ledger, nhưng bị GC pause dài trước khi commit. Bản ghi đã nằm trong log, chỉ là chưa có commit marker.",
        hops: [ev("e1", "p2, p3"), req("e4", "tx2: +50, -20")],
        ghost: ["app2"],
        badges: { app1: "GC pause…", out: "tx2 đang mở" },
      },
      {
        title: "Instance mới → fencing",
        text: "Hệ thống khởi động app #2 với cùng `transactional.id`. Coordinator tăng epoch lên 2 và **abort** tx2 còn dở.",
        hops: [req("e5", "initTransactions"), res("e5", "epoch 2 · abort tx2")],
        badges: { coord: "tx2 ABORTED", app1: "zombie" },
      },
      {
        title: "Zombie bị chặn",
        text: "app #1 tỉnh dậy và cố commit tx2 → `PRODUCER_FENCED` vì epoch 1 < 2. Nó không thể ghi gì thêm.",
        hops: [req("e3", "commit tx2"), fail("e3", "PRODUCER_FENCED", true)],
        down: ["app1"],
        badges: { coord: "epoch 2" },
      },
      {
        title: "Làm lại từ offset đã commit",
        text: "app #2 đọc từ offset 2 (offset của tx1), xử lý lại p2, p3 trong tx3 và commit offset 4.",
        hops: [
          ev("e2", "p2, p3 (từ offset 2)"),
          req("e6", "tx3: +50, -20"),
          req("e5", "offset 4 + COMMIT"),
        ],
        down: ["app1"],
        badges: { coord: "tx3 COMMITTED" },
      },
      {
        title: "read_committed vs read_uncommitted",
        text: "Topic ledger chứa 6 bản ghi (gồm 2 bản của tx2 đã abort). Consumer `read_committed` chỉ thấy 4 bản: mỗi lệnh thanh toán đúng một lần.",
        hops: [],
        down: ["app1"],
        badges: { out: "committed 4 · uncommitted 6" },
      },
    ],
  },
  {
    slug: "log-compaction",
    name: "Retention & Log Compaction",
    viName: "Thời hạn lưu và nén log",
    group: "reliability",
    intent:
      "Quyết định log được dọn thế nào: xoá theo thời gian/dung lượng (`delete`), hoặc chỉ giữ bản ghi mới nhất của mỗi key (`compact`) để topic trở thành một bảng có thể dựng lại.",
    analogy:
      'Sổ địa chỉ: kiểu "delete" xé các trang cũ hơn 4 ngày, kể cả địa chỉ chưa ai sửa. Kiểu "compact" chỉ gạch các địa chỉ đã có bản mới hơn — sổ luôn còn địa chỉ hiện tại của mọi người.',
    problem:
      "Log không thể lớn mãi. Nhưng với dữ liệu dạng trạng thái (hồ sơ, cấu hình, giá), xoá theo thời gian làm mất luôn giá trị của những key lâu không đổi; consumer mới không dựng lại được trạng thái đầy đủ.",
    solution:
      "`cleanup.policy=delete`: xoá segment cũ hơn `retention.ms` / vượt `retention.bytes`. `cleanup.policy=compact`: **log cleaner** chạy nền, với mỗi key chỉ giữ bản ghi mới nhất; **offset giữ nguyên** (có khoảng trống). Ghi value `null` (**tombstone**) để xoá key; tombstone được giữ thêm `delete.retention.ms` để consumer kịp thấy rồi mới bị dọn. Có thể kết hợp `compact,delete`.",
    participants: [
      {
        name: "Producer",
        role: "Ghi cập nhật (key, value), value null để xoá.",
      },
      { name: "Topic user-city", role: "Log được dọn theo cleanup.policy." },
      { name: "Log cleaner", role: "Luồng nền của broker thực hiện nén." },
      { name: "Consumer mới", role: "Đọc từ đầu để dựng lại bảng." },
    ],
    whenToUse: [
      "delete: luồng sự kiện (click, log, đơn hàng) chỉ cần giữ N ngày.",
      "compact: changelog của bảng, cấu hình, KTable, `__consumer_offsets`.",
    ],
    pros: [
      "Compact giữ trạng thái đầy đủ với dung lượng gọn.",
      "Consumer mới tự khởi tạo được, không cần snapshot riêng.",
      "Tombstone cho phép xoá có kiểm soát (vd quyền được quên).",
    ],
    cons: [
      "Compact mất lịch sử thay đổi trung gian.",
      "Việc nén chạy nền, không tức thì — có thể thấy bản cũ một lúc.",
      "Delete theo thời gian làm mất key không cập nhật gần đây.",
    ],
    related: ["topic-partition", "kafka-streams", "outbox-cdc"],
    diagram: {
      width: 880,
      height: 300,
      zones: [],
      nodes: [
        N("prod", "Producer", "client", 20, 202, { w: 140 }),
        N("log", "user-city", "queue", 330, 202, {
          w: 190,
          focal: true,
          sub: "cleanup.policy",
        }),
        N("cleaner", "Log cleaner", "function", 330, 32, {
          w: 190,
          sub: "luồng nền",
        }),
        N("cons", "Consumer mới", "service", 680, 202, {
          w: 180,
          sub: "đọc từ offset 0",
        }),
      ],
      edges: [
        E("e1", "prod", "log"),
        E("e2", "cleaner", "log", "control"),
        E("e3", "log", "cons", "data"),
      ],
    },
    flow: [
      {
        title: "Ghi cập nhật theo key",
        text: "Mỗi lần ai đó đổi thành phố, một bản ghi mới được nối vào: `an` đổi 3 lần, `giang` chỉ ghi một lần ở ngày 1.",
        hops: [
          req("e1", "an=Hà Nội, giang=Sa Pa"),
          req("e1", "an=Đà Nẵng, binh=Huế"),
        ],
        badges: { log: "offset 0‥3" },
      },
      {
        title: "Tombstone để xoá key",
        text: "`binh` xoá tài khoản → ghi `binh=null`. Sau đó `an` đổi sang Cần Thơ, `chi` ghi hai lần. Log có 8 bản ghi.",
        hops: [
          req("e1", "binh=null (tombstone)"),
          req("e1", "an=Cần Thơ, chi ×2"),
        ],
        badges: { log: "8 bản ghi" },
      },
      {
        title: "delete: xoá theo thời gian",
        text: "Với `retention` 4 ngày, ngày 8 chỉ còn 4 bản ghi mới nhất. `giang` không đổi gì từ ngày 1 nên **biến mất khỏi topic**.",
        hops: [ev("e2", "xoá bản ghi > 4 ngày")],
        badges: { log: "còn 4 · mất giang", cleaner: "policy=delete" },
      },
      {
        title: "compact: giữ bản mới nhất",
        text: "Với `compact`, cleaner chỉ giữ bản cuối của mỗi key: 1:giang, 4:binh=∅, 5:an, 7:chi. Offset giữ nguyên — có khoảng trống, không đánh số lại.",
        hops: [ev("e2", "giữ bản mới nhất mỗi key")],
        badges: { log: "1 · 4 · 5 · 7", cleaner: "policy=compact" },
      },
      {
        title: "Dọn tombstone",
        text: "Sau `delete.retention.ms`, tombstone của `binh` cũng bị dọn — các consumer đã có đủ thời gian thấy lệnh xoá.",
        hops: [ev("e2", "delete.retention.ms")],
        badges: { log: "3 bản ghi", cleaner: "policy=compact" },
      },
      {
        title: "Dựng lại trạng thái",
        text: "Consumer mới đọc từ offset 0 và áp dụng lần lượt → có đúng bảng hiện tại { giang: Sa Pa, an: Cần Thơ, chi: Nha Trang }.",
        hops: [ev("e3", "đọc từ offset 0")],
        badges: { cons: "giang · an · chi" },
      },
    ],
  },
];
