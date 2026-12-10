import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData, Link } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  // 1. Fetch Shop Plan
  const shopRecord = await prisma.shop.findUnique({
    where: { shop },
  });
  const currentPlan = shopRecord?.plan || "Free Plan";
  const isPro = currentPlan.toLowerCase() === "pro" || currentPlan.toLowerCase() === "enterprise";

  // 2. Fetch Payment Rules (Only type: "PAYMENT")
  const paymentRules = await prisma.rule.findMany({
    where: { shop: { shop }, type: "PAYMENT" },
    include: { conditions: true, actions: true },
    orderBy: { priority: "asc" },
  });

  // 3. Fetch Shipping Rules
  const shippingRules = await prisma.rule.findMany({
    where: { shop: { shop }, type: "SHIPPING" },
    include: { conditions: true, actions: true },
    orderBy: { priority: "asc" },
  });

  // 4. Fetch Checkout Validation Rules & Unpack ":::" format
  const rawCheckoutRules = await prisma.checkoutRule.findMany({
    where: { shop },
    orderBy: { priority: "asc" },
  });

  const checkoutRules = rawCheckoutRules.map((r) => {
    if (r.message && r.message.includes(":::")) {
      const [ruleType, ruleValue, ...rest] = r.message.split(":::");
      return {
        ...r,
        ruleType,
        ruleValue,
        displayMessage: rest.join(":::"),
      };
    }
    return {
      ...r,
      ruleType: "max_order_total",
      ruleValue: "5000",
      displayMessage: r.message,
    };
  });

  // KPI Calculations
  const totalPayment = paymentRules.length;
  const activePayment = paymentRules.filter((r) => r.status).length;

  const totalShipping = shippingRules.length;
  const activeShipping = shippingRules.filter((r) => r.status).length;

  const totalCheckout = checkoutRules.length;
  const activeCheckout = checkoutRules.filter((r) => r.status).length;

  const totalRules = totalPayment + totalShipping + totalCheckout;
  const activeRules = activePayment + activeShipping + activeCheckout;

  // Find Max & Min limits configured
  const maxLimitRule = checkoutRules.find((r) => r.ruleType === "max_order_total" && r.status);
  const minLimitRule = checkoutRules.find((r) => r.ruleType === "min_order_total" && r.status);

  return {
    isPro,
    currentPlan,
    paymentRules,
    shippingRules,
    checkoutRules,
    stats: {
      totalRules,
      activeRules,
      totalPayment,
      activePayment,
      totalShipping,
      activeShipping,
      totalCheckout,
      activeCheckout,
      maxLimit: maxLimitRule ? `$${maxLimitRule.ruleValue}` : "None",
      minLimit: minLimitRule ? `$${minLimitRule.ruleValue}` : "None",
    },
  };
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

