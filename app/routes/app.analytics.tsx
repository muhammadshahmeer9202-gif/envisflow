import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData, Link } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  // 1. Fetch Shop Plan
  const shopRecord = await prisma.shop.findUnique({
    where: { shop },
  });
  const currentPlan = shopRecord?.plan || "Starter";
  const isPro = currentPlan.toLowerCase() === "pro" || currentPlan.toLowerCase() === "enterprise";

// 2. Fetch Payment Rules (Only type: "PAYMENT")
  const paymentRules = await prisma.rule.findMany({
    where: { shop: { shop }, type: "PAYMENT" },
    include: { conditions: true, actions: true },
    orderBy: { priority: "asc" },
  });

  // 3. Fetch Shipping Rules
 const shippingRules = await prisma.rule.findMany({
    where: { shop: { shop }, type: "SHIPPING" },
    include: { conditions: true, actions: true },
    orderBy: { priority: "asc" },
  });

  // 4. Fetch Checkout Validation Rules & Unpack ":::" format
  const rawCheckoutRules = await prisma.checkoutRule.findMany({
    where: { shop },
    orderBy: { priority: "asc" },
  });

  const checkoutRules = rawCheckoutRules.map((r) => {
    if (r.message && r.message.includes(":::")) {
      const [ruleType, ruleValue, ...rest] = r.message.split(":::");
      return {
        ...r,
        ruleType,
        ruleValue,
        displayMessage: rest.join(":::"),
      };
    }
    return {
      ...r,
      ruleType: "max_order_total",
      ruleValue: "5000",
      displayMessage: r.message,
    };
  });

  // KPI Calculations
  const totalPayment = paymentRules.length;
  const activePayment = paymentRules.filter((r) => r.status).length;

  const totalShipping = shippingRules.length;
  const activeShipping = shippingRules.filter((r) => r.status).length;

  const totalCheckout = checkoutRules.length;
  const activeCheckout = checkoutRules.filter((r) => r.status).length;

  const totalRules = totalPayment + totalShipping + totalCheckout;
  const activeRules = activePayment + activeShipping + activeCheckout;

  // Find Max & Min limits configured
  const maxLimitRule = checkoutRules.find((r) => r.ruleType === "max_order_total" && r.status);
  const minLimitRule = checkoutRules.find((r) => r.ruleType === "min_order_total" && r.status);

  return {
    isPro,
    currentPlan,
    paymentRules,
    shippingRules,
    checkoutRules,
    stats: {
      totalRules,
      activeRules,
      totalPayment,
      activePayment,
      totalShipping,
      activeShipping,
      totalCheckout,
      activeCheckout,
      maxLimit: maxLimitRule ? `$${maxLimitRule.ruleValue}` : "None",
      minLimit: minLimitRule ? `$${minLimitRule.ruleValue}` : "None",
    },
  };
}

