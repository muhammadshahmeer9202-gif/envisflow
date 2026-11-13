import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { redirect, useLoaderData, useActionData, Link } from "react-router";
import { authenticate } from "../shopify.server";
import {
  getShippingRule,
  updateShippingRule,
  type RuleCondition,
  type RuleActionInput,
} from "../models/shipping.server";
import { syncDeliveryRulesMetafield } from "../models/delivery-metafield-sync.server";
import ShippingRuleForm from "../components/ShippingRuleForm";

export async function loader({ request, params }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);
  const id = Number(params.id);

  if (!id || Number.isNaN(id)) {
    throw new Response("Invalid ID", { status: 400 });
  }

  const rule = await getShippingRule(id, session.shop);
  if (!rule) {
    throw new Response("Shipping rule not found", { status: 404 });
  }

  return { rule };
}

export async function action({ request, params }: ActionFunctionArgs) {
  const { session, admin } = await authenticate.admin(request);
  const id = Number(params.id);

  const formData = await request.formData();
  const name = String(formData.get("name") || "").trim();
  const priority = Number(formData.get("priority") || 1);
  const status = formData.get("status") === "on";

  let conditions: RuleCondition[] = [];
  let actions: RuleActionInput[] = [];

  try {
    conditions = JSON.parse(String(formData.get("conditionsJson") || "[]"));
    actions = JSON.parse(String(formData.get("actionsJson") || "[]"));
  } catch {
    return { error: "Invalid form payload." };
  }

  if (!name) return { error: "Rule name is required." };
  if (actions.length === 0) return { error: "Add at least one action." };

  try {
    await updateShippingRule(id, {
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
    return { error: err.message || "Failed to update shipping rule." };
  }
}

export default function EditShippingRule() {
  const { rule } = useLoaderData<typeof loader>();
  const actionData = useActionData<{ error?: string }>();

  return (
    <div style={{ padding: "24px", maxWidth: "800px", margin: "0 auto" }}>
      <div style={{ marginBottom: "20px" }}>
        <Link to="/app/shipping-rules" style={{ color: "#006f5c", textDecoration: "none", fontWeight: "500" }}>
          ← Back to Shipping Rules
        </Link>
      </div>

      <header style={{ marginBottom: "24px" }}>
        <h1 style={{ fontSize: "24px", fontWeight: "600", margin: "0 0 6px 0" }}>
          Edit Shipping Rule: {rule.name}
        </h1>
        <p style={{ color: "#6d7175", margin: 0 }}>Modify shipping rate settings and priority.</p>
      </header>

      <ShippingRuleForm
        rule={{
          name: rule.name,
          priority: rule.priority,
          status: rule.status,
          conditions: rule.conditions.map((c) => ({
            field: c.field as any,
            operator: c.operator,
            value: c.value,
          })),
          actions: rule.actions.map((a) => ({
            actionType: a.actionType as any,
            actionValue: a.actionValue,
            customTitle: (a as any).customTitle ?? "",
          })),
        }}
        error={actionData?.error}
      />
    </div>
  );
}