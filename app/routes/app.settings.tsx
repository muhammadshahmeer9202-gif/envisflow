import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useActionData, Form, useNavigation } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { getPaymentRules } from "../models/payment.server";
import { syncCheckoutRulesMetafield } from "../models/checkout-validation-sync.server";
import { syncRulesToMetafields } from "../models/metafield.server";

async function syncPaymentRulesLocal(admin: any, shop: string) {
  const shopRecord = await prisma.shop.findUnique({ where: { shop } });
  if (!shopRecord || !shopRecord.paymentCustomizationId) return;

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
        metafields { id }
        userErrors { field message }
      }
    }
    `,
    {
      variables: {
        metafields: [
          {
            ownerId: shopRecord.paymentCustomizationId,
            namespace: "$app:payment-rules-function",
            key: "function-configuration",
            type: "json",
            value: payloadString,
          },
          {
            ownerId: shopRecord.paymentCustomizationId,
            namespace: "$app",
            key: "payment_rules",
            type: "json",
            value: payloadString,
          },
        ],
      },
    }
  );
}

export async function loader({ request }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);
  const shop = await prisma.shop.findUnique({
    where: { shop: session.shop },
  });

  return {
    shopDomain: session.shop,
    shopName: shop?.name || session.shop.split(".")[0],
    plan:
      !shop?.plan ||
      ["starter", "free plan", "free"].includes(shop.plan.toLowerCase())
        ? "Free"
        : shop.plan,
  };
}

export async function action({ request }: ActionFunctionArgs) {
  const { admin, session } = await authenticate.admin(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  // 1. FORCE RESYNC ALL METAFIELDS TO SHOPIFY
  if (intent === "force_sync") {
    try {
      await syncPaymentRulesLocal(admin, session.shop);
      await syncRulesToMetafields(admin, session.shop);
      await syncCheckoutRulesMetafield(admin, session.shop);
      return { success: true, message: "All Payment, Shipping & Checkout Validation rules force-synced to Shopify successfully!" };
    } catch (err: any) {
      return { error: `Sync failed: ${err.message}` };
    }
  }

  // 2. SAVE STORE SETTINGS
  const storeName = String(formData.get("storeName") || "").trim();

  await prisma.shop.update({
    where: { shop: session.shop },
    data: { name: storeName },
  });

  return { success: true, message: "Settings saved successfully!" };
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

const IconSettings = ({ size = 24 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M4 7h10" />
    <path d="M18 7h2" />
    <circle cx="16" cy="7" r="2" />
    <path d="M4 17h2" />
    <path d="M10 17h10" />
    <circle cx="8" cy="17" r="2" />
  </svg>
);
const IconStore = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M4 9l1.5-5h13L20 9" />
    <path d="M4 9a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0A2.7 2.7 0 0020 9" />
    <path d="M5.5 12v8h13v-8" />
    <path d="M10 20v-4h4v4" />
  </svg>
);
const IconShield = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 3l7.5 3v5.5c0 4.5-3 8.2-7.5 9.5-4.5-1.3-7.5-5-7.5-9.5V6L12 3z" />
    <path d="M8.8 12l2.2 2.2 4.2-4.4" />
  </svg>
);
const IconSync = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M20 11a8 8 0 00-14.5-4.5L4 8" />
    <path d="M4 4v4h4" />
    <path d="M4 13a8 8 0 0014.5 4.5L20 16" />
    <path d="M20 20v-4h-4" />
  </svg>
);
const IconLock = ({ size = 14 }: P) => (
  <svg {...svgBase(size)}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 118 0v2.5" />
  </svg>
);
const IconMail = ({ size = 16 }: P) => (
  <svg {...svgBase(size)}>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M4 7.5l8 6 8-6" />
  </svg>
);
const IconCheck = ({ size = 14 }: P) => (
  <svg {...svgBase(size)} strokeWidth={3}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const IconX = ({ size = 14 }: P) => (
  <svg {...svgBase(size)} strokeWidth={3}>
    <path d="M6 6l12 12" />
    <path d="M18 6L6 18" />
  </svg>
);
const IconBolt = ({ size = 18 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
  </svg>
);
const IconLockClosed = ({ size = 18 }: P) => (
  <svg {...svgBase(size)}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 118 0v2.5" />
    <path d="M12 14.5v2" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  Styles                                                                    */
/* -------------------------------------------------------------------------- */

const css = `
.st-root {
  --ink: #09090b; --text: #18181b; --muted: #52525b; --line: #e4e4e7; --soft: #f4f4f5;
  --brand: #ca8a04; --brand-d: #a16207; --gold: #facc15; --gold-l: #fde047;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  max-width: 940px; margin: 0 auto; padding: 8px 24px 56px;
  -webkit-font-smoothing: antialiased;
}
.st-root *, .st-root *::before, .st-root *::after { box-sizing: border-box; }

