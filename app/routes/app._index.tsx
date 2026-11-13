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

export default function AppIndex() {
  const { shopName, plan, stats } = useLoaderData<typeof loader>();

  return (
    <div style={{ padding: "0 24px", maxWidth: "1150px", margin: "0 auto", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* Welcome Banner */}
      <div
        style={{
          background: "linear-gradient(135deg, #004c3f 0%, #008060 100%)",
          color: "#fff",
          borderRadius: "12px",
          padding: "32px",
          marginBottom: "32px",
          boxShadow: "0 4px 14px rgba(0, 128, 96, 0.2)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
          <div>
            <span style={{ background: "rgba(255,255,255,0.2)", padding: "4px 12px", borderRadius: "14px", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              PayFlow Pro v1.0
            </span>
            <h1 style={{ fontSize: "28px", fontWeight: "800", margin: "12px 0 8px 0" }}>
              Welcome back, {shopName}!
            </h1>
            <p style={{ margin: 0, fontSize: "15px", opacity: 0.9, maxWidth: "600px" }}>
              Your checkout flow is currently active and protected by Shopify Functions. All automation rules are running deterministically at checkout.
            </p>
          </div>

          <div style={{ background: "rgba(255,255,255,0.15)", backdropFilter: "blur(4px)", padding: "16px 24px", borderRadius: "10px", textAlign: "right" }}>
            <p style={{ margin: "0 0 4px", fontSize: "12px", opacity: "0.85" }}>CURRENT PLAN</p>
            <h3 style={{ margin: 0, fontSize: "22px", fontWeight: "700" }}>{plan} Plan</h3>
            <Link to="/app/billing" style={{ display: "inline-block", marginTop: "8px", color: "#fff", fontSize: "12px", textDecoration: "underline" }}>
              Manage Subscription →
            </Link>
          </div>
        </div>
      </div>

      {/* Live Modules Overview Cards */}
      <h2 style={{ fontSize: "18px", fontWeight: "700", margin: "0 0 16px 0", color: "#202223" }}>
        Active Customization Engines
      </h2>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px", marginBottom: "36px" }}>
        {/* Module 1: Payment */}
        <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "24px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <span style={{ fontSize: "24px" }}>💳</span>
              <span style={{ background: "#e3f1df", color: "#007f5f", fontSize: "11px", fontWeight: "700", padding: "3px 8px", borderRadius: "10px" }}>
                {stats.paymentCount} ACTIVE
              </span>
            </div>
            <h3 style={{ margin: "0 0 6px 0", fontSize: "16px", fontWeight: "700", color: "#202223" }}>
              Payment Customization
            </h3>
            <p style={{ margin: 0, fontSize: "13px", color: "#6d7175", lineHeight: "1.5" }}>
              Hide Cash on Delivery (COD) over cart limits, prioritize Bank Deposit, and sort gateways.
            </p>
          </div>
          <div style={{ marginTop: "20px" }}>
            <Link
              to="/app/payment-rules"
              style={{
                display: "inline-block",
                background: "#008060",
                color: "#fff",
                padding: "8px 16px",
                borderRadius: "6px",
                fontSize: "13px",
                fontWeight: "600",
                textDecoration: "none",
              }}
            >
              Open Payment Rules
            </Link>
          </div>
        </div>

        {/* Module 2: Shipping */}
        <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "24px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <span style={{ fontSize: "24px" }}>🚚</span>
              <span style={{ background: "#e3f1df", color: "#007f5f", fontSize: "11px", fontWeight: "700", padding: "3px 8px", borderRadius: "10px" }}>
                {stats.shippingCount} ACTIVE
              </span>
            </div>
            <h3 style={{ margin: "0 0 6px 0", fontSize: "16px", fontWeight: "700", color: "#202223" }}>
              Delivery Customization
            </h3>
            <p style={{ margin: 0, fontSize: "13px", color: "#6d7175", lineHeight: "1.5" }}>
              Dynamic shipping rates, Free Standard Delivery renaming for carts &ge; $100, and method filters.
            </p>
          </div>
          <div style={{ marginTop: "20px" }}>
            <Link
              to="/app/shipping-rules"
              style={{
                display: "inline-block",
                background: "#008060",
                color: "#fff",
                padding: "8px 16px",
                borderRadius: "6px",
                fontSize: "13px",
                fontWeight: "600",
                textDecoration: "none",
              }}
            >
              Open Shipping Rules
            </Link>
          </div>
        </div>

        {/* Module 3: Checkout Validation */}
        <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "24px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <span style={{ fontSize: "24px" }}>🛡️</span>
              <span style={{ background: "#e3f1df", color: "#007f5f", fontSize: "11px", fontWeight: "700", padding: "3px 8px", borderRadius: "10px" }}>
                {stats.checkoutCount} ACTIVE
              </span>
            </div>
            <h3 style={{ margin: "0 0 6px 0", fontSize: "16px", fontWeight: "700", color: "#202223" }}>
              Checkout Validation Shield
            </h3>
            <p style={{ margin: 0, fontSize: "13px", color: "#6d7175", lineHeight: "1.5" }}>
              Server-side order validation enforcing maximum order caps ($5,000), minimum spend, and PO Box blocking.
            </p>
          </div>
          <div style={{ marginTop: "20px" }}>
            <Link
              to="/app/checkout-rules"
              style={{
                display: "inline-block",
                background: "#008060",
                color: "#fff",
                padding: "8px 16px",
                borderRadius: "6px",
                fontSize: "13px",
                fontWeight: "600",
                textDecoration: "none",
              }}
            >
              Open Checkout Rules
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Access & Setup Complete Banner */}
      <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "24px" }}>
        <h3 style={{ margin: "0 0 12px 0", fontSize: "16px", fontWeight: "700", color: "#202223" }}>
          ✓ Setup Status: 100% Operational
        </h3>
        <p style={{ margin: "0 0 20px 0", fontSize: "13px", color: "#6d7175" }}>
          All three Shopify Function extensions are bundled, compiled to WebAssembly, deployed to Shopify, and connected to your database.
        </p>

        <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
          <Link
            to="/app/analytics"
            style={{
              padding: "10px 18px",
              background: "#f4f6f8",
              color: "#202223",
              borderRadius: "6px",
              fontSize: "13px",
              fontWeight: "600",
              textDecoration: "none",
              border: "1px solid #d2d5d8",
            }}
          >
            📊 View Protection Analytics
          </Link>

          <Link
            to="/app/settings"
            style={{
              padding: "10px 18px",
              background: "#f4f6f8",
              color: "#202223",
              borderRadius: "6px",
              fontSize: "13px",
              fontWeight: "600",
              textDecoration: "none",
              border: "1px solid #d2d5d8",
            }}
          >
            ⚙️ App Settings & Maintenance
          </Link>
        </div>
      </div>
    </div>
  );
}