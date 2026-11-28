import { createContext, useContext, useEffect, useState } from "react";
import { api, attempt } from "../services/api";

// Signed-in user, backed by the server's session cookie.
// `user` is undefined while checking, null when signed out.

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let alive = true;
    api("/auth/me")
      .then((data) => alive && setUser(data.user))
      .catch(() => {
        if (!alive) return;
        setOffline(true);
        setUser(null);
      });
    return () => { alive = false; };
  }, []);

  const signIn = (path) => async (form) => {
    const result = await attempt(() => api(path, { method: "POST", body: form }));
    if (result.ok) {
      setOffline(false);
      setUser(result.user);
    }
    return result;
  };

  const logout = async () => {
    await attempt(() => api("/auth/logout", { method: "POST" }));
    setUser(null);
  };

  const deleteAccount = async () => {
    const result = await attempt(() => api("/auth/account", { method: "DELETE" }));
    if (result.ok) setUser(null);
    return result;
  };

  return (
    <AuthContext.Provider
      value={{ user, offline, register: signIn("/auth/register"), login: signIn("/auth/login"), logout, deleteAccount }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
