import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

/** Password field with a show / hide toggle. */
export default function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="password-input">
      <input className="input" type={visible ? "text" : "password"} required {...props} />
      <button
        type="button"
        className="icon-btn small"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </span>
  );
}
