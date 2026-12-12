import { getTranslations } from "next-intl/server";
import { FormLoading } from "@/components/LoadingOverlay";
import { signIn, signInWithGoogle } from "../actions";

// Nội dung khung giới thiệu; chữ nằm trong messages/*.json. Có cập nhật mới thì thêm khóa vào đầu UPDATES.
const FEATURES = ["featureDictation", "featureShadowing", "featureSources"] as const;
const UPDATES = ["updatePronunciation", "updateBell", "updateAudio", "updateLoading"] as const;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [t, tApp, { error }] = await Promise.all([getTranslations("login"), getTranslations("app"), searchParams]);

  return (
    <main className="page grid content-center gap-8 lg:grid-cols-2 lg:content-stretch lg:gap-0">
      {/* Trên điện thoại khung đăng nhập lên trước để khỏi phải cuộn. */}
      <section className="order-2 flex min-w-0 flex-col justify-center gap-6 lg:order-1 lg:border-r lg:border-[var(--line)] lg:pr-12">
        <div>
          <p className="font-[family-name:var(--font-heading)] text-4xl font-semibold">
            Fluentia<span className="text-[var(--accent)]">.</span>
          </p>
          <p className="muted mt-2 text-lg">{tApp("tagline")}</p>
        </div>

        <ul className="flex flex-col gap-2">
          {FEATURES.map((k) => (
            <li key={k} className="flex gap-2">
              <span className="text-[var(--accent)]" aria-hidden>✓</span>
              <span>{t(k)}</span>
            </li>
          ))}
        </ul>

        <div className="card">
          <h2 className="mb-3">{t("updatesTitle")}</h2>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-sm">
            {UPDATES.map((k) => <li key={k}>{t(k)}</li>)}
          </ul>
        </div>
      </section>

      <section className="order-1 flex min-w-0 flex-col justify-center lg:order-2 lg:pl-12">
        <div className="mx-auto w-full max-w-sm">
        <h1 className="mb-4">{t("title")}</h1>
        <form action={signIn} className="card flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm">
            {t("username")}
            <input name="username" required autoComplete="username" autoCapitalize="none" className="field" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("password")}
            <input name="password" type="password" required autoComplete="current-password" className="field" />
          </label>
          {error && (
            <p className="msg-err text-sm">
              {error === "google_denied" ? t("googleDenied") : error === "google" ? t("googleFailed") : t("invalid")}
            </p>
          )}
          <button className="btn btn-primary">{t("submit")}</button>
          <FormLoading label={t("signingIn")} />
        </form>
        <p className="muted my-3 text-center text-sm">{t("or")}</p>
        <form action={signInWithGoogle}>
          <button className="btn w-full">{t("google")}</button>
          <FormLoading label={t("signingIn")} />
        </form>
        <p className="muted mt-4 text-sm">{t("forgot")}</p>
        </div>
      </section>
    </main>
  );
}
