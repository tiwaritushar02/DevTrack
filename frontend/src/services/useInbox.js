import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { apiRequest } from "./api";

const origin = new URL(import.meta.env.VITE_API_URL, window.location.origin).origin;

export default function useInbox(token) {
    const [data, setData] = useState({ notifications: [], unreadCount: 0 });
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [live, setLive] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const timer = useRef();
    const [revision, setRevision] = useState(0);

    // Coalesce bursts and the local PATCH response with its socket echo.
    const refresh = useCallback(() => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setRevision(n => n + 1), 60);
    }, []);

    useEffect(() => {
        const socket = io(origin, { auth: { token }, transports: ["websocket"] });
        let retry;
        const offline = () => setLive(false);
        socket.on("connect", () => {
            setLive(true);
            refresh();
        });
        socket.on("disconnect", offline);
        socket.on("connect_error", err => {
            offline();
            // Socket.io retries transport failures, but middleware errors need
            // an explicit retry. Never retry a rejected JWT.
            if (!socket.active && err.message === "Authentication unavailable") {
                retry = setTimeout(() => socket.connect(), 5000);
            }
        });
        socket.on("notifications:changed", refresh);
        return () => {
            clearTimeout(retry);
            clearTimeout(timer.current);
            socket.removeAllListeners();
            socket.disconnect();
        };
    }, [token, refresh]);

    useEffect(() => {
        let active = true;
        // Prefer the initial socket sync, but keep the inbox usable without it.
        const start = setTimeout(async () => {
            try {
                const result = await apiRequest(`/notifications?page=${page}`, { token });
                if (active) {
                    setData(result);
                    setError("");
                }
            } catch (err) {
                if (active) setError(err.message);
            } finally {
                if (active) setLoading(false);
            }
        }, revision ? 0 : 350);
        return () => {
            clearTimeout(start);
            active = false;
        };
    }, [page, revision, token]);

    async function markRead(id) {
        setSaving(true);
        try {
            await apiRequest(id ? `/notifications/${id}/read` : "/notifications/read-all", {
                token, method: "PATCH"
            });
            refresh();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    return { ...data, live, loading, error, saving, markRead, refresh, page, setPage };
}