/* Header */
.st-header { display: flex; align-items: center; gap: 16px; margin-bottom: 24px; animation: st-rise .5s ease both; }
.st-header-icon {
  width: 54px; height: 54px; border-radius: 16px; flex: none; color: #facc15;
  display: inline-flex; align-items: center; justify-content: center;
  background: linear-gradient(145deg, #18181b, #09090b);
  border: 1px solid rgba(250,204,21,.28);
  box-shadow: 0 12px 20px -10px rgba(9,9,11,.65), inset 0 1px 0 rgba(255,255,255,.12);
}
.st-header h1 { margin: 0 0 4px; font-size: 26px; font-weight: 800; letter-spacing: -.6px; color: var(--ink); }
.st-header p { margin: 0; font-size: 14px; line-height: 1.55; color: var(--muted); }

/* Alerts */
.st-alert { display: flex; align-items: center; gap: 10px; padding: 13px 16px; border-radius: 12px; margin-bottom: 22px; font-size: 13px; font-weight: 600; animation: st-rise .35s ease both; }
.st-alert.ok { background: #e8f7ee; color: #0b6b3f; border: 1px solid #c6ebd5; }
.st-alert.err { background: #fdeeea; color: #b3301d; border: 1px solid #f6cdc5; }
.st-alert i { width: 22px; height: 22px; border-radius: 50%; flex: none; display: inline-flex; align-items: center; justify-content: center; background: currentColor; }
.st-alert i svg { color: #fff; }

/* Cards */
.st-card {
  background: #fff; border: 1px solid var(--line); border-radius: 20px; padding: 28px; margin-bottom: 24px;
  box-shadow: 0 1px 2px rgba(9,9,11,.04), 0 16px 32px -26px rgba(9,9,11,.25);
  animation: st-rise .6s ease both;
}
.st-card-head { display: flex; align-items: flex-start; gap: 14px; margin-bottom: 22px; }
.st-card-icon { width: 44px; height: 44px; border-radius: 13px; flex: none; display: inline-flex; align-items: center; justify-content: center; color: #a16207; background: #fef9c3; border: 1px solid #fde047; }
.st-card-icon.blue { color: #2f6fdd; background: #e8f0fd; border: none; }
.st-card h3 { margin: 0 0 3px; font-size: 17px; font-weight: 800; letter-spacing: -.3px; color: var(--ink); }
.st-card-head p { margin: 0; font-size: 13px; line-height: 1.55; color: var(--muted); }

/* Store identity strip */
.st-id {
  display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 14px; margin-bottom: 22px;
  background: linear-gradient(135deg, #fefce8, #fafafa); border: 1px solid #fde047;
}
.st-avatar {
  width: 46px; height: 46px; border-radius: 13px; display: inline-flex; align-items: center; justify-content: center;
  font-size: 19px; font-weight: 800; color: #facc15; background: linear-gradient(145deg, #18181b, #09090b); flex: none;
}
.st-id b { display: block; font-size: 14.5px; color: var(--ink); }
.st-id span { font-size: 12.5px; color: var(--muted); }
.st-id-plan {
  margin-left: auto; font-size: 11px; font-weight: 800; letter-spacing: .7px; padding: 5px 12px; border-radius: 999px;
  background: #09090b; border: 1px solid rgba(250,204,21,.35); color: #facc15;
}

/* Fields */
.st-grid { display: grid; grid-template-columns: 1fr; gap: 18px; margin-bottom: 18px; }
@media (min-width: 720px) { .st-grid { grid-template-columns: 1fr 1fr; } }
.st-label { display: block; margin-bottom: 7px; font-size: 12.5px; font-weight: 700; color: var(--ink); }
.st-field { position: relative; }
.st-field > svg { position: absolute; left: 13px; top: 50%; transform: translateY(-50%); color: #8b8b94; pointer-events: none; }
.st-input {
  width: 100%; padding: 11px 13px; border-radius: 10px; font-size: 13.5px; font-family: inherit; color: var(--ink);
  border: 1px solid #d4d4d8; background: #fff; transition: border-color .15s ease, box-shadow .15s ease;
}
.st-input.icon { padding-left: 38px; }
.st-input::placeholder { color: #a1a1aa; }
.st-input:focus { outline: none; border-color: var(--brand); box-shadow: 0 0 0 4px rgba(250,204,21,.24); }
.st-input:disabled { background: var(--soft); color: var(--muted); cursor: not-allowed; }
.st-hint { margin: 7px 0 0; font-size: 12px; line-height: 1.5; color: var(--muted); }

/* Buttons */
.st-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 9px; padding: 11px 20px; border-radius: 11px; border: none;
  cursor: pointer; font-family: inherit; font-size: 13px; font-weight: 800; color: #fff;
  transition: transform .18s ease, box-shadow .18s ease, opacity .18s ease, background .18s ease;
}
.st-btn:hover:not(:disabled) { transform: translateY(-1px); }
.st-btn:disabled { opacity: .6; cursor: not-allowed; }
.st-btn.green {
  background: linear-gradient(180deg, #fde047, #facc15); color: #09090b;
  box-shadow: 0 8px 16px -8px rgba(202,138,4,.55), inset 0 1px 0 rgba(255,255,255,.4);
}
.st-btn.green:hover:not(:disabled) { background: #fde047; }
.st-btn.dark {
  background: linear-gradient(180deg, #18181b, #09090b); color: #facc15;
  box-shadow: 0 8px 16px -8px rgba(9,9,11,.7), inset 0 1px 0 rgba(255,255,255,.12);
}
.st-spin { animation: st-spin 1s linear infinite; }

/* Policy options */
.st-options { display: grid; grid-template-columns: 1fr; gap: 14px; }
@media (min-width: 720px) { .st-options { grid-template-columns: 1fr 1fr; } }
.st-option { position: relative; display: block; cursor: pointer; }
.st-option input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; z-index: 2; }
.st-option-body {
  height: 100%; display: flex; flex-direction: column; gap: 10px; padding: 18px; border-radius: 16px;
  border: 1.5px solid var(--line); background: #fff;
  transition: border-color .18s ease, box-shadow .18s ease, background .18s ease, transform .18s ease;
}
.st-option:hover .st-option-body { transform: translateY(-2px); border-color: #d4d4d8; }
.st-option input:checked + .st-option-body { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 5%, #fff); box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 14%, transparent); }
.st-option input:focus-visible + .st-option-body { outline: 3px solid rgba(250,204,21,.55); outline-offset: 2px; }
.st-option-top { display: flex; justify-content: space-between; align-items: center; }
.st-option-icon { width: 40px; height: 40px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, #fff); }
.st-radio { width: 22px; height: 22px; border-radius: 50%; border: 2px solid #d4d4d8; display: inline-flex; align-items: center; justify-content: center; color: #fff; transition: all .18s ease; }
.st-radio svg { opacity: 0; transform: scale(.6); transition: all .18s ease; }
.st-option input:checked + .st-option-body .st-radio { background: var(--accent); border-color: var(--accent); }
.st-option input:checked + .st-option-body .st-radio svg { opacity: 1; transform: scale(1); }
.st-option-title { font-size: 14px; font-weight: 800; color: var(--ink); }
.st-option-tag { display: inline-block; margin-top: 4px; font-size: 10.5px; font-weight: 800; letter-spacing: .5px; padding: 3px 8px; border-radius: 6px; color: color-mix(in srgb, var(--accent) 80%, #000); background: color-mix(in srgb, var(--accent) 12%, #fff); }
.st-option-desc { margin: 0; font-size: 12.5px; line-height: 1.55; color: var(--muted); }

/* Sync card */
.st-sync {
  position: relative; overflow: hidden; border-radius: 20px; padding: 28px; color: #fff;
  background:
    radial-gradient(520px 260px at 100% 0%, rgba(250,204,21,.22), transparent 60%),
    linear-gradient(150deg, #09090b 0%, #111116 55%, #1b1b22 100%);
  border: 1px solid rgba(250,204,21,.22);
  box-shadow: 0 26px 48px -26px rgba(9,9,11,.75), inset 0 1px 0 rgba(255,255,255,.08);
  animation: st-rise .7s ease both;
}
.st-sync::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background-image: linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px);
  background-size: 34px 34px;
  mask-image: radial-gradient(ellipse at 90% 10%, #000, transparent 70%);
  -webkit-mask-image: radial-gradient(ellipse at 90% 10%, #000, transparent 70%);
}
.st-sync-inner { position: relative; display: flex; justify-content: space-between; align-items: center; gap: 24px; flex-wrap: wrap; }
.st-sync-text { max-width: 540px; }
.st-sync h3 { margin: 0 0 6px; font-size: 19px; font-weight: 800; letter-spacing: -.4px; color: #fff; display: flex; align-items: center; gap: 10px; }
.st-sync h3 svg { color: #facc15; }
.st-sync p { margin: 0; font-size: 13.5px; line-height: 1.65; color: rgba(255,255,255,.76); }
.st-chips { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 16px; }
.st-chip { display: inline-flex; align-items: center; gap: 7px; padding: 5px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; background: rgba(255,255,255,.08); border: 1px solid rgba(250,204,21,.22); color: rgba(255,255,255,.9); }
.st-chip i { width: 6px; height: 6px; border-radius: 50%; background: #facc15; display: block; }
.st-btn.light {
  background: #facc15; color: #09090b;
  box-shadow: 0 10px 20px -10px rgba(250,204,21,.45); padding: 13px 22px; font-size: 13.5px;
}
.st-btn.light:hover:not(:disabled) { background: #fde047; }

.st-root button:focus-visible { outline: 3px solid rgba(250,204,21,.6); outline-offset: 2px; }

@keyframes st-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes st-spin { to { transform: rotate(360deg); } }
@media (max-width: 640px) {
  .st-root { padding: 4px 14px 40px; }
  .st-card, .st-sync { padding: 20px; }
  .st-header h1 { font-size: 22px; }
  .st-id-plan { display: none; }
}
@media (prefers-reduced-motion: reduce) { .st-root * { animation: none !important; transition: none !important; } }
`;

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function Settings() {
  const { shopDomain, shopName, plan } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";
  const submittingIntent = navigation.formData?.get("intent");
  const isSyncing = isSubmitting && submittingIntent === "force_sync";
  const isSaving = isSubmitting && submittingIntent === "save_settings";

  const initial = (shopName || "S").charAt(0).toUpperCase();

  return (
    <div className="st-root">
      <style>{css}</style>

      {/* ------------------------------ Header ------------------------------ */}
      <header className="st-header">
        <span className="st-header-icon">
          <IconSettings size={26} />
        </span>
        <div>
          <h1>App Settings &amp; Maintenance</h1>
          <p>Manage global execution settings, emergency fallbacks, and Shopify sync health.</p>
        </div>
      </header>

      {/* ----------------------------- Notifications ----------------------------- */}
      {actionData?.success && (
        <div className="st-alert ok" role="status">
          <i><IconCheck size={12} /></i>
          {actionData.message}
        </div>
      )}
      {actionData?.error && (
        <div className="st-alert err" role="alert">
          <i><IconX size={12} /></i>
          {actionData.error}
        </div>
      )}

      {/* ------------------- Box 1: Store & App Profile ------------------- */}
      <section className="st-card">
        <div className="st-card-head">
          <span className="st-card-icon"><IconStore /></span>
          <div>
            <h3>Store Configuration</h3>
            <p>Your store identity and where alerts are delivered.</p>
          </div>
        </div>

        <div className="st-id">
          <span className="st-avatar" style={{ overflow: "hidden", padding: 0 }}>
            <img
              src="/logo.jpg"
              alt="Custom Checkout Rule"
              style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.22)" }}
            />
          </span>
          <div>
            <b>{shopName}</b>
            <span>{shopDomain}</span>
          </div>
          <span className="st-id-plan">{plan.toUpperCase()} PLAN</span>
        </div>

        <Form method="post">
          <input type="hidden" name="intent" value="save_settings" />

          <div className="st-grid">
            <div>
              <label className="st-label" htmlFor="st-domain">Shopify Domain</label>
              <div className="st-field">
                <IconLock />
                <input id="st-domain" className="st-input icon" type="text" value={shopDomain} disabled readOnly />
              </div>
            </div>

            <div>
              <label className="st-label" htmlFor="st-name">Display Name</label>
              <input id="st-name" className="st-input" type="text" name="storeName" defaultValue={shopName} required />
            </div>
          </div>

          <div style={{ marginBottom: 24 }}>
            <label className="st-label" htmlFor="st-email">Alert Notification Email</label>
            <div className="st-field">
              <IconMail />
              <input
                id="st-email"
                className="st-input icon"
                type="email"
                name="notificationEmail"
                placeholder="alerts@yourstore.com"
                defaultValue="admin@envisionit.io"
              />
            </div>
            <p className="st-hint">
              Receive instant alerts when orders exceeding $5,000 are blocked or rules trigger fraud flags.
            </p>
          </div>

          <button type="submit" disabled={isSubmitting} className="st-btn green">
            {isSaving ? "Saving..." : "Save Store Preferences"}
          </button>
        </Form>
      </section>

      {/* ---------- Box 2: Emergency Controls & Execution Policy ---------- */}
      <section className="st-card">
        <div className="st-card-head">
          <span className="st-card-icon blue"><IconShield /></span>
          <div>
            <h3>Checkout Reliability &amp; Fail-Safe Policy</h3>
            <p>Configure how Shopify checkout behaves if external network interruptions occur.</p>
          </div>
        </div>

        <div className="st-options" role="radiogroup" aria-label="Fail-safe policy">
          <label className="st-option" style={{ ["--accent" as string]: "#ca8a04" }}>
            <input type="radio" name="failPolicy" defaultChecked />
            <div className="st-option-body">
              <div className="st-option-top">
                <span className="st-option-icon"><IconBolt /></span>
                <span className="st-radio"><IconCheck size={12} /></span>
              </div>
              <div>
                <div className="st-option-title">Fail-Open</div>
                <span className="st-option-tag">RECOMMENDED FOR CONVERSIONS</span>
              </div>
              <p className="st-option-desc">
                Allow orders to complete normally if a temporary network timeout occurs. Never lose a sale.
              </p>
            </div>
          </label>

          <label className="st-option" style={{ ["--accent" as string]: "#d6402b" }}>
            <input type="radio" name="failPolicy" />
            <div className="st-option-body">
              <div className="st-option-top">
                <span className="st-option-icon"><IconLockClosed /></span>
                <span className="st-radio"><IconCheck size={12} /></span>
              </div>
              <div>
                <div className="st-option-title">Fail-Closed</div>
                <span className="st-option-tag">STRICT FRAUD PROTECTION</span>
              </div>
              <p className="st-option-desc">
                Block checkout immediately if validation cannot be verified. Ideal for high-risk B2B merchants.
              </p>
            </div>
          </label>
        </div>
      </section>

      {/* ------------- Box 3: One-Click Metafield Health & Re-Sync ------------- */}
      <section className="st-sync">
        <div className="st-sync-inner">
          <div className="st-sync-text">
            <h3>
              <IconSync size={22} /> Force Resync Rules to Shopify
            </h3>
            <p>
              Push all active Payment, Shipping, and Checkout Validation rules directly into Shopify Metafields in one click.
            </p>
            <div className="st-chips">
              <span className="st-chip"><i /> Payment rules</span>
              <span className="st-chip"><i /> Shipping rules</span>
              <span className="st-chip"><i /> Checkout validation</span>
            </div>
          </div>

          <Form method="post">
            <input type="hidden" name="intent" value="force_sync" />
            <button type="submit" disabled={isSubmitting} className="st-btn light">
              <span className={isSyncing ? "st-spin" : ""} style={{ display: "inline-flex" }}>
                <IconSync size={18} />
              </span>
              {isSyncing ? "Syncing to Shopify..." : "Force Resync All Metafields Now"}
            </button>
          </Form>
        </div>
      </section>
    </div>
  );
}