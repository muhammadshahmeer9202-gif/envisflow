import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Link, Outlet, useLoaderData, useLocation, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return { apiKey: process.env.SHOPIFY_API_KEY || "" };
};

/* -------------------------------------------------------------------------- */
/*  Icons (inline SVG, same stroke style across the whole app)                */
/* -------------------------------------------------------------------------- */

const svgBase = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

type P = { size?: number };

const IconHome = ({ size = 17 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M3.5 11.5L12 4l8.5 7.5" />
    <path d="M5.5 10v9.5h13V10" />
    <path d="M10 19.5v-5h4v5" />
  </svg>
);
const IconCard = ({ size = 17 }: P) => (
  <svg {...svgBase(size)}>
    <rect x="2.5" y="5" width="19" height="14" rx="3" />
    <path d="M2.5 10h19" />
    <path d="M6.5 15h4" />
  </svg>
);
const IconTruck = ({ size = 17 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M2.5 6.5h11v10h-11z" />
    <path d="M13.5 10h4l3 3v3.5h-7" />
    <circle cx="7" cy="17.5" r="1.8" />
    <circle cx="17" cy="17.5" r="1.8" />
  </svg>
);
const IconShield = ({ size = 17 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 3l7.5 3v5.5c0 4.5-3 8.2-7.5 9.5-4.5-1.3-7.5-5-7.5-9.5V6L12 3z" />
    <path d="M8.8 12l2.2 2.2 4.2-4.4" />
  </svg>
);
const IconChart = ({ size = 17 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M4 20V10" />
    <path d="M10 20V4" />
    <path d="M16 20v-7" />
    <path d="M22 20H2" />
  </svg>
);
const IconWallet = ({ size = 17 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M4 7.5A2.5 2.5 0 016.5 5H18v3" />
    <path d="M4 7.5V17a2.5 2.5 0 002.5 2.5H20V8H6.5A2.5 2.5 0 014 5.5" />
    <circle cx="16" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);
const IconSettings = ({ size = 17 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M4 7h10" />
    <path d="M18 7h2" />
    <circle cx="16" cy="7" r="2" />
    <path d="M4 17h2" />
    <path d="M10 17h10" />
    <circle cx="8" cy="17" r="2" />
  </svg>
);
const IconBook = ({ size = 17 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M4 5.5A2.5 2.5 0 016.5 3H20v16H6.5A2.5 2.5 0 004 21.5v-16z" />
    <path d="M4 21.5A2.5 2.5 0 016.5 19H20" />
    <path d="M9 8h7" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  Styles (Envision Charcoal + Gold Hybrid)                                  */
/* -------------------------------------------------------------------------- */

const css = `
.nv-shell {
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  color: #0b0b0e;
  min-height: 100vh;
  background-color: #f6f6f4;
  -webkit-font-smoothing: antialiased;
}
.nv-shell *, .nv-shell *::before, .nv-shell *::after { box-sizing: border-box; }

.nv-bar {
  position: sticky; top: 0; z-index: 50;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: saturate(180%) blur(12px);
  -webkit-backdrop-filter: saturate(180%) blur(12px);
  border-bottom: 1px solid #e6e5e0;
  box-shadow: 0 1px 2px rgba(11, 11, 14, 0.04), 0 8px 24px -18px rgba(11, 11, 14, 0.18);
  padding: 10px 24px;
  margin-bottom: 22px;
}
.nv-inner {
  max-width: 1180px; margin: 0 auto;
  display: flex; align-items: center; gap: 4px;
  overflow-x: auto; scrollbar-width: none;
}
.nv-inner::-webkit-scrollbar { display: none; }

.nv-link {
  position: relative; flex: none;
  display: inline-flex; align-items: center; gap: 9px;
  padding: 6px 14px 6px 7px; border-radius: 12px;
  font-size: 13px; font-weight: 600; letter-spacing: -0.1px; white-space: nowrap; text-decoration: none;
  color: #52525b; background: transparent;
  transition: background .18s ease, color .18s ease, transform .18s ease;
}
.nv-link:hover { background: #f3f2ed; color: #0b0b0e; }
.nv-link:hover .nv-ico { color: #0b0b0e; background: #fef08a; }
.nv-link:active { transform: scale(.98); }
.nv-link:focus-visible { outline: 3px solid rgba(234, 179, 8, 0.55); outline-offset: 2px; }

.nv-ico {
  width: 30px; height: 30px; border-radius: 9px; flex: none;
  display: inline-flex; align-items: center; justify-content: center;
  color: #71717a; background: #f1f0eb;
  transition: background .18s ease, color .18s ease, box-shadow .18s ease;
}

.nv-link.active { color: #0b0b0e; font-weight: 800; background: #fef9c3; }
.nv-link.active .nv-ico {
  color: #facc15;
  background: linear-gradient(145deg, #1c1c24, #0b0b0e);
  box-shadow: 0 6px 12px -6px rgba(11, 11, 14, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.14);
}
.nv-link.active::after {
  content: ""; position: absolute; left: 50%; bottom: -11px; transform: translateX(-50%);
  width: 24px; height: 3px; border-radius: 3px 3px 0 0;
  background: linear-gradient(90deg, #eab308, #facc15);
}

.nv-content { padding-bottom: 40px; }

@media (max-width: 640px) {
  .nv-bar { padding: 8px 12px; }
  .nv-link { padding-right: 11px; }
}
@media (prefers-reduced-motion: reduce) { .nv-shell * { transition: none !important; } }
`;

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function App() {
  const { apiKey } = useLoaderData<typeof loader>();
  const location = useLocation();
  const currentPath = location.pathname;

  const navItems = [
    { label: "Home", path: "/app", icon: <IconHome /> },
    { label: "Payment Rules", path: "/app/payment-rules", icon: <IconCard /> },
    { label: "Shipping Rules", path: "/app/shipping-rules", icon: <IconTruck /> },
    { label: "Checkout Rules", path: "/app/checkout-rules", icon: <IconShield /> },
    { label: "Analytics", path: "/app/analytics", icon: <IconChart /> },
    { label: "Billing", path: "/app/billing", icon: <IconWallet /> },
    { label: "Settings", path: "/app/settings", icon: <IconSettings /> },
    { label: "Guide", path: "/app/guide", icon: <IconBook /> },
  ];

  return (
    <AppProvider embedded apiKey={apiKey}>
      {/* App Bridge Sidebar Background Declaration */}
      <ui-nav-menu style={{ display: "none" }}>
        <Link to="/app" rel="home">Home</Link>
        <Link to="/app/payment-rules">Payment Rules</Link>
        <Link to="/app/shipping-rules">Shipping Rules</Link>
        <Link to="/app/checkout-rules">Checkout Rules</Link>
        <Link to="/app/analytics">Analytics</Link>
        <Link to="/app/billing">Billing</Link>
        <Link to="/app/settings">Settings</Link>
        <Link to="/app/guide">Guide</Link>
      </ui-nav-menu>

      <style>{css}</style>

      {/* Global Container */}
      <div className="nv-shell">
        {/* Top Navigation Bar */}
        <nav className="nv-bar" aria-label="Main navigation">
          <div className="nv-inner">
            {navItems.map((item) => {
              const isActive =
                item.path === "/app"
                  ? currentPath === "/app"
                  : currentPath.startsWith(item.path);

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`nv-link ${isActive ? "active" : ""}`}
                  aria-current={isActive ? "page" : undefined}
                >
                  <span className="nv-ico">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Page Content */}
        <div className="nv-content">
          <Outlet />
        </div>
      </div>
    </AppProvider>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};