import kortzoLogo from "@/assets/kortzo-logo.png.asset.json";

type KortzoBrandProps = {
  tone?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  caption?: string;
  className?: string;
};

const ICON_SIZES = {
  sm: "h-8 w-8 rounded-lg",
  md: "h-9 w-9 rounded-lg",
  lg: "h-11 w-11 rounded-xl",
} as const;

const WORDMARK_SIZES = {
  sm: "text-base tracking-[0.14em]",
  md: "text-lg tracking-[0.16em]",
  lg: "text-xl tracking-[0.18em]",
} as const;

export function KortzoBrand({
  tone = "dark",
  size = "md",
  subtitle,
  caption,
  className = "",
}: KortzoBrandProps) {
  const isDark = tone === "dark";
  return (
    <div className={`flex items-center gap-3 min-w-0 ${className}`} aria-label="Kortzo">
      <img
        src={kortzoLogo.url}
        alt="Escudo Kortzo"
        className={`${ICON_SIZES[size]} shrink-0 object-cover ring-1 ${
          isDark ? "ring-brand-bronze/35" : "ring-border shadow-xs"
        }`}
      />
      <div className="min-w-0 leading-tight">
        <p
          className={`font-wordmark font-bold uppercase truncate ${WORDMARK_SIZES[size]} ${
            isDark ? "text-brand-bronze" : "text-foreground"
          }`}
        >
          KORTZO
        </p>
        {subtitle && (
          <p
            className={`text-[10px] font-semibold uppercase tracking-[0.18em] truncate mt-0.5 ${
              isDark ? "text-sidebar-bg-foreground/65" : "text-muted-foreground"
            }`}
          >
            {subtitle}
          </p>
        )}
        {caption && (
          <p
            className={`text-xs truncate mt-0.5 ${
              isDark ? "text-sidebar-bg-foreground/85" : "text-muted-foreground"
            }`}
          >
            {caption}
          </p>
        )}
      </div>
    </div>
  );
}