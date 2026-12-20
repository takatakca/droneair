import { useLang } from "@/lib/i18n";

export function SkipLink({ targetId = "main-content" }: { targetId?: string }) {
  const { lang } = useLang();
  const label = lang === "fr" ? "Aller au contenu principal" : "Skip to main content";

  return (
    <a
      href={`#${targetId}`}
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-sm focus:bg-primary focus:px-4 focus:py-3 focus:font-medium focus:text-primary-foreground"
      onClick={() => {
        requestAnimationFrame(() => document.getElementById(targetId)?.focus());
      }}
    >
      {label}
    </a>
  );
}
