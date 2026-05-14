import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1.5rem", screens: { "2xl": "1400px" } },
    extend: {
      colors: {
        bg: "hsl(var(--bg))",
        "bg-soft": "hsl(var(--bg-soft))",
        surface: "hsl(var(--surface))",
        "surface-2": "hsl(var(--surface-2))",
        foreground: "hsl(var(--foreground))",
        "foreground-soft": "hsl(var(--foreground-soft))",
        muted: "hsl(var(--muted))",
        "muted-2": "hsl(var(--muted-2))",
        hairline: "hsl(var(--hairline))",
        "hairline-2": "hsl(var(--hairline-2))",

        primary: {
          DEFAULT: "hsl(var(--primary))",
          soft: "hsl(var(--primary-soft))",
          foreground: "hsl(var(--primary-foreground))",
        },
        peach: "hsl(var(--peach))",
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          soft: "hsl(var(--secondary-soft))",
        },
        gold: "hsl(var(--gold))",
        platinum: "hsl(var(--platinum))",

        success: { DEFAULT: "hsl(var(--success))", soft: "hsl(var(--success-soft))" },
        warning: { DEFAULT: "hsl(var(--warning))", soft: "hsl(var(--warning-soft))" },
        danger: { DEFAULT: "hsl(var(--danger))", soft: "hsl(var(--danger-soft))" },
        info: { DEFAULT: "hsl(var(--info))", soft: "hsl(var(--info-soft))" },

        border: "hsl(var(--hairline))",
        input: "hsl(var(--hairline))",
        ring: "hsl(var(--primary))",
        background: "hsl(var(--bg))",
        card: { DEFAULT: "hsl(var(--surface))", foreground: "hsl(var(--foreground))" },
        popover: { DEFAULT: "hsl(var(--surface))", foreground: "hsl(var(--foreground))" },
        accent: { DEFAULT: "hsl(var(--primary-soft))", foreground: "hsl(var(--primary))" },
        destructive: { DEFAULT: "hsl(var(--danger))", foreground: "hsl(0 0% 100%)" },
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
        "2xl": "var(--radius-2xl)",
        "3xl": "var(--radius-3xl)",
        pill: "9999px",
      },
      boxShadow: {
        xs: "var(--shadow-xs)",
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        xl: "var(--shadow-xl)",
        glow: "var(--shadow-glow)",
        ring: "inset 0 0 0 1px hsl(var(--hairline))",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        // refined type scale (matches reference: H1 32, H2 24, H3 18, body 14, caption 12)
        caption: ["12px", { lineHeight: "16px", letterSpacing: "0" }],
        body: ["14px", { lineHeight: "22px" }],
        "body-lg": ["16px", { lineHeight: "26px" }],
        h3: ["18px", { lineHeight: "26px", letterSpacing: "-0.01em" }],
        h2: ["24px", { lineHeight: "32px", letterSpacing: "-0.02em" }],
        h1: ["32px", { lineHeight: "40px", letterSpacing: "-0.025em" }],
        display: ["44px", { lineHeight: "52px", letterSpacing: "-0.03em" }],
        "display-lg": ["56px", { lineHeight: "60px", letterSpacing: "-0.035em" }],
      },
      keyframes: {
        rise: {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "shimmer": {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        rise: "rise 480ms cubic-bezier(0.2,0.7,0.2,1) both",
        shimmer: "shimmer 1.6s linear infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;