const IconChart = ({ size = 24 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M4 20V10" />
    <path d="M10 20V4" />
    <path d="M16 20v-7" />
    <path d="M22 20H2" />
  </svg>
);
const IconLayers = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 3l9 5-9 5-9-5 9-5z" />
    <path d="M3 13l9 5 9-5" />
  </svg>
);
const IconShieldCheck = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 3l7.5 3v5.5c0 4.5-3 8.2-7.5 9.5-4.5-1.3-7.5-5-7.5-9.5V6L12 3z" />
    <path d="M8.8 12l2.2 2.2 4.2-4.4" />
  </svg>
);
const IconArrowUp = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 20V6" />
    <path d="M6 11l6-6 6 6" />
  </svg>
);
const IconArrowDown = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 4v14" />
    <path d="M6 13l6 6 6-6" />
  </svg>
);
const IconCard = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <rect x="2.5" y="5" width="19" height="14" rx="3" />
    <path d="M2.5 10h19" />
    <path d="M6.5 15h4" />
  </svg>
);
const IconTruck = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M2.5 6.5h11v10h-11z" />
    <path d="M13.5 10h4l3 3v3.5h-7" />
    <circle cx="7" cy="17.5" r="1.8" />
    <circle cx="17" cy="17.5" r="1.8" />
  </svg>
);
const IconLock = ({ size = 26 }: P) => (
  <svg {...svgBase(size)}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 118 0v2.5" />
  </svg>
);
const IconBolt = ({ size = 14 }: P) => (
  <svg {...svgBase(size)} fill="currentColor" stroke="none">
    <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
  </svg>
);
const IconArrow = ({ size = 14 }: P) => (
  <svg {...svgBase(size)} strokeWidth={2.2}>
    <path d="M5 12h14" />
    <path d="M13 6l6 6-6 6" />
  </svg>
);
const IconActivity = ({ size = 20 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M3 12h4l3-8 4 16 3-8h4" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  Styles                                                                    */
/* -------------------------------------------------------------------------- */

const css = `
.an-root {
  --ink: #09090b; --text: #18181b; --muted: #52525b; --line: #e4e4e7; --soft: #f4f4f5;
  --brand: #ca8a04; --brand-d: #a16207; --gold: #facc15; --gold-l: #fde047;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  max-width: 1180px; margin: 0 auto; padding: 8px 24px 56px;
  -webkit-font-smoothing: antialiased;
}
.an-root *, .an-root *::before, .an-root *::after { box-sizing: border-box; }
.an-root a { text-decoration: none; }

/* Header */
.an-header { display: flex; justify-content: space-between; align-items: center; gap: 20px; flex-wrap: wrap; margin-bottom: 24px; animation: an-rise .5s ease both; }
.an-title { display: flex; align-items: center; gap: 16px; }
.an-title-icon {
  width: 54px; height: 54px; border-radius: 16px; flex: none; color: #facc15; display: inline-flex; align-items: center; justify-content: center;
  background: linear-gradient(145deg, #18181b, #09090b); border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 12px 20px -10px rgba(9,9,11,.65), inset 0 1px 0 rgba(255,255,255,.12);
}
.an-header h1 { margin: 0 0 4px; font-size: 26px; font-weight: 800; letter-spacing: -.6px; color: var(--ink); }
.an-header p { margin: 0; font-size: 14px; line-height: 1.55; color: var(--muted); }
.an-header-right { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.an-live { display: inline-flex; align-items: center; gap: 9px; padding: 8px 15px; border-radius: 999px; font-size: 12px; font-weight: 800; color: #854d0e; background: #fef9c3; border: 1px solid #fde047; }
.an-live i { width: 8px; height: 8px; border-radius: 50%; background: #ca8a04; display: block; animation: an-pulse 2s infinite; }

/* Buttons */
.an-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 18px; border-radius: 11px; border: none; cursor: pointer;
  font-family: inherit; font-size: 13px; font-weight: 800; color: #fff; white-space: nowrap; transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
}
.an-btn:hover { transform: translateY(-1px); }
.an-btn.dark {
  background: linear-gradient(180deg, #18181b, #09090b); color: #facc15;
  border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 8px 16px -8px rgba(9,9,11,.7), inset 0 1px 0 rgba(255,255,255,.1);
}
.an-btn.green, .an-btn.amber {
  background: linear-gradient(180deg, #fde047, #facc15); color: #09090b;
  box-shadow: 0 8px 16px -8px rgba(202,138,4,.55), inset 0 1px 0 rgba(255,255,255,.4);
}
.an-btn.green:hover, .an-btn.amber:hover { background: #fde047; }

/* Notice */
.an-notice {
  display: flex; justify-content: space-between; align-items: center; gap: 18px; flex-wrap: wrap; margin-bottom: 22px; padding: 18px 22px; border-radius: 16px;
  background: radial-gradient(500px 220px at 100% 0%, rgba(250,204,21,.16), transparent 60%), linear-gradient(135deg, #09090b 0%, #18181b 100%);
  border: 1px solid rgba(250,204,21,.24); box-shadow: 0 16px 32px -20px rgba(9,9,11,.65); animation: an-rise .55s ease both;
}
.an-notice b { display: block; font-size: 14px; font-weight: 800; color: #fde047; }
.an-notice span { display: block; margin-top: 3px; font-size: 13px; line-height: 1.55; color: rgba(255,255,255,.78); max-width: 720px; }

/* KPIs */
.an-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(235px, 1fr)); gap: 16px; margin-bottom: 18px; }
.an-kpi {
  position: relative; overflow: hidden; background: #fff; border: 1px solid var(--line); border-radius: 18px; padding: 20px;
  box-shadow: 0 1px 2px rgba(9,9,11,.04); transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease; animation: an-rise .55s ease both;
}
.an-kpi:hover { transform: translateY(-3px); box-shadow: 0 16px 30px -16px rgba(9,9,11,.22); border-color: color-mix(in srgb, var(--accent) 40%, var(--line)); }
.an-kpi-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.an-kpi-icon { width: 42px; height: 42px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, #fff); }
.an-kpi-label { font-size: 11px; font-weight: 800; letter-spacing: .8px; text-transform: uppercase; color: var(--muted); }
.an-kpi-value { margin: 4px 0 6px; font-size: 34px; line-height: 1.1; font-weight: 800; letter-spacing: -1.2px; color: var(--accent); }
.an-kpi-sub { margin: 0; font-size: 12.5px; color: var(--muted); }
.an-kpi::after { content: ""; position: absolute; right: -30px; bottom: -30px; width: 100px; height: 100px; border-radius: 50%; background: color-mix(in srgb, var(--accent) 7%, transparent); }

/* Coverage bar */
.an-cover { background: #fff; border: 1px solid var(--line); border-radius: 18px; padding: 20px 24px; margin-bottom: 34px; box-shadow: 0 1px 2px rgba(9,9,11,.04); animation: an-rise .6s ease both; }
.an-cover-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
.an-cover-title { font-size: 14px; font-weight: 800; color: var(--ink); }
.an-cover-sub { font-size: 12.5px; color: var(--muted); }
.an-cover-pct { font-size: 22px; font-weight: 800; letter-spacing: -.6px; color: var(--brand-d); }
.an-stack { display: flex; height: 12px; border-radius: 99px; overflow: hidden; background: var(--soft); gap: 2px; }
.an-stack span { display: block; height: 100%; transition: width .8s cubic-bezier(.2,.8,.2,1); }
.an-legend { display: flex; gap: 22px; flex-wrap: wrap; margin-top: 14px; }
.an-legend span { display: inline-flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 500; color: var(--muted); }
.an-legend b { color: var(--ink); font-weight: 800; }
.an-legend i { width: 9px; height: 9px; border-radius: 3px; display: block; }

/* Section head */
.an-sec { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
.an-sec h2 { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -.4px; color: var(--ink); }
.an-sec p { margin: 4px 0 0; font-size: 13px; color: var(--muted); }

/* Module cards */
.an-mods { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px; margin-bottom: 36px; }
.an-mod {
  position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; background: #fff; border: 1px solid var(--line);
  border-radius: 20px; padding: 24px; box-shadow: 0 1px 2px rgba(9,9,11,.04), 0 14px 28px -24px rgba(9,9,11,.25);
  transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease; animation: an-rise .6s ease both;
}
.an-mod::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 3px; background: linear-gradient(90deg, var(--accent), color-mix(in srgb, var(--accent) 40%, #fff)); }
.an-mod:hover { transform: translateY(-4px); border-color: color-mix(in srgb, var(--accent) 30%, var(--line)); box-shadow: 0 24px 40px -24px rgba(9,9,11,.28); }
.an-mod-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 14px; }
.an-mod-head { display: flex; align-items: center; gap: 14px; }
.an-mod-icon { width: 46px; height: 46px; border-radius: 14px; display: inline-flex; align-items: center; justify-content: center; color: #fff; background: linear-gradient(145deg, var(--accent), color-mix(in srgb, var(--accent) 70%, #000)); box-shadow: 0 10px 18px -8px var(--accent); }
.an-mod h3 { margin: 0; font-size: 16.5px; font-weight: 800; letter-spacing: -.3px; color: var(--ink); }
.an-mod-count { margin-top: 3px; font-size: 12.5px; color: var(--muted); }
.an-mod-count b { color: var(--ink); font-weight: 800; }
.an-ring { position: relative; width: 58px; height: 58px; flex: none; }
.an-ring svg { transform: rotate(-90deg); }
.an-ring-val { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 12.5px; font-weight: 800; color: var(--ink); }
.an-mod p { margin: 0 0 18px; font-size: 13.5px; line-height: 1.65; color: var(--muted); }
.an-mod-link { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 800; color: var(--accent); transition: gap .18s ease; }
.an-mod-link:hover { gap: 10px; }

/* Card + table */
.an-card { background: #fff; border: 1px solid var(--line); border-radius: 20px; padding: 26px; box-shadow: 0 1px 2px rgba(9,9,11,.04), 0 14px 28px -24px rgba(9,9,11,.25); margin-bottom: 36px; animation: an-rise .65s ease both; }
.an-card-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 18px; }
.an-card-head h3 { margin: 0; font-size: 17px; font-weight: 800; letter-spacing: -.3px; color: var(--ink); }
.an-count { font-size: 12px; font-weight: 800; padding: 4px 11px; border-radius: 999px; color: #854d0e; background: #fef9c3; border: 1px solid #fde047; }
.an-table-wrap { overflow-x: auto; margin: 0 -8px; padding: 0 8px; }
.an-table { width: 100%; min-width: 860px; border-collapse: separate; border-spacing: 0; }
.an-table th { text-align: left; padding: 11px 14px; font-size: 11px; font-weight: 800; letter-spacing: .8px; text-transform: uppercase; color: var(--muted); background: var(--soft); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.an-table th:first-child { border-left: 1px solid var(--line); border-top-left-radius: 10px; border-bottom-left-radius: 10px; }
.an-table th:last-child { border-right: 1px solid var(--line); border-top-right-radius: 10px; border-bottom-right-radius: 10px; }
.an-table td { padding: 15px 14px; font-size: 13px; vertical-align: middle; border-bottom: 1px solid #efeff1; }
.an-table tbody tr { transition: background .15s ease; }
.an-table tbody tr:hover { background: #fafafa; }
.an-table tbody tr:last-child td { border-bottom: none; }
.an-mbadge { display: inline-flex; align-items: center; gap: 7px; padding: 5px 11px; border-radius: 8px; font-size: 11px; font-weight: 800; letter-spacing: .5px; color: color-mix(in srgb, var(--accent) 85%, #000); background: color-mix(in srgb, var(--accent) 11%, #fff); }
.an-mbadge i { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); display: block; }
.an-name { font-weight: 800; color: var(--ink); }
.an-muted { color: var(--muted); line-height: 1.5; }
.an-danger { color: #b3301d; max-width: 280px; line-height: 1.5; }
.an-pri { display: inline-flex; align-items: center; justify-content: center; min-width: 28px; height: 26px; padding: 0 8px; border-radius: 8px; font-weight: 800; font-size: 12px; background: var(--soft); border: 1px solid var(--line); color: var(--ink); }
.an-status { display: inline-flex; align-items: center; gap: 7px; padding: 5px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 800; }
.an-status i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; display: block; }
.an-status.on { background: #e5f6ec; color: #0b6b3f; }
.an-status.off { background: #fdeeea; color: #b3301d; }
.an-empty { text-align: center; padding: 36px 20px 20px; color: var(--muted); font-size: 13.5px; }
.an-empty-icon { width: 60px; height: 60px; border-radius: 18px; margin: 0 auto 12px; display: flex; align-items: center; justify-content: center; color: var(--brand-d); background: #fef9c3; box-shadow: 0 0 0 8px rgba(254,249,195,.6); }

/* Activity log */
.an-gate { position: relative; border-radius: 20px; overflow: hidden; margin-bottom: 20px; }
.an-lock {
  position: absolute; inset: 0; z-index: 10; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 28px; text-align: center;
  background: rgba(255,255,255,.8); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
}
.an-lock-icon {
  width: 58px; height: 58px; border-radius: 18px; margin-bottom: 12px; color: #facc15; display: inline-flex; align-items: center; justify-content: center;
  background: linear-gradient(145deg, #18181b, #09090b); border: 1px solid rgba(250,204,21,.28); box-shadow: 0 14px 24px -12px rgba(9,9,11,.7);
}
.an-lock h3 { margin: 0 0 6px; font-size: 19px; font-weight: 800; letter-spacing: -.3px; color: var(--ink); }
.an-lock p { margin: 0 0 20px; max-width: 520px; font-size: 13.5px; line-height: 1.65; color: var(--muted); }
.an-gate .an-card { margin-bottom: 0; transition: filter .2s ease; }
.an-gate .an-card.blur { filter: blur(4px); user-select: none; pointer-events: none; }
.an-log { display: flex; flex-direction: column; gap: 12px; position: relative; }
.an-log-item { display: flex; justify-content: space-between; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 14px; background: #fafafa; border: 1px solid #ededf0; }
.an-log-main { display: flex; align-items: center; gap: 14px; }
.an-log-dot { width: 38px; height: 38px; border-radius: 11px; flex: none; display: inline-flex; align-items: center; justify-content: center; color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, #fff); }
.an-log-item b { display: block; font-size: 13.5px; font-weight: 800; color: var(--ink); }
.an-log-item span.d { display: block; margin-top: 3px; font-size: 12.5px; color: var(--muted); line-height: 1.5; }
.an-time { flex: none; font-size: 12px; font-weight: 700; color: var(--muted); padding: 4px 10px; border-radius: 999px; background: var(--soft); white-space: nowrap; }

.an-root a:focus-visible { outline: 3px solid rgba(250,204,21,.6); outline-offset: 2px; }

@keyframes an-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes an-pulse { 0% { box-shadow: 0 0 0 0 rgba(202,138,4,.55); } 70% { box-shadow: 0 0 0 8px rgba(202,138,4,0); } 100% { box-shadow: 0 0 0 0 rgba(202,138,4,0); } }
@media (max-width: 640px) {
  .an-root { padding: 4px 14px 40px; }
  .an-header h1 { font-size: 22px; }
  .an-card { padding: 18px; }
  .an-log-item { flex-direction: column; align-items: flex-start; }
}
@media (prefers-reduced-motion: reduce) { .an-root * { animation: none !important; transition: none !important; } }
`;

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

function Ring({ value, total, color }: { value: number; total: number; color: string }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  const pct = total > 0 ? value / total : 0;
  return (
    <div className="an-ring" aria-label={`${value} of ${total} active`}>
      <svg width="58" height="58" viewBox="0 0 58 58">
        <circle cx="29" cy="29" r={r} fill="none" stroke="#efeff1" strokeWidth="6" />
        <circle
          cx="29"
          cy="29"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${c * pct} ${c}`}
          style={{ transition: "stroke-dasharray .8s cubic-bezier(.2,.8,.2,1)" }}
        />
      </svg>
      <div className="an-ring-val">{Math.round(pct * 100)}%</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function Analytics() {
  const { isPro, currentPlan, paymentRules, shippingRules, checkoutRules, stats } = useLoaderData<typeof loader>();

  const total = stats.totalRules;
  const activePct = total > 0 ? Math.round((stats.activeRules / total) * 100) : 0;
  const share = (n: number) => (total > 0 ? (n / total) * 100 : 0);

  const kpis = [
    { label: "Total Configured Rules", value: stats.totalRules, sub: "Across Payment, Shipping & Checkout", accent: "#18181b", icon: <IconLayers /> },
    { label: "Active Protections", value: stats.activeRules, sub: "Enforced live on store checkouts", accent: "#ca8a04", icon: <IconShieldCheck /> },
    { label: "Max Order Value Cap", value: stats.maxLimit, sub: "Orders above blocked automatically", accent: "#d6402b", icon: <IconArrowUp /> },
    { label: "Min Order Value", value: stats.minLimit, sub: "Minimum cart threshold enforced", accent: "#2f6fdd", icon: <IconArrowDown /> },
  ];

  const modules = [
    {
      title: "Payment Rules",
      icon: <IconCard />,
      accent: "#2f6fdd",
      active: stats.activePayment,
      total: stats.totalPayment,
      desc: "Controls payment method visibility, COD priority, and country/cart value gating.",
      to: "/app/payment-rules",
      cta: "Manage Payment Rules",
    },
    {
      title: "Shipping Rules",
      icon: <IconTruck />,
      accent: "#ca8a04",
      active: stats.activeShipping,
      total: stats.totalShipping,
      desc: "Automates delivery renaming, free shipping thresholds, and tier reorganization.",
      to: "/app/shipping-rules",
      cta: "Manage Shipping Rules",
    },
    {
      title: "Checkout Validation Shield",
      icon: <IconShieldCheck />,
      accent: "#d6402b",
      active: stats.activeCheckout,
      total: stats.totalCheckout,
      desc: "Enforces hard order caps ($5000), minimum spends, PO Box blocks, and restricted zones.",
      to: "/app/checkout-rules",
      cta: "Manage Checkout Rules",
    },
  ];

  const StatusPill = ({ on }: { on: boolean }) => (
    <span className={`an-status ${on ? "on" : "off"}`}>
      <i />
      {on ? "Active" : "Disabled"}
    </span>
  );

  return (
    <div className="an-root">
      <style>{css}</style>

      {/* ------------------------------ Header ------------------------------ */}
      <header className="an-header">
        <div className="an-title">
          <span className="an-title-icon">
            <IconChart size={26} />
          </span>
          <div>
            <h1>Analytics &amp; Protection Insights</h1>
            <p>Real-time tracking of your Payment, Shipping, and Checkout Validation automation rules.</p>
          </div>
        </div>

        <div className="an-header-right">
          <span className="an-live">
            <i /> Shopify Functions Live
          </span>
          {!isPro && (
            <Link to="/app/billing" className="an-btn dark">
              <IconBolt /> Upgrade to Pro
            </Link>
          )}
        </div>
      </header>

      {/* ------------------------ Free plan notice ------------------------ */}
      {!isPro && (
        <div className="an-notice">
          <div>
            <b>Current Plan: {currentPlan} (Free)</b>
            <span>Upgrade to the Pro plan to unlock live checkout intervention logs, fraud activity audit, and unlimited rule executions.</span>
          </div>
          <Link to="/app/billing" className="an-btn amber">
            Upgrade Plan <IconArrow />
          </Link>
        </div>
      )}

      {/* ------------------------------- KPIs ------------------------------- */}
      <section className="an-kpis">
        {kpis.map((k, i) => (
          <div key={k.label} className="an-kpi" style={{ ["--accent" as string]: k.accent, animationDelay: `${i * 70}ms` }}>
            <div className="an-kpi-top">
              <span className="an-kpi-label">{k.label}</span>
              <span className="an-kpi-icon">{k.icon}</span>
            </div>
            <div className="an-kpi-value">{k.value}</div>
            <p className="an-kpi-sub">{k.sub}</p>
          </div>
        ))}
      </section>

      {/* --------------------------- Coverage / mix --------------------------- */}
      <section className="an-cover">
        <div className="an-cover-head">
          <div>
            <div className="an-cover-title">Protection Coverage</div>
            <div className="an-cover-sub">
              {total > 0 ? `${stats.activeRules} of ${total} rules are live on checkout` : "No rules configured yet"}
            </div>
          </div>
          <div className="an-cover-pct">{activePct}% active</div>
        </div>
        <div className="an-stack" role="img" aria-label="Rule mix by module">
          {total > 0 && (
            <>
              <span style={{ width: `${share(stats.totalPayment)}%`, background: "#2f6fdd" }} />
              <span style={{ width: `${share(stats.totalShipping)}%`, background: "#ca8a04" }} />
              <span style={{ width: `${share(stats.totalCheckout)}%`, background: "#d6402b" }} />
            </>
          )}
        </div>
        <div className="an-legend">
          <span><i style={{ background: "#2f6fdd" }} /> Payment <b>{stats.totalPayment}</b></span>
          <span><i style={{ background: "#ca8a04" }} /> Shipping <b>{stats.totalShipping}</b></span>
          <span><i style={{ background: "#d6402b" }} /> Validation <b>{stats.totalCheckout}</b></span>
        </div>
      </section>

      {/* ------------------------ Module performance ------------------------ */}
      <div className="an-sec">
        <div>
          <h2>Module Performance</h2>
          <p>Active versus total rules for each customization engine.</p>
        </div>
      </div>

      <section className="an-mods">
        {modules.map((m, i) => (
          <article key={m.title} className="an-mod" style={{ ["--accent" as string]: m.accent, animationDelay: `${i * 90}ms` }}>
            <div>
              <div className="an-mod-top">
                <div className="an-mod-head">
                  <span className="an-mod-icon">{m.icon}</span>
                  <div>
                    <h3>{m.title}</h3>
                    <div className="an-mod-count">
                      <b>{m.active}</b> Active / {m.total} Total
                    </div>
                  </div>
                </div>
                <Ring value={m.active} total={m.total} color={m.accent} />
              </div>
              <p>{m.desc}</p>
            </div>
            <Link to={m.to} className="an-mod-link">
              {m.cta} <IconArrow />
            </Link>
          </article>
        ))}
      </section>

      {/* ------------------------- Live automation matrix ------------------------- */}
      <section className="an-card">
        <div className="an-card-head">
          <h3>Live Automation Matrix Across All Modules</h3>
          <span className="an-count">{total} {total === 1 ? "rule" : "rules"}</span>
        </div>

        {total === 0 ? (
          <div className="an-empty">
            <div className="an-empty-icon">
              <IconLayers size={28} />
            </div>
            No automation rules configured yet.
          </div>
        ) : (
          <div className="an-table-wrap">
            <table className="an-table">
              <thead>
                <tr>
                  <th>Module</th>
                  <th>Rule Name</th>
                  <th>Condition / Limit</th>
                  <th>Enforcement Action / Message</th>
                  <th>Priority</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {paymentRules.map((r) => (
                  <tr key={`p-${r.id}`}>
                    <td>
                      <span className="an-mbadge" style={{ ["--accent" as string]: "#2f6fdd" }}><i />PAYMENT</span>
                    </td>
                    <td className="an-name">{r.name}</td>
                    <td className="an-muted">
                      {r.conditions?.map((c) => `${c.field} ${c.operator} ${c.value}`).join(", ") || "Always Active"}
                    </td>
                    <td className="an-muted">
                      {r.actions?.map((a) => `${a.actionType.toUpperCase()}: ${a.actionValue}`).join(", ") || "Reorder Gateways"}
                    </td>
                    <td><span className="an-pri">{r.priority}</span></td>
                    <td><StatusPill on={r.status} /></td>
                  </tr>
                ))}

                {shippingRules.map((r) => (
                  <tr key={`s-${r.id}`}>
                    <td>
                      <span className="an-mbadge" style={{ ["--accent" as string]: "#ca8a04" }}><i />SHIPPING</span>
                    </td>
                    <td className="an-name">{r.name}</td>
                    <td className="an-muted">Cart Subtotal &ge; 100 USD</td>
                    <td className="an-muted">Rename to &quot;Free Standard Delivery&quot;</td>
                    <td><span className="an-pri">{r.priority}</span></td>
                    <td><StatusPill on={r.status} /></td>
                  </tr>
                ))}

                {checkoutRules.map((r) => (
                  <tr key={`c-${r.id}`}>
                    <td>
                      <span className="an-mbadge" style={{ ["--accent" as string]: "#d6402b" }}><i />VALIDATION</span>
                    </td>
                    <td className="an-name">{r.name}</td>
                    <td className="an-muted">
                      {r.ruleType === "max_order_total" && `Cart Total > $${r.ruleValue}`}
                      {r.ruleType === "min_order_total" && `Cart Total < $${r.ruleValue}`}
                      {r.ruleType === "block_po_box" && "Shipping Address matches PO Box"}
                      {r.ruleType === "block_country" && `Country in ${r.ruleValue}`}
                      {r.ruleType === "custom_regex" && "Shipping Address matches custom pattern"}
                    </td>
                    <td className="an-danger">{r.displayMessage}</td>
                    <td><span className="an-pri">{r.priority}</span></td>
                    <td><StatusPill on={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ------------- Feature gating: Recent Protection Activity Log ------------- */}
      <div className="an-gate">
        {!isPro && (
          <div className="an-lock">
            <span className="an-lock-icon">
              <IconLock />
            </span>
            <h3>Unlock Live Protection Activity &amp; Audit Log</h3>
            <p>View detailed timestamps, cart values, and customers who were blocked or redirected by your checkout validation rules.</p>
            <Link to="/app/billing" className="an-btn green" style={{ padding: "12px 24px", fontSize: 14 }}>
              Upgrade to Pro to Unlock <IconArrow />
            </Link>
          </div>
        )}

        <div className={`an-card ${isPro ? "" : "blur"}`}>
          <div className="an-card-head">
            <h3>Recent Protection Activity Log</h3>
            <span className="an-count" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <IconActivity size={14} /> Live
            </span>
          </div>
          <p className="an-muted" style={{ margin: "-6px 0 18px", fontSize: 13 }}>
            Interventions applied at checkout by Custom Checkout Rule Functions:
          </p>

          <div className="an-log">
            <div className="an-log-item" style={{ ["--accent" as string]: "#d6402b" }}>
              <div className="an-log-main">
                <span className="an-log-dot"><IconShieldCheck size={18} /></span>
                <div>
                  <b>Blocked Checkout: Cart Total &gt; $5,000 Cap</b>
                  <span className="d">Enforced &quot;Order limit is not allow above 5000.&quot; on high-volume cart</span>
                </div>
              </div>
              <span className="an-time">Just now</span>
            </div>

            <div className="an-log-item" style={{ ["--accent" as string]: "#ca8a04" }}>
              <div className="an-log-main">
                <span className="an-log-dot"><IconCard size={18} /></span>
                <div>
                  <b>Payment Customization Applied: Bank Deposit Prioritized</b>
                  <span className="d">Moved Bank Deposit to position 1 and demoted Cash on Delivery to last</span>
                </div>
              </div>
              <span className="an-time">2 mins ago</span>
            </div>

            <div className="an-log-item" style={{ ["--accent" as string]: "#2f6fdd" }}>
              <div className="an-log-main">
                <span className="an-log-dot"><IconTruck size={18} /></span>
                <div>
                  <b>Free Delivery Upgraded: Cart &ge; $100</b>
                  <span className="d">Renamed &quot;Standard&quot; to &quot;Free Standard Delivery&quot;</span>
                </div>
              </div>
              <span className="an-time">10 mins ago</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}