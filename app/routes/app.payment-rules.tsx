import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { Link, useLoaderData, Form, Outlet, useLocation } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { getPaymentRules, deletePaymentRule } from "../models/payment.server";

const FUNCTION_HANDLE = "payment-rules-function";
const CUSTOMIZATION_TITLE = "PayFlow Payment Rules";
const METAFIELD_NAMESPACE = "$app:payment-rules-function";
const METAFIELD_KEY = "function-configuration";

// Self-contained Metafield Sync Function (No external import error possible)
async function syncPaymentRulesMetafield(admin: any, shop: string) {
  try {
    const shopRecord = await prisma.shop.findUnique({ where: { shop } });
    if (!shopRecord) return;

    let customizationId = shopRecord.paymentCustomizationId;

    if (!customizationId) {
      const listRes = await admin.graphql(
        `#graphql
        query FindCustomizations {
          paymentCustomizations(first: 25) {
            nodes {
              id
              title
            }
          }
        }
        `
      );
      const listJson = await listRes.json();
      const existing = listJson?.data?.paymentCustomizations?.nodes?.find(
        (n: any) => n.title === CUSTOMIZATION_TITLE || n.title?.toLowerCase().includes("payflow")
      );

      if (existing?.id) {
        customizationId = existing.id;
        await prisma.shop.update({
          where: { id: shopRecord.id },
          data: { paymentCustomizationId: customizationId },
        });
      }
    }

    if (!customizationId) return;

    const rules = await getPaymentRules(shop);
    const activeRules = rules
      .filter((r) => r.status)
      .sort((a, b) => a.priority - b.priority)
      .map((r) => ({
        id: r.id,
        priority: r.priority,
        conditions: r.conditions.map((c) => ({
          field: c.field,
          operator: c.operator,
          value: c.value,
        })),
        actions: r.actions.map((a) => ({
          actionType: a.actionType,
          actionValue: a.actionValue,
        })),
      }));

    const payloadString = JSON.stringify(activeRules);

    await admin.graphql(
      `#graphql
      mutation SetPaymentRulesMetafield($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            id
          }
          userErrors {
            field
            message
          }
        }
      }
      `,
      {
        variables: {
          metafields: [
            {
              ownerId: customizationId,
              namespace: METAFIELD_NAMESPACE,
              key: METAFIELD_KEY,
              type: "json",
              value: payloadString,
            },
            {
              ownerId: customizationId,
              namespace: "$app",
              key: "payment_rules",
              type: "json",
              value: payloadString,
            },
          ],
        },
      }
    );
  } catch (err) {
    console.error("Payment rules sync error:", err);
  }
}

export async function loader({ request }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);
  const [rules, shopRecord] = await Promise.all([
    getPaymentRules(session.shop),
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

  if (intent === "delete" && id) {
    await deletePaymentRule(id, session.shop);
    await syncPaymentRulesMetafield(admin, session.shop);
    return { deleted: true };
  }

  return null;
}

export default function PaymentRules() {
  const { rules, currentPlan, isPro } = useLoaderData<typeof loader>();
  const location = useLocation();
  const isNestedRoute = location.pathname !== "/app/payment-rules";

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
            Payment Customization Rules
          </h1>
          <p style={{ color: "#6d7175", margin: 0, fontSize: "14px" }}>
            Prioritize preferred payment methods and hide Cash on Delivery (COD) based on cart thresholds and countries.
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
              to="/app/payment-rules/new"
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
              <span>+</span> New Payment Rule
            </Link>
          )}
        </div>
      </header>

      {/* Limit Reached Banner for Free Plan */}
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
            <strong style={{ fontSize: "14px", color: "#8a6100" }}>🔒 Starter Plan Limit Reached (2/2 Payment Rules)</strong>
            <p style={{ margin: "2px 0 0", fontSize: "13px", color: "#6d7175" }}>
              Upgrade to PayFlow Pro ($4.99/mo) to create unlimited payment gateway hiding and reordering rules.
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
            Upgrade to Pro
          </Link>
        </div>
      )}

      {/* Rules Table Card */}
      <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "24px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "600", color: "#202223" }}>
            Configured Rules ({rules.length})
          </h3>
          <span style={{ fontSize: "12px", background: "#f1f2f3", color: "#454f5b", padding: "3px 10px", borderRadius: "12px", fontWeight: "500" }}>
            {activeCount} Active in Checkout
          </span>
        </div>

        {rules.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center" }}>
            <span style={{ fontSize: "36px", display: "block", marginBottom: "12px" }}>💳</span>
            <h4 style={{ margin: "0 0 6px 0", fontSize: "16px", color: "#202223" }}>No Payment Rules Configured</h4>
            <p style={{ margin: "0 0 18px 0", color: "#6d7175", fontSize: "13px" }}>
              Create your first rule to hide COD or reorder Bank Deposit at checkout.
            </p>
            <Link
              to="/app/payment-rules/new"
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
              + Create Rule
            </Link>
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #e1e3e5", color: "#6d7175", fontSize: "12px", textTransform: "uppercase" }}>
                <th style={{ padding: "12px 10px" }}>Rule Name</th>
                <th style={{ padding: "12px 10px" }}>Priority</th>
                <th style={{ padding: "12px 10px" }}>Status</th>
                <th style={{ padding: "12px 10px", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id} style={{ borderBottom: "1px solid #f1f2f3" }}>
                  <td style={{ padding: "14px 10px", fontWeight: "600", color: "#202223" }}>{rule.name}</td>
                  <td style={{ padding: "14px 10px" }}>
                    <span style={{ background: "#f1f2f3", color: "#454f5b", padding: "2px 8px", borderRadius: "4px", fontSize: "12px", fontWeight: "500" }}>
                      #{rule.priority}
                    </span>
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
                      {rule.status ? "Enabled" : "Disabled"}
                    </span>
                  </td>
                  <td style={{ padding: "14px 10px", textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: "12px", alignItems: "center" }}>
                      <Link
                        to={`/app/payment-rules/edit/${rule.id}`}
                        style={{ color: "#006f5c", textDecoration: "none", fontWeight: "600" }}
                      >
                        Edit
                      </Link>
                      <span style={{ color: "#d2d5d8" }}>|</span>
                      <Form
                        method="post"
                        onSubmit={(e) => {
                          if (!confirm(`Are you sure you want to delete rule "${rule.name}"?`)) {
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
                            border: "none",
                            background: "transparent",
                            color: "#d82c0d",
                            cursor: "pointer",
                            padding: 0,
                            fontWeight: "600",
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