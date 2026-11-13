import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useActionData, Form, useNavigation } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { getPaymentRules } from "../models/payment.server";
import { syncCheckoutRulesMetafield } from "../models/checkout-validation-sync.server";
import { syncRulesToMetafields } from "../models/metafield.server";

async function syncPaymentRulesLocal(admin: any, shop: string) {
  const shopRecord = await prisma.shop.findUnique({ where: { shop } });
  if (!shopRecord || !shopRecord.paymentCustomizationId) return;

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
        metafields { id }
        userErrors { field message }
      }
    }
    `,
    {
      variables: {
        metafields: [
          {
            ownerId: shopRecord.paymentCustomizationId,
            namespace: "$app:payment-rules-function",
            key: "function-configuration",
            type: "json",
            value: payloadString,
          },
          {
            ownerId: shopRecord.paymentCustomizationId,
            namespace: "$app",
            key: "payment_rules",
            type: "json",
            value: payloadString,
          },
        ],
      },
    }
  );
}

export async function loader({ request }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);
  const shop = await prisma.shop.findUnique({
    where: { shop: session.shop },
  });

  return {
    shopDomain: session.shop,
    shopName: shop?.name || session.shop.split(".")[0],
    plan: shop?.plan || "Starter",
  };
}

export async function action({ request }: ActionFunctionArgs) {
  const { admin, session } = await authenticate.admin(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  // 1. FORCE RESYNC ALL METAFIELDS TO SHOPIFY
  if (intent === "force_sync") {
    try {
      await syncPaymentRulesLocal(admin, session.shop);
      await syncRulesToMetafields(admin, session.shop);
      await syncCheckoutRulesMetafield(admin, session.shop);
      return { success: true, message: "All Payment, Shipping & Checkout Validation rules force-synced to Shopify successfully!" };
    } catch (err: any) {
      return { error: `Sync failed: ${err.message}` };
    }
  }

  // 2. SAVE STORE SETTINGS
  const storeName = String(formData.get("storeName") || "").trim();

  await prisma.shop.update({
    where: { shop: session.shop },
    data: { name: storeName },
  });

  return { success: true, message: "Settings saved successfully!" };
}

export default function Settings() {
  const { shopDomain, shopName } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  return (
    <div style={{ padding: "0 24px", maxWidth: "900px", margin: "0 auto", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* Header */}
      <header style={{ marginBottom: "24px" }}>
        <h1 style={{ fontSize: "24px", fontWeight: "700", margin: "0 0 6px 0", color: "#202223" }}>
          App Settings & Maintenance
        </h1>
        <p style={{ color: "#6d7175", margin: 0, fontSize: "14px" }}>
          Manage global execution settings, emergency fallbacks, and Shopify sync health.
        </p>
      </header>

      {/* Notifications */}
      {actionData?.success && (
        <div style={{ background: "#e3f1df", color: "#007f5f", padding: "12px 16px", borderRadius: "8px", marginBottom: "24px", fontWeight: "600", fontSize: "13px" }}>
          ✓ {actionData.message}
        </div>
      )}

      {actionData?.error && (
        <div style={{ background: "#ffebe6", color: "#d82c0d", padding: "12px 16px", borderRadius: "8px", marginBottom: "24px", fontWeight: "600", fontSize: "13px" }}>
          ✕ {actionData.error}
        </div>
      )}

      {/* Box 1: Store & App Profile */}
      <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "24px", marginBottom: "24px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
        <h3 style={{ margin: "0 0 16px 0", fontSize: "16px", fontWeight: "600", color: "#202223" }}>
          Store Configuration
        </h3>

        <Form method="post">
          <input type="hidden" name="intent" value="save_settings" />
          
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" }}>
            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: "500", marginBottom: "6px" }}>Shopify Domain</label>
              <input
                type="text"
                value={shopDomain}
                disabled
                style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #c4cdd5", background: "#f6f6f7", color: "#6d7175", boxSizing: "border-box" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: "500", marginBottom: "6px" }}>Display Name</label>
              <input
                type="text"
                name="storeName"
                defaultValue={shopName}
                required
                style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #c4cdd5", boxSizing: "border-box" }}
              />
            </div>
          </div>

          <div style={{ marginBottom: "20px" }}>
            <label style={{ display: "block", fontSize: "13px", fontWeight: "500", marginBottom: "6px" }}>Alert Notification Email</label>
            <input
              type="email"
              name="notificationEmail"
              placeholder="alerts@yourstore.com"
              defaultValue="admin@envisionit.io"
              style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #c4cdd5", boxSizing: "border-box" }}
            />
            <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#6d7175" }}>
              Receive instant alerts when orders exceeding $5,000 are blocked or rules trigger fraud flags.
            </p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              background: "#008060",
              color: "#fff",
              border: "none",
              padding: "10px 20px",
              borderRadius: "6px",
              fontWeight: "600",
              fontSize: "13px",
              cursor: isSubmitting ? "not-allowed" : "pointer",
            }}
          >
            {isSubmitting ? "Saving..." : "Save Store Preferences"}
          </button>
        </Form>
      </div>

      {/* Box 2: Emergency Controls & Execution Policy */}
      <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "24px", marginBottom: "24px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
        <h3 style={{ margin: "0 0 8px 0", fontSize: "16px", fontWeight: "600", color: "#202223" }}>
          Checkout Reliability & Fail-Safe Policy
        </h3>
        <p style={{ color: "#6d7175", fontSize: "13px", margin: "0 0 16px 0" }}>
          Configure how Shopify checkout behaves if external network interruptions occur.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <label style={{ display: "flex", alignItems: "flex-start", gap: "12px", cursor: "pointer" }}>
            <input type="radio" name="failPolicy" defaultChecked style={{ marginTop: "3px" }} />
            <div>
              <strong style={{ fontSize: "13px", color: "#202223" }}>Fail-Open (Recommended for Conversions)</strong>
              <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#6d7175" }}>
                Allow orders to complete normally if a temporary network timeout occurs. Never lose a sale.
              </p>
            </div>
          </label>

          <label style={{ display: "flex", alignItems: "flex-start", gap: "12px", cursor: "pointer" }}>
            <input type="radio" name="failPolicy" style={{ marginTop: "3px" }} />
            <div>
              <strong style={{ fontSize: "13px", color: "#202223" }}>Fail-Closed (Strict Fraud Protection)</strong>
              <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#6d7175" }}>
                Block checkout immediately if validation cannot be verified. Ideal for high-risk B2B merchants.
              </p>
            </div>
          </label>
        </div>
      </div>

      {/* Box 3: One-Click Metafield Health & Re-Sync */}
      <div style={{ background: "#fcfdfe", border: "1px dashed #c4cdd5", borderRadius: "10px", padding: "24px" }}>
        <h3 style={{ margin: "0 0 6px 0", fontSize: "16px", fontWeight: "600", color: "#202223" }}>
          Force Resync Rules to Shopify
        </h3>
        <p style={{ color: "#6d7175", fontSize: "13px", margin: "0 0 16px 0" }}>
          Push all active Payment, Shipping, and Checkout Validation rules directly into Shopify Metafields in one click.
        </p>

        <Form method="post">
          <input type="hidden" name="intent" value="force_sync" />
          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              background: "#202223",
              color: "#fff",
              border: "none",
              padding: "10px 18px",
              borderRadius: "6px",
              fontWeight: "600",
              fontSize: "13px",
              cursor: isSubmitting ? "not-allowed" : "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <span>🔄</span>
            {isSubmitting ? "Syncing to Shopify..." : "Force Resync All Metafields Now"}
          </button>
        </Form>
      </div>
    </div>
  );
}