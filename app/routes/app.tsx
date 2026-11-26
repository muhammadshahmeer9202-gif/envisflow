import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Link, Outlet, useLoaderData, useLocation, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return { apiKey: process.env.SHOPIFY_API_KEY || "" };
};

export default function App() {
  const { apiKey } = useLoaderData<typeof loader>();
  const location = useLocation();
  const currentPath = location.pathname;

  const navItems = [
    { label: "Home", path: "/app", icon: "🏠" },
    { label: "Payment Rules", path: "/app/payment-rules", icon: "💳" },
    { label: "Shipping Rules", path: "/app/shipping-rules", icon: "🚚" },
    { label: "Checkout Rules", path: "/app/checkout-rules", icon: "🛡️" },
    { label: "Analytics", path: "/app/analytics", icon: "📊" },
    { label: "Billing", path: "/app/billing", icon: "💰" },
    { label: "Settings", path: "/app/settings", icon: "⚙️" },
    { label: "Guide", path: "/app/guide", icon: "📘" },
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

      {/* Global Polaris Container */}
      <div
        style={{
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
          color: "#202223",
          minHeight: "100vh",
          backgroundColor: "#f6f6f7",
        }}
      >
        {/* Sleek Top Navigation Bar */}
        <div
          style={{
            background: "#ffffff",
            borderBottom: "1px solid #e1e3e5",
            padding: "8px 24px",
            marginBottom: "20px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <div
            style={{
              maxWidth: "1150px",
              margin: "0 auto",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              overflowX: "auto",
            }}
          >
            {navItems.map((item) => {
              const isActive =
                item.path === "/app"
                  ? currentPath === "/app"
                  : currentPath.startsWith(item.path);

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "8px 14px",
                    borderRadius: "8px",
                    textDecoration: "none",
                    fontSize: "13px",
                    fontWeight: isActive ? "700" : "500",
                    color: isActive ? "#008060" : "#5c5f62",
                    background: isActive ? "#e3f1df" : "transparent",
                    transition: "all 0.15s ease",
                    whiteSpace: "nowrap",
                  }}
                >
                  <span style={{ fontSize: "14px" }}>{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Page Content */}
        <div style={{ paddingBottom: "40px" }}>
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