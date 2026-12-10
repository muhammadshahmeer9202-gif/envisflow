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
const IconPower = ({ size = 14 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 3v8" />
    <path d="M6.3 6.8a8 8 0 1011.4 0" />
  </svg>
);
const IconCheck = ({ size = 20 }: P) => (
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
const IconFilter = ({ size = 13 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M3 5h18l-7 8v6l-4-2v-4L3 5z" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  Styles                                                                    */
/* -------------------------------------------------------------------------- */

const css = `
.sr-root {
  --ink: #09090b; --text: #18181b; --muted: #52525b; --line: #e4e4e7; --soft: #f4f4f5;
  --brand: #ca8a04; --brand-d: #a16207; --amber: #ca8a04;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  max-width: 1120px; margin: 0 auto; padding: 8px 24px 48px;
  -webkit-font-smoothing: antialiased;
}
.sr-root *, .sr-root *::before, .sr-root *::after { box-sizing: border-box; }
.sr-root a { text-decoration: none; }

/* Header */
.sr-header { display: flex; justify-content: space-between; align-items: center; gap: 20px; flex-wrap: wrap; margin-bottom: 22px; animation: sr-rise .5s ease both; }
.sr-title { display: flex; align-items: center; gap: 16px; }
.sr-title-icon {
  width: 54px; height: 54px; border-radius: 16px; flex: none; color: #facc15; display: inline-flex; align-items: center; justify-content: center;
  background: linear-gradient(145deg, #18181b, #09090b); border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 12px 20px -10px rgba(9,9,11,.65), inset 0 1px 0 rgba(255,255,255,.12);
}
.sr-header h1 { margin: 0 0 4px; font-size: 26px; font-weight: 800; letter-spacing: -.6px; color: var(--ink); }
.sr-header p { margin: 0; font-size: 14px; line-height: 1.55; color: var(--muted); max-width: 600px; }
.sr-header-right { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.sr-plan { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border-radius: 999px; font-size: 12px; font-weight: 800; white-space: nowrap; }
.sr-plan.free { background: #f4f4f5; color: #3f3f46; border: 1px solid var(--line); }
.sr-plan.pro { background: #09090b; color: #facc15; border: 1px solid rgba(250,204,21,.35); }

/* Buttons */
.sr-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 11px 18px; border-radius: 11px; border: none; cursor: pointer;
  font-family: inherit; font-size: 13px; font-weight: 800; color: #fff; white-space: nowrap; transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
}
.sr-btn:hover { transform: translateY(-1px); }
.sr-btn.green, .sr-btn.amber {
  background: linear-gradient(180deg, #fde047, #facc15); color: #09090b;
  box-shadow: 0 8px 16px -8px rgba(202,138,4,.55), inset 0 1px 0 rgba(255,255,255,.4);
}
.sr-btn.green:hover, .sr-btn.amber:hover { background: #fde047; }
.sr-btn.dark {
  background: linear-gradient(180deg, #18181b, #09090b); color: #facc15;
  border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 8px 16px -8px rgba(9,9,11,.7), inset 0 1px 0 rgba(255,255,255,.12);
}

/* Usage meter / limit banner */
.sr-meter {
  display: flex; justify-content: space-between; align-items: center; gap: 20px; flex-wrap: wrap; margin-bottom: 20px; padding: 16px 20px; border-radius: 16px;
  background: #fff; border: 1px solid var(--line); box-shadow: 0 1px 2px rgba(9,9,11,.04); animation: sr-rise .55s ease both;
}
.sr-meter.full {
  background: radial-gradient(460px 200px at 100% 0%, rgba(250,204,21,.16), transparent 60%), linear-gradient(135deg, #09090b 0%, #18181b 100%);
  border-color: rgba(250,204,21,.28); box-shadow: 0 16px 32px -20px rgba(9,9,11,.65);
}
.sr-meter-left { flex: 1; min-width: 260px; }
.sr-meter-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 800; color: var(--ink); }
.sr-meter.full .sr-meter-title { color: #fde047; }
.sr-meter-sub { margin: 3px 0 10px; font-size: 13px; line-height: 1.55; color: var(--muted); }
.sr-meter.full .sr-meter-sub { color: rgba(255,255,255,.76); }
.sr-bar { height: 8px; border-radius: 99px; background: var(--soft); overflow: hidden; }
.sr-meter.full .sr-bar { background: rgba(255,255,255,.14); }
.sr-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #facc15, #ca8a04); transition: width .7s cubic-bezier(.2,.8,.2,1); }
.sr-meter.full .sr-bar i { background: linear-gradient(90deg, #fde047, #facc15); }

/* Mini stats */
.sr-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; margin-bottom: 22px; }
.sr-stat { display: flex; align-items: center; gap: 14px; padding: 16px 18px; background: #fff; border: 1px solid var(--line); border-radius: 16px; box-shadow: 0 1px 2px rgba(9,9,11,.04); animation: sr-rise .55s ease both; }
.sr-stat-icon { width: 42px; height: 42px; border-radius: 12px; flex: none; display: inline-flex; align-items: center; justify-content: center; color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, #fff); }
.sr-stat b { display: block; font-size: 24px; line-height: 1.1; font-weight: 800; letter-spacing: -.8px; color: var(--ink); }
.sr-stat span { font-size: 12.5px; font-weight: 600; color: var(--muted); }

/* Card + table */
.sr-card { background: #fff; border: 1px solid var(--line); border-radius: 20px; padding: 26px; box-shadow: 0 1px 2px rgba(9,9,11,.04), 0 16px 32px -26px rgba(9,9,11,.25); animation: sr-rise .6s ease both; }
.sr-card-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 18px; }
.sr-card-head h3 { margin: 0; font-size: 17px; font-weight: 800; letter-spacing: -.3px; color: var(--ink); }
.sr-count { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 800; padding: 5px 12px; border-radius: 999px; color: #854d0e; background: #fef9c3; border: 1px solid #fde047; }
.sr-count i { width: 6px; height: 6px; border-radius: 50%; background: #ca8a04; display: block; }
.sr-table-wrap { overflow-x: auto; margin: 0 -8px; padding: 0 8px; }
.sr-table { width: 100%; min-width: 820px; border-collapse: separate; border-spacing: 0; }
.sr-table th { text-align: left; padding: 11px 14px; font-size: 11px; font-weight: 800; letter-spacing: .8px; text-transform: uppercase; color: var(--muted); background: var(--soft); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.sr-table th:first-child { border-left: 1px solid var(--line); border-top-left-radius: 10px; border-bottom-left-radius: 10px; }
.sr-table th:last-child { border-right: 1px solid var(--line); border-top-right-radius: 10px; border-bottom-right-radius: 10px; text-align: right; }
.sr-table td { padding: 16px 14px; font-size: 13px; vertical-align: middle; border-bottom: 1px solid #efeff1; }
.sr-table tbody tr { transition: background .15s ease; }
.sr-table tbody tr:hover { background: #fafafa; }
.sr-table tbody tr:last-child td { border-bottom: none; }
.sr-name { display: flex; align-items: center; gap: 12px; }
.sr-name-icon { width: 36px; height: 36px; border-radius: 10px; flex: none; display: inline-flex; align-items: center; justify-content: center; color: #a16207; background: #fef9c3; border: 1px solid #fde047; }
.sr-name b { display: block; font-size: 13.5px; font-weight: 800; color: var(--ink); }
.sr-when { display: flex; align-items: flex-start; gap: 6px; margin-top: 3px; font-size: 12px; line-height: 1.45; color: var(--muted); max-width: 300px; }
.sr-when svg { flex: none; margin-top: 2px; }
.sr-pri { display: inline-flex; align-items: center; justify-content: center; min-width: 34px; height: 26px; padding: 0 9px; border-radius: 8px; font-weight: 800; font-size: 12px; background: var(--soft); border: 1px solid var(--line); color: var(--ink); }
.sr-actions-cell { display: flex; flex-wrap: wrap; gap: 6px; max-width: 320px; }
.sr-action-chip {
  display: inline-block; padding: 5px 10px; border-radius: 8px; font-size: 12px; font-weight: 700; line-height: 1.35;
  color: #0a5f8a; background: #e6f4fb; border: 1px solid #cfe8f5; word-break: break-word;
}
.sr-status { display: inline-flex; align-items: center; gap: 7px; padding: 5px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 800; }
.sr-status i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; display: block; }
.sr-status.on { background: #e5f6ec; color: #0b6b3f; }
.sr-status.off { background: #fdeeea; color: #b3301d; }
.sr-manage { display: inline-flex; gap: 8px; justify-content: flex-end; align-items: center; }
.sr-icon-btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 9px; cursor: pointer; font-family: inherit; font-size: 12px; font-weight: 700;
  color: var(--text); background: #fff; border: 1px solid var(--line); transition: all .15s ease;
}
.sr-icon-btn:hover { border-color: #ca8a04; color: #a16207; background: #fefce8; }
.sr-icon-btn.danger:hover { border-color: #d6402b; color: #d6402b; background: #fff5f3; }

/* Empty */
.sr-empty { text-align: center; padding: 48px 20px 36px; }
.sr-empty-icon { width: 72px; height: 72px; border-radius: 22px; margin: 0 auto 16px; display: flex; align-items: center; justify-content: center; color: #a16207; background: #fef9c3; box-shadow: 0 0 0 9px rgba(254,249,195,.6); }
.sr-empty h4 { margin: 0 0 6px; font-size: 18px; font-weight: 800; letter-spacing: -.3px; color: var(--ink); }
.sr-empty p { margin: 0 auto 20px; max-width: 440px; font-size: 13.5px; line-height: 1.65; color: var(--muted); }

.sr-root a:focus-visible, .sr-root button:focus-visible { outline: 3px solid rgba(250,204,21,.6); outline-offset: 2px; }

@keyframes sr-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (max-width: 640px) {
  .sr-root { padding: 4px 14px 36px; }
  .sr-header h1 { font-size: 22px; }
  .sr-card { padding: 18px; }
}
@media (prefers-reduced-motion: reduce) { .sr-root * { animation: none !important; transition: none !important; } }
`;

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function ShippingRules() {
  const { rules, currentPlan, isPro } = useLoaderData<typeof loader>();
  const location = useLocation();
  const isNestedRoute = location.pathname !== "/app/shipping-rules";

  // Render /new or /edit/$id sub-routes
  if (isNestedRoute) {
    return <Outlet />;
  }

  const activeCount = rules.filter((r) => r.status).length;
  const disabledCount = rules.length - activeCount;
  const isLimitReached = !isPro && rules.length >= 2;
  const usedPct = Math.min(100, Math.round((rules.length / 2) * 100));

  return (
    <div className="sr-root">
      <style>{css}</style>

      {/* ------------------------------ Header ------------------------------ */}
      <header className="sr-header">
        <div className="sr-title">
          <span className="sr-title-icon">
            <IconTruck />
          </span>
          <div>
            <h1>Shipping &amp; Delivery Rules</h1>
            <p>Configure free shipping thresholds, rename methods, and reorder delivery options at checkout.</p>
          </div>
        </div>

        <div className="sr-header-right">
          <span className={`sr-plan ${isPro ? "pro" : "free"}`}>
            {isPro ? (
              <>
                <IconCrown /> {currentPlan} Plan (Unlimited)
              </>
            ) : (
              `${currentPlan} Plan (${rules.length}/2 Rules Used)`
            )}
          </span>

          {isLimitReached ? (
            <Link to="/app/billing" className="sr-btn dark">
              <IconLock /> Upgrade for More Rules
            </Link>
          ) : (
            <Link to="/app/shipping-rules/new" className="sr-btn green">
              <IconPlus /> Create Shipping Rule
            </Link>
          )}
        </div>
      </header>

      {/* ------------------- Free plan usage / limit banner ------------------- */}
      {!isPro && (
        <div className={`sr-meter ${isLimitReached ? "full" : ""}`}>
          <div className="sr-meter-left">
            <div className="sr-meter-title">
              {isLimitReached && <IconLock />}
              {isLimitReached ? "Free Plan Limit Reached (2/2 Shipping Rules)" : `Free Plan Usage · ${rules.length} of 2 rules`}
            </div>
            <div className="sr-meter-sub">
              {isLimitReached
                ? "Upgrade to Pro ($4.99/mo) to create unlimited shipping customization rules."
                : "Upgrade anytime to create unlimited shipping customization rules."}
            </div>
            <div className="sr-bar" role="progressbar" aria-valuemin={0} aria-valuemax={2} aria-valuenow={Math.min(rules.length, 2)}>
              <i style={{ width: `${usedPct}%` }} />
            </div>
          </div>
          <Link to="/app/billing" className={`sr-btn ${isLimitReached ? "amber" : "green"}`}>
            Upgrade to Pro ($4.99/mo) <IconArrow />
          </Link>
        </div>
      )}

      {/* ------------------------------ Mini stats ------------------------------ */}
      <section className="sr-stats">
        <div className="sr-stat" style={{ ["--accent" as string]: "#18181b" }}>
          <span className="sr-stat-icon"><IconLayers /></span>
          <div>
            <b>{rules.length}</b>
            <span>Total Rules</span>
          </div>
        </div>
        <div className="sr-stat" style={{ ["--accent" as string]: "#ca8a04", animationDelay: "70ms" }}>
          <span className="sr-stat-icon"><IconCheck /></span>
          <div>
            <b>{activeCount}</b>
            <span>Active in Checkout</span>
          </div>
        </div>
        <div className="sr-stat" style={{ ["--accent" as string]: "#d6402b", animationDelay: "140ms" }}>
          <span className="sr-stat-icon"><IconPause /></span>
          <div>
            <b>{disabledCount}</b>
            <span>Disabled</span>
          </div>
        </div>
      </section>

      {/* ----------------------- Configured Shipping Rules ----------------------- */}
      <section className="sr-card">
        <div className="sr-card-head">
          <h3>Configured Shipping Rules ({rules.length})</h3>
          <span className="sr-count">
            <i /> {activeCount} Active in Checkout
          </span>
        </div>

        {rules.length === 0 ? (
          <div className="sr-empty">
            <div className="sr-empty-icon">
              <IconTruck size={32} />
            </div>
            <h4>No Shipping Rules Configured</h4>
            <p>Create your first delivery customization rule (e.g., Rename Standard to Free Standard Delivery over $100).</p>
            <Link to="/app/shipping-rules/new" className="sr-btn green">
              <IconPlus /> Create Shipping Rule
            </Link>
          </div>
        ) : (
          <div className="sr-table-wrap">
            <table className="sr-table">
              <thead>
                <tr>
                  <th>Rule Name</th>
                  <th>Priority</th>
                  <th>Action</th>
                  <th>Status</th>
                  <th>Manage</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((rule) => (
                  <tr key={rule.id}>
                    <td>
                      <div className="sr-name">
                        <span className="sr-name-icon"><IconTruck size={18} /></span>
                        <div>
                          <b>{rule.name}</b>
                          <div className="sr-when">
                            <IconFilter />
                            <span>
                              When: {rule.conditions?.map((c) => `${c.field} ${c.operator} ${c.value}`).join(", ") || "Always"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="sr-pri">#{rule.priority}</span>
                    </td>
                    <td>
                      <div className="sr-actions-cell">
                        {rule.actions?.map((a, idx) => (
                          <span key={idx} className="sr-action-chip">
                            {formatActionLabel(a.actionType, a.actionValue)}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span className={`sr-status ${rule.status ? "on" : "off"}`}>
                        <i />
                        {rule.status ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td>
                      <div className="sr-manage">
                        <Form method="post" style={{ display: "inline" }}>
                          <input type="hidden" name="intent" value="toggle" />
                          <input type="hidden" name="id" value={rule.id} />
                          <input type="hidden" name="currentStatus" value={String(rule.status)} />
                          <button type="submit" className="sr-icon-btn">
                            <IconPower /> {rule.status ? "Disable" : "Enable"}
                          </button>
                        </Form>

                        <Link to={`/app/shipping-rules/edit/${rule.id}`} className="sr-icon-btn">
                          <IconEdit /> Edit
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
                          <button type="submit" className="sr-icon-btn danger">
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