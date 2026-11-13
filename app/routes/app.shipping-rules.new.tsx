import type { ActionFunctionArgs } from "react-router";
import { redirect, useActionData, Link } from "react-router";
import { authenticate } from "../shopify.server";
import { createShippingRule, type RuleCondition, type RuleActionInput } from "../models/shipping.server";
import { syncDeliveryRulesMetafield } from "../models/delivery-metafield-sync.server";
import ShippingRuleForm from "../components/ShippingRuleForm";

function parseConditions(raw: FormDataEntryValue | null): RuleCondition[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((c) => c && c.value !== "")
      .map((c) => ({
        field: c.field === "country" ? "country" : "cart_total",
        operator: String(c.operator || ""),
        value: String(c.value || "").trim(),
      }));
  } catch {
    return [];
  }
}

function parseActions(raw: FormDataEntryValue | null): RuleActionInput[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((a) => a && a.actionValue !== "")
      .map((a) => ({
        actionType: a.actionType,
        actionValue: String(a.actionValue || "").trim(),
        customTitle: a.customTitle ? String(a.customTitle).trim() : undefined,
      }));
  } catch {
    return [];
  }
}

export async function action({ request }: ActionFunctionArgs) {
  const { session, admin } = await authenticate.admin(request);
  const formData = await request.formData();

  const name = String(formData.get("name") || "").trim();
  const priority = Number(formData.get("priority") || 1);
  const status = formData.get("status") === "on";
  const conditions = parseConditions(formData.get("conditionsJson"));
  const actions = parseActions(formData.get("actionsJson"));

  if (!name) {
    return { error: "Rule name is required." };
  }

  if (actions.length === 0) {
    return { error: "Add at least one action with a delivery option name." };
  }

  try {
    await createShippingRule({
      shop: session.shop,
      name,
      priority,
      status,
      conditions,
      actions,
    });

    await syncDeliveryRulesMetafield(admin, session.shop);
    return redirect("/app/shipping-rules");
  } catch (err: any) {
    return { error: err.message || "Failed to create shipping rule." };
  }
}

export default function NewShippingRulePage() {
  const actionData = useActionData<{ error?: string }>();

  return (
    <div style={{ padding: "24px", maxWidth: "800px", margin: "0 auto" }}>
      <div style={{ marginBottom: "20px" }}>
        <Link to="/app/shipping-rules" style={{ color: "#006f5c", textDecoration: "none", fontWeight: "500" }}>
          ← Back to Shipping Rules
        </Link>
      </div>

      <header style={{ marginBottom: "24px" }}>
        <h1 style={{ fontSize: "24px", fontWeight: "600", margin: "0 0 6px 0" }}>Create Shipping Rule</h1>
        <p style={{ color: "#6d7175", margin: 0 }}>Configure dynamic delivery options and free shipping thresholds.</p>
      </header>

      <ShippingRuleForm error={actionData?.error} />
    </div>
  );
}