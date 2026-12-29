const { Server } = require("socket.io");
const { resolveSession } = require("../middleware/authMiddleware");

function room(user) {
    return `inbox:${user.organisationId}:${user._id}:${user.authVersion ?? 0}`;
}

function attachSocket(server, app, origin) {
    const io = new Server(server, {
        cors: { origin },
        allowRequest: (req, accept) => accept(null, !req.headers.origin || req.headers.origin === origin),
        maxHttpBufferSize: 16384
    });
    app.set("io", io);
    io.use(async (socket, next) => {
        try {
            const session = await resolveSession(socket.handshake.auth?.token);
            if (!session.user || !session.exp) return next(new Error("Unauthorised"));
            socket.data.room = room(session.user);
            socket.data.expires = session.exp * 1000;
            next();
        } catch {
            next(new Error("Authentication unavailable"));
        }
    });
    io.on("connection", socket => {
        socket.join(socket.data.room);
        const timer = setTimeout(() => socket.disconnect(true), socket.data.expires - Date.now());
        socket.once("disconnect", () => clearTimeout(timer));
    });
    return io;
}

// Only signal a change. All content goes through the authenticated inbox API.
function inboxChanged(req, user) {
    req.app.get("io")?.to(room(user)).emit("notifications:changed");
}

module.exports = { attachSocket, inboxChanged };
