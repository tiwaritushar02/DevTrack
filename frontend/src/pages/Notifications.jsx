import { Link, useOutletContext } from "react-router-dom";

function Notifications() {
    const { notifications, unreadCount, loading, error, live, refresh, markRead,
        saving, page, setPage, hasMore } = useOutletContext();

    return (
        <div className="notifications-page">

            <h1>Inbox</h1>

            <h3>Unread: {unreadCount}</h3>

            {live === false && <p role="status">Live updates disconnected. Refresh to check for new notifications.</p>}
            <button disabled={saving || !unreadCount} onClick={() => markRead()}>Mark All as Read</button>
            <button onClick={refresh}>
                Refresh
            </button>

            {error && <p role="alert">{error}</p>}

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
                            disabled={saving}
                            onClick={() =>
                                markRead(notification._id)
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
            {(page > 1 || hasMore) && <nav aria-label="Inbox pages">
                <button disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</button>
                <button disabled={!hasMore} onClick={() => setPage(page + 1)}>Older</button>
            </nav>}

        </div>
    );
}

export default Notifications;