import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useActionData, Form, Link, useNavigation } from "react-router";
import { useState } from "react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { syncCheckoutRulesMetafield } from "../models/checkout-validation-sync.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);

  const [rawRules, shopRecord] = await Promise.all([
    prisma.checkoutRule.findMany({
      where: { shop: session.shop },
      orderBy: { priority: "asc" },
    }),
    prisma.shop.findUnique({
      where: { shop: session.shop },
    }),
  ]);

  const rawPlan = shopRecord?.plan || "Free";
  const currentPlan = ["starter", "free plan", "free"].includes(rawPlan.toLowerCase())
    ? "Free"
    : rawPlan;
  const planLower = currentPlan.toLowerCase();
  const isPro = planLower === "pro" || planLower === "enterprise";
  const isEnterprise = planLower === "enterprise";

  const rules = rawRules.map((r) => {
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
      ruleType: "min_order_total",
      ruleValue: "",
      displayMessage: r.message,
    };
  });

  return { rules, currentPlan, isPro, isEnterprise };
}

export async function action({ request }: ActionFunctionArgs) {
  const { admin, session } = await authenticate.admin(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  // 1. DELETE RULE & SYNC IMMEDIATELY
  if (intent === "delete") {
    const id = Number(formData.get("id"));
    await prisma.checkoutRule.deleteMany({
      where: { id, shop: session.shop },
    });
    await syncCheckoutRulesMetafield(admin, session.shop);
    return { success: true, message: "Rule deleted & Shopify sync updated successfully." };
  }

  // 2. TOGGLE RULE STATUS & SYNC IMMEDIATELY
  if (intent === "toggle") {
    const id = Number(formData.get("id"));
    const currentStatus = formData.get("currentStatus") === "true";
    await prisma.checkoutRule.updateMany({
      where: { id, shop: session.shop },
      data: { status: !currentStatus },
    });
    await syncCheckoutRulesMetafield(admin, session.shop);
    return { success: true, message: "Rule status updated & Shopify synced." };
  }

  // 3. CHECK PLAN TIER LIMITS BEFORE CREATING
  const [existingCount, shopRecord] = await Promise.all([
    prisma.checkoutRule.count({ where: { shop: session.shop } }),
    prisma.shop.findUnique({ where: { shop: session.shop } }),
  ]);

  const rawPlan = shopRecord?.plan || "Free";
  const currentPlan = ["starter", "free plan", "free"].includes(rawPlan.toLowerCase())
    ? "Free"
    : rawPlan;
  const planLower = currentPlan.toLowerCase();
  const isPro = planLower === "pro" || planLower === "enterprise";
  const isEnterprise = planLower === "enterprise";

  const ruleType = String(formData.get("ruleType") || "min_order_total").trim();

  if (!isPro && existingCount >= 2) {
    return { error: "Free Plan allows up to 2 rules. Upgrade to Pro ($4.99/mo) for unlimited rules." };
  }

  if (!isPro && ruleType === "block_po_box") {
    return { error: "PO Box Blocking requires the Pro Plan ($4.99/mo)." };
  }

  if (!isEnterprise && (ruleType === "block_country" || ruleType === "custom_regex")) {
    return { error: "Multi-Zone Country Blocking and Custom Regex Validation require the Enterprise Plan ($14.99/mo)." };
  }

  // 4. CREATE NEW RULE & SYNC
  const name = String(formData.get("name") || "").trim();
  const ruleValue = String(formData.get("ruleValue") || "").trim();
  const userMessage = String(formData.get("message") || "").trim();
  const priority = Number(formData.get("priority") || 1);
  const status = formData.get("status") === "on";

  if (!name || !userMessage) {
    return { error: "Rule name and error message are required." };
  }

  const packedMessage = `${ruleType}:::${ruleValue}:::${userMessage}`;

  await prisma.checkoutRule.create({
    data: {
      shop: session.shop,
      name,
      message: packedMessage,
      priority,
      status,
    },
  });

  await syncCheckoutRulesMetafield(admin, session.shop);

  return { success: true, message: "Checkout validation rule created & synced to Shopify." };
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

const IconShield = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 3l7.5 3v5.5c0 4.5-3 8.2-7.5 9.5-4.5-1.3-7.5-5-7.5-9.5V6L12 3z" />
    <path d="M8.8 12l2.2 2.2 4.2-4.4" />
  </svg>
);
const IconArrowDown = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 4v14" />
    <path d="M6 13l6 6 6-6" />
  </svg>
);
const IconArrowUp = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 20V6" />
    <path d="M6 11l6-6 6 6" />
  </svg>
);
const IconMailbox = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M3 9a4 4 0 014-4h10a4 4 0 014 4v10H3V9z" />
    <path d="M12 5v7" />
    <path d="M12 12H8" />
    <path d="M7 19v-4" />
  </svg>
);
const IconGlobe = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18" />
    <path d="M12 3c2.6 2.6 4 5.7 4 9s-1.4 6.4-4 9c-2.6-2.6-4-5.7-4-9s1.4-6.4 4-9z" />
  </svg>
);
const IconCode = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M8 7l-5 5 5 5" />
    <path d="M16 7l5 5-5 5" />
    <path d="M14 4l-4 16" />
  </svg>
);
const IconLock = ({ size = 14 }: P) => (
  <svg {...svgBase(size)}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 118 0v2.5" />
  </svg>
);
const IconCheck = ({ size = 16 }: P) => (
  <svg {...svgBase(size)} strokeWidth={2.6}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const IconX = ({ size = 16 }: P) => (
  <svg {...svgBase(size)} strokeWidth={2.6}>
    <path d="M6 6l12 12" />
    <path d="M18 6L6 18" />
  </svg>
);
const IconPlus = ({ size = 16 }: P) => (
  <svg {...svgBase(size)} strokeWidth={2.4}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);
const IconTrash = ({ size = 15 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M4 7h16" />
    <path d="M9 7V4.5h6V7" />
    <path d="M6.5 7l1 13h9l1-13" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
  </svg>
);
const IconPower = ({ size = 15 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 3v8" />
    <path d="M6.3 6.8a8 8 0 1011.4 0" />
  </svg>
);
const IconCrown = ({ size = 14 }: P) => (
  <svg {...svgBase(size)} fill="currentColor" stroke="none">
    <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z" />
  </svg>
);
const IconArrow = ({ size = 14 }: P) => (
  <svg {...svgBase(size)} strokeWidth={2.2}>
    <path d="M5 12h14" />
    <path d="M13 6l6 6-6 6" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  Static config                                                             */
/* -------------------------------------------------------------------------- */

type Tier = "free" | "pro" | "enterprise";

const RULE_TYPES: {
  value: string;
  title: string;
  desc: string;
  tier: Tier;
  accent: string;
  icon: React.ReactNode;
}[] = [
  { value: "min_order_total", title: "Minimum Order", desc: "Require a minimum cart value", tier: "free", accent: "#2f6fdd", icon: <IconArrowUp /> },
  { value: "max_order_total", title: "Maximum Order", desc: "Cap the largest allowed order", tier: "free", accent: "#7a4dd8", icon: <IconArrowDown /> },
  { value: "block_po_box", title: "Block PO Box", desc: "Reject PO Box shipping addresses", tier: "pro", accent: "#ca8a04", icon: <IconMailbox /> },
  { value: "block_country", title: "Country Blocking", desc: "Restrict multiple countries", tier: "enterprise", accent: "#d6402b", icon: <IconGlobe /> },
  { value: "custom_regex", title: "Custom Regex", desc: "Validate address with a pattern", tier: "enterprise", accent: "#ca8a04", icon: <IconCode /> },
];

const TYPE_LABEL: Record<string, string> = {
  min_order_total: "Min Amount",
  max_order_total: "Max Amount",
  block_po_box: "Block PO Box",
  block_country: "Block Country",
  custom_regex: "Custom Regex",
};

const TYPE_ACCENT: Record<string, string> = Object.fromEntries(RULE_TYPES.map((t) => [t.value, t.accent]));

const TIER_LABEL: Record<Tier, string> = { free: "FREE", pro: "PRO", enterprise: "ENTERPRISE" };

/* -------------------------------------------------------------------------- */
/*  Styles                                                                    */
/* -------------------------------------------------------------------------- */

const css = `
.cr-root {
  --ink: #09090b; --text: #18181b; --muted: #52525b; --line: #e4e4e7;
  --soft: #f4f4f5; --brand: #ca8a04; --brand-d: #a16207; --red: #d6402b; --amber: #ca8a04;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  max-width: 1120px; margin: 0 auto; padding: 8px 24px 48px;
  -webkit-font-smoothing: antialiased;
}
.cr-root *, .cr-root *::before, .cr-root *::after { box-sizing: border-box; }
.cr-root a { text-decoration: none; }

/* Header */
.cr-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; flex-wrap: wrap; margin-bottom: 22px; animation: cr-rise .5s ease both; }
.cr-title-wrap { display: flex; gap: 16px; align-items: center; }
.cr-title-icon {
  width: 52px; height: 52px; border-radius: 15px; color: #facc15;
  display: inline-flex; align-items: center; justify-content: center;
  background: linear-gradient(145deg, #18181b, #09090b);
  border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 12px 20px -10px rgba(9,9,11,.65), inset 0 1px 0 rgba(255,255,255,.12);
}
.cr-header h1 { margin: 0 0 4px; font-size: 26px; font-weight: 800; letter-spacing: -.6px; color: var(--ink); }
.cr-header p { margin: 0; font-size: 14px; color: var(--muted); max-width: 640px; line-height: 1.55; }
.cr-plan {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 8px 14px; border-radius: 999px; font-size: 12px; font-weight: 800; white-space: nowrap;
}
.cr-plan.free { background: #f4f4f5; color: #3f3f46; border: 1px solid var(--line); }
.cr-plan.pro { background: #fef9c3; color: #854d0e; border: 1px solid #fde047; }
.cr-plan.ent { background: linear-gradient(135deg, #09090b, #1b1b22); color: #facc15; border: 1px solid rgba(250,204,21,.32); box-shadow: 0 8px 16px -8px rgba(9,9,11,.55); }

/* Plan meter */
.cr-meter {
  display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap;
  background: #fff; border: 1px solid var(--line); border-radius: 16px; padding: 16px 20px; margin-bottom: 20px;
  box-shadow: 0 1px 2px rgba(9,9,11,.04); animation: cr-rise .55s ease both;
}
.cr-meter.full {
  background: radial-gradient(460px 200px at 100% 0%, rgba(250,204,21,.16), transparent 60%), linear-gradient(135deg, #09090b 0%, #18181b 100%);
  border-color: rgba(250,204,21,.28); box-shadow: 0 16px 32px -20px rgba(9,9,11,.65);
}
.cr-meter-left { flex: 1; min-width: 260px; }
.cr-meter-title { font-size: 14px; font-weight: 800; color: var(--ink); display: flex; align-items: center; gap: 8px; }
.cr-meter.full .cr-meter-title { color: #fde047; }
.cr-meter-sub { margin: 3px 0 10px; font-size: 13px; color: var(--muted); }
.cr-meter.full .cr-meter-sub { color: rgba(255,255,255,.76); }
.cr-bar { height: 8px; border-radius: 99px; background: var(--soft); overflow: hidden; }
.cr-meter.full .cr-bar { background: rgba(255,255,255,.14); }
.cr-bar > i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #facc15, #ca8a04); transition: width .7s cubic-bezier(.2,.8,.2,1); }
.cr-meter.full .cr-bar > i { background: linear-gradient(90deg, #fde047, #facc15); }

/* Buttons */
.cr-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  padding: 10px 18px; border-radius: 10px; border: none; cursor: pointer;
  font-size: 13px; font-weight: 800; color: #09090b; white-space: nowrap; font-family: inherit;
  background: linear-gradient(180deg, #fde047, #facc15);
  box-shadow: 0 6px 14px -6px rgba(202,138,4,.55), inset 0 1px 0 rgba(255,255,255,.4);
  transition: transform .18s ease, box-shadow .18s ease, opacity .18s ease, background .18s ease;
}
.cr-btn:hover:not(:disabled) { transform: translateY(-1px); background: #fde047; box-shadow: 0 10px 20px -8px rgba(202,138,4,.65); }
.cr-btn:disabled { opacity: .55; cursor: not-allowed; }
.cr-btn.dark {
  background: linear-gradient(180deg, #18181b, #09090b); color: #facc15;
  border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 6px 14px -6px rgba(9,9,11,.6), inset 0 1px 0 rgba(255,255,255,.12);
}
.cr-btn.dark:hover:not(:disabled) { background: #18181b; }
.cr-btn.amber {
  background: linear-gradient(180deg, #fde047, #facc15); color: #09090b;
  box-shadow: 0 6px 14px -6px rgba(202,138,4,.55), inset 0 1px 0 rgba(255,255,255,.4);
}

/* Alerts */
.cr-alert {
  display: flex; align-items: center; gap: 10px; padding: 13px 16px; border-radius: 12px;
  font-size: 13px; font-weight: 600; margin-bottom: 18px; animation: cr-rise .35s ease both;
}
.cr-alert.ok { background: #e8f7ee; color: #0b6b3f; border: 1px solid #c6ebd5; }
.cr-alert.err { background: #fdeeea; color: #b3301d; border: 1px solid #f6cdc5; }
.cr-alert i { width: 24px; height: 24px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: currentColor; flex: none; }
.cr-alert i svg { color: #fff; }

/* Cards */
.cr-card {
  background: #fff; border: 1px solid var(--line); border-radius: 18px; padding: 26px;
  box-shadow: 0 1px 2px rgba(9,9,11,.04), 0 12px 28px -22px rgba(9,9,11,.25);
  margin-bottom: 26px; animation: cr-rise .6s ease both;
}
.cr-card-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 20px; }
.cr-card-head h3 { margin: 0; font-size: 17px; font-weight: 800; letter-spacing: -.3px; color: var(--ink); }
.cr-card-head small { font-size: 12.5px; color: var(--muted); }
.cr-card-head small a { color: var(--brand-d); font-weight: 700; text-decoration: underline; }
.cr-count { font-size: 12px; font-weight: 800; color: #854d0e; background: #fef9c3; border: 1px solid #fde047; padding: 4px 11px; border-radius: 999px; }

.cr-label { display: block; font-size: 12.5px; font-weight: 700; color: var(--ink); margin-bottom: 7px; letter-spacing: .1px; }
.cr-input, .cr-textarea {
  width: 100%; padding: 11px 13px; border-radius: 10px; font-size: 13.5px; color: var(--ink); font-family: inherit;
  border: 1px solid #d4d4d8; background: #fff; transition: border-color .15s ease, box-shadow .15s ease;
}
.cr-input::placeholder, .cr-textarea::placeholder { color: #a1a1aa; }
.cr-input:focus, .cr-textarea:focus { outline: none; border-color: var(--brand); box-shadow: 0 0 0 4px rgba(250,204,21,.24); }
.cr-input:disabled { background: var(--soft); cursor: not-allowed; }
.cr-input[readonly] { background: var(--soft); color: var(--muted); }
.cr-textarea { resize: vertical; min-height: 72px; line-height: 1.5; }
.cr-grid-2 { display: grid; grid-template-columns: 1fr; gap: 16px; margin-bottom: 18px; }
.cr-grid-val { display: grid; grid-template-columns: 2fr 1fr; gap: 16px; margin-bottom: 18px; }
.cr-hint { margin-top: 6px; font-size: 12px; color: var(--muted); }

/* Type picker */
.cr-types { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; margin-bottom: 22px; }
.cr-type {
  position: relative; text-align: left; font-family: inherit; cursor: pointer;
  display: flex; flex-direction: column; gap: 10px; padding: 14px;
  border-radius: 14px; border: 1.5px solid var(--line); background: #fff;
  transition: border-color .18s ease, box-shadow .18s ease, transform .18s ease, background .18s ease;
}
.cr-type:hover { transform: translateY(-2px); border-color: color-mix(in srgb, var(--accent) 45%, var(--line)); }
.cr-type.sel {
  border-color: var(--accent);
  background: color-mix(in srgb, var(--accent) 6%, #fff);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 14%, transparent);
}
.cr-type-top { display: flex; justify-content: space-between; align-items: center; }
.cr-type-icon {
  width: 38px; height: 38px; border-radius: 11px; display: inline-flex; align-items: center; justify-content: center;
  color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, #fff);
}
.cr-type.sel .cr-type-icon { color: #fff; background: var(--accent); }
.cr-type-title { font-size: 13.5px; font-weight: 800; color: var(--ink); }
.cr-type-desc { font-size: 12px; color: var(--muted); line-height: 1.4; margin-top: 2px; }
.cr-tier { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; font-weight: 800; letter-spacing: .6px; padding: 3px 8px; border-radius: 6px; }
.cr-tier.free { background: #f4f4f5; color: #52525b; }
.cr-tier.pro { background: #fef9c3; color: #854d0e; border: 1px solid #fde047; }
.cr-tier.enterprise { background: #09090b; color: #facc15; border: 1px solid rgba(250,204,21,.3); }

/* Locked overlay */
.cr-lock-wrap { position: relative; }
.cr-lock {
  position: absolute; inset: 0; z-index: 10; border-radius: 14px; padding: 20px; text-align: center;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  background: rgba(255,255,255,.84); backdrop-filter: blur(5px); -webkit-backdrop-filter: blur(5px);
  border: 1.5px dashed #d4d4d8;
}
.cr-lock-icon {
  width: 52px; height: 52px; border-radius: 16px; margin-bottom: 10px; color: #facc15;
  display: inline-flex; align-items: center; justify-content: center;
  background: linear-gradient(145deg, #18181b, #09090b); border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 10px 20px -10px rgba(9,9,11,.65);
}
.cr-lock h4 { margin: 0 0 4px; font-size: 16px; font-weight: 800; color: var(--ink); }
.cr-lock p { margin: 0 0 16px; font-size: 13px; color: var(--muted); max-width: 440px; line-height: 1.55; }
.cr-blur { transition: filter .2s ease; }
.cr-blur.on { filter: blur(3px); pointer-events: none; user-select: none; }

/* Switch */
.cr-switch-row { display: flex; align-items: center; gap: 12px; margin-bottom: 22px; }
.cr-switch { position: relative; width: 42px; height: 24px; flex: none; }
.cr-switch input { position: absolute; inset: 0; opacity: 0; cursor: pointer; margin: 0; z-index: 2; }
.cr-switch span { position: absolute; inset: 0; border-radius: 99px; background: #d4d4d8; transition: background .2s ease; }
.cr-switch span::after { content: ""; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.25); transition: transform .2s ease; }
.cr-switch input:checked + span { background: var(--brand); }
.cr-switch input:checked + span::after { transform: translateX(18px); }
.cr-switch input:focus-visible + span { box-shadow: 0 0 0 4px rgba(250,204,21,.35); }
.cr-switch-label { font-size: 13.5px; font-weight: 700; color: var(--ink); cursor: pointer; }
.cr-switch-sub { font-size: 12px; color: var(--muted); }

/* Table */
.cr-table-wrap { overflow-x: auto; margin: 0 -8px; padding: 0 8px; }
.cr-table { width: 100%; border-collapse: separate; border-spacing: 0; min-width: 780px; }
.cr-table th {
  text-align: left; padding: 11px 14px; font-size: 11px; font-weight: 800; letter-spacing: .8px; text-transform: uppercase;
  color: var(--muted); background: var(--soft); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line);
}
.cr-table th:first-child { border-left: 1px solid var(--line); border-top-left-radius: 10px; border-bottom-left-radius: 10px; }
.cr-table th:last-child { border-right: 1px solid var(--line); border-top-right-radius: 10px; border-bottom-right-radius: 10px; text-align: right; }
.cr-table td { padding: 15px 14px; font-size: 13px; border-bottom: 1px solid #efeff1; vertical-align: middle; }
.cr-table tbody tr { transition: background .15s ease; }
.cr-table tbody tr:hover { background: #fafafa; }
.cr-table tbody tr:last-child td { border-bottom: none; }
.cr-rule-name { font-weight: 800; color: var(--ink); }
.cr-rule-pri { font-size: 11.5px; color: var(--muted); margin-top: 2px; }
.cr-type-badge {
  display: inline-flex; align-items: center; gap: 7px; padding: 5px 10px; border-radius: 8px; font-size: 12px; font-weight: 700;
  color: color-mix(in srgb, var(--accent) 85%, #000); background: color-mix(in srgb, var(--accent) 10%, #fff);
}
.cr-type-badge i { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); display: block; }
.cr-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; background: var(--soft); border: 1px solid var(--line); padding: 3px 8px; border-radius: 6px; color: var(--text); word-break: break-all; }
.cr-msg { color: var(--muted); max-width: 280px; line-height: 1.5; }
.cr-status { display: inline-flex; align-items: center; gap: 7px; padding: 5px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 800; }
.cr-status i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; display: block; }
.cr-status.on { background: #e5f6ec; color: #0b6b3f; }
.cr-status.off { background: #fdeeea; color: #b3301d; }
.cr-row-actions { display: inline-flex; gap: 8px; justify-content: flex-end; }
.cr-icon-btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 7px 11px; border-radius: 9px; cursor: pointer; font-family: inherit;
  font-size: 12px; font-weight: 700; background: #fff; border: 1px solid var(--line); color: var(--text);
  transition: all .15s ease;
}
.cr-icon-btn:hover { border-color: #ca8a04; color: #a16207; background: #fefce8; }
.cr-icon-btn.danger:hover { border-color: var(--red); color: var(--red); background: #fff5f3; }

/* Empty state */
.cr-empty { text-align: center; padding: 38px 20px 24px; }
.cr-empty-icon {
  width: 64px; height: 64px; border-radius: 20px; margin: 0 auto 14px; color: var(--brand-d);
  display: flex; align-items: center; justify-content: center; background: #fef9c3;
  box-shadow: 0 0 0 8px rgba(254,249,195,.6);
}
.cr-empty h4 { margin: 0 0 4px; font-size: 16px; font-weight: 800; color: var(--ink); }
.cr-empty p { margin: 0; font-size: 13px; color: var(--muted); }

.cr-root a:focus-visible, .cr-root button:focus-visible { outline: 3px solid rgba(250,204,21,.6); outline-offset: 2px; }

@keyframes cr-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (min-width: 720px) { .cr-grid-2 { grid-template-columns: 1fr 1fr; } }
@media (max-width: 640px) {
  .cr-root { padding: 4px 14px 36px; }
  .cr-card { padding: 18px; }
  .cr-grid-val { grid-template-columns: 1fr; }
  .cr-header h1 { font-size: 22px; }
}
@media (prefers-reduced-motion: reduce) { .cr-root * { animation: none !important; transition: none !important; } }
`;

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function CheckoutRules() {
  const { rules, currentPlan, isPro, isEnterprise } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const [selectedType, setSelectedType] = useState("min_order_total");

  // Lock logic per plan tier
  const isLimitReached = !isPro && rules.length >= 2;
  const isProRuleLocked = !isPro && selectedType === "block_po_box";
  const isEnterpriseRuleLocked = !isEnterprise && (selectedType === "block_country" || selectedType === "custom_regex");
  const isLocked = isLimitReached || isProRuleLocked || isEnterpriseRuleLocked;

  const tierLocked = (tier: Tier) => (tier === "pro" ? !isPro : tier === "enterprise" ? !isEnterprise : false);

  const usedPct = Math.min(100, Math.round((rules.length / 2) * 100));

  const valueLabel =
    selectedType === "min_order_total"
      ? "Minimum Amount Required ($)"
      : selectedType === "max_order_total"
      ? "Maximum Amount Allowed ($)"
      : selectedType === "block_po_box"
      ? "Match Pattern (Automatic PO Box Detection)"
      : selectedType === "block_country"
      ? "Restricted Country Codes (e.g. US, IN, AF)"
      : "Custom Regex Pattern (Matched against Shipping Address)";

  const valuePlaceholder =
    selectedType === "min_order_total"
      ? "1000"
      : selectedType === "max_order_total"
      ? "5000"
      : selectedType === "block_po_box"
      ? "PO Box"
      : selectedType === "block_country"
      ? "US, IN"
      : "^(?!.*(plot|house|street)).*$";

  return (
    <div className="cr-root">
      <style>{css}</style>

      {/* ------------------------------ Header ------------------------------ */}
      <header className="cr-header">
        <div className="cr-title-wrap">
          <span className="cr-title-icon">
            <IconShield size={26} />
          </span>
          <div>
            <h1>Checkout Validation Rules</h1>
            <p>Enforce order limits, PO Box restrictions, multi-location country blocks, and custom regex patterns.</p>
          </div>
        </div>

        <span className={`cr-plan ${isEnterprise ? "ent" : isPro ? "pro" : "free"}`}>
          {isEnterprise ? (
            <>
              <IconCrown /> Enterprise Plan · All Features Unlocked
            </>
          ) : isPro ? (
            <>
              <IconCheck size={14} /> Pro Plan · Unlimited Rules
            </>
          ) : (
            <>
              {currentPlan} Plan · {rules.length}/2 Rules Used
            </>
          )}
        </span>
      </header>

      {/* --------------------------- Free plan meter --------------------------- */}
      {!isPro && (
        <div className={`cr-meter ${isLimitReached ? "full" : ""}`}>
          <div className="cr-meter-left">
            <div className="cr-meter-title">
              {isLimitReached && <IconLock size={15} />}
              {isLimitReached ? "Free Plan Limit Reached (2/2 Validation Rules)" : `Free Plan Usage · ${rules.length} of 2 rules`}
            </div>
            <div className="cr-meter-sub">
              {isLimitReached
                ? "Upgrade to Pro ($4.99/mo) for unlimited validation rules and PO Box blocking."
                : "Upgrade anytime to unlock unlimited rules and PO Box blocking."}
            </div>
            <div className="cr-bar" role="progressbar" aria-valuemin={0} aria-valuemax={2} aria-valuenow={Math.min(rules.length, 2)}>
              <i style={{ width: `${usedPct}%` }} />
            </div>
          </div>
          <Link to="/app/billing" className={`cr-btn ${isLimitReached ? "amber" : ""}`}>
            Upgrade to Pro ($4.99/mo) <IconArrow />
          </Link>
        </div>
      )}

      {/* ------------------------------ Alerts ------------------------------ */}
      {actionData?.success && (
        <div className="cr-alert ok" role="status">
          <i>
            <IconCheck size={13} />
          </i>
          {actionData.message}
        </div>
      )}
      {actionData?.error && (
        <div className="cr-alert err" role="alert">
          <i>
            <IconX size={13} />
          </i>
          {actionData.error}
        </div>
      )}

      {/* ----------------------- Rule creation form ----------------------- */}
      <Form method="post" className="cr-card">
        <div className="cr-card-head">
          <h3>Add New Validation Rule</h3>
          {!isEnterprise && (
            <small>
              {isPro ? "Need Custom Regex & Country Rules? " : "Want PO Box & Regex Blocking? "}
              <Link to="/app/billing">{isPro ? "Upgrade to Enterprise ($14.99/mo)" : "Compare Plans"}</Link>
            </small>
          )}
        </div>

        {/* Rule type picker (submits via hidden input) */}
        <label className="cr-label">Rule Type *</label>
        <input type="hidden" name="ruleType" value={selectedType} />
        <div className="cr-types" role="radiogroup" aria-label="Rule type">
          {RULE_TYPES.map((t) => {
            const locked = tierLocked(t.tier);
            const selected = selectedType === t.value;
            return (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`cr-type ${selected ? "sel" : ""}`}
                style={{ ["--accent" as string]: t.accent }}
                onClick={() => setSelectedType(t.value)}
              >
                <div className="cr-type-top">
                  <span className="cr-type-icon">{t.icon}</span>
                  <span className={`cr-tier ${t.tier}`}>
                    {locked && <IconLock size={10} />}
                    {TIER_LABEL[t.tier]}
                  </span>
                </div>
                <div>
                  <div className="cr-type-title">{t.title}</div>
                  <div className="cr-type-desc">{t.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Blurred / locked fields */}
        <div className="cr-lock-wrap">
          {isLocked && (
            <div className="cr-lock">
              <span className="cr-lock-icon">
                <IconLock size={24} />
              </span>
              <h4>
                {isEnterpriseRuleLocked
                  ? "Enterprise Exclusive Feature ($14.99/mo)"
                  : isLimitReached
                  ? "Free Plan Limit Reached (2/2 Rules)"
                  : "Pro Plan Feature ($4.99/mo)"}
              </h4>
              <p>
                {isEnterpriseRuleLocked
                  ? "Multi-Location Country Blocking and Custom Regex Address Validation are available exclusively on the Enterprise Plan."
                  : isLimitReached
                  ? "You have reached the 2-rule limit on the Free Plan. Upgrade to Pro ($4.99/mo) for unlimited validation rules."
                  : "Blocking PO Box addresses requires the Pro plan."}
              </p>
              <Link to="/app/billing" className={`cr-btn ${isEnterpriseRuleLocked ? "dark" : ""}`}>
                {isEnterpriseRuleLocked ? "Upgrade to Enterprise ($14.99/mo)" : "Upgrade to Pro ($4.99/mo)"} <IconArrow />
              </Link>
            </div>
          )}

          <div className={`cr-blur ${isLocked ? "on" : ""}`}>
            <div className="cr-grid-2">
              <div>
                <label className="cr-label" htmlFor="cr-name">Rule Name *</label>
                <input
                  id="cr-name"
                  className="cr-input"
                  type="text"
                  name="name"
                  placeholder="e.g., Maximum Order $5000"
                  required
                  disabled={isLocked}
                />
              </div>
              <div className="cr-grid-val" style={{ marginBottom: 0 }}>
                <div>
                  <label className="cr-label" htmlFor="cr-priority">Priority</label>
                  <input id="cr-priority" className="cr-input" type="number" name="priority" defaultValue={1} min={1} />
                </div>
                <div className="cr-switch-row" style={{ marginBottom: 0, alignSelf: "end", paddingBottom: 8 }}>
                  <label className="cr-switch">
                    <input type="checkbox" name="status" id="status" defaultChecked />
                    <span />
                  </label>
                  <label htmlFor="status" className="cr-switch-label">Enable now</label>
                </div>
              </div>
            </div>

            <div style={{ marginBottom: 18 }}>
              <label className="cr-label" htmlFor="cr-value">{valueLabel}</label>
              <input
                key={selectedType}
                id="cr-value"
                className="cr-input"
                type="text"
                name="ruleValue"
                placeholder={valuePlaceholder}
                defaultValue={selectedType === "block_po_box" ? "po_box" : ""}
                readOnly={selectedType === "block_po_box"}
                required={selectedType !== "block_po_box"}
                style={selectedType === "custom_regex" ? { fontFamily: "ui-monospace, Menlo, monospace" } : undefined}
              />
              {selectedType === "block_po_box" && <div className="cr-hint">PO Box patterns are detected automatically — no input needed.</div>}
              {selectedType === "block_country" && <div className="cr-hint">Use 2-letter ISO country codes separated by commas.</div>}
            </div>

            <div style={{ marginBottom: 22 }}>
              <label className="cr-label" htmlFor="cr-message">Customer Error Message (Shown on Checkout/Storefront) *</label>
              <textarea
                id="cr-message"
                className="cr-textarea"
                name="message"
                placeholder="Enter the error message to show customer..."
                rows={2}
                required
              />
            </div>

            <button type="submit" className="cr-btn" disabled={isSubmitting || isLocked}>
              {isSubmitting ? (
                "Saving & Syncing..."
              ) : (
                <>
                  <IconPlus /> Create Checkout Rule
                </>
              )}
            </button>
          </div>
        </div>
      </Form>

      {/* ------------------------------ Rules table ------------------------------ */}
      <section className="cr-card">
        <div className="cr-card-head">
          <h3>Configured Checkout Validation Rules</h3>
          <span className="cr-count">{rules.length} {rules.length === 1 ? "rule" : "rules"}</span>
        </div>

        {rules.length === 0 ? (
          <div className="cr-empty">
            <div className="cr-empty-icon">
              <IconShield size={30} />
            </div>
            <h4>No checkout validation rules yet</h4>
            <p>All orders are currently allowed. Create your first rule above to start protecting checkout.</p>
          </div>
        ) : (
          <div className="cr-table-wrap">
            <table className="cr-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Condition</th>
                  <th>Error Message</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((rule) => {
                  const accent = TYPE_ACCENT[rule.ruleType] || "#52525b";
                  const isAmount = rule.ruleType === "min_order_total" || rule.ruleType === "max_order_total";
                  return (
                    <tr key={rule.id}>
                      <td>
                        <div className="cr-rule-name">{rule.name}</div>
                        <div className="cr-rule-pri">Priority {rule.priority}</div>
                      </td>
                      <td>
                        <span className="cr-type-badge" style={{ ["--accent" as string]: accent }}>
                          <i />
                          {TYPE_LABEL[rule.ruleType] || rule.ruleType}
                        </span>
                      </td>
                      <td>
                        <span className="cr-code">
                          {rule.ruleType === "block_po_box" ? "PO Box" : isAmount && rule.ruleValue ? `$${rule.ruleValue}` : rule.ruleValue || "—"}
                        </span>
                      </td>
                      <td className="cr-msg">{rule.displayMessage}</td>
                      <td>
                        <span className={`cr-status ${rule.status ? "on" : "off"}`}>
                          <i />
                          {rule.status ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td>
                        <div className="cr-row-actions">
                          <Form method="post" style={{ display: "inline" }}>
                            <input type="hidden" name="intent" value="toggle" />
                            <input type="hidden" name="id" value={rule.id} />
                            <input type="hidden" name="currentStatus" value={String(rule.status)} />
                            <button type="submit" className="cr-icon-btn">
                              <IconPower /> {rule.status ? "Disable" : "Enable"}
                            </button>
                          </Form>
                          <Form method="post" style={{ display: "inline" }}>
                            <input type="hidden" name="intent" value="delete" />
                            <input type="hidden" name="id" value={rule.id} />
                            <button type="submit" className="cr-icon-btn danger">
                              <IconTrash /> Delete
                            </button>
                          </Form>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}