import { jsonLdScript } from "@/lib/seo";

/** Renders structured data without letting page content close the script tag. */
export function JsonLd({ value }: { value: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLdScript(value) }}
    />
  );
}
