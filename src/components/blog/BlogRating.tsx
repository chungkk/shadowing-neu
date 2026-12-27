import { cookies } from "next/headers";
import RatingStars from "@/components/blog/RatingStars";
import { getCurrentUser } from "@/lib/auth";
import { READER_COOKIE, guestVoter, ratingOf, starsBy } from "@/lib/blog-ratings";

/** Mời chấm sao ở cuối bài; khách cũng chấm được */
export default async function BlogRating({ slug }: { slug: string }) {
  const user = await getCurrentUser();
  const voter = user ? `u:${user.id}` : guestVoter((await cookies()).get(READER_COOKIE)?.value);
  return <RatingStars slug={slug} mine={starsBy(slug, voter)} rating={ratingOf(slug)} />;
}