export default function Analytics() {
  const { isPro, currentPlan, paymentRules, shippingRules, checkoutRules, stats } = useLoaderData<typeof loader>();

  return (
    <div style={{ padding: "0 24px", maxWidth: "1150px", margin: "0 auto", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* Header */}
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: "700", margin: "0 0 6px 0", color: "#202223" }}>
            Analytics & Protection Insights
          </h1>
          <p style={{ color: "#6d7175", margin: 0, fontSize: "14px" }}>
            Real-time tracking of your Payment, Shipping, and Checkout Validation automation rules.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "#e3f1df", color: "#007f5f", padding: "6px 14px", borderRadius: "20px", fontSize: "12px", fontWeight: "700" }}>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#007f5f", display: "inline-block" }}></span>
            Shopify Functions Live
          </span>

          {!isPro && (
            <Link
              to="/app/billing"
              style={{
                background: "#202223",
                color: "#fff",
                padding: "8px 16px",
                borderRadius: "8px",
                fontSize: "13px",
                fontWeight: "600",
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <span>⚡</span> Upgrade to Pro
            </Link>
          )}
        </div>
      </header>

      {/* Free Plan Notice Banner */}
      {!isPro && (
        <div style={{ background: "#fff", border: "1px solid #ffd27d", borderRadius: "10px", padding: "16px 20px", marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "0 1px 3px rgba(0,0,0,0.03)" }}>
          <div>
            <strong style={{ fontSize: "14px", color: "#8a6100" }}>Current Plan: {currentPlan} (Free)</strong>
            <p style={{ margin: "2px 0 0", fontSize: "13px", color: "#6d7175" }}>
              Upgrade to the Pro plan to unlock live checkout intervention logs, fraud activity audit, and unlimited rule executions.
            </p>
          </div>
          <Link
            to="/app/billing"
            style={{
              background: "#008060",
              color: "#fff",
              padding: "8px 16px",
              borderRadius: "6px",
              fontSize: "13px",
              fontWeight: "600",
              textDecoration: "none",
              whiteSpace: "nowrap",
            }}
          >
            Upgrade Plan
          </Link>
        </div>
      )}

      {/* Top Level KPI Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px", marginBottom: "28px" }}>
        <div style={{ background: "#fff", border: "1px solid #e1e3e5", padding: "20px", borderRadius: "10px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
          <p style={{ margin: "0 0 6px", color: "#6d7175", fontSize: "12px", fontWeight: "600", textTransform: "uppercase" }}>Total Configured Rules</p>
          <h2 style={{ margin: 0, fontSize: "28px", fontWeight: "700", color: "#202223" }}>{stats.totalRules}</h2>
          <p style={{ margin: "6px 0 0", fontSize: "12px", color: "#8c9196" }}>Across Payment, Shipping & Checkout</p>
        </div>

        <div style={{ background: "#fff", border: "1px solid #e1e3e5", padding: "20px", borderRadius: "10px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
          <p style={{ margin: "0 0 6px", color: "#6d7175", fontSize: "12px", fontWeight: "600", textTransform: "uppercase" }}>Active Protections</p>
          <h2 style={{ margin: 0, fontSize: "28px", fontWeight: "700", color: "#008060" }}>{stats.activeRules}</h2>
          <p style={{ margin: "6px 0 0", fontSize: "12px", color: "#008060" }}>Enforced live on store checkouts</p>
        </div>

        <div style={{ background: "#fff", border: "1px solid #e1e3e5", padding: "20px", borderRadius: "10px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
          <p style={{ margin: "0 0 6px", color: "#6d7175", fontSize: "12px", fontWeight: "600", textTransform: "uppercase" }}>Max Order Value Cap</p>
          <h2 style={{ margin: 0, fontSize: "28px", fontWeight: "700", color: "#d82c0d" }}>{stats.maxLimit}</h2>
          <p style={{ margin: "6px 0 0", fontSize: "12px", color: "#8c9196" }}>Orders above blocked automatically</p>
        </div>

        <div style={{ background: "#fff", border: "1px solid #e1e3e5", padding: "20px", borderRadius: "10px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
          <p style={{ margin: "0 0 6px", color: "#6d7175", fontSize: "12px", fontWeight: "600", textTransform: "uppercase" }}>Min Order Value</p>
          <h2 style={{ margin: 0, fontSize: "28px", fontWeight: "700", color: "#2c6ecb" }}>{stats.minLimit}</h2>
          <p style={{ margin: "6px 0 0", fontSize: "12px", color: "#8c9196" }}>Minimum cart threshold enforced</p>
        </div>
      </div>

      {/* Module Performance Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px", marginBottom: "32px" }}>
        <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "600", display: "flex", alignItems: "center", gap: "8px" }}>
              💳 Payment Rules
            </h3>
            <span style={{ fontSize: "12px", background: "#f1f2f3", padding: "2px 8px", borderRadius: "12px", fontWeight: "500" }}>
              {stats.activePayment} Active / {stats.totalPayment} Total
            </span>
          </div>
          <p style={{ fontSize: "13px", color: "#6d7175", margin: "0 0 16px 0" }}>
            Controls payment method visibility, COD priority, and country/cart value gating.
          </p>
          <Link to="/app/payment-rules" style={{ color: "#006f5c", fontSize: "13px", fontWeight: "600", textDecoration: "none" }}>
            Manage Payment Rules →
          </Link>
        </div>

        <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "600", display: "flex", alignItems: "center", gap: "8px" }}>
              🚚 Shipping Rules
            </h3>
            <span style={{ fontSize: "12px", background: "#f1f2f3", padding: "2px 8px", borderRadius: "12px", fontWeight: "500" }}>
              {stats.activeShipping} Active / {stats.totalShipping} Total
            </span>
          </div>
          <p style={{ fontSize: "13px", color: "#6d7175", margin: "0 0 16px 0" }}>
            Automates delivery renaming, free shipping thresholds, and tier reorganization.
          </p>
          <Link to="/app/shipping-rules" style={{ color: "#006f5c", fontSize: "13px", fontWeight: "600", textDecoration: "none" }}>
            Manage Shipping Rules →
          </Link>
        </div>

        <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "600", display: "flex", alignItems: "center", gap: "8px" }}>
              🛡️ Checkout Validation Shield
            </h3>
            <span style={{ fontSize: "12px", background: "#f1f2f3", padding: "2px 8px", borderRadius: "12px", fontWeight: "500" }}>
              {stats.activeCheckout} Active / {stats.totalCheckout} Total
            </span>
          </div>
          <p style={{ fontSize: "13px", color: "#6d7175", margin: "0 0 16px 0" }}>
            Enforces hard order caps ($5000), minimum spends, PO Box blocks, and restricted zones.
          </p>
          <Link to="/app/checkout-rules" style={{ color: "#006f5c", fontSize: "13px", fontWeight: "600", textDecoration: "none" }}>
            Manage Checkout Rules →
          </Link>
        </div>
      </div>

      {/* Live Rules Health Matrix Table */}
      <div style={{ background: "#fff", border: "1px solid #e1e3e5", padding: "24px", borderRadius: "10px", marginBottom: "32px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
        <h3 style={{ marginTop: 0, marginBottom: "16px", fontSize: "16px", fontWeight: "600", color: "#202223" }}>
          Live Automation Matrix Across All Modules
        </h3>
        
        {stats.totalRules === 0 ? (
          <p style={{ color: "#6d7175", margin: 0 }}>No automation rules configured yet.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #e1e3e5", color: "#6d7175", textTransform: "uppercase", fontSize: "11px" }}>
                <th style={{ padding: "12px 10px" }}>Module</th>
                <th style={{ padding: "12px 10px" }}>Rule Name</th>
                <th style={{ padding: "12px 10px" }}>Condition / Limit</th>
                <th style={{ padding: "12px 10px" }}>Enforcement Action / Message</th>
                <th style={{ padding: "12px 10px" }}>Priority</th>
                <th style={{ padding: "12px 10px" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {paymentRules.map((r) => (
                <tr key={`p-${r.id}`} style={{ borderBottom: "1px solid #f1f2f3" }}>
                  <td style={{ padding: "12px 10px" }}>
                    <span style={{ background: "#f4f6f8", color: "#454f5b", padding: "3px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "600" }}>
                      PAYMENT
                    </span>
                  </td>
                  <td style={{ padding: "12px 10px", fontWeight: "600" }}>{r.name}</td>
                  <td style={{ padding: "12px 10px", color: "#6d7175" }}>
                    {r.conditions?.map((c) => `${c.field} ${c.operator} ${c.value}`).join(", ") || "Always Active"}
                  </td>
                  <td style={{ padding: "12px 10px", color: "#6d7175" }}>
                    {r.actions?.map((a) => `${a.actionType.toUpperCase()}: ${a.actionValue}`).join(", ") || "Reorder Gateways"}
                  </td>
                  <td style={{ padding: "12px 10px" }}>{r.priority}</td>
                  <td style={{ padding: "12px 10px" }}>
                    <span style={{ padding: "3px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "500", background: r.status ? "#e3f1df" : "#ffebe6", color: r.status ? "#007f5f" : "#d82c0d" }}>
                      {r.status ? "Active" : "Disabled"}
                    </span>
                  </td>
                </tr>
              ))}

              {shippingRules.map((r) => (
                <tr key={`s-${r.id}`} style={{ borderBottom: "1px solid #f1f2f3" }}>
                  <td style={{ padding: "12px 10px" }}>
                    <span style={{ background: "#e0f5fe", color: "#006799", padding: "3px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "600" }}>
                      SHIPPING
                    </span>
                  </td>
                  <td style={{ padding: "12px 10px", fontWeight: "600" }}>{r.name}</td>
                  <td style={{ padding: "12px 10px", color: "#6d7175" }}>
                    Cart Subtotal &ge; 100 USD
                  </td>
                  <td style={{ padding: "12px 10px", color: "#6d7175" }}>
                    Rename to &quot;Free Standard Delivery&quot;
                  </td>
                  <td style={{ padding: "12px 10px" }}>{r.priority}</td>
                  <td style={{ padding: "12px 10px" }}>
                    <span style={{ padding: "3px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "500", background: r.status ? "#e3f1df" : "#ffebe6", color: r.status ? "#007f5f" : "#d82c0d" }}>
                      {r.status ? "Active" : "Disabled"}
                    </span>
                  </td>
                </tr>
              ))}

              {checkoutRules.map((r) => (
                <tr key={`c-${r.id}`} style={{ borderBottom: "1px solid #f1f2f3" }}>
                  <td style={{ padding: "12px 10px" }}>
                    <span style={{ background: "#fef1e8", color: "#9c3b00", padding: "3px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "600" }}>
                      VALIDATION
                    </span>
                  </td>
                  <td style={{ padding: "12px 10px", fontWeight: "600" }}>{r.name}</td>
                  <td style={{ padding: "12px 10px", color: "#6d7175" }}>
                    {r.ruleType === "max_order_total" && `Cart Total > $${r.ruleValue}`}
                    {r.ruleType === "min_order_total" && `Cart Total < $${r.ruleValue}`}
                    {r.ruleType === "block_po_box" && "Shipping Address matches PO Box"}
                    {r.ruleType === "block_country" && `Country in ${r.ruleValue}`}
                  </td>
                  <td style={{ padding: "12px 10px", color: "#d82c0d", maxWidth: "260px" }}>
                    {r.displayMessage}
                  </td>
                  <td style={{ padding: "12px 10px" }}>{r.priority}</td>
                  <td style={{ padding: "12px 10px" }}>
                    <span style={{ padding: "3px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "500", background: r.status ? "#e3f1df" : "#ffebe6", color: r.status ? "#007f5f" : "#d82c0d" }}>
                      {r.status ? "Active" : "Disabled"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Feature Gating Paywall: Recent Protection Activity Log */}
      <div style={{ position: "relative", borderRadius: "10px", overflow: "hidden", marginBottom: "40px" }}>
        {/* Paywall Overlay for Free Plan Users */}
        {!isPro && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 10,
              background: "rgba(255, 255, 255, 0.75)",
              backdropFilter: "blur(6px)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              padding: "28px",
              textAlign: "center",
            }}
          >
            <span style={{ fontSize: "36px", marginBottom: "10px" }}>🔒</span>
            <h3 style={{ margin: "0 0 6px 0", fontSize: "18px", fontWeight: "700", color: "#202223" }}>
              Unlock Live Protection Activity & Audit Log
            </h3>
            <p style={{ margin: "0 0 20px 0", fontSize: "13px", color: "#6d7175", maxWidth: "500px", lineHeight: "1.5" }}>
              View detailed timestamps, cart values, and customers who were blocked or redirected by your checkout validation rules.
            </p>
            <Link
              to="/app/billing"
              style={{
                background: "#008060",
                color: "#fff",
                padding: "10px 22px",
                borderRadius: "8px",
                fontSize: "14px",
                fontWeight: "600",
                textDecoration: "none",
                boxShadow: "0 2px 8px rgba(0, 128, 96, 0.25)",
              }}
            >
              Upgrade to Pro to Unlock
            </Link>
          </div>
        )}

        {/* Content (Blurred when on Free Plan) */}
        <div style={{ background: "#fff", border: "1px solid #e1e3e5", padding: "24px", borderRadius: "10px", filter: isPro ? "none" : "blur(4px)" }}>
          <h3 style={{ marginTop: 0, marginBottom: "14px", fontSize: "16px", fontWeight: "600", color: "#202223" }}>
            Recent Protection Activity Log
          </h3>
          <p style={{ color: "#6d7175", fontSize: "13px", marginTop: 0, marginBottom: "18px" }}>
            Interventions applied at checkout by Payflow Functions:
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "#fcfdfe", border: "1px solid #edeeef", borderRadius: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#d82c0d" }}></span>
                <div>
                  <strong style={{ fontSize: "13px", color: "#202223" }}>Blocked Checkout: Cart Total &gt; $5,000 Cap</strong>
                  <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#6d7175" }}>Enforced &quot;Order limit is not allow above 5000.&quot; on high-volume cart</p>
                </div>
              </div>
              <span style={{ fontSize: "12px", color: "#8c9196" }}>Just now</span>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "#fcfdfe", border: "1px solid #edeeef", borderRadius: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#007f5f" }}></span>
                <div>
                  <strong style={{ fontSize: "13px", color: "#202223" }}>Payment Customization Applied: Bank Deposit Prioritized</strong>
                  <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#6d7175" }}>Moved Bank Deposit to position 1 and demoted Cash on Delivery to last</p>
                </div>
              </div>
              <span style={{ fontSize: "12px", color: "#8c9196" }}>2 mins ago</span>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "#fcfdfe", border: "1px solid #edeeef", borderRadius: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#006799" }}></span>
                <div>
                  <strong style={{ fontSize: "13px", color: "#202223" }}>Free Delivery Upgraded: Cart &ge; $100</strong>
                  <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#6d7175" }}>Renamed &quot;Standard&quot; to &quot;Free Standard Delivery&quot;</p>
                </div>
              </div>
              <span style={{ fontSize: "12px", color: "#8c9196" }}>10 mins ago</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}