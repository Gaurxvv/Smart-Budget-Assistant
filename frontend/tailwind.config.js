/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: [
        "./src/**/*.{js,jsx,ts,tsx}",
        "./public/index.html",
    ],
    theme: {
        extend: {
            fontFamily: {
                heading: ['"Cabinet Grotesk"', '"Work Sans"', 'system-ui', 'sans-serif'],
                sans: ['"Work Sans"', 'system-ui', 'sans-serif'],
                mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
            },
            colors: {
                sand: {
                    50: '#F9F8F6',
                    100: '#F3F0EA',
                    200: '#EAE7E1',
                    300: '#DEDBD4',
                },
                brand: {
                    DEFAULT: '#2C5545',
                    hover: '#224235',
                    soft: '#E8F0EC',
                },
                ink: {
                    900: '#1A1C1A',
                    700: '#2E322F',
                    500: '#5B615E',
                    400: '#8A8D8C',
                },
                cat: {
                    food: '#E07A5F',
                    transport: '#3D5A80',
                    bills: '#81B29A',
                    shopping: '#F2CC8F',
                    entertainment: '#9D8189',
                    health: '#2C5545',
                    others: '#D4D4D4',
                },
                alertwarn: { bg: '#FCEBE8', text: '#C84C31' },
                alertok: { bg: '#E8F0EC', text: '#2C5545' },
                background: 'hsl(var(--background))',
                foreground: 'hsl(var(--foreground))',
                card: {
                    DEFAULT: 'hsl(var(--card))',
                    foreground: 'hsl(var(--card-foreground))',
                },
                popover: {
                    DEFAULT: 'hsl(var(--popover))',
                    foreground: 'hsl(var(--popover-foreground))',
                },
                primary: {
                    DEFAULT: 'hsl(var(--primary))',
                    foreground: 'hsl(var(--primary-foreground))',
                },
                secondary: {
                    DEFAULT: 'hsl(var(--secondary))',
                    foreground: 'hsl(var(--secondary-foreground))',
                },
                muted: {
                    DEFAULT: 'hsl(var(--muted))',
                    foreground: 'hsl(var(--muted-foreground))',
                },
                accent: {
                    DEFAULT: 'hsl(var(--accent))',
                    foreground: 'hsl(var(--accent-foreground))',
                },
                destructive: {
                    DEFAULT: 'hsl(var(--destructive))',
                    foreground: 'hsl(var(--destructive-foreground))',
                },
                border: 'hsl(var(--border))',
                input: 'hsl(var(--input))',
                ring: 'hsl(var(--ring))',
            },
            borderRadius: {
                lg: 'var(--radius)',
                md: 'calc(var(--radius) - 2px)',
                sm: 'calc(var(--radius) - 4px)',
            },
            keyframes: {
                'accordion-down': { from: { height: '0' }, to: { height: 'var(--radix-accordion-content-height)' } },
                'accordion-up': { from: { height: 'var(--radix-accordion-content-height)' }, to: { height: '0' } },
                'fade-up': { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
            },
            animation: {
                'accordion-down': 'accordion-down 0.2s ease-out',
                'accordion-up': 'accordion-up 0.2s ease-out',
                'fade-up': 'fade-up 0.5s ease-out forwards',
            },
        },
    },
    plugins: [require("tailwindcss-animate")],
};
