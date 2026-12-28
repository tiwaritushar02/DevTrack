import {
    createContext,
    useContext,
    useState,
    useEffect
} from "react";

import { apiRequest } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {

    const [user, setUser] = useState(null);

    const [token, setToken] = useState(
        () => sessionStorage.getItem("devtrack_token")
    );

    const [loading, setLoading] = useState(true);

    // Restore login session

    useEffect(() => {

        const savedToken =
            sessionStorage.getItem("devtrack_token");

        if (!savedToken) {
            setLoading(false);
            return;
        }

        let active = true;

        apiRequest("/auth/me", { token: savedToken })
            .then(data => {
                if (active) {
                    setUser(data.user);
                }
            })
            .catch(() => {
                if (active) {
                    sessionStorage.removeItem("devtrack_token");
                    setToken(null);
                    setUser(null);
                }
            })
            .finally(() => {
                if (active) {
                    setLoading(false);
                }
            });

        return () => {
            active = false;
        };

    }, []);


    // Login Function

    const login = async (email, password) => {

        const data = await apiRequest("/auth/login", {
            method: "POST",
            body: { email, password }
        });

        sessionStorage.setItem("devtrack_token", data.token);

        setToken(data.token);
        setUser(data.user);

        return data.user;
    };


    // Logout Function

    const logout = () => {

        sessionStorage.removeItem("devtrack_token");

        setUser(null);
        setToken(null);
    };

    return (
        <AuthContext.Provider value={{
            user,
            token,
            loading,
            login,
            logout
        }}>

            {children}

        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext);