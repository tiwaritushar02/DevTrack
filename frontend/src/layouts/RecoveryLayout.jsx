import { Outlet } from "react-router-dom";

export default function RecoveryLayout() {
    return (
        <main className="dt-login">
            <section className="dt-brand">
                <div className="dt-brand-content">
                    <h1>DevTrack</h1>
                    <p>Track issues. Collaborate better</p>
                </div>
            </section>
            <section className="dt-login-panel dt-recovery"><Outlet /></section>
        </main>
    );
}
