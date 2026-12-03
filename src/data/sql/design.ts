/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { E, ev, fail, N, req, res } from "../arch/helpers";
import type { SqlLesson } from "./types";

export const designLessons: SqlLesson[] = [
  {
    slug: "normalization",
    name: "Normalization (1NF–3NF)",
    viName: "Chuẩn hoá dữ liệu",
    group: "design",
    intent:
      "Tách dữ liệu sao cho mỗi sự thật chỉ nằm ở đúng một chỗ, liên kết bằng khoá ngoại — để sửa một lần là đúng mọi nơi, và không mất thông tin khi xoá.",
    analogy:
      "Ghi số điện thoại khách lên từng hoá đơn thì khi khách đổi số phải sửa cả trăm tờ, sót một tờ là có hai số. Giữ một danh bạ khách và hoá đơn chỉ ghi mã khách thì chỉ sửa một dòng.",
    problem:
      "Một bảng “phẳng” `orders_flat(order_id, customer, email, product, price, qty)` tiện để đọc nhưng lặp email và giá ở nhiều dòng. Sinh ra ba loại bất thường: **update** (sửa sót → dữ liệu mâu thuẫn), **delete** (xoá đơn cuối cùng → mất luôn khách), **insert** (không thêm được sản phẩm chưa có ai mua).",
    solution:
      "**1NF**: mỗi ô một giá trị nguyên tử, không lặp nhóm cột. **2NF**: mọi cột phụ thuộc vào *toàn bộ* khoá chính (không chỉ một phần khoá ghép). **3NF**: cột không khoá không phụ thuộc vào cột không khoá khác (email phụ thuộc khách, không phụ thuộc đơn hàng). Kết quả: `customers(id, name, email)`, `products(id, name, price)`, `orders(id, customer_id, product_id, qty)` với khoá ngoại. Đọc lại bằng `JOIN`. Khi đọc quá nặng có thể **phi chuẩn hoá có chủ đích** (cột tính sẵn, materialized view) — nhưng biết rõ mình đang trả giá gì.",
    participants: [
      {
        name: "orders_flat",
        role: "Bảng phẳng: lặp thông tin khách và sản phẩm.",
      },
      {
        name: "customers, products",
        role: "Mỗi sự thật về khách/sản phẩm nằm một chỗ.",
      },
      { name: "orders", role: "Chỉ giữ khoá ngoại và dữ liệu riêng của đơn." },
    ],
    whenToUse: [
      "Hệ thống ghi nhiều (OLTP): đơn hàng, tài khoản, kho.",
      "Dữ liệu cần nhất quán tuyệt đối khi cập nhật.",
      "Phi chuẩn hoá có kiểm soát cho báo cáo, kho dữ liệu (OLAP).",
    ],
    pros: [
      "Sửa một chỗ, đúng mọi nơi.",
      "Không mất dữ liệu khi xoá, thêm được thực thể độc lập.",
      "Ràng buộc khoá ngoại giữ dữ liệu toàn vẹn.",
    ],
    cons: [
      "Đọc cần JOIN nhiều bảng.",
      "Lược đồ nhiều bảng hơn, khó nhìn tổng thể hơn.",
      "Chuẩn hoá quá mức làm truy vấn phức tạp không cần thiết.",
    ],
    related: ["joins", "n-plus-one", "partitioning"],
    diagram: {
      width: 1080,
      height: 420,
      zones: [],
      nodes: [
        N("app", "Ứng dụng", "client", 20, 182, { w: 120 }),
        N("flat", "orders_flat", "db", 280, 182, {
          w: 180,
          sub: "6 dòng · lặp dữ liệu",
        }),
        N("orders", "orders", "db", 590, 182, {
          w: 180,
          focal: true,
          sub: "customer_id, product_id",
        }),
        N("cust", "customers", "db", 900, 60, {
          w: 160,
          sub: "id, name, email",
        }),
        N("prod", "products", "db", 900, 310, {
          w: 160,
          sub: "id, name, price",
        }),
      ],
      edges: [
        E("e1", "app", "flat"),
        E("e2", "flat", "orders", "control"),
        E("e3", "orders", "cust", "data", { fromAt: 198, via: 840 }),
        E("e4", "orders", "prod", "data", { fromAt: 222, via: 840 }),
        E("e5", "app", "cust", "sync", {
          fromSide: "top",
          toSide: "top",
          points: [
            [80, 24],
            [980, 24],
          ],
        }),
      ],
    },
    flow: [
      {
        title: "Bảng phẳng: dễ đọc, lặp dữ liệu",
        text: "Mỗi đơn hàng lặp lại tên, email khách và giá sản phẩm. 6 dòng chứa 6 bản sao email cho chỉ 3 khách, 6 bản sao giá cho 3 sản phẩm.",
        hops: [req("e1", "INSERT đơn")],
        ghost: ["orders", "cust", "prod"],
        badges: { flat: "email ×6 · giá ×6" },
      },
      {
        title: "Update anomaly",
        text: "An đổi email. Câu `UPDATE` chỉ sửa được 1 trong 3 dòng của An (sót điều kiện, lỗi giữa chừng…). Giờ An có **2 email** khác nhau — dữ liệu tự mâu thuẫn.",
        hops: [fail("e1", "sửa 1/3 dòng")],
        ghost: ["orders", "cust", "prod"],
        badges: { flat: "An có 2 email ✗" },
      },
      {
        title: "Delete anomaly",
        text: "Huỷ đơn số 5 — đơn duy nhất của Chi. Xoá dòng là mất luôn tên và email của Chi: hệ thống không còn biết Chi từng là khách.",
        hops: [fail("e1", "DELETE đơn 5")],
        ghost: ["orders", "cust", "prod"],
        badges: { flat: "mất khách Chi ✗" },
      },
      {
        title: "Insert anomaly",
        text: "Muốn bán thêm “Tẩy” giá 3000 nhưng chưa ai mua. Không có order_id thì không có dòng nào để chèn — sản phẩm không thể tồn tại độc lập.",
        hops: [fail("e1", "INSERT 'Tẩy'")],
        ghost: ["orders", "cust", "prod"],
        badges: { flat: "cần order_id ✗" },
      },
      {
        title: "Tách theo phụ thuộc (3NF)",
        text: "Email phụ thuộc vào khách, giá phụ thuộc vào sản phẩm — không phụ thuộc đơn hàng. Tách ra `customers` (3 dòng), `products` (giờ thêm được “Tẩy”: 4 dòng); `orders` chỉ còn `customer_id`, `product_id`, `qty`.",
        hops: [
          ev("e2", "tách bảng"),
          ev("e3", "FK customer_id"),
          ev("e4", "FK product_id"),
        ],
        badges: { cust: "3 dòng", prod: "4 dòng (+Tẩy)" },
      },
      {
        title: "Sửa đúng một chỗ",
        text: "Đổi email An giờ là `UPDATE customers` đúng **1 dòng**. Cả 3 đơn của An tự động thấy email mới, không thể mâu thuẫn.",
        hops: [req("e5", "UPDATE email An")],
        ghost: ["flat"],
        badges: { cust: "1 dòng ✓" },
      },
      {
        title: "Đọc lại bằng JOIN",
        text: "`orders JOIN customers JOIN products` dựng lại đúng 6 dòng như bảng phẳng; doanh thu 107 000 khớp tuyệt đối. Cái giá: mỗi lần đọc thêm hai phép JOIN.",
        hops: [res("e3", "JOIN customers"), res("e4", "JOIN products")],
        ghost: ["flat"],
        badges: { orders: "6 dòng · 107000" },
      },
    ],
  },
  {
    slug: "n-plus-one",
    name: "N+1 Query Problem",
    viName: "Vấn đề truy vấn N+1",
    group: "design",
    intent:
      "Lấy danh sách N bản ghi rồi lặp qua từng bản ghi để truy vấn thêm dữ liệu liên quan sinh ra 1 + N truy vấn; gộp lại thành 1–2 truy vấn bằng JOIN hoặc IN.",
    analogy:
      "Đi chợ với danh sách 50 món nhưng mỗi lần chỉ mua một món rồi về nhà, xong lại đi tiếp. Thời gian đi đường áp đảo thời gian mua.",
    problem:
      "ORM có lazy loading: `post.author` trông như truy cập thuộc tính nhưng thực ra là một truy vấn. Vòng lặp hiển thị 50 bài gọi 50 truy vấn tác giả; mỗi truy vấn tốn một lượt mạng (~1ms). Trang chạy nhanh lúc dev với 5 bài, chậm hẳn khi có 1000 bài.",
    solution:
      "Nhận diện: log SQL thấy cùng một câu lặp N lần với tham số khác nhau. Sửa: **eager loading** — `JOIN` lấy luôn tác giả trong một truy vấn, hoặc **batch** `WHERE id IN (…)` cho các id cần (ORM: `include`, `select_related`, `prefetch_related`, `JOIN FETCH`, `@EntityGraph`); trong GraphQL dùng DataLoader. Chi phí chủ yếu là **số lượt khứ hồi**, không phải số dòng: 51 truy vấn × 1ms > 1 truy vấn trả 50 dòng.",
    participants: [
      { name: "Ứng dụng", role: "Hiển thị danh sách bài kèm tên tác giả." },
      { name: "ORM", role: "Sinh SQL; lazy loading gây N truy vấn ẩn." },
      { name: "posts, authors", role: "Hai bảng liên kết bằng author_id." },
    ],
    whenToUse: [
      "Trang danh sách hiển thị dữ liệu từ bảng liên quan.",
      "API trả về đối tượng lồng nhau (bài + tác giả + bình luận).",
      "Resolver GraphQL cho trường quan hệ.",
    ],
    pros: [
      "Gộp truy vấn giảm độ trễ hàng chục lần.",
      "Giảm tải kết nối và CPU của CSDL.",
      "Hiệu năng ổn định khi dữ liệu lớn dần.",
    ],
    cons: [
      "JOIN có thể nhân bản dòng cha khi quan hệ một-nhiều.",
      "Eager load thừa dữ liệu nếu không thực sự cần.",
      "Danh sách IN quá dài cần chia lô.",
    ],
    related: ["joins", "normalization", "pagination"],
    diagram: {
      width: 1000,
      height: 400,
      zones: [],
      nodes: [
        N("app", "Ứng dụng", "client", 20, 172, {
          w: 130,
          sub: "trang danh sách",
        }),
        N("orm", "ORM", "function", 270, 172, {
          w: 150,
          focal: true,
          sub: "lazy loading",
        }),
        N("posts", "posts", "db", 760, 50, { w: 170, sub: "1000 bài" }),
        N("authors", "authors", "db", 760, 300, { w: 170, sub: "10 tác giả" }),
      ],
      edges: [
        E("e1", "app", "orm"),
        E("e2", "orm", "posts", "sync", { fromSide: "top", fromAt: 300 }),
        E("e3", "orm", "authors", "sync", {
          fromSide: "bottom",
          fromAt: 300,
        }),
      ],
    },
    flow: [
      {
        title: "1 truy vấn lấy danh sách",
        text: "Trang chủ hiển thị 50 bài. ORM chạy `SELECT * FROM posts LIMIT 50`: một lượt mạng, 50 dòng.",
        hops: [
          req("e1", "50 bài + tác giả"),
          req("e2", "SELECT posts LIMIT 50"),
          res("e2", "50 dòng"),
        ],
        badges: { orm: "1 truy vấn" },
      },
      {
        title: "… và N truy vấn ẩn",
        text: "Template viết `{{ post.author.name }}`. Mỗi lần chạm `post.author`, ORM lặng lẽ chạy `SELECT * FROM authors WHERE id = ?` — 50 lần, dù chỉ có 10 tác giả khác nhau.",
        hops: [req("e3", "50 × WHERE id = ?"), res("e3", "mỗi lần 1 dòng")],
        badges: { orm: "51 truy vấn", app: "53 ms" },
      },
      {
        title: "Dữ liệu lớn: thảm hoạ",
        text: "Trang quản trị hiển thị 1000 bài: **1001 truy vấn**, hơn 1 giây chỉ để chờ mạng. Mỗi truy vấn nhanh, nhưng tổng số lượt khứ hồi giết chết độ trễ.",
        hops: [req("e2", "LIMIT 1000"), fail("e3", "1000 × WHERE id = ?")],
        badges: { orm: "1001 truy vấn", app: "1041 ms" },
      },
      {
        title: "Batch: WHERE id IN (…)",
        text: "Lấy danh sách bài trước, gom các `author_id` khác nhau (10 id) rồi chạy **một** truy vấn `WHERE id IN (…)`. Ghép trong bộ nhớ. 2 truy vấn: 3.2ms cho 50 bài, 22.2ms cho 1000 bài.",
        hops: [
          req("e2", "SELECT posts"),
          req("e3", "WHERE id IN (10 id)"),
          res("e1", "3.2 ms"),
        ],
        badges: { orm: "2 truy vấn" },
      },
      {
        title: "JOIN: một truy vấn",
        text: "`SELECT p.*, a.name FROM posts p JOIN authors a ON a.id = p.author_id` — CSDL ghép sẵn, ứng dụng nhận 50 dòng hoàn chỉnh trong 2.0ms (1000 bài: 21ms).",
        hops: [
          req("e2", "posts JOIN authors"),
          req("e3", "JOIN"),
          res("e1", "2.0 ms"),
        ],
        badges: { orm: "1 truy vấn" },
      },
    ],
  },
  {
    slug: "pagination",
    name: "Pagination: OFFSET vs Keyset",
    viName: "Phân trang",
    group: "design",
    intent:
      "`LIMIT/OFFSET` buộc CSDL đọc rồi vứt mọi dòng trước trang cần lấy; phân trang **keyset** nhớ khoá cuối của trang trước và seek thẳng qua chỉ mục — nhanh như nhau ở mọi trang và không lặp/sót khi dữ liệu thay đổi.",
    analogy:
      "OFFSET giống bảo người khác “đếm từ đầu tới cuốn thứ 2000 rồi đưa tôi 20 cuốn tiếp theo”. Keyset giống kẹp đánh dấu trang: lần sau mở thẳng chỗ kẹp.",
    problem:
      "Trang 1 nhanh, trang 10 000 chậm vì `OFFSET 199980` vẫn phải đọc 200 000 dòng. Thêm nữa, nếu có bài mới chèn vào đầu danh sách giữa hai lần bấm “trang sau”, mọi dòng bị đẩy xuống một vị trí: người dùng thấy lặp bài; nếu có bài bị xoá thì bị sót bài.",
    solution:
      "**Keyset (seek) pagination**: `WHERE id < :last_id ORDER BY id DESC LIMIT 20`, với `:last_id` là id cuối của trang trước (trả về cho client làm con trỏ). Chỉ mục trên cột sắp xếp cho phép nhảy thẳng tới vị trí: đọc đúng 20 dòng ở mọi độ sâu. Sắp xếp theo cột không duy nhất thì thêm cột phụ để ổn định: `WHERE (created_at, id) < (:t, :id)`. Đổi lại: không nhảy tới “trang 37” tuỳ ý — hợp với cuộn vô hạn, API cursor. OFFSET vẫn ổn cho bảng nhỏ hoặc vài trang đầu.",
    participants: [
      {
        name: "Ứng dụng",
        role: "Gửi yêu cầu trang kế tiếp (offset hoặc con trỏ).",
      },
      { name: "CSDL", role: "Thực thi ORDER BY … LIMIT." },
      { name: "Index id", role: "Cho phép seek thẳng tới khoá." },
      { name: "Dòng bị bỏ", role: "Các dòng OFFSET đọc rồi vứt đi." },
    ],
    whenToUse: [
      "Feed, cuộn vô hạn, API trả con trỏ (cursor).",
      "Bảng lớn, người dùng hoặc job đọc sâu nhiều trang.",
      "Export/đồng bộ dữ liệu theo lô.",
    ],
    pros: [
      "Chi phí như nhau ở trang 1 hay trang 50 000.",
      "Không lặp, không sót khi có chèn/xoá đồng thời.",
      "Tận dụng chỉ mục sẵn có.",
    ],
    cons: [
      "Không nhảy tới số trang bất kỳ.",
      "Phải có chỉ mục khớp đúng thứ tự sắp xếp.",
      "Sắp theo nhiều cột làm điều kiện WHERE phức tạp hơn.",
    ],
    related: ["b-tree-index", "composite-index", "n-plus-one"],
    diagram: {
      width: 1100,
      height: 410,
      zones: [],
      nodes: [
        N("app", "Ứng dụng", "client", 20, 172, { w: 130, sub: "trang sau ›" }),
        N("db", "CSDL", "service", 300, 172, {
          w: 150,
          focal: true,
          sub: "ORDER BY id DESC",
        }),
        N("idx", "Index id", "store", 620, 40, { w: 170, sub: "B+Tree" }),
        N("heap", "posts", "db", 620, 300, { w: 170, sub: "1 000 000 dòng" }),
        N("drop", "Dòng bị bỏ", "function", 920, 300, {
          w: 150,
          sub: "OFFSET vứt đi",
        }),
      ],
      edges: [
        E("e1", "app", "db"),
        E("e2", "db", "idx", "sync", { fromSide: "top" }),
        E("e3", "db", "heap", "data", { fromSide: "bottom" }),
        E("e4", "heap", "drop", "control"),
        E("e5", "idx", "heap", "data"),
      ],
    },
    flow: [
      {
        title: "Trang 1: nhanh",
        text: "`ORDER BY id DESC LIMIT 20 OFFSET 0` — đọc 20 dòng mới nhất là xong.",
        hops: [
          req("e1", "trang 1"),
          req("e3", "đọc 20 dòng"),
          res("e1", "20 dòng"),
        ],
      },
      {
        title: "Trang 100: đọc 2000 để lấy 20",
        text: "`OFFSET 1980`: CSDL không biết dòng thứ 1981 nằm ở đâu, nên phải đọc lần lượt 2000 dòng, vứt 1980 dòng đầu, trả 20 dòng cuối.",
        hops: [
          req("e1", "OFFSET 1980"),
          req("e3", "đọc 2000 dòng"),
          ev("e4", "vứt 1980"),
        ],
        badges: { drop: "1980 dòng" },
      },
      {
        title: "Trang 50 000: đọc cả bảng",
        text: "Trang cuối cần `OFFSET 999980` — đọc toàn bộ **1 000 000 dòng** để trả 20. Độ trễ tăng tuyến tính theo số trang; bot thu thập dữ liệu đọc sâu có thể làm nghẽn cả CSDL.",
        hops: [
          req("e1", "OFFSET 999980"),
          fail("e3", "đọc 1000000 dòng"),
          ev("e4", "vứt 999980"),
        ],
        badges: { drop: "999980 dòng", app: "chậm dần" },
      },
      {
        title: "Keyset: seek thẳng tới chỗ cần",
        text: "Trang trước kết thúc ở id 21, client gửi lại con trỏ đó: `WHERE id < 21 ORDER BY id DESC LIMIT 20`. Chỉ mục nhảy thẳng tới id 20 (3 trang), đọc đúng 20 dòng — y như trang 1. Kết quả giống hệt OFFSET.",
        hops: [
          req("e1", "id < 21 LIMIT 20"),
          req("e2", "seek 3 trang"),
          ev("e5", "đọc 20 dòng"),
          res("e1", "20 dòng"),
        ],
        ghost: ["drop"],
        badges: { idx: "id < 21" },
      },
      {
        title: "Có bài mới: OFFSET lặp bài",
        text: "Feed 100 bài, trang 1 hiện id 100…81. Trong lúc đọc, bài 101 được đăng. Trang 2 với `OFFSET 20` giờ bắt đầu từ **81** — bài đã xem. Keyset `id < 81` trả đúng 80…61.",
        hops: [
          req("e1", "OFFSET 20"),
          fail("e1", "81…62 (lặp 81)", true),
          res("e1", "keyset: 80…61"),
        ],
        badges: { heap: "+ bài 101" },
      },
      {
        title: "Có bài bị xoá: OFFSET sót bài",
        text: "Ngược lại, bài 95 ở trang 1 bị xoá: mọi dòng dịch lên một vị trí, `OFFSET 20` bắt đầu ở 79 — bài **80** không bao giờ được hiển thị. Keyset vẫn trả 80…61.",
        hops: [
          req("e1", "OFFSET 20"),
          fail("e1", "79…60 (sót 80)", true),
          res("e1", "keyset: 80…61"),
        ],
        badges: { heap: "− bài 95" },
      },
    ],
  },
  {
    slug: "partitioning",
    name: "Partitioning & Sharding",
    viName: "Phân vùng & phân mảnh",
    group: "design",
    intent:
      "Chia một bảng lớn thành nhiều phần theo khoá: **partition** chia trong cùng một máy để truy vấn chỉ quét phần liên quan; **shard** chia ra nhiều máy để vượt giới hạn của một máy.",
    analogy:
      "Kho hồ sơ xếp theo tháng: tìm hồ sơ tháng 3 chỉ mở một ngăn, huỷ hồ sơ năm cũ thì bê cả ngăn đi. Khi một kho không đủ chỗ, mở thêm kho ở chi nhánh khác và chia khách theo mã.",
    problem:
      "Bảng `orders` hàng trăm triệu dòng: chỉ mục quá lớn không vừa RAM, truy vấn theo tháng vẫn đụng cả bảng, xoá dữ liệu cũ bằng `DELETE` sinh hàng triệu phiên bản chết. Khi một máy hết CPU/đĩa, không thể nâng cấp mãi.",
    solution:
      "**Partitioning** (`PARTITION BY RANGE (created_at)`, LIST, HASH): bảng cha chia thành bảng con; planner **prune** — bỏ qua phân vùng mà điều kiện WHERE chắc chắn không khớp. Xoá dữ liệu cũ = `DROP`/`DETACH PARTITION`, tức thì. Truy vấn không có khoá phân vùng vẫn phải quét mọi phân vùng. **Sharding**: mỗi shard là một CSDL riêng; router định tuyến theo khoá (vd `customer_id % 4`, hoặc consistent hashing). Truy vấn có khoá shard đi tới một máy; truy vấn không có phải **scatter-gather** tới mọi máy. JOIN và giao dịch xuyên shard rất đắt — chọn khoá shard theo cách truy cập phổ biến nhất.",
    participants: [
      {
        name: "Planner / Router",
        role: "Prune phân vùng, định tuyến tới shard.",
      },
      {
        name: "Phân vùng theo tháng",
        role: "Bảng con orders_01 … orders_12 trên một máy.",
      },
      { name: "Shard 0–3", role: "4 máy, mỗi máy giữ 1/4 số khách hàng." },
    ],
    whenToUse: [
      "Dữ liệu theo thời gian, truy vấn và xoá theo khoảng thời gian: partition.",
      "Bảng quá lớn cho chỉ mục và VACUUM của một máy: partition.",
      "Một máy không chịu nổi tải ghi hoặc dung lượng: shard.",
    ],
    pros: [
      "Partition pruning giảm mạnh dữ liệu phải quét.",
      "Xoá dữ liệu cũ tức thì bằng DROP PARTITION.",
      "Sharding mở rộng gần tuyến tính theo số máy.",
    ],
    cons: [
      "Truy vấn không có khoá phân vùng/shard phải hỏi tất cả.",
      "JOIN, giao dịch, ràng buộc UNIQUE xuyên shard rất khó.",
      "Đổi khoá shard hoặc thêm shard phải di chuyển dữ liệu.",
    ],
    related: ["normalization", "query-planner", "pagination"],
    diagram: {
      width: 840,
      height: 620,
      zones: [],
      nodes: [
        N("app", "Ứng dụng", "client", 20, 278, { w: 110 }),
        N("plan", "Planner", "function", 300, 20, {
          w: 170,
          h: 216,
          focal: true,
          sub: "partition pruning",
        }),
        N("router", "Router", "function", 300, 340, {
          w: 170,
          h: 251,
          sub: "customer_id % 4",
        }),
        N("pjan", "orders_01", "db", 640, 20, { w: 180, sub: "tháng 1" }),
        N("pmar", "orders_03", "db", 640, 100, { w: 180, sub: "tháng 3" }),
        N("prest", "10 phân vùng khác", "db", 640, 180, {
          w: 180,
          sub: "100000 dòng",
        }),
        N("s0", "Shard 0", "db", 640, 340, { w: 160 }),
        N("s1", "Shard 1", "db", 640, 405, { w: 160 }),
        N("s2", "Shard 2", "db", 640, 470, { w: 160 }),
        N("s3", "Shard 3", "db", 640, 535, { w: 160 }),
      ],
      edges: [
        E("ep", "app", "plan", "sync", { fromAt: 294, toAt: 128, via: 215 }),
        E("er", "app", "router", "sync", { fromAt: 318, toAt: 465, via: 215 }),
        E("p1", "plan", "pjan", "data", { fromAt: 48, toAt: 48 }),
        E("p2", "plan", "pmar", "data", { fromAt: 128, toAt: 128 }),
        E("p3", "plan", "prest", "data", { fromAt: 208, toAt: 208 }),
        E("s0e", "router", "s0", "data", { fromAt: 368, toAt: 368 }),
        E("s1e", "router", "s1", "data", { fromAt: 433, toAt: 433 }),
        E("s2e", "router", "s2", "data", { fromAt: 498, toAt: 498 }),
        E("s3e", "router", "s3", "data", { fromAt: 563, toAt: 563 }),
      ],
    },
    flow: [
      {
        title: "Partition pruning",
        text: "`orders` 120 000 dòng chia 12 phân vùng theo tháng. `WHERE month = 3` — planner biết chỉ `orders_03` có thể khớp: quét **10 000** dòng thay vì 120 000.",
        hops: [req("ep", "month = 3"), req("p2", "chỉ quét orders_03")],
        ghost: ["router", "s0", "s1", "s2", "s3"],
        badges: { pjan: "bỏ qua", prest: "bỏ qua", pmar: "10000 dòng" },
      },
      {
        title: "Không có khoá phân vùng: quét tất cả",
        text: "`WHERE customer_id = 42` không nói gì về tháng, planner không prune được: quét cả 12 phân vùng, 120 000 dòng, để lấy 120 đơn.",
        hops: [
          req("ep", "customer_id = 42"),
          req("p1", "quét"),
          req("p2", "quét"),
          req("p3", "quét"),
        ],
        ghost: ["router", "s0", "s1", "s2", "s3"],
        badges: { plan: "không prune được" },
      },
      {
        title: "Xoá dữ liệu cũ: DROP PARTITION",
        text: "Hết hạn lưu tháng 1. `DELETE WHERE month = 1` phải xoá 10 000 dòng, sinh WAL và phiên bản chết. `DROP PARTITION orders_01` chỉ xoá một file — **0 dòng** phải đụng tới.",
        hops: [req("ep", "DROP PARTITION"), fail("p1", "xoá file")],
        ghost: ["router", "s0", "s1", "s2", "s3"],
        badges: { pjan: "đã xoá · 0 dòng" },
      },
      {
        title: "Sharding: chia ra 4 máy",
        text: "Khi một máy không đủ sức, chia theo `customer_id % 4`: mỗi shard là một CSDL riêng giữ 250 khách, đúng 30 000 đơn — tải chia đều.",
        hops: [
          req("er", "INSERT đơn"),
          ev("s0e", "% 4 = 0"),
          ev("s1e", "% 4 = 1"),
          ev("s2e", "% 4 = 2"),
          ev("s3e", "% 4 = 3"),
        ],
        ghost: ["plan", "pjan", "pmar", "prest"],
        badges: { s0: "30000", s1: "30000", s2: "30000", s3: "30000" },
      },
      {
        title: "Có khoá shard: một máy",
        text: "`WHERE customer_id = 42`: router tính 42 % 4 = 2 và chỉ hỏi **Shard 2**, nhận 120 đơn. Ba máy còn lại không hề biết có truy vấn.",
        hops: [
          req("er", "customer_id = 42"),
          req("s2e", "42 % 4 = 2"),
          res("s2e", "120 đơn"),
        ],
        ghost: ["plan", "pjan", "pmar", "prest"],
        badges: { router: "→ Shard 2" },
      },
      {
        title: "Không có khoá shard: scatter-gather",
        text: "“Doanh thu tháng 3” không chứa customer_id: router hỏi **cả 4 shard**, mỗi máy trả tổng của mình (65 / 62.5 / 65 / 62.5 triệu), router cộng lại 255 triệu — khớp bảng gốc. Truy vấn chậm bằng máy chậm nhất.",
        hops: [
          req("er", "doanh thu tháng 3"),
          res("s0e", "65 tr"),
          res("s1e", "62.5 tr"),
          res("s2e", "65 tr"),
          res("s3e", "62.5 tr"),
        ],
        ghost: ["plan", "pjan", "pmar", "prest"],
        badges: { router: "Σ = 255 tr" },
      },
    ],
  },
];
