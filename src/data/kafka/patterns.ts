/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { E, ev, fail, N, req, res } from "../arch/helpers";
import type { KafkaLesson } from "./types";

export const patternLessons: KafkaLesson[] = [
  {
    slug: "kafka-streams",
    name: "Kafka Streams",
    viName: "Xử lý luồng theo cửa sổ thời gian",
    group: "patterns",
    intent:
      "Biến luồng sự kiện thành kết quả tổng hợp liên tục (đếm, cộng, join) theo cửa sổ thời gian, với trạng thái cục bộ được sao lưu vào Kafka.",
    analogy:
      "Thu ngân đếm khách theo từng ca 60 phút, ghi vào sổ tay. Phiếu đến trễ vài phút vẫn được cộng vào ca cũ; trễ quá thì bỏ. Sổ tay được chụp lại liên tục để người thay ca tiếp tục ngay.",
    problem:
      'Cần biết "mỗi trang có bao nhiêu lượt xem mỗi phút" theo thời gian thực. Sự kiện đến không theo thứ tự, có cái đến trễ; ứng dụng có thể sập và phải tiếp tục mà không đếm sai.',
    solution:
      "`stream.groupByKey().windowedBy(TimeWindows.ofSizeAndGrace(60s, 10s)).count()`. Thời gian theo **event-time** (timestamp của bản ghi); **stream-time** là timestamp lớn nhất đã thấy. Cửa sổ đóng khi stream-time ≥ cuối cửa sổ + **grace**; sự kiện đến sau đó bị bỏ. Trạng thái nằm trong **state store** cục bộ (RocksDB), mọi thay đổi được ghi vào **changelog topic** (compacted) để khôi phục khi instance chết.",
    participants: [
      { name: "clicks", role: "Topic đầu vào: (trang, timestamp)." },
      {
        name: "Streams app",
        role: "Thư viện chạy trong app của bạn, không cần cụm riêng.",
      },
      { name: "State store", role: "Bộ đếm theo (cửa sổ, trang)." },
      { name: "changelog", role: "Bản sao lưu của store trên Kafka." },
      { name: "page-views", role: "Topic kết quả cuối của mỗi cửa sổ." },
    ],
    whenToUse: [
      "Tổng hợp, làm giàu, join luồng sự kiện gần thời gian thực.",
      "Dữ liệu vào/ra đều là Kafka và muốn exactly-once.",
    ],
    pros: [
      "Chỉ là thư viện Java — mở rộng bằng cách chạy thêm instance.",
      "Trạng thái chịu lỗi nhờ changelog.",
      "Xử lý đúng sự kiện trễ nhờ event-time và grace.",
    ],
    cons: [
      "Chỉ có cho JVM (ngôn ngữ khác dùng Flink, ksqlDB…).",
      "Khôi phục store lớn từ changelog mất thời gian.",
      "Chọn grace là đánh đổi giữa độ trễ kết quả và độ đầy đủ.",
    ],
    related: ["transactions", "log-compaction", "consumer-group"],
    diagram: {
      width: 850,
      height: 330,
      zones: [],
      nodes: [
        N("src", "clicks", "queue", 20, 52, { w: 150, sub: "topic vào" }),
        N("app", "Streams app", "service", 290, 52, {
          w: 190,
          focal: true,
          sub: "cửa sổ 60s · grace 10s",
        }),
        N("store", "State store", "store", 290, 252, {
          w: 190,
          sub: "RocksDB",
        }),
        N("chg", "changelog", "queue", 650, 252, {
          w: 180,
          sub: "compacted",
        }),
        N("out", "page-views", "queue", 650, 52, {
          w: 180,
          sub: "topic ra",
        }),
      ],
      edges: [
        E("e1", "src", "app", "data"),
        E("e2", "app", "store", "data"),
        E("e3", "store", "chg", "async"),
        E("e4", "app", "out", "async"),
      ],
    },
    flow: [
      {
        title: "Gom vào cửa sổ [0,60)",
        text: "Ba lượt click ở giây 5, 12, 40 đều rơi vào cửa sổ [0,60). Store đếm theo (cửa sổ, trang).",
        hops: [
          ev("e1", "/home t=5"),
          ev("e1", "/cart t=12"),
          ev("e1", "/home t=40"),
          req("e2", "[0,60) home=2 cart=1"),
        ],
        badges: { app: "stream-time 40" },
      },
      {
        title: "Sang cửa sổ mới",
        text: "Click ở giây 63 mở cửa sổ [60,120). Cửa sổ [0,60) chưa đóng vì 63 < 60 + grace 10.",
        hops: [ev("e1", "/home t=63"), req("e2", "[60,120) home=1")],
        badges: { app: "stream-time 63" },
      },
      {
        title: "Đến muộn nhưng trong grace",
        text: "Click giây 55 đến sau click giây 63 (mạng chậm). Cửa sổ [0,60) vẫn mở nên được cộng: cart=2.",
        hops: [ev("e1", "/cart t=55 (muộn)"), req("e2", "[0,60) cart=2")],
        badges: { app: "stream-time 63" },
      },
      {
        title: "Đóng cửa sổ, phát kết quả",
        text: "Click giây 75 đẩy stream-time lên 75 ≥ 60 + 10 → đóng [0,60) và phát kết quả cuối ra topic page-views.",
        hops: [ev("e1", "/cart t=75"), ev("e4", "[0,60): home=2 cart=2")],
        badges: { app: "stream-time 75" },
      },
      {
        title: "Quá muộn → bỏ",
        text: 'Click giây 50 đến khi cửa sổ [0,60) đã đóng → bị bỏ qua (có thể đếm vào metric "dropped records").',
        hops: [ev("e1", "/home t=50"), fail("e1", "cửa sổ đã đóng", true)],
        badges: { app: "stream-time 75" },
      },
      {
        title: "Changelog để khôi phục",
        text: "Mỗi lần store thay đổi (7 lần) được ghi vào changelog. Instance chết thì instance khác đọc changelog dựng lại store và đếm tiếp, không mất số.",
        hops: [ev("e3", "7 cập nhật")],
        badges: { chg: "7 bản ghi", store: "khôi phục được" },
      },
    ],
  },
  {
    slug: "retry-dlq",
    name: "Retry Topics & DLQ",
    viName: "Thử lại không chặn và hàng đợi lỗi",
    group: "patterns",
    intent:
      "Bản ghi xử lý lỗi được đẩy sang các topic retry có độ trễ tăng dần, hết lượt thì vào dead letter topic — để một bản ghi hỏng không chặn cả partition.",
    analogy:
      'Bưu tá giao không được thì để thư vào ngăn "giao lại sau 1 giờ", rồi "sau 1 ngày", cuối cùng vào kho thư lưu. Các thư khác vẫn được giao bình thường.',
    problem:
      'Consumer xử lý tuần tự theo partition. Nếu retry ngay tại chỗ (vòng lặp chờ), một bản ghi lỗi giữ cả partition; nếu bỏ qua, mất dữ liệu. Lỗi "poison pill" (dữ liệu hỏng) thì retry bao nhiêu cũng vô ích.',
    solution:
      "Khi lỗi, consumer ghi bản ghi sang `orders-retry-5s` (kèm số lần thử, lý do trong header) rồi commit và đi tiếp. Consumer của topic retry chỉ xử lý khi đã đủ thời gian chờ. Lỗi tiếp → `orders-retry-30s`; hết lượt → `orders-dlq` để người xem xét và chạy lại. Phân biệt lỗi **tạm thời** (timeout → retry) với lỗi **vĩnh viễn** (sai định dạng → DLQ ngay).",
    participants: [
      { name: "orders", role: "Topic chính." },
      {
        name: "Consumer",
        role: "Xử lý; lỗi thì chuyển sang topic retry kế tiếp.",
      },
      { name: "orders-retry-5s / 30s", role: "Topic chờ với độ trễ tăng dần." },
      { name: "orders-dlq", role: "Nơi chứa bản ghi hết lượt thử." },
    ],
    whenToUse: [
      "Consumer gọi dịch vụ ngoài có thể lỗi tạm thời.",
      "Không được để một bản ghi hỏng làm dừng cả luồng.",
    ],
    pros: [
      "Topic chính tiếp tục chạy, độ trễ ổn định.",
      "Backoff tăng dần giảm tải cho dịch vụ đang lỗi.",
      "DLQ giữ lại dữ liệu lỗi để điều tra và chạy lại.",
    ],
    cons: [
      "Mất thứ tự: bản ghi retry được xử lý sau các bản ghi đến sau nó.",
      "Thêm topic, consumer và việc giám sát DLQ.",
      "Không dùng được khi các sự kiện của một key bắt buộc đúng thứ tự.",
    ],
    related: ["consumer-group", "offset-commit", "outbox-cdc"],
    diagram: {
      width: 800,
      height: 420,
      zones: [],
      nodes: [
        N("main", "orders", "queue", 20, 182, { w: 150 }),
        N("cons", "Consumer", "service", 290, 182, {
          w: 170,
          focal: true,
          sub: "gọi Inventory API",
        }),
        N("r1", "orders-retry-5s", "queue", 590, 52, { w: 190 }),
        N("r2", "orders-retry-30s", "queue", 590, 182, { w: 190 }),
        N("dlq", "orders-dlq", "queue", 590, 312, { w: 190 }),
      ],
      edges: [
        E("e1", "main", "cons", "data"),
        E("e2", "cons", "r1", "async", { fromAt: 196, via: 525 }),
        E("e3", "cons", "r2", "async"),
        E("e4", "cons", "dlq", "async", { fromAt: 224, via: 525 }),
      ],
    },
    flow: [
      {
        title: "Bản ghi bình thường",
        text: "t=0s: order-1 được xử lý ngay.",
        hops: [ev("e1", "order-1")],
        badges: { cons: "✓ order-1" },
      },
      {
        title: "Lỗi tạm thời → topic retry",
        text: "t=1s: Inventory API hết thời gian chờ khi xử lý order-2. Consumer ghi order-2 sang `orders-retry-5s` (chạy lại lúc t=6s), commit và đi tiếp.",
        hops: [ev("e1", "order-2"), req("e2", "order-2 → t=6s")],
        badges: { cons: "✗ kho timeout", r1: "order-2" },
      },
      {
        title: "Poison pill",
        text: "t=2s: order-3 có JSON sai định dạng — retry cũng sẽ không khỏi, nhưng ở đây vẫn đi theo đường retry (chạy lại lúc t=7s).",
        hops: [ev("e1", "order-3"), req("e2", "order-3 → t=7s")],
        badges: { cons: "✗ JSON sai", r1: "order-2, order-3" },
      },
      {
        title: "Topic chính không bị chặn",
        text: "t=3s: order-4 được xử lý ngay, không phải chờ order-2 và order-3.",
        hops: [ev("e1", "order-4")],
        badges: { cons: "✓ order-4 (t=3s)", r1: "order-2, order-3" },
      },
      {
        title: "Hết thời gian chờ → thử lại",
        text: "t=6s: order-2 được đọc lại từ topic retry và thành công. t=7s: order-3 lại lỗi → chuyển sang `orders-retry-30s` (chạy lúc t=37s).",
        hops: [
          { ...ev("e2", "t=6s: order-2"), reverse: true },
          { ...ev("e2", "t=7s: order-3"), reverse: true },
          req("e3", "order-3 → t=37s"),
        ],
        badges: { cons: "✓ order-2", r2: "order-3" },
      },
      {
        title: "Hết lượt → DLQ",
        text: "t=37s: order-3 lỗi lần thứ 3 → vào `orders-dlq` kèm lý do và số lần thử. Cần người kiểm tra dữ liệu rồi chạy lại thủ công.",
        hops: [
          { ...ev("e3", "t=37s: order-3"), reverse: true },
          fail("e4", "order-3 · 3 lần lỗi"),
        ],
        badges: { dlq: "order-3 (JSON sai)" },
      },
    ],
  },
  {
    slug: "outbox-cdc",
    name: "Outbox + CDC",
    viName: "Bảng outbox và bắt thay đổi dữ liệu",
    group: "patterns",
    intent:
      "Ghi sự kiện vào bảng outbox trong cùng giao dịch với dữ liệu nghiệp vụ, rồi để Kafka Connect (Debezium) đọc nhật ký của DB và đẩy sang Kafka — không còn ghi kép.",
    analogy:
      'Thay vì vừa ghi sổ vừa tự gọi điện báo kho (dễ quên gọi), nhân viên chỉ ghi sổ, kèm một dòng "cần báo kho". Một người khác đọc sổ hằng ngày và báo kho theo đúng các dòng đó.',
    problem:
      "order-service lưu đơn vào DB rồi gửi sự kiện lên Kafka. Hai hệ thống không có giao dịch chung: sập giữa hai bước thì DB có đơn mà Kafka không có sự kiện (hoặc ngược lại) — kho không bao giờ giữ hàng.",
    solution:
      "Trong **một giao dịch DB**: `INSERT orders` + `INSERT outbox(event_id, type, payload)`. **Debezium** (một Kafka Connect source connector) đọc **binlog/WAL** của DB theo thứ tự commit và publish sự kiện lên topic, lưu vị trí đã đọc. Connector có thể gửi lại khi sập → consumer phải **idempotent** theo `event_id`. Kết quả: DB và Kafka nhất quán cuối cùng, không mất sự kiện.",
    participants: [
      { name: "order-service", role: "Chỉ ghi DB, không gọi Kafka trực tiếp." },
      { name: "Postgres", role: "Bảng orders + outbox, nhật ký WAL." },
      {
        name: "Debezium (Connect)",
        role: "Đọc WAL, publish, lưu vị trí đã đọc.",
      },
      { name: "inventory", role: "Consumer giữ hàng, bỏ qua event_id trùng." },
    ],
    whenToUse: [
      "Dịch vụ cần cập nhật DB và phát sự kiện một cách đáng tin cậy.",
      "Microservices/saga dựa trên sự kiện.",
    ],
    pros: [
      "Không mất sự kiện: nằm chung giao dịch với dữ liệu.",
      "Giữ thứ tự theo thứ tự commit của DB.",
      "Service không phụ thuộc Kafka sẵn sàng lúc ghi.",
    ],
    cons: [
      "At-least-once: consumer phải chống trùng.",
      "Thêm hạ tầng Kafka Connect/Debezium cần vận hành.",
      "Độ trễ từ lúc commit tới lúc sự kiện có trên Kafka.",
    ],
    related: ["transactions", "offset-commit", "schema-registry"],
    diagram: {
      width: 840,
      height: 300,
      zones: [],
      nodes: [
        N("svc", "order-service", "service", 20, 42, {
          w: 170,
          focal: true,
        }),
        N("db", "Postgres", "db", 330, 42, {
          w: 170,
          sub: "orders + outbox",
        }),
        N("cdc", "Debezium", "module", 640, 42, {
          w: 180,
          sub: "Kafka Connect",
        }),
        N("topic", "order.events", "queue", 330, 222, { w: 170 }),
        N("inv", "inventory", "service", 20, 222, {
          w: 170,
          sub: "chống trùng",
        }),
      ],
      edges: [
        E("e1", "svc", "db", "sync"),
        E("e2", "db", "cdc", "data", { label: "WAL" }),
        E("e3", "cdc", "topic", "async", {
          fromSide: "bottom",
          toSide: "right",
        }),
        E("e4", "topic", "inv", "data"),
        E("e5", "svc", "topic", "async", {
          fromSide: "bottom",
          toSide: "top",
          fromAt: 160,
          toAt: 370,
          points: [
            [160, 160],
            [370, 160],
          ],
        }),
      ],
    },
    flow: [
      {
        title: "Ghi kép: DB rồi Kafka",
        text: "Cách ngây thơ: lưu order-1 vào DB, rồi tự gửi sự kiện lên Kafka. Lúc mọi thứ ổn thì kho nhận được và giữ hàng.",
        hops: [
          req("e1", "INSERT order-1"),
          req("e5", "created:order-1"),
          ev("e4", "giữ hàng order-1"),
        ],
        ghost: ["cdc"],
      },
      {
        title: "Sập giữa hai lần ghi",
        text: "Lưu order-2 xong thì service sập trước khi gửi Kafka. DB có 2 đơn, Kafka có 1 sự kiện → kho không bao giờ giữ hàng cho order-2.",
        hops: [req("e1", "INSERT order-2"), fail("e5", "sập trước khi gửi")],
        down: ["svc"],
        ghost: ["cdc"],
        badges: { db: "2 đơn", topic: "1 sự kiện" },
      },
      {
        title: "Outbox: một giao dịch",
        text: "Làm lại với outbox: mỗi đơn là một giao dịch gồm `INSERT orders` + `INSERT outbox`. Hoặc có cả hai, hoặc không có gì. Service không gọi Kafka nữa.",
        hops: [
          req("e1", "tx: order-1 + evt-1"),
          req("e1", "tx: order-2 + evt-2"),
        ],
        badges: { db: "outbox: evt-1, evt-2" },
      },
      {
        title: "CDC đọc WAL",
        text: "Debezium đọc WAL theo thứ tự commit và publish evt-1 rồi lưu vị trí (1). Publish tiếp evt-2…",
        hops: [ev("e2", "WAL[0], WAL[1]"), ev("e3", "evt-1, evt-2")],
        badges: { cdc: "vị trí đã lưu: 1" },
      },
      {
        title: "Connector sập → gửi lại",
        text: "…nhưng sập trước khi kịp lưu vị trí 2. Khởi động lại từ vị trí 1 → evt-2 được publish lần nữa. Topic có 3 bản ghi.",
        hops: [ev("e2", "đọc lại từ WAL[1]"), ev("e3", "evt-2 (lần 2)")],
        badges: { cdc: "khởi động lại", topic: "evt-1, evt-2, evt-2" },
      },
      {
        title: "Consumer chống trùng",
        text: "inventory lưu `event_id` đã xử lý: evt-2 lần hai bị bỏ qua. DB 2 đơn, kho giữ hàng đúng 2 đơn.",
        hops: [ev("e4", "evt-1, evt-2"), ev("e4", "evt-2 → bỏ qua")],
        badges: { inv: "giữ hàng: order-1, order-2" },
      },
    ],
  },
  {
    slug: "schema-registry",
    name: "Schema Registry",
    viName: "Quản lý lược đồ dữ liệu",
    group: "patterns",
    intent:
      "Lưu tập trung schema (Avro/Protobuf/JSON Schema) của từng topic, mỗi bản ghi chỉ mang id của schema, và chặn mọi thay đổi làm vỡ tương thích với consumer.",
    analogy:
      'Mẫu tờ khai được lưu ở văn phòng trung tâm, mỗi tờ khai chỉ ghi "mẫu số 2". Văn phòng chỉ duyệt mẫu mới nếu người dùng mẫu mới vẫn đọc được tờ khai viết theo mẫu cũ.',
    problem:
      "Kafka chỉ thấy byte. Producer đổi định dạng (thêm, xoá, đổi kiểu trường) thì consumer đang chạy bị lỗi giải mã. Nhúng cả schema vào mỗi bản ghi thì quá tốn dung lượng.",
    solution:
      "Serializer **đăng ký schema** vào subject (`orders-value`) và nhận **id**. Bản ghi có định dạng `[magic 0][schema id 4 byte][dữ liệu]`. Registry kiểm tra **tương thích** theo cấu hình — mặc định **BACKWARD**: consumer dùng schema mới đọc được dữ liệu cũ ⇒ trường mới phải có **default**, không được đổi kiểu. Deserializer lấy schema theo id (có cache) và chuyển dữ liệu cũ sang schema đọc.",
    participants: [
      {
        name: "Producer (serializer)",
        role: "Đăng ký schema, gắn id vào bản ghi.",
      },
      { name: "Schema Registry", role: "Lưu phiên bản, kiểm tra tương thích." },
      {
        name: "Consumer (deserializer)",
        role: "Tra schema theo id, điền default.",
      },
    ],
    whenToUse: [
      "Nhiều đội cùng sản xuất/tiêu thụ một topic.",
      "Dữ liệu sống lâu, cần tiến hoá định dạng an toàn.",
    ],
    pros: [
      "Thay đổi phá vỡ bị chặn ngay lúc deploy producer.",
      "Bản ghi gọn: chỉ 5 byte header thay vì cả schema.",
      "Schema là tài liệu sống cho dữ liệu trên topic.",
    ],
    cons: [
      "Thêm một dịch vụ phải sẵn sàng (có cache phía client).",
      "Kỷ luật tiến hoá: trường mới phải có default, đổi tên là xoá + thêm.",
      "Công cụ debug phải hiểu định dạng nhị phân.",
    ],
    related: ["producer", "outbox-cdc", "kafka-streams"],
    diagram: {
      width: 840,
      height: 420,
      zones: [],
      nodes: [
        N("prod", "Producer", "client", 20, 182, {
          w: 160,
          sub: "Avro serializer",
        }),
        N("reg", "Schema Registry", "gateway", 310, 42, {
          w: 200,
          focal: true,
          sub: "orders-value",
        }),
        N("topic", "orders", "queue", 310, 322, {
          w: 200,
          sub: "[0][id][dữ liệu]",
        }),
        N("cons", "Consumer", "service", 650, 182, {
          w: 170,
          sub: "Avro deserializer",
        }),
      ],
      edges: [
        E("e1", "prod", "reg", "sync", { fromAt: 196, via: 245 }),
        E("e2", "prod", "topic", "async", { fromAt: 224, via: 245 }),
        E("e3", "topic", "cons", "data", { toAt: 224, via: 560 }),
        E("e4", "cons", "reg", "sync", { fromAt: 196, via: 600 }),
      ],
    },
    flow: [
      {
        title: "Đăng ký schema v1",
        text: "Lần gửi đầu tiên, serializer đăng ký schema `{id: string, amount: int}` vào subject `orders-value` và nhận id = 1.",
        hops: [req("e1", "register v1"), res("e1", "id = 1")],
        badges: { reg: "v1 · id 1" },
      },
      {
        title: "Bản ghi chỉ mang id",
        text: "Mỗi bản ghi bắt đầu bằng 5 byte `00 00 00 00 01` (magic byte + schema id), theo sau là dữ liệu Avro — không kèm schema.",
        hops: [req("e2", "00 00 00 00 01 + dữ liệu")],
        badges: { topic: "header 5 byte" },
      },
      {
        title: "Tiến hoá hợp lệ",
        text: 'v2 thêm trường `currency` có default "VND" → tương thích BACKWARD, được chấp nhận với id = 2.',
        hops: [
          req("e1", "v2 + currency (default VND)"),
          res("e1", "OK · id = 2"),
        ],
        badges: { reg: "v1, v2" },
      },
      {
        title: "Thay đổi phá vỡ bị chặn",
        text: "Thêm `coupon` không có default, hoặc đổi `amount` từ int sang string → registry trả 409. Producer không deploy được, consumer đang chạy an toàn.",
        hops: [
          req("e1", "v3 + coupon (không default)"),
          fail("e1", "409 không tương thích", true),
        ],
        badges: { reg: "BACKWARD" },
      },
      {
        title: "Consumer đọc dữ liệu cũ",
        text: 'Consumer gặp bản ghi id = 1, tải schema v1 (rồi cache) và đọc bằng schema v2 của mình: trường thiếu `currency` được điền "VND".',
        hops: [
          ev("e3", "bản ghi id = 1"),
          req("e4", "GET /schemas/ids/1"),
          res("e4", "v1 (cache lại)"),
        ],
        badges: { cons: "currency = VND" },
      },
    ],
  },
];
