import { expect, test } from "@playwright/test";

// Lái xe + Tiếng Đức: đường dẫn lạ → 404 thật (proxy.ts), như Leben in Deutschland (lid.spec.ts).
// Trang render trong <Suspense> đã gửi 200 trước khi notFound() chạy, nên phải chặn ở proxy.
// Chạy với `next dev` (crawl-guard tắt ở dev — bản production chặn trình duyệt headless).

test.describe("Lái xe — HTTP", () => {
  test("đường dẫn không tồn tại → 404 thật", async ({ request }) => {
    for (const path of ["/lai-xe/xyz", "/lai-xe/hoc/xyz", "/lai-xe/hoc/9.9", "/lai-xe/de-mau/999", "/lai-xe/de-mau/abc", "/lai-xe/thi-thu/abc", "/lai-xe/hoc/1.1/x"]) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(404);
    }
  });

  test("trang cá nhân khi chưa đăng nhập → 307 sang /login", async ({ request }) => {
    for (const path of ["/lai-xe/cau-sai", "/lai-xe/danh-dau", "/lai-xe/thong-ke", "/lai-xe/thi-thu/12"]) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(307);
      expect(res.headers().location, path).toContain(`/login?next=${encodeURIComponent(path)}`);
    }
  });

  test("các trang công khai → 200", async ({ request }) => {
    for (const path of ["/lai-xe", "/lai-xe/hoc", "/lai-xe/hoc/grund", "/lai-xe/hoc/1.1", "/lai-xe/hoc/1.1.01", "/lai-xe/de-mau/1", "/lai-xe/thi-thu", "/lai-xe/hang", "/lai-xe/cai-dat"]) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(200);
    }
  });
});

test.describe("Tiếng Đức — HTTP", () => {
  test("bài / kênh / trình độ không tồn tại → 404 thật", async ({ request }) => {
    for (const path of ["/tieng-duc/khong-co-bai-nay", "/tieng-duc/kenh/khong-co-kenh-nay", "/tieng-duc/trinh-do/x9", "/tieng-duc/trinh-do"]) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(404);
    }
  });

  test("trình độ hợp lệ → 200", async ({ request }) => {
    for (const path of ["/tieng-duc", "/tieng-duc/trinh-do/a1", "/tieng-duc/trinh-do/b1"]) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(200);
    }
  });
});
