import tailwindcssAnimate from "tailwindcss-animate";
import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

const config: Config = {
  darkMode: 'class',
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Theme-aware colors using CSS variables
        bg: 'rgb(var(--color-bg) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        text: {
          DEFAULT: 'rgb(var(--color-text) / <alpha-value>)',
          secondary: 'rgb(var(--color-text-secondary) / <alpha-value>)',
          // Tertiary (text-text-tertiary): the dimmest text that still passes
          // WCAG AA 4.5:1 on the window in both themes. Use it instead of
          // opacity-50 or /50 alpha text, which measures 2.2-3.1:1.
          tertiary: 'rgb(var(--color-text-tertiary) / <alpha-value>)',
        },
        // Accent: text and rings. accent-fill is for filled controls, with
        // on-accent ink on top (light mode needs both: dark amber text,
        // bright amber fills).
        accent: {
          DEFAULT: 'rgb(var(--color-accent) / <alpha-value>)',
          fill: 'rgb(var(--color-accent-fill) / <alpha-value>)',
        },
        'on-accent': 'rgb(var(--color-on-accent) / <alpha-value>)',
        success: 'rgb(var(--color-success) / <alpha-value>)',
        window: 'rgb(var(--color-window) / <alpha-value>)',
        'on-wall': 'rgb(var(--on-wall) / <alpha-value>)',
        border: 'rgb(var(--color-border) / <alpha-value>)',
        
        // Legacy brand colors (keep for compatibility)
        brand: {
          orange: '#f54e00',
          yellow: '#f9e71e', 
          pink: '#ff6b93',
          blue: '#345eeb',
          purple: '#9333ea',
          green: '#00b14f'
        },
        
        // shadcn compatibility
        background: 'rgb(var(--background) / <alpha-value>)',
        foreground: 'rgb(var(--foreground) / <alpha-value>)',
        card: {
          DEFAULT: 'rgb(var(--card) / <alpha-value>)',
          foreground: 'rgb(var(--card-foreground) / <alpha-value>)',
        },
        primary: {
          DEFAULT: 'rgb(var(--primary) / <alpha-value>)',
          foreground: 'rgb(var(--primary-foreground) / <alpha-value>)',
        },
        secondary: {
          DEFAULT: 'rgb(var(--secondary) / <alpha-value>)',
          foreground: 'rgb(var(--secondary-foreground) / <alpha-value>)',
        },
        muted: {
          DEFAULT: 'rgb(var(--muted) / <alpha-value>)',
          foreground: 'rgb(var(--muted-foreground) / <alpha-value>)',
        },
        destructive: {
          DEFAULT: 'rgb(var(--destructive) / <alpha-value>)',
          foreground: 'rgb(var(--destructive-foreground) / <alpha-value>)',
        },
        ring: 'rgb(var(--ring) / <alpha-value>)',
      },
      
      backdropBlur: {
        subtle: 'var(--glass-blur-subtle)',
        medium: 'var(--glass-blur-medium)',
        heavy: 'var(--glass-blur-heavy)',
        extreme: 'var(--glass-blur-extreme)',
      },
      
      boxShadow: {
        'glass-sm': 'var(--shadow-sm)',
        'glass-md': 'var(--shadow-md)',
        'glass-lg': 'var(--shadow-lg)',
        'glass-xl': 'var(--shadow-xl)',
        window: 'var(--shadow-window)',
        'window-inactive': 'var(--shadow-window-inactive)',
      },
      
      // Mona Sans everywhere (sans, serif and display all resolve to it; the
      // display face is the wide cut via .font-display). Mono is for Terminal
      // and code only.
      fontFamily: {
        sans: ['var(--font-ui)', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        serif: ['var(--font-ui)', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['var(--font-ui)', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['var(--font-geist-mono)', 'SF Mono', 'Monaco', 'Consolas', 'monospace'],
      },

      // The seven sizes (globals.css :root). Tailwind's stock steps are
      // remapped onto them so no class can render an off-scale size.
      fontSize: {
        caption: ['var(--text-caption)', { lineHeight: 'var(--leading-caption)', letterSpacing: '0.01em' }],
        ui:      ['var(--text-ui)',      { lineHeight: 'var(--leading-ui)' }],
        body:    ['var(--text-body)',    { lineHeight: 'var(--leading-body)' }],
        lead:    ['var(--text-lead)',    { lineHeight: 'var(--leading-lead)', letterSpacing: '-0.005em' }],
        title:   ['var(--text-title)',   { lineHeight: 'var(--leading-title)', letterSpacing: '-0.012em' }],
        head:    ['var(--text-head)',    { lineHeight: 'var(--leading-head)', letterSpacing: '-0.018em' }],
        name:    ['var(--text-name)',    { lineHeight: 'var(--leading-name)', letterSpacing: '-0.022em' }],
        xs:   ['var(--text-caption)', { lineHeight: 'var(--leading-caption)' }],
        sm:   ['var(--text-ui)',      { lineHeight: 'var(--leading-ui)' }],
        base: ['var(--text-body)',    { lineHeight: 'var(--leading-body)' }],
        lg:   ['var(--text-lead)',    { lineHeight: 'var(--leading-lead)' }],
        xl:   ['var(--text-lead)',    { lineHeight: 'var(--leading-lead)' }],
        '2xl': ['var(--text-title)',  { lineHeight: 'var(--leading-title)' }],
        '3xl': ['var(--text-head)',   { lineHeight: 'var(--leading-head)' }],
        '4xl': ['var(--text-head)',   { lineHeight: 'var(--leading-head)' }],
        '5xl': ['var(--text-name)',   { lineHeight: 'var(--leading-name)' }],
        '6xl': ['var(--text-name)',   { lineHeight: 'var(--leading-name)' }],
        '7xl': ['var(--text-name)',   { lineHeight: 'var(--leading-name)' }],
        '8xl': ['var(--text-name)',   { lineHeight: 'var(--leading-name)' }],
        '9xl': ['var(--text-name)',   { lineHeight: 'var(--leading-name)' }],
      },

      // Motion: one curve and three durations (globals.css --ease-out and
      // --dur-*, lib/motion.ts). The stock steps are remapped onto them so no
      // class can pick an off-system timing.
      transitionTimingFunction: {
        DEFAULT: 'var(--ease-out)',
        out: 'var(--ease-out)',
      },
      transitionDuration: {
        DEFAULT: 'var(--dur-fast)',
        fast: 'var(--dur-fast)',
        base: 'var(--dur-base)',
        slow: 'var(--dur-slow)',
        '75': 'var(--dur-fast)',
        '100': 'var(--dur-fast)',
        '150': 'var(--dur-fast)',
        '200': 'var(--dur-base)',
        '300': 'var(--dur-base)',
        '500': 'var(--dur-slow)',
        '700': 'var(--dur-slow)',
      },

      animation: {
        'fade-in': 'fadeIn var(--dur-base) var(--ease-out)',
        'slide-up': 'slideUp var(--dur-slow) var(--ease-out)',
        'scale-in': 'scaleIn var(--dur-base) var(--ease-out)',
      },
      
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' }
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' }
        }
      },
      
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      }
    },
  },
  plugins: [
    tailwindcssAnimate,
    // touch: styles for a coarse primary pointer (tablets, touch screens), so
    // the desktop shell can grow its targets to 44px without touching the
    // mouse layout. A variant rather than a `screens` entry, because an object
    // screen turns off the max-sm and max-[400px] variants the site pages use.
    plugin(({ addVariant }) => {
      addVariant('touch', '@media (pointer: coarse)');
    }),
  ],
};

export default config;
