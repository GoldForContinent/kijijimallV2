import { describe, expect, it } from "vitest";
import { normaliseImageUrl, validateImageDataUrl } from "@/lib/imageValidation";

/* A real 1x1 transparent PNG, used to prove the magic-byte check accepts a
   genuine data-URL rather than only the "data:image" prefix. */
const PNG_1PX =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z0YQAAAAASUVORK5CYII=";

describe("normaliseImageUrl", () => {
  it("keeps site-local image paths", () => {
    expect(normaliseImageUrl("/img/mama-fresh.jpg")).toBe("/img/mama-fresh.jpg");
  });

  it("keeps https images on approved hosts", () => {
    expect(normaliseImageUrl("https://images.unsplash.com/photo-1?w=800")).toBe(
      "https://images.unsplash.com/photo-1?w=800"
    );
    expect(normaliseImageUrl("https://abc123.supabase.co/storage/v1/object/public/a.jpg")).toBe(
      "https://abc123.supabase.co/storage/v1/object/public/a.jpg"
    );
  });

  it("rejects unsafe schemes, hosts and shapes", () => {
    expect(normaliseImageUrl("javascript:alert(1)")).toBeNull();
    expect(normaliseImageUrl("data:image/png;base64,AAAA")).toBeNull();
    expect(normaliseImageUrl("http://images.unsplash.com/a.jpg")).toBeNull();
    expect(normaliseImageUrl("//evil.example/a.jpg")).toBeNull();
    expect(normaliseImageUrl("/img\\..\\secret")).toBeNull();
    expect(normaliseImageUrl("https://images.unsplash.com.evil.example/a.jpg")).toBeNull();
    expect(normaliseImageUrl("https://user:pass@images.unsplash.com/a.jpg")).toBeNull();
    expect(normaliseImageUrl("not a url")).toBeNull();
    expect(normaliseImageUrl(null)).toBeNull();
    expect(normaliseImageUrl("/" + "a".repeat(3000))).toBeNull();
  });
});

describe("validateImageDataUrl", () => {
  it("accepts a real PNG data-URL", () => {
    expect(validateImageDataUrl(PNG_1PX)).toEqual({ ok: true, value: PNG_1PX });
  });

  it("rejects a non-image payload and a fake magic header", () => {
    expect(validateImageDataUrl("data:text/html;base64,PHNjcmlwdD4=").ok).toBe(false);
    expect(validateImageDataUrl("data:image/png;base64,AAAAAAAA").ok).toBe(false);
    expect(validateImageDataUrl("").ok).toBe(false);
    expect(validateImageDataUrl(null).ok).toBe(false);
  });

  it("rejects a decoded image larger than the cap", () => {
    const result = validateImageDataUrl(PNG_1PX, 4);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/too large/i);
  });
});
