/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // "Midnight Cartography" — warm dark base, never pure black, never pure white.
        // Legacy tokens (paper/ink) are remapped to the dark palette so component
        // classes (bg-paper, text-ink) keep working with inverted contrast.
        paper: {
          DEFAULT: '#15120D',   // base canvas — deep onyx with warm undertone
          elevated: '#1D1A14',  // panel/sidebar
          raised: '#26211A',    // cards, inputs, raised surfaces
          deep: '#0F0D08',      // map background, deepest recess
        },
        ink: {
          DEFAULT: '#EDE2C9',   // primary text — warm cream, NOT pure white
          soft: '#B8A985',
          muted: '#807358',
          faint: '#544838',
        },
        line: {
          DEFAULT: '#2D2820',   // hairlines on dark
          strong: '#3F382C',
          soft: '#221E18',
        },
        accent: {
          DEFAULT: '#C9924A',   // brass — the compass-needle accent
          light: '#E0AE6E',
          deep: '#9C6F35',
        },
        brass: {
          DEFAULT: '#C9924A',
          light: '#E0AE6E',
          deep: '#9C6F35',
        },
        eco: '#7AAE8A',          // muted sage, not vivid green
        danger: '#C9594A',       // warm terracotta, for errors/alerts
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Geist', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"IBM Plex Mono"', '"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      letterSpacing: {
        widest: '0.22em',
      },
      fontSize: {
        '2xs': ['0.6875rem', '1rem'],
      },
      boxShadow: {
        'brass-glow': '0 0 0 1px rgba(201, 146, 74, 0.35), 0 0 24px -6px rgba(201, 146, 74, 0.28)',
        'inset-well': 'inset 0 1px 0 rgba(0,0,0,0.4), inset 0 -1px 0 rgba(237,226,201,0.04)',
      },
      backgroundImage: {
        // Faded hand-drawn contour lines — the "trace" of an old map
        'topo':
          "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 240 240'><g fill='none' stroke='%23C9924A' stroke-opacity='0.05' stroke-width='0.6'><path d='M-20 60 Q 60 30 120 70 T 260 50'/><path d='M-20 100 Q 50 80 130 110 T 260 90'/><path d='M-20 140 Q 70 110 140 150 T 260 130'/><path d='M-20 180 Q 80 160 150 195 T 260 175'/><path d='M-20 220 Q 90 200 160 230 T 260 215'/></g></svg>\")",
      },
    },
  },
  plugins: [],
};
