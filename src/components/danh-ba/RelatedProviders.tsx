import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, Contact } from "lucide-react";
import type { CamNangCategoryId } from "@/lib/cam-nang-types";
import { DIR_CATEGORIES, danhBaPath, dirCategoryPath, providersForCategories } from "@/lib/danh-ba";
import ProviderCard from "./ProviderCard";

/** Cuối bài cẩm nang: nhà cung cấp nói tiếng Việt thuộc các ngành liên quan tới lĩnh vực bài viết */
export default async function RelatedProviders({ camNangCategory }: { camNangCategory: CamNangCategoryId }) {
  const cats = DIR_CATEGORIES.filter((c) => c.camNang.includes(camNangCategory));
  if (!cats.length) return null;
  await connection();
  const providers = providersForCategories(cats.map((c) => c.id), 4);

  return (
    <section aria-labelledby="related-providers" className="card flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="related-providers" className="section-title flex items-center gap-2 text-base">
          <Contact className="size-4 text-accent-text" aria-hidden /> Cần người hỗ trợ bằng tiếng Việt?
        </h2>
        <Link href={danhBaPath} className="inline-flex items-center gap-1 text-xs font-semibold text-link hover:underline">
          Mở danh bạ <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      {providers.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {providers.map((p) => (
            <li key={p.id} className="flex">
              <ProviderCard p={p} />
            </li>
          ))}
        </ul>
      )}
      <nav aria-label="Ngành liên quan" className="flex flex-wrap gap-2">
        {cats.map((c) => (
          <Link key={c.id} href={dirCategoryPath(c.id)} className="chip hit-44 text-xs">
            {c.title}
          </Link>
        ))}
      </nav>
    </section>
  );
}
