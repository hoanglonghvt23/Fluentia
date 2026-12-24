import { getTranslations } from "next-intl/server";
import { FormLoading } from "@/components/LoadingOverlay";
import { signIn, signInWithGoogle } from "../actions";

// Nội dung khung giới thiệu; chữ nằm trong messages/*.json. Có cập nhật mới thì thêm khóa vào đầu UPDATES.
const FEATURES = ["featureDictation", "featureShadowing", "featureSources"] as const;
const STEPS = ["step1", "step2", "step3"] as const;
const UPDATES = ["updateSpeed", "updatePronunciation", "updateBell", "updateAudio", "updateLoading"] as const;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [t, tApp, { error }] = await Promise.all([getTranslations("login"), getTranslations("app"), searchParams]);

  return (
    <main className="page grid content-center gap-8 lg:grid-cols-2 lg:content-stretch lg:gap-0 lg:!py-6">
      {/* Trên điện thoại khung đăng nhập lên trước để khỏi phải cuộn. */}
      <section className="order-2 flex min-w-0 flex-col gap-4 lg:order-1 lg:border-r lg:border-[var(--line)] lg:pr-8">
        <div>
          <p className="font-[family-name:var(--font-heading)] text-5xl font-semibold xl:text-6xl">
            Fluentia<span className="text-[var(--accent)]">.</span>
          </p>
          <p className="muted mt-2 text-xl">{tApp("tagline")}</p>
        </div>

        <ul className="grid gap-3 xl:grid-cols-3">
          {FEATURES.map((k) => (
            <li key={k} className="card !border-[var(--accent)] bg-[var(--accent-soft)] leading-relaxed">{t(k)}</li>
          ))}
        </ul>

        <div className="card">
          <h2 className="mb-3">{t("stepsTitle")}</h2>
          <ol className="grid gap-3 sm:grid-cols-3">
            {STEPS.map((k, i) => (
              <li key={k} className="flex gap-2 sm:flex-col">
                <span className="font-[family-name:var(--font-heading)] text-3xl font-semibold text-[var(--accent)]">{i + 1}</span>
                <span>{t(k)}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Khối cuối giãn hết phần còn lại để khung trái cao bằng cả trang. */}
        <div className="card flex flex-1 flex-col">
          <h2 className="mb-3">{t("updatesTitle")}</h2>
          <ul className="flex flex-1 flex-col justify-between gap-3">
            {UPDATES.map((k) => (
              <li key={k} className="flex flex-1 items-center gap-3 border-t border-[var(--line)] pt-3">
                <span className="text-[var(--accent)]" aria-hidden>●</span>
                <span>{t(k)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="order-1 flex min-w-0 flex-col justify-center lg:order-2 lg:pl-8">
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
