import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { Link, useLoaderData, Form, Outlet, useLocation } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { getPaymentRules, deletePaymentRule } from "../models/payment.server";

const FUNCTION_HANDLE = "payment-rules-function";
const CUSTOMIZATION_TITLE = "Custom Checkout Rule Payment Rules";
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

export async function loader({ request }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);
  const [rules, shopRecord] = await Promise.all([
    getPaymentRules(session.shop),
    prisma.shop.findUnique({ where: { shop: session.shop } }),
  ]);

  const rawPlan = shopRecord?.plan || "Free";
  const currentPlan = ["starter", "free plan", "free"].includes(rawPlan.toLowerCase())
    ? "Free"
    : rawPlan;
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
const IconPlus = ({ size = 16 }: P) => (
  <svg {...svgBase(size)} strokeWidth={2.4}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);
const IconLock = ({ size = 15 }: P) => (
  <svg {...svgBase(size)}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 118 0v2.5" />
  </svg>
);
const IconEdit = ({ size = 14 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M4 20h4L19 9a2.1 2.1 0 00-3-3L5 17l-1 3z" />
    <path d="M14.5 7.5l3 3" />
  </svg>
);
const IconTrash = ({ size = 14 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M4 7h16" />
    <path d="M9 7V4.5h6V7" />
    <path d="M6.5 7l1 13h9l1-13" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
  </svg>
);
const IconCheck = ({ size = 14 }: P) => (
  <svg {...svgBase(size)} strokeWidth={3}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const IconArrow = ({ size = 14 }: P) => (
  <svg {...svgBase(size)} strokeWidth={2.2}>
    <path d="M5 12h14" />
    <path d="M13 6l6 6-6 6" />
  </svg>
);
const IconLayers = ({ size = 20 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 3l9 5-9 5-9-5 9-5z" />
    <path d="M3 13l9 5 9-5" />
  </svg>
);
const IconPause = ({ size = 20 }: P) => (
  <svg {...svgBase(size)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M10 9v6" />
    <path d="M14 9v6" />
  </svg>
);
const IconCrown = ({ size = 14 }: P) => (
  <svg {...svgBase(size)} fill="currentColor" stroke="none">
    <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  Styles                                                                    */
/* -------------------------------------------------------------------------- */

const css = `
.pr-root {
  --ink: #09090b; --text: #18181b; --muted: #52525b; --line: #e4e4e7; --soft: #f4f4f5;
  --brand: #ca8a04; --brand-d: #a16207; --blue: #2f6fdd;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  max-width: 1120px; margin: 0 auto; padding: 8px 24px 48px;
  -webkit-font-smoothing: antialiased;
}
.pr-root *, .pr-root *::before, .pr-root *::after { box-sizing: border-box; }
.pr-root a { text-decoration: none; }

/* Header */
.pr-header { display: flex; justify-content: space-between; align-items: center; gap: 20px; flex-wrap: wrap; margin-bottom: 22px; animation: pr-rise .5s ease both; }
.pr-title { display: flex; align-items: center; gap: 16px; }
.pr-title-icon {
  width: 54px; height: 54px; border-radius: 16px; flex: none; color: #facc15; display: inline-flex; align-items: center; justify-content: center;
  background: linear-gradient(145deg, #18181b, #09090b); border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 12px 20px -10px rgba(9,9,11,.65), inset 0 1px 0 rgba(255,255,255,.12);
}
.pr-header h1 { margin: 0 0 4px; font-size: 26px; font-weight: 800; letter-spacing: -.6px; color: var(--ink); }
.pr-header p { margin: 0; font-size: 14px; line-height: 1.55; color: var(--muted); max-width: 600px; }
.pr-header-right { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.pr-plan { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border-radius: 999px; font-size: 12px; font-weight: 800; white-space: nowrap; }
.pr-plan.free { background: #f4f4f5; color: #3f3f46; border: 1px solid var(--line); }
.pr-plan.pro { background: #09090b; color: #facc15; border: 1px solid rgba(250,204,21,.35); }

/* Buttons */
.pr-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 11px 18px; border-radius: 11px; border: none; cursor: pointer;
  font-family: inherit; font-size: 13px; font-weight: 800; color: #fff; white-space: nowrap; transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
}
.pr-btn:hover { transform: translateY(-1px); }
.pr-btn.green, .pr-btn.amber {
  background: linear-gradient(180deg, #fde047, #facc15); color: #09090b;
  box-shadow: 0 8px 16px -8px rgba(202,138,4,.55), inset 0 1px 0 rgba(255,255,255,.4);
}
.pr-btn.green:hover, .pr-btn.amber:hover { background: #fde047; }
.pr-btn.dark {
  background: linear-gradient(180deg, #18181b, #09090b); color: #facc15;
  border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 8px 16px -8px rgba(9,9,11,.7), inset 0 1px 0 rgba(255,255,255,.12);
}

/* Limit banner */
.pr-meter {
  display: flex; justify-content: space-between; align-items: center; gap: 20px; flex-wrap: wrap; margin-bottom: 20px; padding: 16px 20px; border-radius: 16px;
  background: #fff; border: 1px solid var(--line); box-shadow: 0 1px 2px rgba(9,9,11,.04); animation: pr-rise .55s ease both;
}
.pr-meter.full {
  background: radial-gradient(460px 200px at 100% 0%, rgba(250,204,21,.16), transparent 60%), linear-gradient(135deg, #09090b 0%, #18181b 100%);
  border-color: rgba(250,204,21,.28); box-shadow: 0 16px 32px -20px rgba(9,9,11,.65);
}
.pr-meter-left { flex: 1; min-width: 260px; }
.pr-meter-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 800; color: var(--ink); }
.pr-meter.full .pr-meter-title { color: #fde047; }
.pr-meter-sub { margin: 3px 0 10px; font-size: 13px; line-height: 1.55; color: var(--muted); }
.pr-meter.full .pr-meter-sub { color: rgba(255,255,255,.76); }
.pr-bar { height: 8px; border-radius: 99px; background: var(--soft); overflow: hidden; }
.pr-meter.full .pr-bar { background: rgba(255,255,255,.14); }
.pr-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #facc15, #ca8a04); transition: width .7s cubic-bezier(.2,.8,.2,1); }
.pr-meter.full .pr-bar i { background: linear-gradient(90deg, #fde047, #facc15); }

/* Mini stats */
.pr-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; margin-bottom: 22px; }
.pr-stat { display: flex; align-items: center; gap: 14px; padding: 16px 18px; background: #fff; border: 1px solid var(--line); border-radius: 16px; box-shadow: 0 1px 2px rgba(9,9,11,.04); animation: pr-rise .55s ease both; }
.pr-stat-icon { width: 42px; height: 42px; border-radius: 12px; flex: none; display: inline-flex; align-items: center; justify-content: center; color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, #fff); }
.pr-stat b { display: block; font-size: 24px; line-height: 1.1; font-weight: 800; letter-spacing: -.8px; color: var(--ink); }
.pr-stat span { font-size: 12.5px; font-weight: 600; color: var(--muted); }

/* Card + table */
.pr-card { background: #fff; border: 1px solid var(--line); border-radius: 20px; padding: 26px; box-shadow: 0 1px 2px rgba(9,9,11,.04), 0 16px 32px -26px rgba(9,9,11,.25); animation: pr-rise .6s ease both; }
.pr-card-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 18px; }
.pr-card-head h3 { margin: 0; font-size: 17px; font-weight: 800; letter-spacing: -.3px; color: var(--ink); }
.pr-count { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 800; padding: 5px 12px; border-radius: 999px; color: #854d0e; background: #fef9c3; border: 1px solid #fde047; }
.pr-count i { width: 6px; height: 6px; border-radius: 50%; background: #ca8a04; display: block; }
.pr-table-wrap { overflow-x: auto; margin: 0 -8px; padding: 0 8px; }
.pr-table { width: 100%; min-width: 560px; border-collapse: separate; border-spacing: 0; }
.pr-table th { text-align: left; padding: 11px 14px; font-size: 11px; font-weight: 800; letter-spacing: .8px; text-transform: uppercase; color: var(--muted); background: var(--soft); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.pr-table th:first-child { border-left: 1px solid var(--line); border-top-left-radius: 10px; border-bottom-left-radius: 10px; }
.pr-table th:last-child { border-right: 1px solid var(--line); border-top-right-radius: 10px; border-bottom-right-radius: 10px; text-align: right; }
.pr-table td { padding: 16px 14px; font-size: 13px; vertical-align: middle; border-bottom: 1px solid #efeff1; }
.pr-table tbody tr { transition: background .15s ease; }
.pr-table tbody tr:hover { background: #fafafa; }
.pr-table tbody tr:last-child td { border-bottom: none; }
.pr-name { display: flex; align-items: center; gap: 12px; font-weight: 800; color: var(--ink); font-size: 13.5px; }
.pr-name-icon { width: 34px; height: 34px; border-radius: 10px; flex: none; display: inline-flex; align-items: center; justify-content: center; color: var(--blue); background: #e8f0fd; }
.pr-pri { display: inline-flex; align-items: center; justify-content: center; min-width: 34px; height: 26px; padding: 0 9px; border-radius: 8px; font-weight: 800; font-size: 12px; background: var(--soft); border: 1px solid var(--line); color: var(--ink); }
.pr-status { display: inline-flex; align-items: center; gap: 7px; padding: 5px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 800; }
.pr-status i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; display: block; }
.pr-status.on { background: #e5f6ec; color: #0b6b3f; }
.pr-status.off { background: #fdeeea; color: #b3301d; }
.pr-actions { display: inline-flex; gap: 8px; justify-content: flex-end; }
.pr-icon-btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 9px; cursor: pointer; font-family: inherit; font-size: 12px; font-weight: 700;
  color: var(--text); background: #fff; border: 1px solid var(--line); transition: all .15s ease;
}
.pr-icon-btn:hover { border-color: #ca8a04; color: #a16207; background: #fefce8; }
.pr-icon-btn.danger:hover { border-color: #d6402b; color: #d6402b; background: #fff5f3; }

/* Empty */
.pr-empty { text-align: center; padding: 48px 20px 36px; }
.pr-empty-icon { width: 72px; height: 72px; border-radius: 22px; margin: 0 auto 16px; display: flex; align-items: center; justify-content: center; color: var(--blue); background: #e8f0fd; box-shadow: 0 0 0 9px rgba(232,240,253,.6); }
.pr-empty h4 { margin: 0 0 6px; font-size: 18px; font-weight: 800; letter-spacing: -.3px; color: var(--ink); }
.pr-empty p { margin: 0 auto 20px; max-width: 420px; font-size: 13.5px; line-height: 1.65; color: var(--muted); }

.pr-root a:focus-visible, .pr-root button:focus-visible { outline: 3px solid rgba(250,204,21,.6); outline-offset: 2px; }

@keyframes pr-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (max-width: 640px) {
  .pr-root { padding: 4px 14px 36px; }
  .pr-header h1 { font-size: 22px; }
  .pr-card { padding: 18px; }
}
@media (prefers-reduced-motion: reduce) { .pr-root * { animation: none !important; transition: none !important; } }
`;

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function PaymentRules() {
  const { rules, currentPlan, isPro } = useLoaderData<typeof loader>();
  const location = useLocation();
  const isNestedRoute = location.pathname !== "/app/payment-rules";

  if (isNestedRoute) {
    return <Outlet />;
  }

  const activeCount = rules.filter((r) => r.status).length;
  const disabledCount = rules.length - activeCount;
  const isLimitReached = !isPro && rules.length >= 2;
  const usedPct = Math.min(100, Math.round((rules.length / 2) * 100));

  return (
    <div className="pr-root">
      <style>{css}</style>

      {/* ------------------------------ Header ------------------------------ */}
      <header className="pr-header">
        <div className="pr-title">
          <span className="pr-title-icon">
            <IconCard />
          </span>
          <div>
            <h1>Payment Customization Rules</h1>
            <p>Prioritize preferred payment methods and hide Cash on Delivery (COD) based on cart thresholds and countries.</p>
          </div>
        </div>

        <div className="pr-header-right">
          <span className={`pr-plan ${isPro ? "pro" : "free"}`}>
            {isPro ? (
              <>
                <IconCrown /> {currentPlan} Plan (Unlimited)
              </>
            ) : (
              `${currentPlan} Plan (${rules.length}/2 Rules Used)`
            )}
          </span>

          {isLimitReached ? (
            <Link to="/app/billing" className="pr-btn dark">
              <IconLock /> Upgrade for More Rules
            </Link>
          ) : (
            <Link to="/app/payment-rules/new" className="pr-btn green">
              <IconPlus /> New Payment Rule
            </Link>
          )}
        </div>
      </header>

      {/* ------------------- Free plan usage / limit banner ------------------- */}
      {!isPro && (
        <div className={`pr-meter ${isLimitReached ? "full" : ""}`}>
          <div className="pr-meter-left">
            <div className="pr-meter-title">
              {isLimitReached && <IconLock />}
              {isLimitReached ? "Free Plan Limit Reached (2/2 Payment Rules)" : `Free Plan Usage · ${rules.length} of 2 rules`}
            </div>
            <div className="pr-meter-sub">
              {isLimitReached
                ? "Upgrade to Pro ($4.99/mo) to create unlimited payment gateway hiding and reordering rules."
                : "Upgrade anytime to create unlimited payment gateway hiding and reordering rules."}
            </div>
            <div className="pr-bar" role="progressbar" aria-valuemin={0} aria-valuemax={2} aria-valuenow={Math.min(rules.length, 2)}>
              <i style={{ width: `${usedPct}%` }} />
            </div>
          </div>
          <Link to="/app/billing" className={`pr-btn ${isLimitReached ? "amber" : "green"}`}>
            Upgrade to Pro <IconArrow />
          </Link>
        </div>
      )}

      {/* ------------------------------ Mini stats ------------------------------ */}
      <section className="pr-stats">
        <div className="pr-stat" style={{ ["--accent" as string]: "#2f6fdd" }}>
          <span className="pr-stat-icon"><IconLayers /></span>
          <div>
            <b>{rules.length}</b>
            <span>Total Rules</span>
          </div>
        </div>
        <div className="pr-stat" style={{ ["--accent" as string]: "#ca8a04", animationDelay: "70ms" }}>
          <span className="pr-stat-icon"><IconCheck size={20} /></span>
          <div>
            <b>{activeCount}</b>
            <span>Active in Checkout</span>
          </div>
        </div>
        <div className="pr-stat" style={{ ["--accent" as string]: "#d6402b", animationDelay: "140ms" }}>
          <span className="pr-stat-icon"><IconPause /></span>
          <div>
            <b>{disabledCount}</b>
            <span>Disabled</span>
          </div>
        </div>
      </section>

      {/* --------------------------- Rules table card --------------------------- */}
      <section className="pr-card">
        <div className="pr-card-head">
          <h3>Configured Rules ({rules.length})</h3>
          <span className="pr-count">
            <i /> {activeCount} Active in Checkout
          </span>
        </div>

        {rules.length === 0 ? (
          <div className="pr-empty">
            <div className="pr-empty-icon">
              <IconCard size={32} />
            </div>
            <h4>No Payment Rules Configured</h4>
            <p>Create your first rule to hide COD or reorder Bank Deposit at checkout.</p>
            <Link to="/app/payment-rules/new" className="pr-btn green">
              <IconPlus /> Create Rule
            </Link>
          </div>
        ) : (
          <div className="pr-table-wrap">
            <table className="pr-table">
              <thead>
                <tr>
                  <th>Rule Name</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((rule) => (
                  <tr key={rule.id}>
                    <td>
                      <div className="pr-name">
                        <span className="pr-name-icon"><IconCard size={18} /></span>
                        {rule.name}
                      </div>
                    </td>
                    <td>
                      <span className="pr-pri">#{rule.priority}</span>
                    </td>
                    <td>
                      <span className={`pr-status ${rule.status ? "on" : "off"}`}>
                        <i />
                        {rule.status ? "Enabled" : "Disabled"}
                      </span>
                    </td>
                    <td>
                      <div className="pr-actions">
                        <Link to={`/app/payment-rules/edit/${rule.id}`} className="pr-icon-btn">
                          <IconEdit /> Edit
                        </Link>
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
                          <button type="submit" className="pr-icon-btn danger">
                            <IconTrash /> Delete
                          </button>
                        </Form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}