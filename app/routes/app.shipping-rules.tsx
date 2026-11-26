import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { Link, useLoaderData, Form, Outlet, useLocation } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { getShippingRules, deleteShippingRule } from "../models/shipping.server";
import { syncDeliveryRulesMetafield } from "../models/delivery-metafield-sync.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);

  const [rules, shopRecord] = await Promise.all([
    getShippingRules(session.shop),
    prisma.shop.findUnique({ where: { shop: session.shop } }),
  ]);

  const currentPlan = shopRecord?.plan || "Starter";
  const isPro = currentPlan.toLowerCase() === "pro" || currentPlan.toLowerCase() === "enterprise";

  return { rules, currentPlan, isPro };
}

export async function action({ request }: ActionFunctionArgs) {
  const { session, admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const intent = formData.get("intent");
  const id = Number(formData.get("id"));

  // 1. DELETE SHIPPING RULE & SYNC
  if (intent === "delete" && id) {
    await deleteShippingRule(id, session.shop);
    await syncDeliveryRulesMetafield(admin, session.shop);
    return { deleted: true };
  }

  // 2. TOGGLE ENABLE / DISABLE & SYNC
  if (intent === "toggle" && id) {
    const currentStatus = formData.get("currentStatus") === "true";
    await prisma.rule.updateMany({
      where: { id, type: "SHIPPING", shop: { shop: session.shop } },
      data: { status: !currentStatus },
    });
    await syncDeliveryRulesMetafield(admin, session.shop);
    return { toggled: true };
  }

  return null;
}

function formatActionLabel(actionType: string, actionValue: string) {
  if (actionType === "rename" && actionValue.includes(":::")) {
    const [target, newName] = actionValue.split(":::");
    return `rename: ${target} → ${newName}`;
  }
  return `${actionType}: ${actionValue}`;
}

export default function ShippingRules() {
  const { rules, currentPlan, isPro } = useLoaderData<typeof loader>();
  const location = useLocation();
  const isNestedRoute = location.pathname !== "/app/shipping-rules";

  // Render /new or /edit/$id sub-routes
  if (isNestedRoute) {
    return <Outlet />;
  }

  const activeCount = rules.filter((r) => r.status).length;
  const isLimitReached = !isPro && rules.length >= 2;

  return (
    <div style={{ maxWidth: "1050px", margin: "0 auto", padding: "0 24px", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* Top Header */}
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: "700", margin: "0 0 6px 0", color: "#202223" }}>
            Shipping & Delivery Rules
          </h1>
          <p style={{ color: "#6d7175", margin: 0, fontSize: "14px" }}>
            Configure free shipping thresholds, rename methods, and reorder delivery options at checkout.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span
            style={{
              background: isPro ? "#e3f1df" : "#f1f2f3",
              color: isPro ? "#007f5f" : "#454f5b",
              padding: "6px 12px",
              borderRadius: "20px",
              fontSize: "12px",
              fontWeight: "700",
            }}
          >
            {isPro ? `✓ ${currentPlan} Plan (Unlimited)` : `${currentPlan} Plan (${rules.length}/2 Rules Used)`}
          </span>

          {isLimitReached ? (
            <Link
              to="/app/billing"
              style={{
                background: "#202223",
                color: "#fff",
                padding: "10px 18px",
                borderRadius: "6px",
                textDecoration: "none",
                fontWeight: "600",
                fontSize: "13px",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <span>🔒</span> Upgrade for More Rules
            </Link>
          ) : (
            <Link
              to="/app/shipping-rules/new"
              style={{
                background: "#008060",
                color: "#fff",
                padding: "10px 18px",
                borderRadius: "6px",
                textDecoration: "none",
                fontWeight: "600",
                fontSize: "14px",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                boxShadow: "0 1px 2px rgba(0,0,0,0.1)",
              }}
            >
              <span>+</span> Create Shipping Rule
            </Link>
          )}
        </div>
      </header>

      {/* Starter Plan Limit Banner */}
      {isLimitReached && (
        <div
          style={{
            background: "#fff",
            border: "1px solid #ffd27d",
            borderRadius: "10px",
            padding: "16px 20px",
            marginBottom: "24px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <strong style={{ fontSize: "14px", color: "#8a6100" }}>🔒 Starter Plan Limit Reached (2/2 Shipping Rules)</strong>
            <p style={{ margin: "2px 0 0", fontSize: "13px", color: "#6d7175" }}>
              Upgrade to PayFlow Pro ($4.99/mo) to create unlimited shipping customization rules.
            </p>
          </div>
          <Link
            to="/app/billing"
            style={{
              background: "#008060",
              color: "#fff",
              padding: "8px 16px",
              borderRadius: "6px",
              textDecoration: "none",
              fontSize: "13px",
              fontWeight: "600",
              whiteSpace: "nowrap",
            }}
          >
            Upgrade to Pro ($9/mo)
          </Link>
        </div>
      )}

      {/* Configured Shipping Rules Card */}
      <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "24px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "600", color: "#202223" }}>
            Configured Shipping Rules ({rules.length})
          </h3>
          <span style={{ fontSize: "12px", background: "#f1f2f3", color: "#454f5b", padding: "3px 10px", borderRadius: "12px", fontWeight: "500" }}>
            {activeCount} Active in Checkout
          </span>
        </div>

        {rules.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center" }}>
            <span style={{ fontSize: "36px", display: "block", marginBottom: "12px" }}>🚚</span>
            <h4 style={{ margin: "0 0 6px 0", fontSize: "16px", color: "#202223" }}>No Shipping Rules Configured</h4>
            <p style={{ margin: "0 0 18px 0", color: "#6d7175", fontSize: "13px" }}>
              Create your first delivery customization rule (e.g., Rename Standard to Free Standard Delivery over $100).
            </p>
            <Link
              to="/app/shipping-rules/new"
              style={{
                background: "#008060",
                color: "#fff",
                padding: "8px 16px",
                borderRadius: "6px",
                textDecoration: "none",
                fontWeight: "600",
                fontSize: "13px",
              }}
            >
              + Create Shipping Rule
            </Link>
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #e1e3e5", color: "#6d7175", fontSize: "12px", textTransform: "uppercase" }}>
                <th style={{ padding: "12px 10px" }}>Rule Name</th>
                <th style={{ padding: "12px 10px" }}>Priority</th>
                <th style={{ padding: "12px 10px" }}>Action</th>
                <th style={{ padding: "12px 10px" }}>Status</th>
                <th style={{ padding: "12px 10px", textAlign: "right" }}>Manage</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id} style={{ borderBottom: "1px solid #f1f2f3" }}>
                  <td style={{ padding: "14px 10px" }}>
                    <div style={{ fontWeight: "600", color: "#202223" }}>{rule.name}</div>
                    <div style={{ fontSize: "12px", color: "#6d7175", marginTop: "2px" }}>
                      When: {rule.conditions?.map((c) => `${c.field} ${c.operator} ${c.value}`).join(", ") || "Always"}
                    </div>
                  </td>
                  <td style={{ padding: "14px 10px" }}>
                    <span style={{ background: "#f1f2f3", color: "#454f5b", padding: "2px 8px", borderRadius: "4px", fontSize: "12px", fontWeight: "500" }}>
                      #{rule.priority}
                    </span>
                  </td>
                  <td style={{ padding: "14px 10px" }}>
                    {rule.actions?.map((a, idx) => (
                      <span
                        key={idx}
                        style={{
                          display: "inline-block",
                          background: "#e0f5fe",
                          color: "#006799",
                          padding: "3px 8px",
                          borderRadius: "4px",
                          fontSize: "12px",
                          fontWeight: "500",
                          marginRight: "6px",
                        }}
                      >
                        {formatActionLabel(a.actionType, a.actionValue)}
                      </span>
                    ))}
                  </td>
                  <td style={{ padding: "14px 10px" }}>
                    <span
                      style={{
                        padding: "3px 8px",
                        borderRadius: "4px",
                        fontSize: "12px",
                        fontWeight: "500",
                        background: rule.status ? "#e3f1df" : "#ffebe6",
                        color: rule.status ? "#007f5f" : "#d82c0d",
                      }}
                    >
                      {rule.status ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td style={{ padding: "14px 10px", textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: "10px", alignItems: "center" }}>
                      <Form method="post" style={{ display: "inline" }}>
                        <input type="hidden" name="intent" value="toggle" />
                        <input type="hidden" name="id" value={rule.id} />
                        <input type="hidden" name="currentStatus" value={String(rule.status)} />
                        <button
                          type="submit"
                          style={{
                            background: "#fff",
                            border: "1px solid #c4cdd5",
                            borderRadius: "6px",
                            padding: "4px 10px",
                            fontSize: "12px",
                            fontWeight: "600",
                            color: "#202223",
                            cursor: "pointer",
                          }}
                        >
                          {rule.status ? "Disable" : "Enable"}
                        </button>
                      </Form>

                      <Link
                        to={`/app/shipping-rules/edit/${rule.id}`}
                        style={{ color: "#006f5c", textDecoration: "none", fontWeight: "600" }}
                      >
                        Edit
                      </Link>

                      <Form
                        method="post"
                        onSubmit={(e) => {
                          if (!confirm(`Delete shipping rule "${rule.name}"?`)) {
                            e.preventDefault();
                          }
                        }}
                        style={{ display: "inline" }}
                      >
                        <input type="hidden" name="intent" value="delete" />
                        <input type="hidden" name="id" value={rule.id} />
                        <button
                          type="submit"
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "#d82c0d",
                            cursor: "pointer",
                            fontWeight: "600",
                            padding: 0,
                            fontSize: "13px",
                          }}
                        >
                          Delete
                        </button>
                      </Form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}