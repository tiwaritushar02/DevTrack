import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

function Notifications() {

    const { token } = useAuth();

    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");


    const fetchNotifications = useCallback(async () => {

        setLoading(true);
        setError("");

        try {

            const data = await apiRequest("/notifications", {
                token
            });

            setNotifications(data.notifications);
            setUnreadCount(data.unreadCount);

        } catch (error) {
            setError(error.message);

        } finally {
            setLoading(false);
        }

    }, [token]);


    useEffect(() => {

        fetchNotifications();

    }, [fetchNotifications]);


    const markAsRead = async (id) => {

        try {

            await apiRequest(`/notifications/${id}/read`, {
                method: "PATCH",
                token
            });

            await fetchNotifications();

        } catch (error) {
            setError(error.message);
        }
    };


    return (
        <div className="notifications-page">

            <h1>Inbox</h1>

            <h3>Unread: {unreadCount}</h3>

            <button onClick={fetchNotifications}>
                Refresh
            </button>

            {error && <p>{error}</p>}

            {loading && <p>Loading notifications...</p>}

            {!loading && !error && !notifications.length && <p>You’re all caught up.</p>}

            {!loading && notifications.map(notification => (

                <div
                    className="notification" data-unread={!notification.isRead}
                    key={notification._id}
                >

                    <p>{notification.message}</p>

                    <small>
                        {new Date(
                            notification.createdAt
                        ).toLocaleString()}
                    </small>

                    <p>
                        {notification.isRead ? "Read" : "Unread"}
                    </p>

                    {!notification.isRead && (

                        <button
                            onClick={() =>
                                markAsRead(notification._id)
                            }
                        >
                            Mark as Read
                        </button>

                    )}

                    {notification.issueId && (

                        <Link
                            to={`/projects/${notification.projectId}/issues/${notification.issueId}`}
                        >
                            View Issue
                        </Link>

                    )}

                </div>

            ))}

        </div>
    );
}

export default Notifications;