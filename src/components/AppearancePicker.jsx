import { Check, Moon, Sun } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { PALETTES } from "../lib/palettes";

/** Pick a colour palette and light or dark mode. Saved in this browser. */
export default function AppearancePicker() {
  const { theme, setTheme, palette, setPalette } = useTheme();

  return (
    <div className="appearance">
      <div className="segmented mode-switch" role="radiogroup" aria-label="Mode">
        {[["light", "Light", Sun], ["dark", "Dark", Moon]].map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={theme === id}
            className={`segment ${theme === id ? "active" : ""}`}
            onClick={() => setTheme(id)}
          >
            <Icon size={15} />{label}
          </button>
        ))}
      </div>

      <div className="palette-grid" role="radiogroup" aria-label="Colour palette">
        {PALETTES.map((p) => {
          const on = palette === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              className={`palette-option ${on ? "active" : ""}`}
              onClick={() => setPalette(p.id)}
            >
              {/* The palette's own colours apply inside the preview, via the same CSS rules as the page. */}
              <span className="palette-preview" data-palette={p.id} data-theme={theme} aria-hidden="true">
                <span className="pp-bar" />
                <span className="pp-line" />
                <span className="pp-line short" />
                <span className="pp-dot" />
              </span>
              <span className="palette-label">
                <strong>{p.name}</strong>
                <small>{p.description}</small>
              </span>
              {on && <Check size={16} className="palette-check" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
