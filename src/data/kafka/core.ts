/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { E, ev, fail, N, req, res } from "../arch/helpers";
import type { KafkaLesson } from "./types";

export const coreLessons: KafkaLesson[] = [
  {
    slug: "topic-partition",
    name: "Topic & Partition",
    viName: "Chủ đề và phân vùng",
    group: "core",
    intent:
      "Lưu sự kiện vào các log chỉ ghi nối đuôi: một topic chia thành nhiều partition để ghi/đọc song song, mỗi bản ghi có số thứ tự (offset) cố định.",
    analogy:
      "Một cuốn sổ cái chia thành nhiều quyển, mỗi quyển chỉ viết thêm ở trang cuối. Ai muốn đọc thì tự kẹp thẻ đánh dấu trang của mình — đọc xong sổ vẫn còn nguyên cho người khác.",
    problem:
      "Hàng đợi truyền thống xoá tin nhắn khi đã đọc: không thể cho nhiều hệ thống cùng đọc, không thể đọc lại khi có lỗi, và một hàng đợi duy nhất không đủ sức cho hàng trăm nghìn sự kiện mỗi giây.",
    solution:
      "Mỗi **topic** gồm N **partition**; partition là một log append-only, bản ghi mới nhận `offset` tăng dần. Producer chọn partition theo **key** (`hash(key) % N`), nên mọi sự kiện của cùng một key nằm trong một partition và **giữ đúng thứ tự**. Consumer đọc theo offset và tự nhớ vị trí; đọc không xoá dữ liệu — log chỉ bị dọn theo cấu hình retention.",
    participants: [
      { name: "Producer", role: "Ghi bản ghi (key, value) vào topic." },
      {
        name: "Partition",
        role: "Log chỉ ghi nối đuôi; đơn vị song song và đơn vị đảm bảo thứ tự.",
      },
      {
        name: "Consumer",
        role: "Đọc tuần tự theo offset, mỗi consumer có vị trí riêng.",
      },
    ],
    whenToUse: [
      "Nhiều hệ thống cần cùng một luồng sự kiện (thanh toán, kho, phân tích).",
      "Cần đọc lại lịch sử để sửa lỗi hoặc dựng dữ liệu mới.",
      "Thông lượng lớn, cần mở rộng ngang theo số partition.",
    ],
    pros: [
      "Ghi tuần tự xuống đĩa nên rất nhanh.",
      "Nhiều consumer đọc độc lập, đọc lại được.",
      "Song song hoá tự nhiên theo partition.",
    ],
    cons: [
      "Thứ tự chỉ đảm bảo trong một partition, không phải toàn topic.",
      "Chọn key lệch làm một partition quá tải (hot partition).",
      "Tăng số partition về sau làm đổi ánh xạ key → partition.",
    ],
    related: ["producer", "consumer-group", "log-compaction"],
    diagram: {
      width: 880,
      height: 420,
      zones: [
        { id: "zt", label: "Topic orders", x: 250, y: 20, w: 250, h: 380 },
      ],
      nodes: [
        N("prod", "Producer", "client", 20, 182, { w: 140 }),
        N("p0", "Partition 0", "queue", 280, 52, {
          w: 190,
          focal: true,
          sub: "append-only",
        }),
        N("p1", "Partition 1", "queue", 280, 182, { w: 190 }),
        N("p2", "Partition 2", "queue", 280, 312, { w: 190 }),
        N("ca", "Consumer A", "service", 690, 112, {
          w: 170,
          sub: "offset riêng",
        }),
        N("cb", "Consumer B", "service", 690, 262, {
          w: 170,
          sub: "đọc lại",
        }),
      ],
      edges: [
        E("e1", "prod", "p0", "async", { fromAt: 196, via: 215 }),
        E("e2", "prod", "p1", "async"),
        E("e3", "prod", "p2", "async", { fromAt: 224, via: 215 }),
        E("e4", "p0", "ca", "data", { fromAt: 70, via: 600 }),
        E("e5", "p0", "cb", "data", { fromAt: 92, via: 640 }),
      ],
    },
    flow: [
      {
        title: "Key quyết định partition",
        text: "Producer băm key để chọn partition: `an` → P0, `binh` → P1, `chi` → P2. Mỗi partition bắt đầu từ offset 0.",
        hops: [
          req("e1", "an: tạo đơn"),
          req("e2", "binh: tạo đơn"),
          req("e3", "chi: tạo đơn"),
        ],
        badges: { p0: "offset 0", p1: "offset 0", p2: "offset 0" },
      },
      {
        title: "Cùng key → cùng partition",
        text: "Mọi sự kiện của `an` đều vào P0 và được nối vào cuối log, nên thứ tự tạo đơn → thanh toán → giao hàng được giữ nguyên.",
        hops: [req("e1", "an: thanh toán"), req("e1", "an: giao hàng")],
        badges: { p0: "offset 0‥2", p1: "offset 0", p2: "offset 0" },
      },
      {
        title: "Đọc tuần tự theo offset",
        text: "Consumer A đọc P0 từ offset 0 và nhận đúng thứ tự. Nó chỉ ghi nhớ vị trí tiếp theo cần đọc (3), không xoá gì khỏi log.",
        hops: [
          ev("e4", "#0 tạo đơn"),
          ev("e4", "#1 thanh toán"),
          ev("e4", "#2 giao hàng"),
        ],
        badges: { ca: "vị trí: 3", p0: "offset 0‥2" },
      },
      {
        title: "Đọc lại không ảnh hưởng ai",
        text: "Consumer B tua về offset 1 và đọc lại 2 bản ghi. Log vẫn còn đủ 3 bản ghi, Consumer A không hề biết.",
        hops: [ev("e5", "seek(1)"), ev("e5", "#1, #2")],
        badges: { cb: "2 bản ghi", p0: "vẫn 3 bản ghi", ca: "vị trí: 3" },
      },
      {
        title: "Song song giữa các partition",
        text: "`binh` huỷ đơn → nối vào P1. Các partition nằm trên các broker khác nhau và được ghi/đọc song song; nhưng không có thứ tự chung giữa P0 và P1.",
        hops: [req("e2", "binh: huỷ đơn")],
        badges: { p0: "3 bản ghi", p1: "2 bản ghi", p2: "1 bản ghi" },
      },
    ],
  },
  {
    slug: "producer",
    name: "Producer",
    viName: "Bên ghi: partitioner và batching",
    group: "core",
    intent:
      "Producer không gửi từng bản ghi một: nó chọn partition cho mỗi bản ghi rồi gom chúng thành batch theo partition, gửi một lần để giảm số request.",
    analogy:
      "Bưu cục không chạy xe giao từng lá thư: thư được phân vào túi theo tuyến, túi đầy hoặc đến giờ xe chạy thì mới xuất phát.",
    problem:
      "Gửi mỗi sự kiện bằng một request mạng thì phần lớn thời gian là chờ round-trip, thông lượng thấp và broker phải xử lý quá nhiều request nhỏ.",
    solution:
      "**Partitioner** chọn partition: có key thì `hash(key) % N`; không key thì dùng **sticky partitioner** — dồn bản ghi vào một partition cho tới khi batch của nó được gửi, rồi chuyển sang partition khác. Bản ghi chờ trong **RecordAccumulator**; batch được gửi khi đầy `batch.size` hoặc hết `linger.ms`. Có thể nén cả batch (`compression.type`).",
    participants: [
      { name: "App", role: "Gọi `send(key, value)` — không chặn." },
      {
        name: "Partitioner",
        role: "Ánh xạ key → partition; sticky cho bản ghi không key.",
      },
      {
        name: "RecordAccumulator",
        role: "Giữ batch theo partition chờ đầy hoặc hết linger.ms.",
      },
      { name: "Broker", role: "Nhận cả batch trong một request." },
    ],
    whenToUse: [
      "Luôn dùng — đây là cách producer Kafka hoạt động.",
      "Tăng `linger.ms` khi cần thông lượng hơn độ trễ.",
      "Đặt key khi cần thứ tự theo thực thể (đơn hàng, người dùng).",
    ],
    pros: [
      "Ít request hơn nhiều lần, nén hiệu quả hơn.",
      "Sticky partitioner tạo batch lớn cho dữ liệu không key.",
      "`send()` bất đồng bộ, app không phải chờ mạng.",
    ],
    cons: [
      "Thêm độ trễ tới `linger.ms` cho mỗi bản ghi.",
      "App sập trước khi batch được gửi thì mất phần đang chờ.",
      "Bản ghi không key không có thứ tự giữa các partition.",
    ],
    related: ["topic-partition", "acks-idempotence", "consumer-group"],
    diagram: {
      width: 1010,
      height: 420,
      zones: [
        {
          id: "za",
          label: "RecordAccumulator",
          x: 525,
          y: 20,
          w: 180,
          h: 380,
        },
      ],
      nodes: [
        N("app", "App", "client", 20, 182, { w: 120 }),
        N("prod", "KafkaProducer", "service", 260, 182, {
          w: 170,
          focal: true,
          sub: "partitioner",
        }),
        N("b0", "batch P0", "store", 545, 52, { w: 140 }),
        N("b1", "batch P1", "store", 545, 182, { w: 140 }),
        N("b2", "batch P2", "store", 545, 312, { w: 140 }),
        N("k0", "P0 · broker-1", "queue", 830, 52, { w: 160 }),
        N("k1", "P1 · broker-2", "queue", 830, 182, { w: 160 }),
        N("k2", "P2 · broker-3", "queue", 830, 312, { w: 160 }),
      ],
      edges: [
        E("e1", "app", "prod"),
        E("e2", "prod", "b0", "sync", { fromAt: 196, via: 480 }),
        E("e3", "prod", "b1"),
        E("e4", "prod", "b2", "sync", { fromAt: 224, via: 480 }),
        E("e5", "b0", "k0", "async"),
        E("e6", "b1", "k1", "async"),
        E("e7", "b2", "k2", "async"),
      ],
    },
    flow: [
      {
        title: "Có key → băm ra partition",
        text: '`send(an, đơn-1)`: hash("an") % 3 = 0 → vào batch của P0. Chưa có gì được gửi qua mạng.',
        hops: [req("e1", "an: đơn-1"), req("e2", "→ P0")],
        badges: { b0: "1/3" },
      },
      {
        title: "Không key → sticky",
        text: 'Bản ghi không key được dồn vào partition "dính" hiện tại (P0) để batch mau đầy, thay vì rải đều mỗi bản ghi một nơi.',
        hops: [
          req("e1", "null: log-1"),
          req("e2", "→ P0 (sticky)"),
          req("e1", "binh: đơn-2"),
          req("e3", "→ P1"),
        ],
        badges: { b0: "2/3", b1: "1/3" },
      },
      {
        title: "Batch đầy → một request",
        text: '`log-2` làm batch P0 đủ 3 bản ghi → gửi cả batch trong request #1. Partition "dính" chuyển sang P1.',
        hops: [
          req("e1", "null: log-2"),
          req("e2", "→ P0"),
          ev("e5", "#1: 3 bản ghi"),
        ],
        badges: { b0: "gửi", k0: "+3", b1: "1/3" },
      },
      {
        title: "Sticky chuyển sang P1",
        text: "`log-3`, `log-4` không key giờ vào P1 cùng `đơn-2` → batch P1 đầy, gửi request #2. Trong lúc đó `đơn-3`, `đơn-4` của `an` vẫn vào P0.",
        hops: [
          req("e3", "log-3, log-4"),
          req("e2", "an: đơn-3, đơn-4"),
          ev("e6", "#2: 3 bản ghi"),
        ],
        badges: { b0: "2/3", b1: "gửi", k1: "+3" },
      },
      {
        title: "Hết linger.ms → gửi nốt",
        text: "Không còn bản ghi mới; hết `linger.ms` thì các batch dở dang cũng được gửi. Tổng cộng 9 bản ghi chỉ tốn 4 request thay vì 9.",
        hops: [
          req("e4", "chi: đơn-5 → P2"),
          ev("e5", "#3: 2 bản ghi"),
          ev("e7", "#4: 1 bản ghi"),
        ],
        badges: { k0: "+5", k1: "+3", k2: "+1", prod: "9 bản ghi · 4 request" },
      },
    ],
  },
  {
    slug: "consumer-group",
    name: "Consumer Group",
    viName: "Nhóm tiêu thụ",
    group: "core",
    intent:
      "Nhiều consumer cùng group chia nhau các partition để xử lý song song; mỗi partition chỉ thuộc một consumer trong group, còn các group khác đọc độc lập.",
    analogy:
      "Một tổ phân loại thư chia nhau các bao thư: mỗi bao chỉ một người mở. Có người nghỉ thì tổ trưởng chia lại bao của người đó. Tổ khác muốn thống kê thì nhận bản sao toàn bộ bao.",
    problem:
      "Một consumer không xử lý kịp topic lớn. Chạy nhiều bản thì phải tránh hai bản xử lý trùng một bản ghi, và khi một bản chết thì phần việc của nó phải có người nhận.",
    solution:
      "Consumer khai báo cùng `group.id`. **Group coordinator** (một broker) nhận heartbeat và **rebalance**: chia partition cho các thành viên theo chiến lược (range, round-robin, cooperative-sticky). Thành viên mất heartbeat quá `session.timeout.ms` bị loại và partition được chia lại. Số consumer hữu ích tối đa bằng số partition — dư ra thì ngồi chơi.",
    participants: [
      {
        name: "Consumer (c1…c3)",
        role: "Đọc các partition được giao, gửi heartbeat định kỳ.",
      },
      {
        name: "Group coordinator",
        role: "Theo dõi thành viên, điều phối rebalance, lưu offset của group.",
      },
      {
        name: "Group khác (analytics)",
        role: "Có offset riêng, nhận đủ mọi partition.",
      },
    ],
    whenToUse: [
      "Mở rộng xử lý theo chiều ngang cho một topic.",
      "Nhiều hệ thống khác nhau cùng tiêu thụ một luồng sự kiện.",
    ],
    pros: [
      "Thêm consumer là tăng thông lượng (tới số partition).",
      "Tự chịu lỗi: partition của consumer chết được giao lại.",
      "Pub/sub và hàng đợi trong cùng một mô hình.",
    ],
    cons: [
      "Rebalance làm cả group tạm dừng (giảm nhờ cooperative rebalance).",
      "Song song bị giới hạn bởi số partition.",
      "Xử lý quá lâu giữa hai lần poll (`max.poll.interval.ms`) bị coi là chết.",
    ],
    related: ["offset-commit", "topic-partition", "retry-dlq"],
    diagram: {
      width: 900,
      height: 480,
      zones: [
        { id: "zt", label: "Topic orders", x: 20, y: 20, w: 200, h: 400 },
        { id: "zg", label: "Group billing", x: 340, y: 20, w: 200, h: 400 },
      ],
      nodes: [
        N("pa", "P0 · P1", "queue", 40, 62, { w: 160 }),
        N("pb", "P2 · P3", "queue", 40, 202, { w: 160 }),
        N("pc", "P4 · P5", "queue", 40, 342, { w: 160 }),
        N("c1", "c1", "service", 360, 62, { w: 160 }),
        N("c2", "c2", "service", 360, 202, { w: 160 }),
        N("c3", "c3", "service", 360, 342, { w: 160 }),
        N("coord", "Coordinator", "gateway", 700, 132, {
          w: 180,
          focal: true,
          sub: "heartbeat · rebalance",
        }),
        N("a1", "analytics-1", "service", 700, 312, {
          w: 180,
          sub: "group khác",
        }),
      ],
      edges: [
        E("e1", "pa", "c1", "data"),
        E("e2", "pb", "c2", "data"),
        E("e3", "pc", "c3", "data"),
        E("e4", "c1", "coord", "control", { toAt: 146, via: 620 }),
        E("e5", "c2", "coord", "control", { toAt: 160, via: 640 }),
        E("e6", "c3", "coord", "control", { toAt: 174, via: 660 }),
        E("e7", "pc", "a1", "data", {
          fromSide: "bottom",
          toSide: "bottom",
          via: 450,
        }),
      ],
    },
    flow: [
      {
        title: "Một consumer nhận tất cả",
        text: "c1 gia nhập group `billing` đầu tiên → coordinator giao cả 6 partition cho c1 (generation 1).",
        hops: [req("e4", "JoinGroup"), res("e4", "gen 1: P0‥P5")],
        ghost: ["c2", "c3"],
        badges: { c1: "P0‥P5" },
      },
      {
        title: "Thêm thành viên → rebalance",
        text: "c2 rồi c3 tham gia. Mỗi lần có thành viên mới, coordinator chia lại: mỗi consumer 2 partition (generation 3).",
        hops: [
          req("e5", "JoinGroup c2"),
          req("e6", "JoinGroup c3"),
          res("e4", "gen 3: P0,P1"),
          res("e5", "P2,P3"),
          res("e6", "P4,P5"),
        ],
        badges: { c1: "P0,P1", c2: "P2,P3", c3: "P4,P5" },
      },
      {
        title: "Xử lý song song",
        text: "Mỗi partition chỉ có đúng một consumer trong group đọc → không trùng, và ba consumer chạy song song.",
        hops: [ev("e1", "P0,P1"), ev("e2", "P2,P3"), ev("e3", "P4,P5")],
        badges: { c1: "P0,P1", c2: "P2,P3", c3: "P4,P5" },
      },
      {
        title: "Mất heartbeat → chia lại",
        text: "c2 treo, quá `session.timeout.ms` không gửi heartbeat → bị loại. Generation 4: c1 nhận P0‥P2, c3 nhận P3‥P5.",
        hops: [
          fail("e5", "heartbeat ✕"),
          res("e4", "gen 4: P0,P1,P2"),
          res("e6", "gen 4: P3,P4,P5"),
        ],
        down: ["c2"],
        badges: { c1: "P0‥P2", c3: "P3‥P5" },
      },
      {
        title: "Group khác đọc độc lập",
        text: "Group `analytics` có offset riêng và nhận đủ 6 partition. Lưu ý: nếu `billing` có 7 consumer cho 6 partition thì sẽ có 1 consumer ngồi chơi.",
        hops: [ev("e7", "analytics: cả 6 partition")],
        down: ["c2"],
        badges: { a1: "P0‥P5", c1: "P0‥P2", c3: "P3‥P5" },
      },
    ],
  },
  {
    slug: "offset-commit",
    name: "Offset Commit",
    viName: "Lưu vị trí đã đọc",
    group: "core",
    intent:
      "Consumer lưu offset đã xử lý vào topic `__consumer_offsets`; thời điểm commit so với lúc xử lý quyết định bạn nhận at-least-once hay at-most-once.",
    analogy:
      "Đọc sách và kẹp thẻ đánh dấu. Kẹp thẻ sau khi đọc xong trang: lỡ ngủ quên thì đọc lại một trang. Kẹp thẻ trước khi đọc: lỡ ngủ quên thì bỏ sót trang đó.",
    problem:
      'Consumer có thể sập bất cứ lúc nào. Khi khởi động lại, nó phải biết đọc tiếp từ đâu — và giữa "đã xử lý" và "đã ghi nhớ vị trí" luôn có một khoảng hở.',
    solution:
      "**Xử lý rồi mới commit** → sập giữa chừng thì xử lý lại: **at-least-once** (có thể trùng). **Commit rồi mới xử lý** → sập giữa chừng thì bỏ sót: **at-most-once**. Cách thường dùng: at-least-once + **consumer idempotent** (lưu id đã xử lý trong cùng giao dịch DB) để trùng lặp không gây hại. Exactly-once trọn vẹn trong Kafka cần giao dịch (bài Transactions).",
    participants: [
      { name: "Partition", role: "Chứa các lệnh thanh toán pay-0 … pay-5." },
      { name: "Consumer", role: "Xử lý rồi commit offset theo chu kỳ." },
      {
        name: "__consumer_offsets",
        role: "Topic nội bộ lưu offset của từng group/partition.",
      },
      { name: "Payment API", role: "Tác động bên ngoài: trừ tiền." },
    ],
    whenToUse: [
      "Mọi consumer — chỉ cần chọn đúng thứ tự commit.",
      "Tắt `enable.auto.commit` khi cần kiểm soát chính xác.",
    ],
    pros: [
      "Đơn giản: vị trí đọc được Kafka lưu sẵn.",
      "At-least-once không bao giờ mất dữ liệu.",
      "Idempotency key biến trùng lặp thành vô hại.",
    ],
    cons: [
      "At-least-once gây xử lý trùng khi sập.",
      "At-most-once có thể mất bản ghi.",
      "Auto-commit theo thời gian khó đoán được rơi vào trường hợp nào.",
    ],
    related: ["consumer-group", "transactions", "outbox-cdc"],
    diagram: {
      width: 840,
      height: 420,
      zones: [],
      nodes: [
        N("part", "Partition 0", "queue", 20, 182, {
          w: 170,
          sub: "pay-0 … pay-5",
        }),
        N("cons", "Consumer", "service", 310, 182, {
          w: 170,
          focal: true,
          sub: "group billing",
        }),
        N("offs", "__consumer_offsets", "store", 620, 52, { w: 200 }),
        N("bank", "Payment API", "external", 620, 312, {
          w: 200,
          sub: "trừ tiền",
        }),
      ],
      edges: [
        E("e1", "part", "cons", "data"),
        E("e2", "cons", "offs", "sync"),
        E("e3", "cons", "bank", "sync"),
      ],
    },
    flow: [
      {
        title: "Xử lý rồi commit",
        text: "Consumer đọc pay-0, pay-1, trừ tiền xong rồi commit offset 2 (vị trí tiếp theo cần đọc).",
        hops: [
          ev("e1", "pay-0, pay-1"),
          req("e3", "trừ tiền ×2"),
          req("e2", "commit 2"),
        ],
        badges: { offs: "billing: 2", bank: "pay-0, pay-1" },
      },
      {
        title: "Sập trước khi commit",
        text: "Đọc pay-2, trừ tiền thành công… rồi consumer sập trước lần commit tiếp theo. Offset đã lưu vẫn là 2.",
        hops: [ev("e1", "pay-2"), req("e3", "trừ tiền pay-2")],
        down: ["cons"],
        badges: { offs: "billing: 2", bank: "pay-2 ✓" },
      },
      {
        title: "Khởi động lại → trùng",
        text: "Consumer mới lấy offset 2 và đọc lại pay-2 → trừ tiền lần hai. Đây là **at-least-once**: không mất, nhưng có thể trùng.",
        hops: [
          req("e2", "fetch offset"),
          res("e2", "2"),
          ev("e1", "pay-2 (lần 2)"),
          req("e3", "trừ tiền pay-2 lần 2!"),
        ],
        badges: { bank: "pay-2 ×2" },
      },
      {
        title: "Commit trước → mất",
        text: "Đảo thứ tự: commit 3 trước rồi mới xử lý pay-2. Sập ngay sau commit → khởi động lại từ 3, pay-2 không bao giờ được xử lý: **at-most-once**.",
        hops: [
          ev("e1", "pay-2"),
          req("e2", "commit 3"),
          fail("e3", "sập trước khi trừ tiền"),
        ],
        badges: { offs: "billing: 3", bank: "pay-2 ✕ mất" },
      },
      {
        title: "Consumer idempotent",
        text: "Giữ at-least-once nhưng lưu id đã xử lý (bảng `processed_ids` trong cùng giao dịch với việc trừ tiền). Lần đọc lại pay-2 bị bỏ qua: 6 lệnh, không trùng, không mất.",
        hops: [
          ev("e1", "pay-2 (lần 2)"),
          req("e3", "pay-2 · id đã thấy"),
          res("e3", "bỏ qua"),
        ],
        badges: { bank: "6 lệnh · không trùng" },
      },
    ],
  },
];
