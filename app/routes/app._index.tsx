import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData, Link } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);
  const shopDomain = session.shop;

  const [paymentCount, shippingCount, checkoutCount, shopRecord] = await Promise.all([
    prisma.rule.count({ where: { shop: { shop: shopDomain }, type: "PAYMENT", status: true } }),
    prisma.rule.count({ where: { shop: { shop: shopDomain }, type: "SHIPPING", status: true } }),
    prisma.checkoutRule.count({ where: { shop: shopDomain, status: true } }),
    prisma.shop.findUnique({ where: { shop: shopDomain } }),
  ]);

  const rawPlan = shopRecord?.plan || "Free";

  return {
    shopDomain,
    shopName: shopRecord?.name || shopDomain.split(".")[0],
    plan: ["starter", "free plan", "free"].includes(rawPlan.toLowerCase())
      ? "Free"
      : rawPlan,
    stats: {
      paymentCount,
      shippingCount,
      checkoutCount,
      totalActive: paymentCount + shippingCount + checkoutCount,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Icons (inline SVG – no extra dependencies)                                */
/* -------------------------------------------------------------------------- */

type IconProps = { size?: number };

const svgBase = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

const IconCard = ({ size = 22 }: IconProps) => (
  <svg {...svgBase(size)}>
    <rect x="2.5" y="5" width="19" height="14" rx="3" />
    <path d="M2.5 10h19" />
    <path d="M6.5 15h4" />
  </svg>
);

const IconTruck = ({ size = 22 }: IconProps) => (
  <svg {...svgBase(size)}>
    <path d="M2.5 6.5h11v10h-11z" />
    <path d="M13.5 10h4l3 3v3.5h-7" />
    <circle cx="7" cy="17.5" r="1.8" />
    <circle cx="17" cy="17.5" r="1.8" />
  </svg>
);

const IconShield = ({ size = 22 }: IconProps) => (
  <svg {...svgBase(size)}>
    <path d="M12 3l7.5 3v5.5c0 4.5-3 8.2-7.5 9.5-4.5-1.3-7.5-5-7.5-9.5V6L12 3z" />
    <path d="M8.8 12l2.2 2.2 4.2-4.4" />
  </svg>
);

const IconLayers = ({ size = 22 }: IconProps) => (
  <svg {...svgBase(size)}>
    <path d="M12 3l9 5-9 5-9-5 9-5z" />
    <path d="M3 13l9 5 9-5" />
  </svg>
);

const IconChart = ({ size = 18 }: IconProps) => (
  <svg {...svgBase(size)}>
    <path d="M4 20V10" />
    <path d="M10 20V4" />
    <path d="M16 20v-7" />
    <path d="M22 20H2" />
  </svg>
);

const IconBook = ({ size = 18 }: IconProps) => (
  <svg {...svgBase(size)}>
    <path d="M4 5.5A2.5 2.5 0 016.5 3H20v16H6.5A2.5 2.5 0 004 21.5v-16z" />
    <path d="M4 21.5A2.5 2.5 0 016.5 19H20" />
  </svg>
);

const IconSettings = ({ size = 18 }: IconProps) => (
  <svg {...svgBase(size)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3h0a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5h0a1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9v0a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
  </svg>
);

const IconArrow = ({ size = 16 }: IconProps) => (
  <svg {...svgBase(size)} strokeWidth={2.2}>
    <path d="M5 12h14" />
    <path d="M13 6l6 6-6 6" />
  </svg>
);

const IconCheck = ({ size = 16 }: IconProps) => (
  <svg {...svgBase(size)} strokeWidth={2.6}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

const IconBolt = ({ size = 14 }: IconProps) => (
  <svg {...svgBase(size)} fill="currentColor" stroke="none">
    <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  Styles (Envision Charcoal + Gold Hybrid)                                  */
/* -------------------------------------------------------------------------- */

const css = `
.ef-root {
  --ef-ink: #0b0b0e;
  --ef-text: #18181b;
  --ef-muted: #52525b;
  --ef-line: #e4e4e7;
  --ef-surface: #ffffff;
  --ef-bg-soft: #f4f4f2;
  --ef-brand: #0b0b0e;
  --ef-brand-dark: #000000;
  --ef-gold: #facc15;
  --ef-gold-deep: #ca8a04;
  --ef-blue: #2f6fdd;
  --ef-amber: #ca8a04;
  --ef-red: #d6402b;
  --ef-radius: 16px;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "San Francisco", "Segoe UI", Roboto, sans-serif;
  color: var(--ef-text);
  max-width: 1180px;
  margin: 0 auto;
  padding: 8px 24px 48px;
  -webkit-font-smoothing: antialiased;
}
.ef-root *, .ef-root *::before, .ef-root *::after { box-sizing: border-box; }
.ef-root a { text-decoration: none; }

/* ---------- Hero (Envision Dark Charcoal + Gold) ---------- */
.ef-hero {
  position: relative;
  overflow: hidden;
  border-radius: 22px;
  padding: 38px 40px;
  color: #fff;
  background:
    radial-gradient(850px 380px at 100% -10%, rgba(250, 204, 21, 0.18), transparent 60%),
    radial-gradient(560px 280px at -10% 120%, rgba(234, 179, 8, 0.12), transparent 60%),
    linear-gradient(135deg, #09090b 0%, #121217 50%, #1b1b22 100%);
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 24px 48px -20px rgba(9, 9, 11, 0.65), inset 0 1px 0 rgba(255,255,255,0.08);
  margin-bottom: 26px;
  animation: ef-rise 0.55s ease both;
}
.ef-hero::before {
  content: "";
  position: absolute; inset: 0;
  background-image:
    linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px);
  background-size: 36px 36px;
  mask-image: radial-gradient(ellipse at 80% 20%, #000 0%, transparent 70%);
  -webkit-mask-image: radial-gradient(ellipse at 80% 20%, #000 0%, transparent 70%);
  pointer-events: none;
}
.ef-hero-inner {
  position: relative;
  display: flex; justify-content: space-between; align-items: center;
  flex-wrap: wrap; gap: 28px;
}
.ef-badge {
  display: inline-flex; align-items: center; gap: 9px;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 11px; font-weight: 700; letter-spacing: 0.9px;
  color: #fef08a;
  background: rgba(250, 204, 21, 0.1);
  border: 1px solid rgba(250, 204, 21, 0.32);
  backdrop-filter: blur(6px);
}
.ef-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: #facc15;
  box-shadow: 0 0 0 0 rgba(250, 204, 21, 0.7);
  animation: ef-pulse 2s infinite;
}
.ef-hero h1 {
  margin: 16px 0 10px;
  font-size: 32px; line-height: 1.15; font-weight: 800; letter-spacing: -0.7px;
}
.ef-hero h1 span {
  background: linear-gradient(90deg, #fde047, #facc15 55%, #fef9c3);
  -webkit-background-clip: text; background-clip: text;
  -webkit-text-fill-color: transparent;
}
.ef-hero p {
  margin: 0; max-width: 600px;
  font-size: 14.5px; line-height: 1.7; color: rgba(244, 244, 245, 0.78);
}
.ef-hero-cta { display: flex; gap: 10px; margin-top: 22px; flex-wrap: wrap; }
.ef-btn-light {
  display: inline-flex; align-items: center; gap: 8px;
  background: linear-gradient(180deg, #fde047, #facc15);
  color: #0b0b0e;
  padding: 10px 18px; border-radius: 10px;
  font-size: 13px; font-weight: 800;
  box-shadow: 0 8px 18px -6px rgba(250, 204, 21, 0.45);
  transition: transform .18s ease, box-shadow .18s ease;
}
.ef-btn-light:hover { transform: translateY(-2px); box-shadow: 0 12px 24px -8px rgba(250, 204, 21, 0.6); }
.ef-btn-ghost {
  display: inline-flex; align-items: center; gap: 8px;
  color: #fff;
  padding: 10px 18px; border-radius: 10px;
  font-size: 13px; font-weight: 600;
  border: 1px solid rgba(255,255,255,0.22);
  background: rgba(255,255,255,0.06);
  transition: background .18s ease, border-color .18s ease;
}
.ef-btn-ghost:hover { background: rgba(255,255,255,0.12); border-color: rgba(250, 204, 21, 0.45); }

.ef-plan {
  min-width: 230px;
  padding: 20px 22px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(250, 204, 21, 0.25);
  backdrop-filter: blur(10px);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.12);
}
.ef-plan-label { font-size: 11px; font-weight: 700; letter-spacing: 1px; color: #fde047; opacity: 0.9; }
.ef-plan-name { margin: 6px 0 14px; font-size: 24px; font-weight: 800; letter-spacing: -0.4px; color: #fff; }
.ef-plan-link {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 8px 14px; border-radius: 9px;
  font-size: 12.5px; font-weight: 800;
  background: #facc15; color: #0b0b0e;
  transition: transform .18s ease;
}
.ef-plan-link:hover { transform: translateX(2px); }

/* ---------- KPI ---------- */
.ef-kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px; margin-bottom: 18px;
}
.ef-kpi {
  position: relative; overflow: hidden;
  background: var(--ef-surface);
  border: 1px solid var(--ef-line);
  border-radius: var(--ef-radius);
  padding: 20px;
  box-shadow: 0 1px 2px rgba(11, 11, 14, 0.04);
  transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
  animation: ef-rise 0.55s ease both;
}
.ef-kpi:hover {
  transform: translateY(-3px);
  box-shadow: 0 14px 28px -14px rgba(11, 11, 14, 0.16);
  border-color: color-mix(in srgb, var(--accent) 40%, var(--ef-line));
}
.ef-kpi-top { display: flex; justify-content: space-between; align-items: flex-start; }
.ef-kpi-icon {
  width: 42px; height: 42px; border-radius: 12px;
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 12%, #fff);
}
.ef-kpi-share {
  font-size: 11px; font-weight: 700; color: var(--accent);
  background: color-mix(in srgb, var(--accent) 10%, #fff);
  padding: 4px 9px; border-radius: 999px;
}
.ef-kpi-label { margin-top: 16px; font-size: 12.5px; font-weight: 600; color: var(--ef-muted); }
.ef-kpi-value {
  margin-top: 2px;
  font-size: 34px; font-weight: 800; letter-spacing: -1px; line-height: 1.1;
  color: var(--ef-ink);
}
.ef-kpi-bar { margin-top: 14px; height: 5px; border-radius: 99px; background: var(--ef-bg-soft); overflow: hidden; }
.ef-kpi-bar > i {
  display: block; height: 100%; border-radius: 99px;
  background: linear-gradient(90deg, var(--accent), color-mix(in srgb, var(--accent) 60%, #fff));
  transition: width .8s cubic-bezier(.2,.8,.2,1);
}

/* ---------- Distribution ---------- */
.ef-dist {
  background: var(--ef-surface);
  border: 1px solid var(--ef-line);
  border-radius: var(--ef-radius);
  padding: 20px 22px;
  margin-bottom: 34px;
  box-shadow: 0 1px 2px rgba(11, 11, 14, 0.04);
}
.ef-dist-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; gap: 12px; flex-wrap: wrap; }
.ef-dist-title { font-size: 14px; font-weight: 700; color: var(--ef-ink); }
.ef-dist-sub { font-size: 12.5px; color: var(--ef-muted); }
.ef-stack { display: flex; height: 12px; border-radius: 99px; overflow: hidden; background: var(--ef-bg-soft); gap: 2px; }
.ef-stack > span { display: block; height: 100%; transition: width .8s cubic-bezier(.2,.8,.2,1); }
.ef-legend { display: flex; gap: 22px; flex-wrap: wrap; margin-top: 14px; }
.ef-legend-item { display: inline-flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--ef-muted); font-weight: 500; }
.ef-legend-item b { color: var(--ef-ink); font-weight: 700; }
.ef-legend-dot { width: 9px; height: 9px; border-radius: 3px; }

/* ---------- Section heading ---------- */
.ef-section-head { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 16px; gap: 12px; flex-wrap: wrap; }
.ef-section-head h2 { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.4px; color: var(--ef-ink); }
.ef-section-head p { margin: 4px 0 0; font-size: 13px; color: var(--ef-muted); }
.ef-link {
  display: inline-flex; align-items: center; gap: 6px;
  font-size: 13px; font-weight: 700; color: var(--ef-gold-deep);
  transition: gap .18s ease, color .18s ease;
}
.ef-link:hover { gap: 10px; color: var(--ef-ink); }

/* ---------- Engines ---------- */
.ef-engines {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(310px, 1fr));
  gap: 20px; margin-bottom: 30px;
}
.ef-engine {
  position: relative;
  display: flex; flex-direction: column; justify-content: space-between;
  background: var(--ef-surface);
  border: 1px solid var(--ef-line);
  border-radius: 18px;
  padding: 24px;
  box-shadow: 0 1px 2px rgba(11, 11, 14, 0.04);
  transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease;
  animation: ef-rise 0.6s ease both;
  overflow: hidden;
}
.ef-engine::before {
  content: "";
  position: absolute; left: 0; right: 0; top: 0; height: 3px;
  background: linear-gradient(90deg, var(--accent), #facc15);
  opacity: 0; transition: opacity .22s ease;
}
.ef-engine:hover {
  transform: translateY(-4px);
  box-shadow: 0 22px 40px -22px rgba(11, 11, 14, 0.22);
  border-color: color-mix(in srgb, var(--accent) 35%, var(--ef-line));
}
.ef-engine:hover::before { opacity: 1; }
.ef-engine-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
.ef-engine-icon {
  width: 50px; height: 50px; border-radius: 14px;
  display: inline-flex; align-items: center; justify-content: center;
  color: #fff;
  background: linear-gradient(145deg, var(--accent), color-mix(in srgb, var(--accent) 70%, #000));
  box-shadow: 0 10px 18px -8px var(--accent);
}
.ef-pill {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 5px 11px; border-radius: 999px;
  font-size: 11px; font-weight: 700; letter-spacing: 0.4px;
}
.ef-pill.on { background: #fef9c3; color: #854d0e; border: 1px solid #fde047; }
.ef-pill.off { background: #f4f4f5; color: #71717a; }
.ef-pill i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; display: block; }
.ef-engine h3 { margin: 0 0 8px; font-size: 17px; font-weight: 800; letter-spacing: -0.3px; color: var(--ef-ink); }
.ef-engine p { margin: 0; font-size: 13.5px; line-height: 1.65; color: var(--ef-muted); }
.ef-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 16px; }
.ef-chip {
  font-size: 11.5px; font-weight: 600;
  color: color-mix(in srgb, var(--accent) 80%, #000);
  background: color-mix(in srgb, var(--accent) 9%, #fff);
  padding: 4px 10px; border-radius: 8px;
}
.ef-engine-foot {
  margin-top: 22px; padding-top: 18px;
  border-top: 1px solid var(--ef-bg-soft);
  display: flex; justify-content: space-between; align-items: center; gap: 10px;
}
.ef-engine-count { font-size: 12.5px; color: var(--ef-muted); }
.ef-engine-count b { font-size: 18px; color: var(--ef-ink); font-weight: 800; margin-right: 4px; }
.ef-cta {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 10px 16px; border-radius: 10px;
  font-size: 13px; font-weight: 700; color: #facc15;
  background: linear-gradient(180deg, #27272a, #0b0b0e);
  box-shadow: 0 6px 14px -6px rgba(11, 11, 14, 0.55), inset 0 1px 0 rgba(255,255,255,0.12);
  transition: transform .18s ease, box-shadow .18s ease, gap .18s ease;
}
.ef-cta:hover { transform: translateY(-1px); gap: 11px; box-shadow: 0 10px 20px -8px rgba(11, 11, 14, 0.7); }

/* ---------- Status / quick actions ---------- */
.ef-status {
  display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 20px;
  background: var(--ef-surface);
  border: 1px solid var(--ef-line);
  border-radius: 18px;
  padding: 22px 24px;
  box-shadow: 0 1px 2px rgba(11, 11, 14, 0.04);
}
.ef-status-main { display: flex; align-items: center; gap: 16px; }
.ef-status-icon {
  width: 44px; height: 44px; border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  color: #facc15; background: #0b0b0e;
  box-shadow: 0 0 0 6px rgba(250, 204, 21, 0.25);
}
.ef-status h3 { margin: 0; font-size: 15.5px; font-weight: 800; color: var(--ef-ink); }
.ef-status p { margin: 3px 0 0; font-size: 13px; color: var(--ef-muted); }
.ef-actions { display: flex; gap: 10px; flex-wrap: wrap; }
.ef-action {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 10px 15px; border-radius: 10px;
  font-size: 13px; font-weight: 600; color: var(--ef-text);
  background: var(--ef-bg-soft);
  border: 1px solid var(--ef-line);
  transition: background .18s ease, border-color .18s ease, transform .18s ease, color .18s ease;
}
.ef-action:hover { background: #fef9c3; border-color: #eab308; color: var(--ef-ink); transform: translateY(-1px); }

.ef-root a:focus-visible { outline: 3px solid rgba(234, 179, 8, 0.55); outline-offset: 2px; }

/* ---------- Motion ---------- */
@keyframes ef-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes ef-pulse {
  0% { box-shadow: 0 0 0 0 rgba(250, 204, 21, 0.7); }
  70% { box-shadow: 0 0 0 9px rgba(250, 204, 21, 0); }
  100% { box-shadow: 0 0 0 0 rgba(250, 204, 21, 0); }
}
@media (prefers-reduced-motion: reduce) {
  .ef-root * { animation: none !important; transition: none !important; }
}
@media (max-width: 640px) {
  .ef-root { padding: 4px 14px 36px; }
  .ef-hero { padding: 28px 22px; }
  .ef-hero h1 { font-size: 26px; }
  .ef-plan { width: 100%; }
}
`;

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function AppIndex() {
  const { shopName, plan, stats } = useLoaderData<typeof loader>();

  const displayName = shopName.charAt(0).toUpperCase() + shopName.slice(1);
  const total = stats.totalActive;
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

  const kpis = [
    { label: "Total Active Rules", value: stats.totalActive, accent: "#ca8a04", icon: <IconLayers />, share: "All engines", width: total > 0 ? 100 : 0 },
    { label: "Payment Rules", value: stats.paymentCount, accent: "#2f6fdd", icon: <IconCard />, share: `${pct(stats.paymentCount)}%`, width: pct(stats.paymentCount) },
    { label: "Shipping Rules", value: stats.shippingCount, accent: "#c58b00", icon: <IconTruck />, share: `${pct(stats.shippingCount)}%`, width: pct(stats.shippingCount) },
    { label: "Checkout Shield Rules", value: stats.checkoutCount, accent: "#d6402b", icon: <IconShield />, share: `${pct(stats.checkoutCount)}%`, width: pct(stats.checkoutCount) },
  ];

  const engines = [
    {
      icon: <IconCard size={24} />,
      accent: "#2f6fdd",
      title: "Payment Customization",
      count: stats.paymentCount,
      desc: "Hide, rename, or reorder COD, Bank Deposit, and Card gateways using Shipping Method, Cart Total, Quantity, and AND/OR rules.",
      chips: ["Hide", "Rename", "Reorder", "AND / OR"],
      to: "/app/payment-rules",
      btnText: "Manage Rules",
    },
    {
      icon: <IconTruck size={24} />,
      accent: "#c58b00",
      title: "Delivery Customization",
      count: stats.shippingCount,
      desc: "Rename shipping rates (e.g., Free Standard Delivery), hide express options by region, and sort carriers at checkout.",
      chips: ["Rename rates", "Region based", "Sort carriers"],
      to: "/app/shipping-rules",
      btnText: "Manage Rules",
    },
    {
      icon: <IconShield size={24} />,
      accent: "#d6402b",
      title: "Checkout Validation Shield",
      count: stats.checkoutCount,
      desc: "Enforce server-side min/max order caps, block PO Box addresses automatically, and restrict high-risk countries.",
      chips: ["Min / Max cap", "PO Box block", "Country restrict"],
      to: "/app/checkout-rules",
      btnText: "Manage Rules",
    },
  ];

  const quickActions = [
    { to: "/app/analytics", label: "Analytics", icon: <IconChart /> },
    { to: "/app/guide", label: "Setup Guide", icon: <IconBook /> },
    { to: "/app/settings", label: "Settings & Sync", icon: <IconSettings /> },
  ];

  return (
    <div className="ef-root">
      <style>{css}</style>

      {/* ------------------------------ Hero ------------------------------ */}
      <section className="ef-hero">
        <div className="ef-hero-inner">
          <div style={{ maxWidth: 640 }}>
            <span className="ef-badge">
              <span className="ef-dot" />
              CUSTOM CHECKOUT RULE V1.0 · SHOPIFY FUNCTIONS READY
            </span>
            <h1>
              Welcome back, <span>Custom Checkout Rule</span>
            </h1>
            <p>
              Your checkout rules run natively on Shopify&apos;s WebAssembly infrastructure — delivering
              instant payment, shipping, and validation control with zero storefront lag.
            </p>
            <div className="ef-hero-cta">
              <Link to="/app/payment-rules" className="ef-btn-light">
                <IconBolt /> Create a Rule
              </Link>
              <Link to="/app/guide" className="ef-btn-ghost">
                <IconBook size={16} /> Setup Guide
              </Link>
            </div>
          </div>

          <div className="ef-plan">
            <div className="ef-plan-label">CURRENT PLAN</div>
            <div className="ef-plan-name">{plan} Plan</div>
            <Link to="/app/billing" className="ef-plan-link">
              {plan === "Free" ? "Upgrade Plan" : "Manage Plan"} <IconArrow size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* ------------------------------ KPIs ------------------------------ */}
      <section className="ef-kpis">
        {kpis.map((kpi, i) => (
          <div
            key={kpi.label}
            className="ef-kpi"
            style={{ ["--accent" as string]: kpi.accent, animationDelay: `${i * 70}ms` }}
          >
            <div className="ef-kpi-top">
              <span className="ef-kpi-icon">{kpi.icon}</span>
              <span className="ef-kpi-share">{kpi.share}</span>
            </div>
            <div className="ef-kpi-label">{kpi.label}</div>
            <div className="ef-kpi-value">{kpi.value}</div>
            <div className="ef-kpi-bar">
              <i style={{ width: `${kpi.width}%` }} />
            </div>
          </div>
        ))}
      </section>

      {/* ------------------------- Rule distribution ---------------------- */}
      <section className="ef-dist">
        <div className="ef-dist-head">
          <div>
            <div className="ef-dist-title">Rule Distribution</div>
            <div className="ef-dist-sub">
              {total > 0
                ? `${total} active rule${total === 1 ? "" : "s"} protecting your checkout`
                : "No active rules yet — create your first rule to get started"}
            </div>
          </div>
        </div>
        <div className="ef-stack" role="img" aria-label="Distribution of active rules by engine">
          {total > 0 ? (
            <>
              <span style={{ width: `${pct(stats.paymentCount)}%`, background: "#2f6fdd" }} />
              <span style={{ width: `${pct(stats.shippingCount)}%`, background: "#c58b00" }} />
              <span style={{ width: `${pct(stats.checkoutCount)}%`, background: "#d6402b" }} />
            </>
          ) : null}
        </div>
        <div className="ef-legend">
          <span className="ef-legend-item">
            <i className="ef-legend-dot" style={{ background: "#2f6fdd" }} /> Payment <b>{stats.paymentCount}</b>
          </span>
          <span className="ef-legend-item">
            <i className="ef-legend-dot" style={{ background: "#c58b00" }} /> Delivery <b>{stats.shippingCount}</b>
          </span>
          <span className="ef-legend-item">
            <i className="ef-legend-dot" style={{ background: "#d6402b" }} /> Validation <b>{stats.checkoutCount}</b>
          </span>
        </div>
      </section>

      {/* ---------------------------- Engines ----------------------------- */}
      <div className="ef-section-head">
        <div>
          <h2>Checkout Customization Engines</h2>
          <p>Three native Shopify Functions working together at checkout.</p>
        </div>
        <Link to="/app/guide" className="ef-link">
          Read Setup Guide <IconArrow size={14} />
        </Link>
      </div>

      <section className="ef-engines">
        {engines.map((eng, i) => (
          <article
            key={eng.title}
            className="ef-engine"
            style={{ ["--accent" as string]: eng.accent, animationDelay: `${i * 90}ms` }}
          >
            <div>
              <div className="ef-engine-head">
                <span className="ef-engine-icon">{eng.icon}</span>
                <span className={`ef-pill ${eng.count > 0 ? "on" : "off"}`}>
                  <i />
                  {eng.count > 0 ? "ACTIVE" : "NOT SET UP"}
                </span>
              </div>
              <h3>{eng.title}</h3>
              <p>{eng.desc}</p>
              <div className="ef-chips">
                {eng.chips.map((c) => (
                  <span key={c} className="ef-chip">{c}</span>
                ))}
              </div>
            </div>

            <div className="ef-engine-foot">
              <span className="ef-engine-count">
                <b>{eng.count}</b> active {eng.count === 1 ? "rule" : "rules"}
              </span>
              <Link to={eng.to} className="ef-cta">
                {eng.btnText} <IconArrow size={14} />
              </Link>
            </div>
          </article>
        ))}
      </section>

      {/* ------------------- System status & quick actions ---------------- */}
      <section className="ef-status">
        <div className="ef-status-main">
          <span className="ef-status-icon">
            <IconCheck size={20} />
          </span>
          <div>
            <h3>All 3 Shopify Functions Operational</h3>
            <p>Need to refresh metafields or check protection stats? Use the quick actions.</p>
          </div>
        </div>

        <div className="ef-actions">
          {quickActions.map((a) => (
            <Link key={a.to} to={a.to} className="ef-action">
              {a.icon} {a.label}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}