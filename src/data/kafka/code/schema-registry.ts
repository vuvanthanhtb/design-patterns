/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ schema-registry (TypeScript + Java) và output đã chạy thật.
export const schemaRegistry = {
  javaFile: "SchemaRegistryDemo.java",
  tsOutput: [
    "v1 {id, amount}: OK → version 1, id=1",
    'v2 + currency (default "VND"): OK → version 2, id=2',
    'v3 + coupon (không default): 409 KHÔNG TƯƠNG THÍCH: trường mới "coupon" thiếu default',
    'v3 amount: int → string: 409 KHÔNG TƯƠNG THÍCH: "amount" đổi kiểu int → string',
    "bản ghi cũ: header 00 00 00 00 01 + {id, amount}",
    "bản ghi mới: header 00 00 00 00 02 + {id, amount, currency}",
    "consumer dùng v2 đọc bản ghi cũ: id=order-1, amount=250000, currency=VND",
  ],
  javaOutput: [
    "v1 {id, amount}: OK → version 1, id=1",
    'v2 + currency (default "VND"): OK → version 2, id=2',
    'v3 + coupon (không default): 409 KHÔNG TƯƠNG THÍCH: trường mới "coupon" thiếu default',
    'v3 amount: int → string: 409 KHÔNG TƯƠNG THÍCH: "amount" đổi kiểu int → string',
    "bản ghi cũ: header 00 00 00 00 01 + {id, amount}",
    "bản ghi mới: header 00 00 00 00 02 + {id, amount, currency}",
    "consumer dùng v2 đọc bản ghi cũ: id=order-1, amount=250000, currency=VND",
  ],
  typescript: `/**
 * Schema Registry: producer đăng ký schema, nhận về id; mỗi bản ghi chỉ mang id (5 byte đầu),
 * không mang cả schema. Registry chặn thay đổi phá vỡ tương thích (mặc định BACKWARD:
 * consumer dùng schema MỚI phải đọc được dữ liệu ghi bằng schema CŨ).
 */
interface Field {
  name: string;
  type: string;
  default?: string;
}

class Registry {
  schemas: Field[][] = [];
  versions: number[] = []; // id của các phiên bản trong subject "orders-value"

  register(fields: Field[]): string {
    if (this.versions.length) {
      const latest = this.schemas[this.versions[this.versions.length - 1] - 1];
      const err = backwardError(latest, fields);
      if (err) return \`409 KHÔNG TƯƠNG THÍCH: \${err}\`;
    }
    this.schemas.push(fields);
    this.versions.push(this.schemas.length);
    return \`OK → version \${this.versions.length}, id=\${this.schemas.length}\`;
  }
}

/** BACKWARD: trường mới phải có default; trường giữ lại không được đổi kiểu. */
function backwardError(old: Field[], next: Field[]): string | null {
  for (const f of next) {
    const prev = old.find((o) => o.name === f.name);
    if (!prev && f.default === undefined) return \`trường mới "\${f.name}" thiếu default\`;
    if (prev && prev.type !== f.type) return \`"\${f.name}" đổi kiểu \${prev.type} → \${f.type}\`;
  }
  return null;
}

/** Wire format: [magic 0][schema id 4 byte][dữ liệu]. */
function header(id: number): string {
  const bytes = [0, (id >>> 24) & 255, (id >>> 16) & 255, (id >>> 8) & 255, id & 255];
  return bytes.map((b) => b.toString(16).padStart(2, "0")).join(" ");
}

/** Consumer đọc bản ghi cũ bằng schema mới: trường thiếu lấy default. */
function read(data: Record<string, string>, reader: Field[]): string {
  return reader.map((f) => \`\${f.name}=\${data[f.name] ?? f.default}\`).join(", ");
}

const reg = new Registry();
const v1: Field[] = [
  { name: "id", type: "string" },
  { name: "amount", type: "int" },
];
const v2: Field[] = [...v1, { name: "currency", type: "string", default: "VND" }];
console.log(\`v1 {id, amount}: \${reg.register(v1)}\`);
console.log(\`v2 + currency (default "VND"): \${reg.register(v2)}\`);
console.log(\`v3 + coupon (không default): \${reg.register([...v2, { name: "coupon", type: "string" }])}\`);
console.log(\`v3 amount: int → string: \${reg.register([{ name: "id", type: "string" }, { name: "amount", type: "string" }, v2[2]])}\`);

const oldRecord = { id: "order-1", amount: "250000" };
console.log(\`bản ghi cũ: header \${header(1)} + {id, amount}\`);
console.log(\`bản ghi mới: header \${header(2)} + {id, amount, currency}\`);
console.log(\`consumer dùng v2 đọc bản ghi cũ: \${read(oldRecord, v2)}\`);`,
  java: `import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

public class SchemaRegistryDemo {
    /**
     * Schema Registry: producer đăng ký schema, nhận về id; mỗi bản ghi chỉ mang id (5 byte đầu),
     * không mang cả schema. Registry chặn thay đổi phá vỡ tương thích (mặc định BACKWARD:
     * consumer dùng schema MỚI phải đọc được dữ liệu ghi bằng schema CŨ).
     */
    record Field(String name, String type, String defaultValue) {
        Field(String name, String type) {
            this(name, type, null);
        }
    }

    static class Registry {
        final List<List<Field>> schemas = new ArrayList<>();
        final List<Integer> versions = new ArrayList<>(); // id của các phiên bản trong subject "orders-value"

        String register(List<Field> fields) {
            if (!versions.isEmpty()) {
                List<Field> latest = schemas.get(versions.get(versions.size() - 1) - 1);
                String err = backwardError(latest, fields);
                if (err != null) return "409 KHÔNG TƯƠNG THÍCH: " + err;
            }
            schemas.add(fields);
            versions.add(schemas.size());
            return "OK → version " + versions.size() + ", id=" + schemas.size();
        }
    }

    /** BACKWARD: trường mới phải có default; trường giữ lại không được đổi kiểu. */
    static String backwardError(List<Field> old, List<Field> next) {
        for (Field f : next) {
            Field prev = old.stream().filter(o -> o.name().equals(f.name())).findFirst().orElse(null);
            if (prev == null && f.defaultValue() == null) return "trường mới \\"" + f.name() + "\\" thiếu default";
            if (prev != null && !prev.type().equals(f.type()))
                return "\\"" + f.name() + "\\" đổi kiểu " + prev.type() + " → " + f.type();
        }
        return null;
    }

    /** Wire format: [magic 0][schema id 4 byte][dữ liệu]. */
    static String header(int id) {
        int[] bytes = {0, (id >>> 24) & 255, (id >>> 16) & 255, (id >>> 8) & 255, id & 255};
        List<String> hex = new ArrayList<>();
        for (int b : bytes) hex.add(String.format("%02x", b));
        return String.join(" ", hex);
    }

    /** Consumer đọc bản ghi cũ bằng schema mới: trường thiếu lấy default. */
    static String read(Map<String, String> data, List<Field> reader) {
        return reader.stream()
            .map(f -> f.name() + "=" + data.getOrDefault(f.name(), f.defaultValue()))
            .collect(Collectors.joining(", "));
    }

    public static void main(String[] args) {
        Registry reg = new Registry();
        List<Field> v1 = List.of(new Field("id", "string"), new Field("amount", "int"));
        List<Field> v2 = new ArrayList<>(v1);
        v2.add(new Field("currency", "string", "VND"));
        System.out.println("v1 {id, amount}: " + reg.register(v1));
        System.out.println("v2 + currency (default \\"VND\\"): " + reg.register(v2));
        List<Field> v3a = new ArrayList<>(v2);
        v3a.add(new Field("coupon", "string"));
        System.out.println("v3 + coupon (không default): " + reg.register(v3a));
        List<Field> v3b = List.of(new Field("id", "string"), new Field("amount", "string"), v2.get(2));
        System.out.println("v3 amount: int → string: " + reg.register(v3b));

        Map<String, String> oldRecord = Map.of("id", "order-1", "amount", "250000");
        System.out.println("bản ghi cũ: header " + header(1) + " + {id, amount}");
        System.out.println("bản ghi mới: header " + header(2) + " + {id, amount, currency}");
        System.out.println("consumer dùng v2 đọc bản ghi cũ: " + read(oldRecord, v2));
    }
}`,
};
