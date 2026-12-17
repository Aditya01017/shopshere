// Remembers who is logged in, for every page.
//
// Any component can read it with:
//   const { user, login, logout } = useContext(AuthContext);
// `user` is null when nobody is logged in, or { id, name, email, role, token }.
import { createContext, useState } from 'react';

// (The context and its provider live in one file so beginners find them together.)
// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext(null);

// Read the saved user from the browser's storage, so a refresh doesn't log you out.
function loadSavedUser() {
  const saved = localStorage.getItem('user');
  if (saved) {
    return JSON.parse(saved);
  }
  return null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadSavedUser);

  function login(userFromServer) {
    setUser(userFromServer);
    localStorage.setItem('user', JSON.stringify(userFromServer));
  }

  function logout() {
    setUser(null);
    localStorage.removeItem('user');
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
