import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useActionData, redirect, Link } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import PaymentRuleForm from "../components/PaymentRuleForm";
import {
  getPaymentRule,
  getPaymentRules,
  updatePaymentRule,
  type RuleCondition,
  type RuleActionInput,
} from "../models/payment.server";

const CUSTOMIZATION_TITLE = "Custom Checkout Rule Payment Rules";
const METAFIELD_NAMESPACE = "$app:payment-rules-function";
const METAFIELD_KEY = "function-configuration";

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
        (n: any) =>
          n.title === CUSTOMIZATION_TITLE ||
          n.title?.toLowerCase().includes("custom checkout") ||
          n.title?.toLowerCase().includes("envisflow") ||
          n.title?.toLowerCase().includes("payflow")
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
        conditions: r.conditions.map((c: any) => ({
          field: c.field,
          operator: c.operator,
          value: c.value,
          groupIndex: c.groupIndex ?? 0,
        })),
        actions: r.actions.map((a: any) => ({
          actionType: a.actionType,
          actionValue: a.actionValue,
          customTitle: a.customTitle || undefined,
          targetMode: a.targetMode || undefined,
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

function parseConditions(raw: FormDataEntryValue | null): RuleCondition[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((c) => c && c.value !== "")
      .map((c) => ({
        field:
          c.field === "country"
            ? "country"
            : c.field === "shipping_method"
            ? "shipping_method"
            : c.field === "cart_quantity"
            ? "cart_quantity"
            : "cart_total",
        operator: String(c.operator || ""),
        value: String(c.value || ""),
        groupIndex: Number.isFinite(Number(c.groupIndex)) ? Number(c.groupIndex) : 0,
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
        actionType:
          a.actionType === "rename" ||
          a.actionType === "move_first" ||
          a.actionType === "move_last"
            ? a.actionType
            : "hide",
        actionValue: String(a.actionValue || ""),
        customTitle: a.customTitle ? String(a.customTitle) : undefined,
        targetMode: a.targetMode ? String(a.targetMode) : undefined,
      }));
  } catch {
    return [];
  }
}

export async function loader({ params, request }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);
  const id = Number(params.id);
  const rule = await getPaymentRule(id, session.shop);

  if (!rule) {
    throw new Response("Rule not found", { status: 404 });
  }

  return { rule };
}

export async function action({ params, request }: ActionFunctionArgs) {
  const { session, admin } = await authenticate.admin(request);
  const id = Number(params.id);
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
    return { error: "Add at least one action with a payment method name." };
  }

  await updatePaymentRule(id, session.shop, {
    name,
    priority,
    status,
    conditions,
    actions,
  });

  await syncPaymentRulesMetafield(admin, session.shop);

  return redirect("/app/payment-rules");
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

const IconCard = ({ size = 26 }: P) => (
  <svg {...svgBase(size)}>
    <rect x="2.5" y="5" width="19" height="14" rx="3" />
    <path d="M2.5 10h19" />
    <path d="M6.5 15h4" />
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
.pe-root {
  --ink: #09090b; --text: #18181b; --muted: #52525b; --line: #e4e4e7;
  --brand: #ca8a04; --brand-d: #a16207;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  max-width: 920px; margin: 0 auto; padding: 8px 24px 56px;
  -webkit-font-smoothing: antialiased;
}
.pe-root *, .pe-root *::before, .pe-root *::after { box-sizing: border-box; }
.pe-root a { text-decoration: none; }

.pe-back {
  display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 10px; margin-bottom: 18px;
  font-size: 13px; font-weight: 700; color: var(--text); background: #fff; border: 1px solid var(--line);
  box-shadow: 0 1px 2px rgba(9,9,11,.04); transition: all .15s ease; animation: pe-rise .4s ease both;
}
.pe-back:hover { color: var(--brand-d); border-color: var(--brand); background: #fefce8; transform: translateX(-2px); }

.pe-header { display: flex; align-items: center; gap: 16px; margin-bottom: 22px; animation: pe-rise .5s ease both; }
.pe-header-icon {
  width: 54px; height: 54px; border-radius: 16px; flex: none; color: #facc15; display: inline-flex; align-items: center; justify-content: center;
  background: linear-gradient(145deg, #18181b, #09090b); border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 12px 20px -10px rgba(9,9,11,.65), inset 0 1px 0 rgba(255,255,255,.12);
}
.pe-eyebrow { display: inline-block; margin-bottom: 4px; font-size: 11px; font-weight: 800; letter-spacing: .9px; color: var(--brand-d); }
.pe-header h1 { margin: 0 0 4px; font-size: 26px; font-weight: 800; letter-spacing: -.6px; color: var(--ink); }
.pe-header p { margin: 0; font-size: 14px; line-height: 1.55; color: var(--muted); }

.pe-form { animation: pe-rise .55s ease both; }
.pe-root a:focus-visible { outline: 3px solid rgba(250,204,21,.6); outline-offset: 2px; }

@keyframes pe-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (max-width: 640px) {
  .pe-root { padding: 4px 14px 40px; }
  .pe-header h1 { font-size: 22px; }
}
@media (prefers-reduced-motion: reduce) { .pe-root * { animation: none !important; transition: none !important; } }
`;

export default function EditPaymentRule() {
  const { rule } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();

  return (
    <div className="pe-root">
      <style>{css}</style>

      <Link to="/app/payment-rules" className="pe-back">
        <IconBack /> Back to Payment Rules
      </Link>

      <header className="pe-header">
        <span className="pe-header-icon">
          <IconCard />
        </span>
        <div>
          <span className="pe-eyebrow">EDIT RULE</span>
          <h1>Edit Payment Rule</h1>
          <p>Update conditions, actions, and priority for &ldquo;{rule.name}&rdquo;.</p>
        </div>
      </header>

      <div className="pe-form">
        <PaymentRuleForm
          rule={rule as any}
          submitLabel="Update Rule"
          error={actionData?.error}
        />
      </div>
    </div>
  );
}