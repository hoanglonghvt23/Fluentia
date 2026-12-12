import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { addAllowedEmail, createUser, removeAllowedEmail, resetPassword } from "./actions";

// Email nhắc tải bài đang tạm khóa. Bật lại: đổi thành true và đặt biến EMAIL_REMINDER=on trên GitHub (xem worker.yml).
const EMAIL_REMINDER: boolean = false;

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const me = await getCurrentUser();
  if (me?.role !== "admin") redirect("/");

  const [t, { msg }] = await Promise.all([getTranslations("admin"), searchParams]);
  // Thiếu biến môi trường (thường là SUPABASE_SECRET_KEY trên Vercel) hoặc thiếu bảng thì báo rõ thay vì làm sập cả trang.
  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (e) {
    return (
      <main className="page">
        <h1 className="mb-4">{t("title")}</h1>
        <p className="msg-err">{t("loadFailed")}</p>
        <p className="muted mt-2 text-sm">{e instanceof Error ? e.message : String(e)}</p>
      </main>
    );
  }
  const [{ data: users, error: usersErr }, { data: allowed, error: allowedErr }] = await Promise.all([
    admin.from("profiles").select("id, username, role").order("created_at"),
    admin.from("allowed_emails").select("email").order("created_at"),
  ]);
  const loadError = usersErr?.message ?? allowedErr?.message;

  const input = "field";
  const btn = "btn btn-primary";

  return (
    <main className="page">
      <h1 className="mb-4">{t("title")}</h1>
      {loadError && (
        <div className="mb-4">
          <p className="msg-err">{t("loadFailed")}</p>
          <p className="muted mt-1 text-sm">{loadError}</p>
        </div>
      )}
      {msg && (
        <p className={`mb-4 text-sm ${msg.startsWith("ok") ? "msg-ok" : "msg-err"}`}>
          {t.has(msg) ? t(msg) : ""}
        </p>
      )}

      {EMAIL_REMINDER && <p className="card mb-6 text-sm">{t("emailNote")}</p>}

      <div className="grid items-start gap-8 lg:grid-cols-2">
      <section>
      <h2 className="mb-3">{t("create")}</h2>
      <form action={createUser} className="card mb-2 flex flex-col gap-3 sm:flex-row">
        <input name="username" placeholder="username" required autoCapitalize="none" className={`${input} flex-1`} />
        <input name="password" type="password" placeholder="password" required autoComplete="new-password" className={`${input} flex-1`} />
        <button className={btn}>{t("save")}</button>
      </form>
      <p className="muted text-xs">{t("hint")}</p>

      <h2 className="mb-3 mt-8">{t("googleEmails")}</h2>
      <form action={addAllowedEmail} className="card mb-2 flex flex-col gap-3 sm:flex-row">
        <input name="email" type="email" placeholder="name@gmail.com" required autoCapitalize="none" className={`${input} flex-1`} />
        <button className={btn}>{t("save")}</button>
      </form>
      <p className="muted mb-3 text-xs">{t("googleHint")}</p>
      <ul className="flex flex-col gap-2">
        {allowed?.map((a) => (
          <li key={a.email} className="card flex items-center justify-between gap-3">
            <span className="break-all text-sm">{a.email}</span>
            <form action={removeAllowedEmail}>
              <input type="hidden" name="email" value={a.email} />
              <button className="btn">{t("remove")}</button>
            </form>
          </li>
        ))}
      </ul>
      </section>

      <section>
      <h2 className="mb-3">{t("users")}</h2>
      <ul className="flex flex-col gap-3">
        {users?.map((u) => (
          <li key={u.id} className="card">
            <p className="mb-2 font-medium">{u.username} <span className="muted text-xs">({u.role})</span></p>
            <form action={resetPassword} className="flex flex-col gap-3 sm:flex-row">
              <input type="hidden" name="id" value={u.id} />
              <input name="password" type="password" placeholder={t("newPassword")} required autoComplete="new-password" className={`${input} flex-1`} />
              <button className={btn}>{t("reset")}</button>
            </form>
          </li>
        ))}
      </ul>
      </section>
      </div>
    </main>
  );
}
