import { getFormatter, getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { NotificationBell, type Notice } from "./NotificationBell";

const WORKER_WAIT_MS = 5 * 60_000; // giống LessonNotifier: chờ quá 5 phút thì nghi worker đang tắt
const waitedTooLong = (iso: string) => Date.now() - Date.parse(iso) > WORKER_WAIT_MS;

// Gom các thông báo hệ thống đang còn hiệu lực từ dữ liệu sẵn có; hết nguyên nhân thì tự biến mất.
export async function Notifications() {
  const [t, format, supabase] = await Promise.all([getTranslations("bell"), getFormatter(), createClient()]);
  const [{ data: storage }, { data: lessons }] = await Promise.all([
    supabase.from("storage_notice").select("deadline_at").maybeSingle(),
    supabase.from("lessons").select("id, title, status, created_at").neq("status", "ready").order("created_at", { ascending: false }),
  ]);

  const notices: Notice[] = [];
  if (storage?.deadline_at) {
    const date = format.dateTime(new Date(storage.deadline_at), { dateStyle: "medium", timeStyle: "short" });
    notices.push({ id: "storage", tone: "warn", text: t("storage", { date }), href: "/" });
  }
  for (const l of lessons ?? []) {
    const stuck = l.status === "queued" && waitedTooLong(l.created_at);
    const key = l.status === "error" ? "failed" : stuck ? "stuck" : "processing";
    notices.push({ id: l.id, tone: key === "processing" ? "info" : "warn", text: t(key, { title: l.title }), href: `/lessons/${l.id}` });
  }

  return <NotificationBell notices={notices} labels={{ title: t("title"), empty: t("empty") }} />;
}
