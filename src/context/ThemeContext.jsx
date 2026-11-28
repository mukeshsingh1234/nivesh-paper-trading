import { createContext, useContext, useEffect, useState } from "react";
import { PALETTES } from "../lib/palettes";

// Light / dark mode plus a colour palette, both remembered in this browser.
// index.html applies the saved values before the first paint, so nothing flashes.

const THEME_KEY = "nivesh-theme";
// v2: Emerald became the default; the new key lets every browser switch to it once.
const PALETTE_KEY = "nivesh-palette-v2";

const initialTheme = () => {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

const initialPalette = () => {
  const saved = localStorage.getItem(PALETTE_KEY);
  return PALETTES.some((p) => p.id === saved) ? saved : PALETTES[0].id;
};

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme);
  const [palette, setPalette] = useState(initialPalette);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.palette = palette;
    localStorage.setItem(PALETTE_KEY, palette);
    // Browser UI colour (mobile address bar) follows the accent.
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", accent);
  }, [palette, theme]);

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, palette, setPalette }}>
      {children}
    </ThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(ThemeContext);
