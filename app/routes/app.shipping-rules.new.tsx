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
.sn-root {
  --ink: #09090b; --text: #18181b; --muted: #52525b; --line: #e4e4e7; --soft: #f4f4f5;
  --brand: #ca8a04; --brand-d: #a16207;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  max-width: 880px; margin: 0 auto; padding: 8px 24px 56px;
  -webkit-font-smoothing: antialiased;
}
.sn-root *, .sn-root *::before, .sn-root *::after { box-sizing: border-box; }
.sn-root a { text-decoration: none; }

.sn-back {
  display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 10px; margin-bottom: 18px;
  font-size: 13px; font-weight: 700; color: var(--text); background: #fff; border: 1px solid var(--line);
  box-shadow: 0 1px 2px rgba(9,9,11,.04); transition: all .15s ease; animation: sn-rise .4s ease both;
}
.sn-back:hover { color: var(--brand-d); border-color: var(--brand); background: #fefce8; transform: translateX(-2px); }

.sn-header { display: flex; align-items: center; gap: 16px; margin-bottom: 20px; animation: sn-rise .5s ease both; }
.sn-header-icon {
  width: 54px; height: 54px; border-radius: 16px; flex: none; color: #facc15; display: inline-flex; align-items: center; justify-content: center;
  background: linear-gradient(145deg, #18181b, #09090b); border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 12px 20px -10px rgba(9,9,11,.65), inset 0 1px 0 rgba(255,255,255,.12);
}
.sn-eyebrow { display: inline-block; margin-bottom: 4px; font-size: 11px; font-weight: 800; letter-spacing: .9px; color: var(--brand-d); }
.sn-header h1 { margin: 0 0 4px; font-size: 26px; font-weight: 800; letter-spacing: -.6px; color: var(--ink); }
.sn-header p { margin: 0; font-size: 14px; line-height: 1.55; color: var(--muted); }

.sn-tips { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px; margin-bottom: 22px; }
.sn-tip {
  display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; border-radius: 14px;
  background: linear-gradient(180deg, #fefce8, #fff); border: 1px solid #fde047; animation: sn-rise .55s ease both;
}
.sn-tip-icon { width: 34px; height: 34px; border-radius: 10px; flex: none; display: inline-flex; align-items: center; justify-content: center; color: var(--brand-d); background: #fef9c3; }
.sn-tip b { display: block; font-size: 13px; font-weight: 800; color: var(--ink); }
.sn-tip span { display: block; margin-top: 2px; font-size: 12.5px; line-height: 1.5; color: var(--muted); }

.sn-form { animation: sn-rise .6s ease both; }

.sn-root a:focus-visible { outline: 3px solid rgba(250,204,21,.6); outline-offset: 2px; }

@keyframes sn-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (max-width: 640px) {
  .sn-root { padding: 4px 14px 40px; }
  .sn-header h1 { font-size: 22px; }
}
@media (prefers-reduced-motion: reduce) { .sn-root * { animation: none !important; transition: none !important; } }
`;

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function NewShippingRulePage() {
  const actionData = useActionData<{ error?: string }>();

  return (
    <div className="sn-root">
      <style>{css}</style>

      <Link to="/app/shipping-rules" className="sn-back">
        <IconBack /> Back to Shipping Rules
      </Link>

      <header className="sn-header">
        <span className="sn-header-icon">
          <IconTruck />
        </span>
        <div>
          <span className="sn-eyebrow">NEW RULE</span>
          <h1>Create Shipping Rule</h1>
          <p>Configure dynamic delivery options and free shipping thresholds.</p>
        </div>
      </header>

      <section className="sn-tips" aria-label="How it works">
        <div className="sn-tip" style={{ animationDelay: "0ms" }}>
          <span className="sn-tip-icon"><IconTag /></span>
          <div>
            <b>1. Name your rule</b>
            <span>Pick a clear name so you can find it later.</span>
          </div>
        </div>
        <div className="sn-tip" style={{ animationDelay: "70ms" }}>
          <span className="sn-tip-icon"><IconFilter /></span>
          <div>
            <b>2. Add conditions</b>
            <span>Match on cart total or country.</span>
          </div>
        </div>
        <div className="sn-tip" style={{ animationDelay: "140ms" }}>
          <span className="sn-tip-icon"><IconBolt /></span>
          <div>
            <b>3. Add actions</b>
            <span>At least one action with a delivery option name is required.</span>
          </div>
        </div>
      </section>

      <div className="sn-form">
        <ShippingRuleForm error={actionData?.error} />
      </div>
    </div>
  );
}