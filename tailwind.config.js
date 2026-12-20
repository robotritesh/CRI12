/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx,css}",
  ],
  theme: {
    extend: {
      colors: {
        'crm-bg': 'var(--bg-color)',
        'crm-secondary': 'var(--bg-secondary)',
        'crm-text': 'var(--text-primary)',
        'crm-muted': 'var(--text-secondary)',
        'crm-accent': 'rgb(19, 183, 130)',
        'crm-accent-hover': '#059669',
        'crm-border': 'var(--border-color)',
      },
    },
  },
  plugins: [],
};

