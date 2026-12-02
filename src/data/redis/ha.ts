/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import type { ArchHop } from "@/lib/arch/types";
import { E, ev, fail, N, req, res } from "../arch/helpers";
import type { RedisLesson } from "./types";

/** Yêu cầu chạy ngược chiều đường nối (từ đích về nguồn). */
const ask = (edge: string, label: string): ArchHop => ({
  edge,
  label,
  kind: "request",
  reverse: true,
});

export const haLessons: RedisLesson[] = [
  {
    slug: "persistence",
    name: "Persistence: RDB & AOF",
    viName: "Lưu dữ liệu xuống đĩa",
    group: "ha",
    intent:
      "Dữ liệu Redis nằm trong RAM; để sống sót qua lần khởi động lại, Redis chụp nhanh toàn bộ dữ liệu (RDB) và/hoặc ghi lại từng lệnh ghi vào một file nối đuôi (AOF).",
    analogy:
      "RDB giống chụp ảnh bàn làm việc mỗi giờ: khôi phục nhanh nhưng mất mọi thứ sau tấm ảnh cuối. AOF giống nhật ký ghi từng việc đã làm: đầy đủ hơn nhưng dài dần, thỉnh thoảng phải chép gọn lại.",
    problem:
      "Máy sập hoặc khởi động lại là mất sạch dữ liệu trong RAM. Ghi xuống đĩa sau mỗi lệnh thì an toàn nhưng chậm; ghi thưa thì nhanh nhưng mất nhiều dữ liệu khi sập.",
    solution:
      "**RDB**: `BGSAVE` fork một tiến trình con ghi toàn bộ dataset ra `dump.rdb` theo lịch (vd mỗi 60s) — file gọn, nạp nhanh, nhưng mất phần ghi sau lần chụp cuối. **AOF**: mỗi lệnh ghi được nối vào `appendonly.aof`; `appendfsync always` (an toàn nhất, chậm nhất), `everysec` (mất tối đa ~1 giây, mặc định), `no` (để OS tự xả). `BGREWRITEAOF` viết lại AOF thành trạng thái hiện tại để file không phình mãi. Thực tế thường bật cả hai.",
    participants: [
      { name: "Redis", role: "Phục vụ lệnh từ RAM, ghi lệnh vào AOF buffer." },
      {
        name: "Tiến trình con",
        role: "Được fork để ghi snapshot RDB mà không chặn tiến trình chính.",
      },
      { name: "AOF buffer", role: "Gom lệnh ghi trước khi fsync xuống đĩa." },
      { name: "dump.rdb / appendonly.aof", role: "Hai dạng file trên đĩa." },
    ],
    whenToUse: [
      "Redis làm nơi lưu chính (session, giỏ hàng) — bật AOF everysec.",
      "Cần sao lưu định kỳ, chuyển dữ liệu sang máy khác — dùng RDB.",
      "Thuần cache có thể nạp lại từ DB — có thể tắt cả hai.",
    ],
    pros: [
      "RDB gọn, khôi phục nhanh, tiện sao lưu.",
      "AOF everysec chỉ mất khoảng 1 giây dữ liệu.",
      "Ghi nền bằng fork, không chặn lệnh của client.",
    ],
    cons: [
      "RDB mất mọi lệnh sau lần chụp cuối.",
      "fork trên dataset lớn tốn RAM (copy-on-write) và có thể khựng.",
      "AOF lớn hơn và nạp lại chậm hơn RDB.",
    ],
    related: ["replication", "ttl-eviction", "sentinel"],
    diagram: {
      width: 1020,
      height: 400,
      zones: [],
      nodes: [
        N("app", "App", "client", 20, 182, { w: 120 }),
        N("redis", "Redis", "service", 260, 182, {
          w: 170,
          focal: true,
          sub: "dữ liệu trong RAM",
        }),
        N("fork", "Tiến trình con", "function", 520, 60, {
          w: 170,
          sub: "BGSAVE (fork)",
        }),
        N("rdb", "dump.rdb", "store", 830, 60, { w: 160, sub: "snapshot" }),
        N("buf", "AOF buffer", "queue", 520, 304, {
          w: 170,
          sub: "lệnh ghi",
        }),
        N("aof", "appendonly.aof", "store", 830, 304, {
          w: 160,
          sub: "nối đuôi",
        }),
      ],
      edges: [
        E("e1", "app", "redis"),
        E("e2", "redis", "fork", "control", { fromAt: 198, via: 475 }),
        E("e3", "fork", "rdb", "data"),
        E("e4", "redis", "buf", "data", { fromAt: 222, via: 475 }),
        E("e5", "buf", "aof", "data"),
      ],
    },
    flow: [
      {
        title: "Mọi lệnh ghi vào RAM trước",
        text: "Mỗi giây có một lệnh `INCR counter` (t = 0.5s, 1.5s, …). Redis sửa RAM ngay rồi nối lệnh vào AOF buffer.",
        hops: [req("e1", "INCR counter"), req("e4", "nối lệnh")],
        badges: { redis: "counter tăng dần" },
      },
      {
        title: "RDB: chụp nhanh định kỳ",
        text: "Tới t=60s, `BGSAVE` fork tiến trình con. Con ghi cả dataset ra `dump.rdb` trong khi tiến trình chính vẫn phục vụ lệnh.",
        hops: [ev("e2", "fork lúc t=60s"), ev("e3", "ghi snapshot")],
        badges: { rdb: "counter = 60" },
      },
      {
        title: "AOF: fsync mỗi giây",
        text: "Với `appendfsync everysec`, buffer được fsync xuống đĩa mỗi giây. Lần fsync cuối trước khi sập là t=95s, chứa 95 lệnh.",
        hops: [req("e4", "INCR …"), ev("e5", "fsync mỗi giây")],
        badges: { rdb: "counter = 60", aof: "95 lệnh bền" },
      },
      {
        title: "Sập lúc t=95.8s",
        text: "Đã có 96 lệnh. RDB chỉ có tới t=60 → mất 36 lệnh. AOF everysec mất 1 lệnh chưa fsync; `always` không mất lệnh nào nhưng phải fsync 96 lần; `no` (OS xả ~30s) mất 6.",
        hops: [fail("e1", "mất kết nối", true)],
        down: ["redis"],
        badges: {
          rdb: "mất 36 lệnh",
          aof: "mất 1 lệnh",
          buf: "1 lệnh chưa fsync",
        },
      },
      {
        title: "Khởi động lại từ AOF",
        text: "Khi bật AOF, Redis nạp lại AOF (đầy đủ hơn RDB) và chạy lại từng lệnh: counter = 95.",
        hops: [res("e5", "đọc 95 lệnh"), res("e4", "chạy lại")],
        badges: { redis: "counter = 95" },
      },
      {
        title: "BGREWRITEAOF thu gọn file",
        text: "AOF chứa 96 dòng `INCR counter` (1248 byte) dù trạng thái chỉ là một số. Viết lại thành một dòng `SET counter 96` (15 byte).",
        hops: [ev("e4", "trạng thái hiện tại"), ev("e5", "SET counter 96")],
        badges: { aof: "1248 → 15 byte" },
      },
    ],
  },
  {
    slug: "replication",
    name: "Replication",
    viName: "Sao chép master – replica",
    group: "ha",
    intent:
      "Một master nhận mọi lệnh ghi và đẩy chúng bất đồng bộ sang các replica; replica mất kết nối có thể nối tiếp từ đúng byte đang dở nhờ replication offset và backlog.",
    analogy:
      'Thầy đọc chính tả, các trò chép theo. Trò nào ra ngoài một lát quay lại thì hỏi "thầy đang ở chữ thứ bao nhiêu" để chép tiếp; ra ngoài quá lâu thì phải mượn cả vở bạn chép lại từ đầu.',
    problem:
      "Một node Redis duy nhất là điểm sập duy nhất và có giới hạn thông lượng đọc. Gửi lại toàn bộ dữ liệu mỗi khi replica rớt mạng một chút thì rất tốn băng thông.",
    solution:
      "Replica gửi `PSYNC <replid> <offset>`. Lần đầu nhận **FULLRESYNC**: master gửi snapshot RDB rồi stream các lệnh ghi tiếp theo. Master đánh số mọi byte bằng **replication offset** và giữ các byte gần nhất trong **replication backlog** (mặc định 1MB). Replica nối lại mà offset còn trong backlog thì nhận **+CONTINUE**, chỉ gửi phần thiếu; quá xa thì phải full sync. Sao chép là bất đồng bộ — `WAIT` giúp chờ ack khi cần.",
    participants: [
      {
        name: "Master",
        role: "Nhận lệnh ghi, tăng offset, đẩy lệnh cho replica.",
      },
      {
        name: "Replication backlog",
        role: "Bộ đệm vòng giữ các byte ghi gần nhất để nối tiếp.",
      },
      {
        name: "Replica",
        role: "Áp dụng lệnh theo thứ tự, phục vụ đọc, sẵn sàng thay master.",
      },
    ],
    whenToUse: [
      "Cần node dự phòng để chuyển đổi khi master sập.",
      "Tải đọc lớn — chia đọc sang replica (chấp nhận dữ liệu hơi cũ).",
      "Sao lưu/chụp RDB trên replica để không làm phiền master.",
    ],
    pros: [
      "Nối lại nhanh bằng PSYNC, không phải gửi lại toàn bộ.",
      "Mở rộng đọc đơn giản.",
      "Nền tảng cho Sentinel và Cluster tự chuyển đổi dự phòng.",
    ],
    cons: [
      "Bất đồng bộ: master sập có thể mất lệnh chưa kịp sao chép.",
      "Đọc từ replica có thể thấy dữ liệu cũ.",
      "Backlog nhỏ + mạng chập chờn → full sync liên tục.",
    ],
    related: ["sentinel", "persistence", "cluster"],
    diagram: {
      width: 780,
      height: 410,
      zones: [],
      nodes: [
        N("client", "Client", "client", 20, 182, { w: 120 }),
        N("master", "Master", "service", 220, 182, {
          w: 170,
          focal: true,
          sub: "replication offset",
        }),
        N("backlog", "Backlog", "queue", 220, 334, {
          w: 170,
          sub: "32 byte gần nhất",
        }),
        N("r1", "Replica r1", "service", 580, 40, { w: 170 }),
        N("r2", "Replica r2", "service", 580, 324, { w: 170 }),
      ],
      edges: [
        E("e1", "client", "master"),
        E("e2", "master", "r1", "async", { fromAt: 198, via: 485 }),
        E("e3", "master", "r2", "async", { fromAt: 222, via: 485 }),
        E("e4", "master", "backlog", "data"),
      ],
    },
    flow: [
      {
        title: "Đồng bộ lần đầu: FULLRESYNC",
        text: "Replica mới chưa có gì nên gửi `PSYNC ? -1`. Master trả `+FULLRESYNC 8f3a 0` kèm snapshot RDB (2 key có sẵn).",
        hops: [
          ask("e2", "PSYNC ? -1"),
          ev("e2", "RDB · 2 key"),
          ask("e3", "PSYNC ? -1"),
          ev("e3", "RDB · 2 key"),
        ],
        badges: { master: "offset 0", r1: "offset 0", r2: "offset 0" },
      },
      {
        title: "Lệnh ghi lan truyền bất đồng bộ",
        text: "Mỗi lệnh `SET kN vN` dài 9 byte; master tăng offset, chép vào backlog và đẩy sang replica mà không chờ ack.",
        hops: [
          req("e1", "SET k1‥k3"),
          ev("e4", "+27 byte"),
          ev("e2", "SET k1‥k3"),
          ev("e3", "SET k1‥k3"),
        ],
        badges: { master: "offset 27", r1: "27", r2: "27" },
      },
      {
        title: "Replica mất kết nối",
        text: "r1 và r2 rớt mạng ở offset 27. Master vẫn nhận `SET k4`, `SET k5` → offset 45; backlog 32 byte giữ dải 13‥45.",
        hops: [req("e1", "SET k4, k5"), ev("e4", "giữ 13‥45")],
        down: ["r1", "r2"],
        badges: { master: "offset 45", backlog: "13‥45" },
      },
      {
        title: "PSYNC nối tiếp: +CONTINUE",
        text: "r1 quay lại sau ít phút: `PSYNC 8f3a 27`. Offset 27 vẫn nằm trong backlog nên master chỉ gửi 18 byte còn thiếu (2 lệnh).",
        hops: [ask("e2", "PSYNC 8f3a 27"), ev("e2", "+CONTINUE · 18 byte")],
        down: ["r2"],
        badges: { r1: "offset 45", backlog: "13‥45" },
      },
      {
        title: "Quá xa backlog → FULLRESYNC",
        text: "Master ghi thêm k6‥k8 (offset 72), backlog chỉ còn 40‥72. r2 quay lại với offset 27 — đã bị đè, phải nhận lại toàn bộ snapshot 10 key.",
        hops: [
          req("e1", "SET k6‥k8"),
          ev("e2", "SET k6‥k8"),
          ask("e3", "PSYNC 8f3a 27"),
          fail("e3", "+FULLRESYNC · RDB 10 key"),
        ],
        badges: { backlog: "40‥72", r1: "72", r2: "72" },
      },
    ],
  },
  {
    slug: "sentinel",
    name: "Sentinel",
    viName: "Tự động chuyển đổi dự phòng",
    group: "ha",
    intent:
      "Một nhóm tiến trình Sentinel canh master; khi đủ số Sentinel đồng ý master đã chết, chúng bầu một leader để thăng một replica lên làm master mới và báo cho client.",
    analogy:
      'Ba bảo vệ canh một quản lý ca. Một người thấy quản lý không trả lời thì mới "nghi"; đủ hai người cùng thấy thì xác nhận, bầu một người đứng ra chỉ định phó ca giỏi nhất lên thay và báo cho mọi người số điện thoại mới.',
    problem:
      "Replication cho ta bản sao, nhưng khi master sập vẫn cần ai đó phát hiện, chọn replica phù hợp, chuyển nó thành master và đổi cấu hình cho cả hệ thống — làm tay thì chậm và dễ nhầm, còn một máy giám sát duy nhất lại có thể nhìn nhầm do mạng.",
    solution:
      "Mỗi Sentinel PING master; quá `down-after-milliseconds` không có phản hồi thì đánh dấu **SDOWN** (chủ quan). Khi số Sentinel đồng ý đạt **quorum** → **ODOWN** (khách quan). Sentinel phát hiện xin phiếu cho **epoch** mới; được đa số thì làm leader. Leader chọn replica: bỏ `replica-priority 0`, ưu tiên priority nhỏ, rồi **offset lớn nhất** (ít mất dữ liệu nhất), gửi `REPLICAOF NO ONE` và cấu hình lại các replica khác. Client hỏi Sentinel địa chỉ master thay vì ghi cứng.",
    participants: [
      { name: "Sentinel", role: "Giám sát, bỏ phiếu, điều phối failover." },
      { name: "Master", role: "Node nhận ghi đang được canh." },
      { name: "Replica", role: "Ứng viên thay master." },
      {
        name: "Client",
        role: "Hỏi `SENTINEL get-master-addr-by-name` để biết master hiện tại.",
      },
    ],
    whenToUse: [
      "Một master + vài replica, cần tự chuyển đổi khi sập.",
      "Dữ liệu vừa một máy, không cần chia shard (nếu cần thì dùng Cluster).",
      "Chạy ít nhất 3 Sentinel ở các máy/vùng lỗi khác nhau.",
    ],
    pros: [
      "Failover tự động trong vài giây.",
      "Quorum + bầu leader tránh quyết định từ một góc nhìn sai.",
      "Client tự tìm master mới.",
    ],
    cons: [
      "Sao chép bất đồng bộ: mất phần ghi chưa kịp sang replica.",
      "Chia mạng có thể tạm có hai master (split-brain) — giảm bằng min-replicas-to-write.",
      "Thêm tiến trình để vận hành; client phải hỗ trợ Sentinel.",
    ],
    related: ["replication", "cluster", "persistence"],
    diagram: {
      width: 820,
      height: 450,
      zones: [
        {
          id: "zs",
          label: "Sentinel · quorum 2",
          x: 90,
          y: 10,
          w: 160,
          h: 426,
        },
      ],
      nodes: [
        N("s1", "Sentinel s1", "function", 100, 40, { w: 140 }),
        N("s2", "Sentinel s2", "function", 100, 200, { w: 140 }),
        N("s3", "Sentinel s3", "function", 100, 360, { w: 140 }),
        N("m1", "Master m1", "service", 520, 40, {
          w: 150,
          focal: true,
          sub: "offset 1400",
        }),
        N("r1", "Replica r1", "service", 520, 150, { w: 150 }),
        N("r2", "Replica r2", "service", 520, 260, { w: 150 }),
        N("r3", "Replica r3", "service", 520, 370, { w: 150 }),
      ],
      edges: [
        E("e1", "s1", "m1", "control"),
        E("e2", "s2", "m1", "control", { fromAt: 214, via: 360, toAt: 80 }),
        E("e3", "s3", "m1", "control", { fromAt: 372, via: 390, toAt: 92 }),
        E("e4", "s3", "r1", "control", { fromAt: 384, via: 420 }),
        E("e5", "s3", "r2", "control", { fromAt: 396, via: 460 }),
        E("e6", "m1", "r1", "async", {
          fromSide: "right",
          toSide: "right",
          fromAt: 56,
          via: 720,
        }),
        E("e7", "m1", "r2", "async", {
          fromSide: "right",
          toSide: "right",
          fromAt: 68,
          via: 750,
        }),
        E("e8", "m1", "r3", "async", {
          fromSide: "right",
          toSide: "right",
          fromAt: 80,
          via: 780,
        }),
        E("e9", "s3", "s2", "control"),
      ],
    },
    flow: [
      {
        title: "Sentinel canh master",
        text: "Ba Sentinel PING m1 đều đặn; m1 sao chép bất đồng bộ sang r1, r2, r3. Mọi thứ bình thường.",
        hops: [
          ev("e1", "PING"),
          ev("e3", "PING"),
          res("e1", "PONG"),
          ev("e7", "sao chép"),
        ],
        badges: { r1: "offset 1200", r2: "offset 1350", r3: "offset 1390" },
      },
      {
        title: "s1 nghi ngờ: SDOWN",
        text: "m1 ngừng trả lời từ t=0. s1 nhận PONG cuối lúc t=0, quá 5000ms thì đánh dấu `+sdown` — mới là ý kiến của riêng s1 (1/3).",
        hops: [fail("e1", "5000ms không PONG")],
        down: ["m1"],
        badges: { s1: "+sdown (1/3)" },
      },
      {
        title: "Đủ quorum: ODOWN",
        text: "s3 nhận PONG cuối lúc t=300 nên tới t=5300 cũng kết luận SDOWN. Đủ quorum 2 → s3 đánh dấu `+odown`: m1 chết khách quan.",
        hops: [fail("e3", "5000ms không PONG")],
        down: ["m1"],
        badges: { s1: "+sdown", s3: "+odown (2/3)" },
      },
      {
        title: "Bầu leader cho epoch 1",
        text: "s3 xin phiếu của s1 và s2 cho epoch 1. Mỗi Sentinel chỉ bầu một lần mỗi epoch, cho người xin đầu tiên → s3 nhận 3/3 phiếu (cần đa số 2) và làm leader.",
        hops: [req("e9", "vote s3?"), res("e9", "OK")],
        down: ["m1"],
        badges: { s1: "bầu s3", s2: "bầu s3", s3: "leader · 3/3 phiếu" },
      },
      {
        title: "Chọn replica tốt nhất",
        text: "r3 có `priority 0` nên bị loại. r1 và r2 cùng priority 100, r2 có offset 1350 > 1200 — ít mất dữ liệu nhất. s3 gửi `REPLICAOF NO ONE` cho r2.",
        hops: [req("e5", "REPLICAOF NO ONE")],
        down: ["m1"],
        badges: {
          r1: "offset 1200",
          r2: "offset 1350 ✓",
          r3: "priority 0 · loại",
        },
      },
      {
        title: "Cấu hình lại hệ thống",
        text: "r1 và r3 được chỉ sang master mới bằng `REPLICAOF r2`. Client hỏi `SENTINEL get-master-addr-by-name` và nhận địa chỉ r2.",
        hops: [req("e4", "REPLICAOF r2")],
        down: ["m1"],
        badges: { r2: "master mới", r1: "→ r2", r3: "→ r2" },
      },
      {
        title: "Master cũ quay lại",
        text: "m1 sống lại với offset 1400 và bị hạ thành replica của r2. 50 byte ghi cuối trên m1 chưa kịp sao chép đã mất — cái giá của sao chép bất đồng bộ.",
        hops: [req("e1", "REPLICAOF r2")],
        badges: { m1: "replica · mất 50 byte", r2: "master" },
      },
    ],
  },
  {
    slug: "cluster",
    name: "Redis Cluster",
    viName: "Chia dữ liệu theo hash slot",
    group: "ha",
    intent:
      "Chia keyspace thành 16384 hash slot và phân cho nhiều master; client tính slot của key để gửi thẳng tới node giữ nó, node trả MOVED khi client nhớ sai.",
    analogy:
      'Kho hàng có 16384 kệ đánh số, chia cho ba thủ kho. Mã hàng quyết định số kệ. Bạn đến nhầm thủ kho thì được chỉ "kệ đó giờ do người kia giữ" và tự ghi nhớ lại.',
    problem:
      "Dữ liệu và lượng ghi vượt sức một máy. Chia shard thủ công phải tự viết logic định tuyến, và mỗi lần thêm node thì phải di chuyển dữ liệu mà không làm gián đoạn client.",
    solution:
      "`slot = CRC16(key) mod 16384`; mỗi master giữ một dải slot, mỗi master có replica để failover. Client giữ **bản đồ slot → node**; gửi nhầm thì nhận `-MOVED <slot> <node>`, cập nhật bản đồ và gửi lại. Khi resharding, slot được chuyển dần giữa các node. Lệnh nhiều key (`MGET`, `MULTI`, Lua) chỉ chạy khi mọi key cùng slot — dùng **hash tag** `{user:1}:cart` để ép các key liên quan về cùng slot.",
    participants: [
      {
        name: "Client (cluster-aware)",
        role: "Tính slot, giữ bản đồ, xử lý MOVED/ASK.",
      },
      { name: "Master A/B/C", role: "Mỗi node giữ một dải slot." },
      {
        name: "Replica",
        role: "Bản sao của từng master, lên thay khi master sập.",
      },
    ],
    whenToUse: [
      "Dữ liệu hoặc thông lượng ghi vượt một máy.",
      "Cần mở rộng ngang bằng cách thêm node và chuyển slot.",
      "Khoá truy cập phân bố đều, ít lệnh nhiều key khác nhóm.",
    ],
    pros: [
      "Mở rộng ngang cả đọc lẫn ghi.",
      "Failover tích hợp, không cần Sentinel.",
      "Client gửi thẳng tới đúng node, không qua proxy.",
    ],
    cons: [
      "Lệnh nhiều key phải cùng slot (CROSSSLOT).",
      "Chỉ có database 0, client phải hỗ trợ cluster.",
      "Key nóng vẫn dồn vào một node.",
    ],
    related: ["replication", "sentinel", "event-loop"],
    diagram: {
      width: 900,
      height: 400,
      zones: [],
      nodes: [
        N("client", "Client", "client", 20, 172, {
          w: 170,
          focal: true,
          sub: "bản đồ slot",
        }),
        N("a", "Node A", "service", 400, 40, { w: 190, sub: "slot 0‥5460" }),
        N("b", "Node B", "service", 400, 172, {
          w: 190,
          sub: "slot 5461‥10922",
        }),
        N("c", "Node C", "service", 400, 304, {
          w: 190,
          sub: "slot 10923‥16383",
        }),
        N("a2", "Replica A'", "service", 720, 40, { w: 150 }),
        N("b2", "Replica B'", "service", 720, 172, { w: 150 }),
        N("c2", "Replica C'", "service", 720, 304, { w: 150 }),
      ],
      edges: [
        E("e1", "client", "a", "sync", { fromAt: 186, via: 230 }),
        E("e2", "client", "b"),
        E("e3", "client", "c", "sync", { fromAt: 214, via: 230 }),
        E("e4", "a", "a2", "async"),
        E("e5", "b", "b2", "async"),
        E("e6", "c", "c2", "async"),
        E("e7", "b", "c", "data"),
      ],
    },
    flow: [
      {
        title: "16384 slot chia cho 3 master",
        text: "A giữ slot 0‥5460, B giữ 5461‥10922, C giữ 10923‥16383. Mỗi master sao chép sang replica riêng để failover.",
        hops: [
          ev("e4", "sao chép"),
          ev("e5", "sao chép"),
          ev("e6", "sao chép"),
        ],
        badges: { a: "5461 slot", b: "5462 slot", c: "5461 slot" },
      },
      {
        title: "Key → slot → node",
        text: '`CRC16("user:1") mod 16384 = 10778` → node B. Kiểm tra hàm băm: `CRC16("123456789") = 0x31C3` đúng chuẩn.',
        hops: [req("e2", "GET user:1"), res("e2", "OK")],
        badges: { client: "user:1 → 10778", b: "slot 10778" },
      },
      {
        title: "Gửi nhầm node → MOVED",
        text: "Client mới chưa có bản đồ, gửi `GET user:2` tới A. Slot 6777 không thuộc A nên A trả `-MOVED 6777 B`.",
        hops: [req("e1", "GET user:2"), fail("e1", "-MOVED 6777 B", true)],
        badges: { client: "chưa có bản đồ" },
      },
      {
        title: "Cập nhật bản đồ, gửi lại",
        text: "Client ghi nhớ slot 6777 → B rồi gửi lại. Từ giờ mọi key của slot đó đi thẳng tới B, không thêm lượt nào.",
        hops: [req("e2", "GET user:2"), res("e2", "OK")],
        badges: { client: "6777 → B" },
      },
      {
        title: "Resharding: slot chuyển sang C",
        text: "Thêm tải cho C: slot 6777 cùng các key của nó được chuyển từ B sang C trong khi cluster vẫn chạy.",
        hops: [ev("e7", "MIGRATE slot 6777")],
        badges: { b: "bớt slot 6777", c: "+ slot 6777" },
      },
      {
        title: "Bản đồ cũ → MOVED lần nữa",
        text: "Client vẫn nhớ 6777 → B. B trả `-MOVED 6777 C`; client cập nhật và gửi lại tới C.",
        hops: [
          req("e2", "GET user:2"),
          fail("e2", "-MOVED 6777 C", true),
          req("e3", "GET user:2"),
          res("e3", "OK"),
        ],
        badges: { client: "6777 → C" },
      },
      {
        title: "Hash tag gom key cùng slot",
        text: "`MGET user:1 user:2` lỗi `CROSSSLOT` vì hai slot khác nhau. `{user:1}:cart` và `{user:1}:orders` chỉ băm phần trong ngoặc nên cùng slot 10778 — MGET chạy được.",
        hops: [req("e2", "MGET {user:1}:cart …"), res("e2", "OK · slot 10778")],
        badges: { client: "khác slot: CROSSSLOT" },
      },
    ],
  },
];
