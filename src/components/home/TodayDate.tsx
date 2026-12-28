/** "Hôm nay là Thứ Hai, 28/12/2026 · Montag, 28. Dezember" */
export default function TodayDate({ vi, de }: { vi: string; de: string }) {
  return (
    <>
      Hôm nay là {vi} <span aria-hidden>·</span>{" "}
      <span lang="de" className="whitespace-nowrap">
        {de}
      </span>
    </>
  );
}
