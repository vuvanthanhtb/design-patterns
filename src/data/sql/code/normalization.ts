/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ normalization (TypeScript + Java) và output đã chạy thật.
export const normalization = {
  javaFile: "NormalizationDemo.java",
  tsOutput: [
    "Bảng phẳng orders_flat: 6 dòng · email: 6 bản sao cho 3 giá trị · giá: 6 bản sao cho 3 giá trị",
    "Update anomaly: sửa 1/3 dòng của An → An có 2 email: an.new@mail.vn, an@mail.vn",
    "Delete anomaly: xoá đơn 5 → còn biết 2/3 khách (mất Chi)",
    "Insert anomaly: chưa thể thêm sản phẩm 'Tẩy' khi chưa có đơn nào mua nó",
    "3NF: customers(3) · products(4) · orders(6, chỉ giữ customer_id, product_id, qty)",
    "Đổi email An: UPDATE 1 dòng → cả 3 đơn đều thấy an.new@mail.vn",
    "orders JOIN customers JOIN products → 6 dòng, doanh thu 107000 (khớp bảng phẳng: true)",
  ],
  javaOutput: [
    "Bảng phẳng orders_flat: 6 dòng · email: 6 bản sao cho 3 giá trị · giá: 6 bản sao cho 3 giá trị",
    "Update anomaly: sửa 1/3 dòng của An → An có 2 email: an.new@mail.vn, an@mail.vn",
    "Delete anomaly: xoá đơn 5 → còn biết 2/3 khách (mất Chi)",
    "Insert anomaly: chưa thể thêm sản phẩm 'Tẩy' khi chưa có đơn nào mua nó",
    "3NF: customers(3) · products(4) · orders(6, chỉ giữ customer_id, product_id, qty)",
    "Đổi email An: UPDATE 1 dòng → cả 3 đơn đều thấy an.new@mail.vn",
    "orders JOIN customers JOIN products → 6 dòng, doanh thu 107000 (khớp bảng phẳng: true)",
  ],
  typescript: `/** Một bảng "phẳng" chứa mọi thứ → tách thành 3 bảng ở dạng chuẩn 3 (3NF). */
type Flat = {
  orderId: number;
  customer: string;
  email: string;
  product: string;
  price: number;
  qty: number;
};
const flat: Flat[] = [
  {
    orderId: 1,
    customer: "An",
    email: "an@mail.vn",
    product: "Bút",
    price: 5000,
    qty: 2,
  },
  {
    orderId: 2,
    customer: "An",
    email: "an@mail.vn",
    product: "Vở",
    price: 12000,
    qty: 1,
  },
  {
    orderId: 3,
    customer: "Bình",
    email: "binh@mail.vn",
    product: "Bút",
    price: 5000,
    qty: 5,
  },
  {
    orderId: 4,
    customer: "An",
    email: "an@mail.vn",
    product: "Thước",
    price: 8000,
    qty: 1,
  },
  {
    orderId: 5,
    customer: "Chi",
    email: "chi@mail.vn",
    product: "Vở",
    price: 12000,
    qty: 3,
  },
  {
    orderId: 6,
    customer: "Bình",
    email: "binh@mail.vn",
    product: "Thước",
    price: 8000,
    qty: 2,
  },
];
const copies = (rows: Flat[], col: "email" | "price") =>
  rows.length + \` bản sao cho \${new Set(rows.map((r) => r[col])).size} giá trị\`;
console.log(
  \`Bảng phẳng orders_flat: \${flat.length} dòng · email: \${copies(flat, "email")} · giá: \${copies(flat, "price")}\`,
);

// Bất thường khi cập nhật: An đổi email nhưng câu UPDATE chỉ sửa một dòng
const broken = flat.map((r) => ({ ...r }));
broken.find((r) => r.customer === "An")!.email = "an.new@mail.vn";
const anEmails = new Set(
  broken.filter((r) => r.customer === "An").map((r) => r.email),
);
console.log(
  \`Update anomaly: sửa 1/\${flat.filter((r) => r.customer === "An").length} dòng của An → An có \${anEmails.size} email: \${[...anEmails].join(", ")}\`,
);
// Bất thường khi xoá: huỷ đơn 5 làm mất luôn khách Chi
const afterDelete = flat.filter((r) => r.orderId !== 5);
console.log(
  \`Delete anomaly: xoá đơn 5 → còn biết \${new Set(afterDelete.map((r) => r.customer)).size}/3 khách (mất Chi)\`,
);
console.log(
  "Insert anomaly: chưa thể thêm sản phẩm 'Tẩy' khi chưa có đơn nào mua nó",
);

// Tách bảng: mỗi sự thật chỉ nằm ở một chỗ, liên kết bằng khoá ngoại
const customers = [...new Set(flat.map((r) => r.customer))].map((name, i) => ({
  id: i + 1,
  name,
  email: flat.find((r) => r.customer === name)!.email,
}));
const products = [...new Set(flat.map((r) => r.product))].map((name, i) => ({
  id: i + 1,
  name,
  price: flat.find((r) => r.product === name)!.price,
}));
const orders = flat.map((r) => ({
  id: r.orderId,
  customerId: customers.find((c) => c.name === r.customer)!.id,
  productId: products.find((p) => p.name === r.product)!.id,
  qty: r.qty,
}));
products.push({ id: products.length + 1, name: "Tẩy", price: 3000 }); // giờ thêm được
console.log(
  \`3NF: customers(\${customers.length}) · products(\${products.length}) · orders(\${orders.length}, chỉ giữ customer_id, product_id, qty)\`,
);

customers[0].email = "an.new@mail.vn"; // đổi email: đúng 1 dòng
// JOIN để dựng lại bảng phẳng khi cần đọc
const joined = orders.map((o) => {
  const c = customers.find((x) => x.id === o.customerId)!;
  const p = products.find((x) => x.id === o.productId)!;
  return {
    orderId: o.id,
    customer: c.name,
    email: c.email,
    product: p.name,
    price: p.price,
    qty: o.qty,
  };
});
const anAfter = new Set(
  joined.filter((r) => r.customer === "An").map((r) => r.email),
);
console.log(
  \`Đổi email An: UPDATE 1 dòng → cả \${joined.filter((r) => r.customer === "An").length} đơn đều thấy \${[...anAfter].join(", ")}\`,
);
const total = joined.reduce((s, r) => s + r.price * r.qty, 0);
console.log(
  \`orders JOIN customers JOIN products → \${joined.length} dòng, doanh thu \${total} (khớp bảng phẳng: \${total === flat.reduce((s, r) => s + r.price * r.qty, 0)})\`,
);`,
  java: `import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

public class NormalizationDemo {
    /** Một bảng "phẳng" chứa mọi thứ → tách thành 3 bảng ở dạng chuẩn 3 (3NF). */
    record Flat(int orderId, String customer, String email, String product, int price, int qty) {
        Flat withEmail(String e) { return new Flat(orderId, customer, e, product, price, qty); }
    }
    static final class Customer {
        final int id; final String name; String email;
        Customer(int id, String name, String email) { this.id = id; this.name = name; this.email = email; }
    }
    record Product(int id, String name, int price) {}
    record Order(int id, int customerId, int productId, int qty) {}

    static String copies(List<Flat> rows, Function<Flat, Object> col) {
        return rows.size() + " bản sao cho " + rows.stream().map(col).distinct().count() + " giá trị";
    }

    public static void main(String[] args) {
        List<Flat> flat = List.of(
            new Flat(1, "An", "an@mail.vn", "Bút", 5000, 2),
            new Flat(2, "An", "an@mail.vn", "Vở", 12000, 1),
            new Flat(3, "Bình", "binh@mail.vn", "Bút", 5000, 5),
            new Flat(4, "An", "an@mail.vn", "Thước", 8000, 1),
            new Flat(5, "Chi", "chi@mail.vn", "Vở", 12000, 3),
            new Flat(6, "Bình", "binh@mail.vn", "Thước", 8000, 2));
        System.out.println("Bảng phẳng orders_flat: " + flat.size() + " dòng · email: " + copies(flat, Flat::email) + " · giá: " + copies(flat, Flat::price));

        // Bất thường khi cập nhật: An đổi email nhưng câu UPDATE chỉ sửa một dòng
        List<Flat> broken = new ArrayList<>(flat);
        for (int i = 0; i < broken.size(); i++) {
            if (broken.get(i).customer().equals("An")) { broken.set(i, broken.get(i).withEmail("an.new@mail.vn")); break; }
        }
        Set<String> anEmails = broken.stream().filter(r -> r.customer().equals("An")).map(Flat::email).collect(Collectors.toCollection(LinkedHashSet::new));
        long anRows = flat.stream().filter(r -> r.customer().equals("An")).count();
        System.out.println("Update anomaly: sửa 1/" + anRows + " dòng của An → An có " + anEmails.size() + " email: " + String.join(", ", anEmails));
        // Bất thường khi xoá: huỷ đơn 5 làm mất luôn khách Chi
        long known = flat.stream().filter(r -> r.orderId() != 5).map(Flat::customer).distinct().count();
        System.out.println("Delete anomaly: xoá đơn 5 → còn biết " + known + "/3 khách (mất Chi)");
        System.out.println("Insert anomaly: chưa thể thêm sản phẩm 'Tẩy' khi chưa có đơn nào mua nó");

        // Tách bảng: mỗi sự thật chỉ nằm ở một chỗ, liên kết bằng khoá ngoại
        List<Customer> customers = new ArrayList<>();
        for (String name : flat.stream().map(Flat::customer).distinct().toList()) {
            String email = flat.stream().filter(r -> r.customer().equals(name)).findFirst().orElseThrow().email();
            customers.add(new Customer(customers.size() + 1, name, email));
        }
        List<Product> products = new ArrayList<>();
        for (String name : flat.stream().map(Flat::product).distinct().toList()) {
            int price = flat.stream().filter(r -> r.product().equals(name)).findFirst().orElseThrow().price();
            products.add(new Product(products.size() + 1, name, price));
        }
        List<Order> orders = flat.stream().map(r -> new Order(r.orderId(),
            customers.stream().filter(c -> c.name.equals(r.customer())).findFirst().orElseThrow().id,
            products.stream().filter(p -> p.name().equals(r.product())).findFirst().orElseThrow().id(),
            r.qty())).toList();
        products.add(new Product(products.size() + 1, "Tẩy", 3000)); // giờ thêm được
        System.out.println("3NF: customers(" + customers.size() + ") · products(" + products.size() + ") · orders(" + orders.size()
            + ", chỉ giữ customer_id, product_id, qty)");

        customers.get(0).email = "an.new@mail.vn"; // đổi email: đúng 1 dòng
        // JOIN để dựng lại bảng phẳng khi cần đọc
        List<Flat> joined = orders.stream().map(o -> {
            Customer c = customers.stream().filter(x -> x.id == o.customerId()).findFirst().orElseThrow();
            Product p = products.stream().filter(x -> x.id() == o.productId()).findFirst().orElseThrow();
            return new Flat(o.id(), c.name, c.email, p.name(), p.price(), o.qty());
        }).toList();
        List<Flat> anJoined = joined.stream().filter(r -> r.customer().equals("An")).toList();
        Set<String> anAfter = anJoined.stream().map(Flat::email).collect(Collectors.toCollection(LinkedHashSet::new));
        System.out.println("Đổi email An: UPDATE 1 dòng → cả " + anJoined.size() + " đơn đều thấy " + String.join(", ", anAfter));
        int total = joined.stream().mapToInt(r -> r.price() * r.qty()).sum();
        int flatTotal = flat.stream().mapToInt(r -> r.price() * r.qty()).sum();
        System.out.println("orders JOIN customers JOIN products → " + joined.size() + " dòng, doanh thu " + total + " (khớp bảng phẳng: " + (total == flatTotal) + ")");
    }
}`,
};
