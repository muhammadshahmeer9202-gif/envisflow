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

/* -------------------------------------------------------------------------- */
/*  Icons                                                                     */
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

const IconTruck = ({ size = 26 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M2.5 6.5h11v10h-11z" />
    <path d="M13.5 10h4l3 3v3.5h-7" />
    <circle cx="7" cy="17.5" r="1.8" />
    <circle cx="17" cy="17.5" r="1.8" />
  </svg>
);
const IconBack = ({ size = 15 }: P) => (
  <svg {...svgBase(size)} strokeWidth={2.2}>
    <path d="M19 12H5" />
    <path d="M11 6l-6 6 6 6" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  Styles                                                                    */
/* -------------------------------------------------------------------------- */

const css = `
.se-root {
  --ink: #09090b; --text: #18181b; --muted: #52525b; --line: #e4e4e7;
  --brand: #ca8a04; --brand-d: #a16207;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  max-width: 880px; margin: 0 auto; padding: 8px 24px 56px;
  -webkit-font-smoothing: antialiased;
}
.se-root *, .se-root *::before, .se-root *::after { box-sizing: border-box; }
.se-root a { text-decoration: none; }

.se-back {
  display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 10px; margin-bottom: 18px;
  font-size: 13px; font-weight: 700; color: var(--text); background: #fff; border: 1px solid var(--line);
  box-shadow: 0 1px 2px rgba(9,9,11,.04); transition: all .15s ease; animation: se-rise .4s ease both;
}
.se-back:hover { color: var(--brand-d); border-color: var(--brand); background: #fefce8; transform: translateX(-2px); }

.se-header { display: flex; align-items: center; gap: 16px; margin-bottom: 22px; animation: se-rise .5s ease both; }
.se-header-icon {
  width: 54px; height: 54px; border-radius: 16px; flex: none; color: #facc15; display: inline-flex; align-items: center; justify-content: center;
  background: linear-gradient(145deg, #18181b, #09090b); border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 12px 20px -10px rgba(9,9,11,.65), inset 0 1px 0 rgba(255,255,255,.12);
}
.se-eyebrow { display: inline-block; margin-bottom: 4px; font-size: 11px; font-weight: 800; letter-spacing: .9px; color: var(--brand-d); }
.se-header h1 { margin: 0 0 4px; font-size: 26px; font-weight: 800; letter-spacing: -.6px; color: var(--ink); }
.se-header p { margin: 0; font-size: 14px; line-height: 1.55; color: var(--muted); }

.se-form { animation: se-rise .55s ease both; }
.se-root a:focus-visible { outline: 3px solid rgba(250,204,21,.6); outline-offset: 2px; }

@keyframes se-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (max-width: 640px) {
  .se-root { padding: 4px 14px 40px; }
  .se-header h1 { font-size: 22px; }
}
@media (prefers-reduced-motion: reduce) { .se-root * { animation: none !important; transition: none !important; } }
`;

export default function EditShippingRule() {
  const { rule } = useLoaderData<typeof loader>();
  const actionData = useActionData<{ error?: string }>();

  return (
    <div className="se-root">
      <style>{css}</style>

      <Link to="/app/shipping-rules" className="se-back">
        <IconBack /> Back to Shipping Rules
      </Link>

      <header className="se-header">
        <span className="se-header-icon">
          <IconTruck />
        </span>
        <div>
          <span className="se-eyebrow">EDIT RULE</span>
          <h1>Edit Shipping Rule: {rule.name}</h1>
          <p>Modify shipping rate settings, conditions, and priority.</p>
        </div>
      </header>

      <div className="se-form">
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
    </div>
  );
}