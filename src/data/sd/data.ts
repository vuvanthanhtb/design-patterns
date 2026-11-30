/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { E, ev, fail, N, req, res } from "../arch/helpers";
import type { SdLesson } from "./types";

export const dataLessons: SdLesson[] = [
  {
    slug: "replication",
    name: "Replication",
    viName: "Sao chép dữ liệu",
    group: "data",
    intent:
      "Giữ nhiều bản sao của cơ sở dữ liệu: một primary nhận ghi, các replica nhận đọc và sẵn sàng thay thế khi primary sập.",
    analogy:
      "Thư ký ghi biên bản gốc, rồi chuyển bản chụp cho các phòng ban. Phòng ban đọc bản chụp — có lúc chưa kịp nhận bản mới nhất. Thư ký nghỉ thì người có bản chụp mới nhất lên thay.",
    problem:
      "Một DB duy nhất vừa không đủ sức cho lượng đọc lớn, vừa là điểm chết: ổ cứng hỏng là mất dữ liệu và ngừng dịch vụ.",
    solution:
      "**Leader–follower**: mọi lệnh ghi vào `primary`, được ghi vào log (WAL) rồi gửi bất đồng bộ tới các `replica`. Đọc được chia sang replica, chấp nhận **độ trễ sao chép**. Người vừa ghi đọc từ primary (`read-your-writes`). Primary sập thì replica có log mới nhất được bầu lên (failover).",
    participants: [
      { name: "Primary", role: "Nhận mọi lệnh ghi, phát log thay đổi." },
      {
        name: "Replica",
        role: "Áp dụng log theo thứ tự; phục vụ đọc; ứng viên khi failover.",
      },
      {
        name: "App / router",
        role: "Định tuyến: ghi → primary, đọc → replica (trừ khi vừa ghi).",
      },
    ],
    whenToUse: [
      "Lượng đọc lớn hơn nhiều lượng ghi.",
      "Cần sẵn sàng cao và sao lưu liên tục.",
    ],
    pros: [
      "Mở rộng đọc bằng cách thêm replica.",
      "Chịu lỗi: có bản sao để failover.",
      "Đặt replica gần người dùng ở vùng khác.",
    ],
    cons: [
      "Replica có thể trả dữ liệu cũ (replication lag).",
      "Không mở rộng được lượng ghi — cần sharding.",
      "Sao chép bất đồng bộ có thể mất vài lệnh ghi cuối khi failover.",
    ],
    related: ["sharding", "cap-theorem", "caching"],
    diagram: {
      width: 780,
      height: 400,
      zones: [],
      nodes: [
        N("app", "App servers", "service", 20, 182),
        N("primary", "Primary", "db", 300, 52, {
          focal: true,
          sub: "nhận ghi",
        }),
        N("r1", "Replica 1", "db", 300, 302, { sub: "trễ 2s" }),
        N("r2", "Replica 2", "db", 580, 182, { sub: "trễ 5s" }),
      ],
      edges: [
        E("e1", "app", "primary", "sync", { fromAt: 196, toSide: "left" }),
        E("e2", "app", "r1", "sync", { fromAt: 224, toSide: "left" }),
        E("e3", "app", "r2", "sync", { fromAt: 210, toAt: 210 }),
        E("e4", "primary", "r1", "async"),
        E("e5", "primary", "r2", "async", {
          fromSide: "right",
          toSide: "top",
          label: "WAL",
        }),
      ],
    },
    flow: [
      {
        title: "Ghi vào primary",
        text: "An đổi thành phố. Lệnh ghi luôn đi tới primary và nhận số thứ tự trong log.",
        hops: [req("e1", "SET city=Hà Nội"), res("e1", "OK · seq 1")],
        badges: { primary: "seq 1" },
      },
      {
        title: "Đọc replica: chưa có",
        text: "1 giây sau, Bình đọc từ replica-1 — bản sao trễ 2 giây nên chưa nhận được.",
        hops: [req("e2", "GET city (t=1s)"), res("e2", "∅ chưa nhận")],
        badges: { primary: "seq 1", r1: "seq 0" },
      },
      {
        title: "Sao chép bất đồng bộ",
        text: "Log được gửi tới các replica; mỗi bản sao bắt kịp theo tốc độ riêng.",
        hops: [ev("e4", "WAL seq 1"), ev("e5", "WAL seq 1")],
        badges: { r1: "seq 1 (t=2s)", r2: "seq 1 (t=5s)" },
      },
      {
        title: "Read-your-writes",
        text: "An vừa đổi sang Đà Nẵng: router gửi lượt đọc của An tới primary để An thấy ngay thay đổi của mình. Bình vẫn đọc replica và thấy giá trị cũ.",
        hops: [
          req("e1", "SET city=Đà Nẵng"),
          req("e1", "An: GET city"),
          res("e1", "Đà Nẵng"),
          req("e2", "Bình: GET city"),
          res("e2", "Hà Nội (cũ)"),
        ],
        badges: { primary: "seq 2", r1: "seq 1" },
      },
      {
        title: "Primary sập → failover",
        text: "Replica-1 đã áp dụng tới seq 2, replica-2 mới tới seq 1 → replica-1 được bầu làm primary mới.",
        hops: [req("e1", "SET …"), fail("e1", "timeout", true)],
        down: ["primary"],
        badges: { r1: "seq 2 → PRIMARY", r2: "seq 1" },
      },
      {
        title: "Ghi vào primary mới",
        text: "Router chuyển lệnh ghi sang replica-1. Nếu sao chép bất đồng bộ chưa kịp, các lệnh ghi cuối của primary cũ sẽ mất — cái giá của độ trễ thấp.",
        hops: [req("e2", "SET city=Huế"), res("e2", "OK · seq 3")],
        down: ["primary"],
        badges: { r1: "PRIMARY" },
      },
    ],
  },
  {
    slug: "sharding",
    name: "Sharding",
    viName: "Phân mảnh dữ liệu",
    group: "data",
    intent:
      "Chia dữ liệu thành nhiều phần (shard) theo khoá, mỗi máy giữ một phần, để mở rộng cả dung lượng lẫn lượng ghi.",
    analogy:
      "Kho thư chia ngăn theo vần tên: A–H, I–P, Q–Z. Mỗi nhân viên phụ trách một ngăn. Mở thêm ngăn mới mà phải xếp lại toàn bộ thư thì rất tốn công — nên cần cách chia khéo.",
    problem:
      "Bảng người dùng vượt quá dung lượng và lượng ghi của một máy. Replication chỉ nhân bản dữ liệu, không chia nhỏ được lượng ghi.",
    solution:
      "Chọn **shard key** (vd `user_id`), băm để chọn shard. Cách `hash % N` đơn giản nhưng khi đổi N thì ~75% key phải di chuyển. **Consistent hashing** đặt máy (kèm điểm ảo) lên một vòng băm: thêm máy chỉ chuyển ~1/N key.",
    participants: [
      {
        name: "Shard router",
        role: "Tính hash của key, tra vòng băm để biết shard nào giữ key.",
      },
      {
        name: "shard-A…D",
        role: "Mỗi shard là một DB độc lập (thường kèm replica riêng).",
      },
    ],
    whenToUse: [
      "Dữ liệu hoặc lượng ghi vượt sức một máy dù đã tối ưu.",
      "Truy vấn chủ yếu theo một khoá (user, tenant).",
    ],
    pros: [
      "Mở rộng ngang cả lưu trữ và ghi.",
      "Lỗi một shard chỉ ảnh hưởng một phần người dùng.",
      "Consistent hashing giảm di chuyển dữ liệu khi thêm máy.",
    ],
    cons: [
      "Truy vấn/JOIN chéo shard khó và chậm.",
      "Chọn sai shard key gây điểm nóng (hot shard).",
      "Giao dịch xuyên shard phức tạp.",
    ],
    related: ["replication", "unique-id", "cap-theorem"],
    diagram: {
      width: 680,
      height: 420,
      zones: [],
      nodes: [
        N("app", "App", "client", 20, 182, { w: 140 }),
        N("router", "Shard router", "gateway", 220, 182, {
          w: 170,
          focal: true,
          sub: "vòng băm",
        }),
        N("sA", "shard-A", "db", 480, 20),
        N("sB", "shard-B", "db", 480, 130),
        N("sC", "shard-C", "db", 480, 240),
        N("sD", "shard-D", "db", 480, 350),
      ],
      edges: [
        E("e1", "app", "router"),
        E("e2", "router", "sA", "data", { via: 430 }),
        E("e3", "router", "sB", "data", { via: 430 }),
        E("e4", "router", "sC", "data", { via: 430 }),
        E("e5", "router", "sD", "data", { via: 430 }),
      ],
    },
    flow: [
      {
        title: "Băm khoá → chọn shard",
        text: '`fnv1a("user:42")` = 795573122, rơi vào cung của shard-C trên vòng băm.',
        hops: [
          req("e1", "GET user:42"),
          req("e4", "→ shard-C"),
          res("e1", "hồ sơ user:42"),
        ],
        ghost: ["sD"],
      },
      {
        title: "Mỗi shard giữ một phần",
        text: "Key khác rơi vào shard khác; mỗi shard nhận khoảng một phần ba dữ liệu và lượng ghi.",
        hops: [req("e1", "PUT user:7"), req("e2", "→ shard-A")],
        ghost: ["sD"],
        badges: { sA: "~1/3", sB: "~1/3", sC: "~1/3" },
      },
      {
        title: "hash % N: thêm máy là xáo trộn",
        text: "Thêm shard-D, công thức đổi từ `% 3` thành `% 4`: 7559/10000 key (75,6%) đổi chỗ — gần như phải chép lại toàn bộ dữ liệu.",
        hops: [
          ev("e2", "chuyển key"),
          ev("e3", "chuyển key"),
          ev("e4", "chuyển key"),
          ev("e5", "nhận key"),
        ],
        badges: { router: "75,6% key di chuyển" },
      },
      {
        title: "Consistent hashing",
        text: "Với vòng băm (100 điểm ảo mỗi máy), shard-D chỉ nhận lại các cung của mình: 2552 key (25,5%) di chuyển — đúng khoảng 1/4.",
        hops: [ev("e5", "nhận ~1/4 key")],
        badges: {
          router: "25,5% key di chuyển",
          sA: "3039",
          sB: "2307",
          sC: "2102",
          sD: "2552",
        },
      },
      {
        title: "Truy vấn chéo shard",
        text: "Câu hỏi không có shard key (vd top 10 toàn hệ thống) phải hỏi mọi shard rồi gộp lại (scatter-gather) — lý do chọn shard key theo cách truy vấn phổ biến nhất.",
        hops: [
          req("e1", "top 10 toàn hệ thống"),
          req("e2", "query"),
          req("e3", "query"),
          req("e4", "query"),
          req("e5", "query"),
          res("e1", "gộp 4 kết quả"),
        ],
      },
    ],
  },
  {
    slug: "message-queue",
    name: "Message Queue",
    viName: "Hàng đợi thông điệp",
    group: "data",
    intent:
      "Đặt hàng đợi giữa bên tạo việc và bên xử lý để tách rời hai bên, hấp thụ đột biến và thử lại khi lỗi.",
    analogy:
      "Quầy gọi món đưa phiếu vào giá treo; bếp lấy phiếu theo thứ tự. Đông khách thì phiếu xếp dài, bếp vẫn làm đều tay; món làm hỏng thì làm lại, hỏng mãi thì báo quản lý.",
    problem:
      "API đặt hàng gọi trực tiếp dịch vụ gửi email: email chậm làm API chậm theo, SMTP sập làm đặt hàng lỗi, giờ cao điểm thì quá tải.",
    solution:
      "API chỉ `publish` việc vào hàng đợi rồi trả `202` ngay. Các `worker` kéo việc, xử lý xong thì `ack`; lỗi thì `nack` để việc quay lại hàng đợi. Thử quá số lần thì chuyển sang **dead-letter queue** để người xem xét. Đảm bảo **at-least-once** nên xử lý phải idempotent.",
    participants: [
      { name: "Producer", role: "Tạo việc, không chờ kết quả." },
      {
        name: "Queue",
        role: "Lưu bền việc theo thứ tự; giao cho worker; nhận ack/nack.",
      },
      {
        name: "Worker",
        role: "Xử lý việc; số worker co giãn theo độ dài hàng đợi.",
      },
      { name: "Dead-letter queue", role: "Nơi chứa việc lỗi vĩnh viễn." },
    ],
    whenToUse: [
      "Tác vụ chậm hoặc không cần kết quả ngay (email, xử lý ảnh, báo cáo).",
      "Lưu lượng có đỉnh cao đột ngột cần làm phẳng.",
    ],
    pros: [
      "Tách rời producer và consumer.",
      "Hấp thụ đột biến; mở rộng worker độc lập.",
      "Thử lại tự động; không mất việc.",
    ],
    cons: [
      "Bất đồng bộ: người dùng không biết kết quả ngay.",
      "Có thể xử lý trùng → cần idempotency.",
      "Thứ tự toàn cục khó đảm bảo khi có nhiều worker.",
    ],
    related: ["rate-limiter", "news-feed", "chat-system"],
    diagram: {
      width: 880,
      height: 420,
      zones: [],
      nodes: [
        N("producer", "Order API", "service", 20, 182, { sub: "producer" }),
        N("queue", "Email queue", "queue", 280, 182, { w: 170, focal: true }),
        N("dlq", "Dead-letter", "store", 290, 330, { sub: "lỗi vĩnh viễn" }),
        N("w1", "worker-1", "function", 560, 72),
        N("w2", "worker-2", "function", 560, 292),
        N("smtp", "SMTP", "external", 770, 182, { w: 100 }),
      ],
      edges: [
        E("e1", "producer", "queue", "async", { label: "publish" }),
        E("e2", "queue", "w1", "async"),
        E("e3", "queue", "w2", "async"),
        E("e4", "queue", "dlq", "async"),
        E("e5", "w1", "smtp"),
        E("e6", "w2", "smtp"),
      ],
    },
    flow: [
      {
        title: "Đẩy việc vào hàng đợi",
        text: "API đặt hàng đẩy 5 việc gửi email rồi trả `202 Accepted` ngay, không chờ SMTP.",
        hops: [ev("e1", "5 job email")],
        badges: { queue: "5 job" },
      },
      {
        title: "Worker kéo việc",
        text: "Hai worker lấy việc ở đầu hàng đợi, gửi xong thì ack để hàng đợi xoá việc.",
        hops: [
          ev("e2", "email#1"),
          ev("e3", "email#2"),
          req("e5", "gửi"),
          req("e6", "gửi"),
        ],
        badges: { queue: "3 job", w1: "ack", w2: "ack" },
      },
      {
        title: "Lỗi → nack, quay lại hàng đợi",
        text: "email#3 gửi lỗi; worker nack nên việc được xếp lại cuối hàng đợi để thử lại sau.",
        hops: [
          ev("e2", "email#3"),
          fail("e5", "sai địa chỉ", true),
          fail("e2", "nack → xếp lại", true),
        ],
        badges: { queue: "3 job" },
      },
      {
        title: "Thử lại thành công",
        text: "email#4 lỗi mạng thoáng qua ở lần 1; tới lần 2 thì gửi được.",
        hops: [
          ev("e3", "email#4 (lần 2)"),
          req("e6", "gửi"),
          res("e6", "250 OK"),
        ],
        badges: { w2: "ack" },
      },
      {
        title: "Quá 3 lần → dead-letter",
        text: "email#3 lỗi lần thứ 3; thay vì thử mãi, việc được chuyển sang dead-letter queue để người kiểm tra. Kết quả: 4 xong, 1 vào DLQ.",
        hops: [
          ev("e3", "email#3 (lần 3)"),
          fail("e6", "lỗi", true),
          ev("e4", "→ DLQ"),
        ],
        badges: { dlq: "1 job", queue: "0 job" },
      },
    ],
  },
  {
    slug: "cap-theorem",
    name: "CAP Theorem",
    viName: "Định lý CAP",
    group: "data",
    intent:
      "Khi mạng giữa các node bị chia cắt, hệ phân tán phải chọn: giữ nhất quán (từ chối phục vụ) hoặc giữ sẵn sàng (chấp nhận dữ liệu lệch).",
    analogy:
      "Hai chi nhánh bán chung một kho hàng, liên lạc qua điện thoại. Mất sóng: hoặc ngừng bán cho tới khi gọi được (nhất quán), hoặc cứ bán và đối chiếu sau (sẵn sàng — có thể bán lố).",
    problem:
      "Dữ liệu tồn kho được sao chép ở Hà Nội và Sài Gòn. Đường mạng giữa hai nơi đứt (Partition) — điều chắc chắn sẽ xảy ra. Hệ thống nên làm gì với lượt bán mới?",
    solution:
      "Với **P** (partition) là bắt buộc, chọn giữa **C** và **A**. Hệ **CP** từ chối ghi/đọc khi không xác nhận được với bên kia (vd ngân hàng, tồn kho chặt). Hệ **AP** vẫn nhận ghi ở từng nơi rồi **hợp nhất** sau (vd giỏ hàng, mạng xã hội) — cần chiến lược xử lý xung đột như last-write-wins hay CRDT.",
    participants: [
      { name: "Node HN / Node SG", role: "Hai bản sao của cùng dữ liệu." },
      {
        name: "Kênh đồng bộ",
        role: "Đường sao chép giữa hai node — có thể đứt bất kỳ lúc nào.",
      },
    ],
    whenToUse: [
      "Chọn cơ sở dữ liệu / cấu hình sao chép cho hệ đa vùng.",
      "Quyết định hành vi khi mất mạng: trả lỗi hay trả dữ liệu có thể cũ.",
    ],
    pros: [
      "Khung tư duy rõ ràng cho đánh đổi khi lỗi mạng.",
      "CP: không bao giờ trả dữ liệu sai.",
      "AP: luôn phục vụ được người dùng.",
    ],
    cons: [
      "CP: mất sẵn sàng trong lúc partition.",
      "AP: xung đột khi hợp nhất, có thể mất cập nhật.",
      "Khi không có partition, đánh đổi thật sự là độ trễ ↔ nhất quán (PACELC).",
    ],
    related: ["replication", "sharding"],
    diagram: {
      width: 460,
      height: 420,
      zones: [
        { id: "zh", label: "DC Hà Nội", x: 10, y: 20, w: 430, h: 140 },
        { id: "zs", label: "DC Sài Gòn", x: 10, y: 260, w: 430, h: 140 },
      ],
      nodes: [
        N("cHN", "Khách HN", "client", 30, 72, { w: 140 }),
        N("nHN", "Node HN", "db", 260, 72, {
          w: 160,
          focal: true,
          sub: "stock",
        }),
        N("cSG", "Khách SG", "client", 30, 312, { w: 140 }),
        N("nSG", "Node SG", "db", 260, 312, { w: 160, sub: "stock" }),
      ],
      edges: [
        E("e1", "cHN", "nHN"),
        E("e2", "cSG", "nSG"),
        E("e3", "nHN", "nSG", "async", { label: "đồng bộ" }),
      ],
    },
    flow: [
      {
        title: "Bình thường: đồng bộ",
        text: "Khách HN mua 1; node HN xác nhận với node SG rồi mới trả OK. Cả hai còn 9.",
        hops: [req("e1", "bán 1"), ev("e3", "stock=9"), res("e1", "OK")],
        badges: { nHN: "9", nSG: "9" },
      },
      {
        title: "Mất mạng (Partition)",
        text: "Đường giữa hai trung tâm dữ liệu đứt. Mỗi node vẫn chạy nhưng không nói chuyện được với nhau.",
        hops: [fail("e3", "✕ partition")],
        badges: { nHN: "9", nSG: "9" },
      },
      {
        title: "Chọn C (CP): từ chối",
        text: "Không xác nhận được với bên kia nên cả hai node trả `503`. Dữ liệu không bao giờ sai, nhưng khách không mua được.",
        hops: [
          req("e1", "bán 1"),
          fail("e1", "503", true),
          req("e2", "bán 2"),
          fail("e2", "503", true),
        ],
        badges: { nHN: "9", nSG: "9" },
      },
      {
        title: "Chọn A (AP): vẫn nhận",
        text: "Mỗi node tự ghi: HN còn 8, SG còn 7. Khách vẫn mua được, nhưng hai node đã lệch nhau.",
        hops: [
          req("e1", "bán 1"),
          res("e1", "OK còn 8"),
          req("e2", "bán 2"),
          res("e2", "OK còn 7"),
        ],
        badges: { nHN: "8", nSG: "7" },
      },
      {
        title: "Hợp nhất khi mạng hồi phục",
        text: "Last-write-wins chọn bản ghi mới nhất (SG = 7) và **mất** lượt bán ở HN — đúng ra phải còn 6. Hệ AP cần cách hợp nhất tốt hơn (lưu thao tác, CRDT).",
        hops: [ev("e3", "LWW → 7")],
        badges: { nHN: "7 (đúng: 6)", nSG: "7" },
      },
    ],
  },
];
