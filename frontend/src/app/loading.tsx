import { getTranslations } from "next-intl/server";

// Hiện khi chuyển trang trong lúc máy chủ còn đang tải dữ liệu.
export default async function Loading() {
  const t = await getTranslations("app");
  return (
    <main className="page flex flex-col items-center justify-center gap-3 py-24" role="status">
      <span className="spinner" />
      <p className="muted">{t("loading")}</p>
    </main>
  );
}
