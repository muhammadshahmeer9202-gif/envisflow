import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData, Link } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);
  const shopDomain = session.shop;

  const [paymentCount, shippingCount, checkoutCount, shopRecord] = await Promise.all([
    prisma.rule.count({ where: { shop: { shop: shopDomain }, type: "PAYMENT", status: true } }),
    prisma.rule.count({ where: { shop: { shop: shopDomain }, type: "SHIPPING", status: true } }),
    prisma.checkoutRule.count({ where: { shop: shopDomain, status: true } }),
    prisma.shop.findUnique({ where: { shop: shopDomain } }),
  ]);

  return {
    shopDomain,
    shopName: shopRecord?.name || shopDomain.split(".")[0],
    plan: shopRecord?.plan || "Starter",
    stats: {
      paymentCount,
      shippingCount,
      checkoutCount,
      totalActive: paymentCount + shippingCount + checkoutCount,
    },
  };
}

const cardStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #e1e3e5",
  borderRadius: "12px",
  padding: "22px",
  boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
};

export default function AppIndex() {
  const { shopName, plan, stats } = useLoaderData<typeof loader>();

  const kpis = [
    { label: "Total Active Rules", value: stats.totalActive, accent: "#008060" },
    { label: "Payment Rules", value: stats.paymentCount, accent: "#2c6ecb" },
    { label: "Shipping Rules", value: stats.shippingCount, accent: "#b98900" },
    { label: "Checkout Shield Rules", value: stats.checkoutCount, accent: "#d82c0d" },
  ];

  const engines = [
    {
      icon: "💳",
      title: "Payment Customization",
      count: stats.paymentCount,
      desc: "Hide, rename, or reorder COD, Bank Deposit, and Card gateways using Shipping Method, Cart Total, Quantity, and AND/OR rules.",
      to: "/app/payment-rules",
      btnText: "Manage Payment Rules",
    },
    {
      icon: "🚚",
      title: "Delivery Customization",
      count: stats.shippingCount,
      desc: "Rename shipping rates (e.g., Free Standard Delivery), hide express options by region, and sort carriers at checkout.",
      to: "/app/shipping-rules",
      btnText: "Manage Shipping Rules",
    },
    {
      icon: "🛡️",
      title: "Checkout Validation Shield",
      count: stats.checkoutCount,
      desc: "Enforce server-side min/max order caps, block PO Box addresses automatically, and restrict high-risk countries.",
      to: "/app/checkout-rules",
      btnText: "Manage Checkout Rules",
    },
  ];

  return (
    <div style={{ padding: "0 24px", maxWidth: "1150px", margin: "0 auto" }}>
      {/* Hero Banner */}
      <div
        style={{
          background: "linear-gradient(135deg, #003d33 0%, #006e52 60%, #008060 100%)",
          color: "#fff",
          borderRadius: "14px",
          padding: "30px 32px",
          marginBottom: "24px",
          boxShadow: "0 6px 18px rgba(0, 128, 96, 0.18)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "20px" }}>
          <div style={{ maxWidth: "640px" }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: "rgba(255,255,255,0.16)", padding: "4px 12px", borderRadius: "20px", fontSize: "11px", fontWeight: "700", letterSpacing: "0.6px" }}>
              <span>●</span>
              <span>ENVISFLOW V1.0 • SHOPIFY FUNCTIONS READY</span>
            </div>
            <h1 style={{ fontSize: "26px", fontWeight: "800", margin: "12px 0 8px 0", letterSpacing: "-0.3px" }}>
              Welcome back, {shopName}!
            </h1>
            <p style={{ margin: 0, fontSize: "14px", opacity: 0.92, lineHeight: "1.6" }}>
              Your checkout rules run natively on Shopify&apos;s WebAssembly infrastructure—delivering instant payment, shipping, and validation control with zero storefront lag.
            </p>
          </div>

          <div style={{ background: "rgba(255,255,255,0.14)", border: "1px solid rgba(255,255,255,0.22)", padding: "16px 22px", borderRadius: "12px", minWidth: "190px" }}>
            <p style={{ margin: "0 0 4px", fontSize: "11px", fontWeight: "600", opacity: 0.85, letterSpacing: "0.5px" }}>
              CURRENT PLAN
            </p>
            <h3 style={{ margin: 0, fontSize: "22px", fontWeight: "800" }}>{plan} Plan</h3>
            <Link
              to="/app/billing"
              style={{
                display: "inline-block",
                marginTop: "10px",
                background: "#fff",
                color: "#005c43",
                padding: "6px 12px",
                borderRadius: "6px",
                fontSize: "12px",
                fontWeight: "700",
                textDecoration: "none",
              }}
            >
              {plan === "Starter" ? "Upgrade Plan →" : "Manage Plan →"}
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Metrics Strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "16px", marginBottom: "28px" }}>
        {kpis.map((kpi) => (
          <div key={kpi.label} style={{ ...cardStyle, padding: "18px 20px", borderTop: `3px solid ${kpi.accent}` }}>
            <div style={{ fontSize: "12px", fontWeight: "600", color: "#6d7175", marginBottom: "6px" }}>
              {kpi.label}
            </div>
            <div style={{ fontSize: "26px", fontWeight: "800", color: "#202223" }}>
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Customization Engines */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
        <h2 style={{ fontSize: "17px", fontWeight: "700", margin: 0, color: "#202223" }}>
          Checkout Customization Engines
        </h2>
        <Link to="/app/guide" style={{ fontSize: "13px", fontWeight: "600", color: "#008060", textDecoration: "none" }}>
          Read Setup Guide →
        </Link>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px", marginBottom: "28px" }}>
        {engines.map((eng) => (
          <div key={eng.title} style={{ ...cardStyle, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                <span style={{ fontSize: "22px", background: "#f4f6f8", width: "42px", height: "42px", display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: "10px" }}>
                  {eng.icon}
                </span>
                <span
                  style={{
                    background: eng.count > 0 ? "#e3f1df" : "#f1f2f3",
                    color: eng.count > 0 ? "#005c3a" : "#6d7175",
                    fontSize: "11px",
                    fontWeight: "700",
                    padding: "4px 10px",
                    borderRadius: "12px",
                  }}
                >
                  {eng.count} ACTIVE
                </span>
              </div>
              <h3 style={{ margin: "0 0 8px 0", fontSize: "16px", fontWeight: "700", color: "#202223" }}>
                {eng.title}
              </h3>
              <p style={{ margin: 0, fontSize: "13px", color: "#5c5f62", lineHeight: "1.55" }}>
                {eng.desc}
              </p>
            </div>
            <div style={{ marginTop: "20px", paddingTop: "16px", borderTop: "1px solid #f1f2f3" }}>
              <Link
                to={eng.to}
                style={{
                  display: "inline-block",
                  background: "#008060",
                  color: "#fff",
                  padding: "9px 16px",
                  borderRadius: "7px",
                  fontSize: "13px",
                  fontWeight: "600",
                  textDecoration: "none",
                }}
              >
                {eng.btnText}
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions & System Status */}
      <div style={{ ...cardStyle, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
            <span style={{ color: "#008060", fontWeight: "800" }}>✓</span>
            <h3 style={{ margin: 0, fontSize: "15px", fontWeight: "700", color: "#202223" }}>
              All 3 Shopify Functions Operational
            </h3>
          </div>
          <p style={{ margin: 0, fontSize: "13px", color: "#6d7175" }}>
            Need to refresh metafields or check protection stats? Use the quick actions on the right.
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <Link
            to="/app/analytics"
            style={{
              padding: "9px 15px",
              background: "#f6f6f7",
              color: "#202223",
              borderRadius: "7px",
              fontSize: "13px",
              fontWeight: "600",
              textDecoration: "none",
              border: "1px solid #d2d5d8",
            }}
          >
            📊 Analytics
          </Link>
          <Link
            to="/app/guide"
            style={{
              padding: "9px 15px",
              background: "#f6f6f7",
              color: "#202223",
              borderRadius: "7px",
              fontSize: "13px",
              fontWeight: "600",
              textDecoration: "none",
              border: "1px solid #d2d5d8",
            }}
          >
            📘 Setup Guide
          </Link>
          <Link
            to="/app/settings"
            style={{
              padding: "9px 15px",
              background: "#f6f6f7",
              color: "#202223",
              borderRadius: "7px",
              fontSize: "13px",
              fontWeight: "600",
              textDecoration: "none",
              border: "1px solid #d2d5d8",
            }}
          >
            ⚙️ Settings &amp; Sync
          </Link>
        </div>
      </div>
    </div>
  );
}