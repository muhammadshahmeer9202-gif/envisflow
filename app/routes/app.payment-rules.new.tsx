import type { ActionFunctionArgs } from "react-router";
import { redirect, useActionData, Link } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import {
  createPaymentRule,
  getPaymentRules,
  type RuleCondition,
  type RuleActionInput,
} from "../models/payment.server";
import PaymentRuleForm from "../components/PaymentRuleForm";

const CUSTOMIZATION_TITLE = "Custom Checkout Rule Payment Rules";
const METAFIELD_NAMESPACE = "$app:payment-rules-function";
const METAFIELD_KEY = "function-configuration";

async function syncPaymentRulesLocal(admin: any, shop: string) {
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
      } else {
        const funcRes = await admin.graphql(
          `#graphql
          query GetPaymentFunctionId {
            shopifyFunctions(first: 25) {
              nodes {
                id
                apiType
                title
              }
            }
          }
          `
        );
        const funcJson = await funcRes.json();
        const funcNode = funcJson?.data?.shopifyFunctions?.nodes?.find(
          (f: any) =>
            f.apiType?.includes("payment") ||
            f.title?.toLowerCase().includes("payment")
        );

        if (funcNode?.id) {
          const createRes = await admin.graphql(
            `#graphql
            mutation CreatePaymentCustomization($input: PaymentCustomizationInput!) {
              paymentCustomizationCreate(paymentCustomization: $input) {
                paymentCustomization {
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
                input: {
                  functionId: funcNode.id,
                  title: CUSTOMIZATION_TITLE,
                  enabled: true,
                },
              },
            }
          );
          const createJson = await createRes.json();
          customizationId =
            createJson?.data?.paymentCustomizationCreate?.paymentCustomization?.id;
        }
      }

      if (customizationId) {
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
    return { error: "Add at least one action with a payment method name." };
  }

  await createPaymentRule({
    shop: session.shop,
    name,
    priority,
    status,
    conditions,
    actions,
  });

  await syncPaymentRulesLocal(admin, session.shop);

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
const IconTag = ({ size = 18 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M3 12V4h8l10 10-8 8L3 12z" />
    <circle cx="7.5" cy="8.5" r="1.3" />
  </svg>
);
const IconFilter = ({ size = 18 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M3 5h18l-7 8v6l-4-2v-4L3 5z" />
  </svg>
);
const IconBolt = ({ size = 18 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  Styles                                                                    */
/* -------------------------------------------------------------------------- */

const css = `
.pn-root {
  --ink: #09090b; --text: #18181b; --muted: #52525b; --line: #e4e4e7; --soft: #f4f4f5;
  --brand: #ca8a04; --brand-d: #a16207;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  max-width: 920px; margin: 0 auto; padding: 8px 24px 56px;
  -webkit-font-smoothing: antialiased;
}
.pn-root *, .pn-root *::before, .pn-root *::after { box-sizing: border-box; }
.pn-root a { text-decoration: none; }

.pn-back {
  display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 10px; margin-bottom: 18px;
  font-size: 13px; font-weight: 700; color: var(--text); background: #fff; border: 1px solid var(--line);
  box-shadow: 0 1px 2px rgba(9,9,11,.04); transition: all .15s ease; animation: pn-rise .4s ease both;
}
.pn-back:hover { color: var(--brand-d); border-color: var(--brand); background: #fefce8; transform: translateX(-2px); }

.pn-header { display: flex; align-items: center; gap: 16px; margin-bottom: 20px; animation: pn-rise .5s ease both; }
.pn-header-icon {
  width: 54px; height: 54px; border-radius: 16px; flex: none; color: #facc15; display: inline-flex; align-items: center; justify-content: center;
  background: linear-gradient(145deg, #18181b, #09090b); border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 12px 20px -10px rgba(9,9,11,.65), inset 0 1px 0 rgba(255,255,255,.12);
}
.pn-eyebrow { display: inline-block; margin-bottom: 4px; font-size: 11px; font-weight: 800; letter-spacing: .9px; color: var(--brand-d); }
.pn-header h1 { margin: 0 0 4px; font-size: 26px; font-weight: 800; letter-spacing: -.6px; color: var(--ink); }
.pn-header p { margin: 0; font-size: 14px; line-height: 1.55; color: var(--muted); }

.pn-tips { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; margin-bottom: 22px; }
.pn-tip {
  display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; border-radius: 14px;
  background: linear-gradient(180deg, #fefce8, #fff); border: 1px solid #fde047; animation: pn-rise .55s ease both;
}
.pn-tip-icon { width: 34px; height: 34px; border-radius: 10px; flex: none; display: inline-flex; align-items: center; justify-content: center; color: var(--brand-d); background: #fef9c3; }
.pn-tip b { display: block; font-size: 13px; font-weight: 800; color: var(--ink); }
.pn-tip span { display: block; margin-top: 2px; font-size: 12.5px; line-height: 1.5; color: var(--muted); }

.pn-form { animation: pn-rise .6s ease both; }

.pn-root a:focus-visible { outline: 3px solid rgba(250,204,21,.6); outline-offset: 2px; }

@keyframes pn-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (max-width: 640px) {
  .pn-root { padding: 4px 14px 40px; }
  .pn-header h1 { font-size: 22px; }
}
@media (prefers-reduced-motion: reduce) { .pn-root * { animation: none !important; transition: none !important; } }
`;

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function NewPaymentRule() {
  const actionData = useActionData<typeof action>();

  return (
    <div className="pn-root">
      <style>{css}</style>

      <Link to="/app/payment-rules" className="pn-back">
        <IconBack /> Back to Payment Rules
      </Link>

      <header className="pn-header">
        <span className="pn-header-icon">
          <IconCard />
        </span>
        <div>
          <span className="pn-eyebrow">NEW RULE</span>
          <h1>Create Payment Rule</h1>
          <p>Hide, rename, or reorder payment methods based on shipping method, country, cart total, or quantity.</p>
        </div>
      </header>

      <section className="pn-tips" aria-label="How it works">
        <div className="pn-tip" style={{ animationDelay: "0ms" }}>
          <span className="pn-tip-icon"><IconTag /></span>
          <div>
            <b>1. Name your rule</b>
            <span>Pick a clear name so you can find it later.</span>
          </div>
        </div>
        <div className="pn-tip" style={{ animationDelay: "70ms" }}>
          <span className="pn-tip-icon"><IconFilter /></span>
          <div>
            <b>2. Add conditions</b>
            <span>Match on shipping method, country, cart total, or quantity.</span>
          </div>
        </div>
        <div className="pn-tip" style={{ animationDelay: "140ms" }}>
          <span className="pn-tip-icon"><IconBolt /></span>
          <div>
            <b>3. Add actions</b>
            <span>Hide, rename, or move a payment method to first or last. At least one action is required.</span>
          </div>
        </div>
      </section>

      <div className="pn-form">
        <PaymentRuleForm submitLabel="Create Rule" error={actionData?.error} />
      </div>
    </div>
  );
}