import type { Metadata } from "next";
import LoginForm from "./login-form";
import LoginVisual from "./components/login-visual";

export const instant = false;

export const metadata: Metadata = {
  title: "Employee Login | RTC Logistics",
  description: "Secure employee access to RTC Logistics Operations.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="login-page">
      <section className="login-visual">
        <LoginVisual />
        <div className="visual-overlay" />

        <header className="login-brand">
          <div className="brand-mark">R</div>
          <div>
            <div className="brand-name">RTC LOGISTICS</div>
            <div className="brand-subtitle">OPERATIONS COMMAND</div>
          </div>
        </header>

        <div className="visual-content">
          <div className="live-indicator">
            <span className="live-dot" />
            GLOBAL LOGISTICS NETWORK
          </div>

          <h1>
            Moving the world.
            <br />
            <span>Connecting business.</span>
          </h1>

          <p className="visual-description">
            One intelligent workspace to coordinate shipments, empower teams
            and keep every operation moving.
          </p>


        </div>

        <footer className="visual-footer">
          <span>BUILT FOR CONNECTED LOGISTICS</span>
          <span>SECURE OPERATIONS PLATFORM</span>
        </footer>
      </section>

      <section className="login-panel">
        <div className="login-panel-inner">
          <div className="mobile-brand">
            <div className="brand-mark">R</div>
            <div>
              <div className="brand-name">RTC LOGISTICS</div>
              <div className="brand-subtitle">OPERATIONS COMMAND</div>
            </div>
          </div>

          <div className="login-heading">
            <div className="login-eyebrow">
              <span className="login-eyebrow-line" />
              EMPLOYEE PORTAL
            </div>

            <h2>Welcome back.</h2>
            <p>
              Sign in to your workspace and stay in control of every shipment.
            </p>
          </div>

          <LoginForm error={params.error} />

          <div className="login-security">
            <div className="security-icon">⌑</div>
            <div>
              <strong>Secure employee access</strong>
              <span>Your company credentials are protected.</span>
            </div>
          </div>

          <div className="login-bottom">
            <span>© 2026 RTC Logistics</span>
            <span>OPERATIONS COMMAND SYSTEM</span>
          </div>
        </div>
      </section>
    </main>
  );
}
