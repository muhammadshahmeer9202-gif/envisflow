import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useActionData, Form, useNavigation } from "react-router";
import { useEffect } from "react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const { admin, session } = await authenticate.admin(request);
  const url = new URL(request.url);
  const planApproved = url.searchParams.get("plan_approved");

  let activeSubscription = null;

  try {
    const response = await admin.graphql(
      `#graphql
      query GetActiveSubscriptions {
        currentAppInstallation {
          activeSubscriptions {
            id
            name
            status
            test
          }
        }
      }
    `
    );
    const data = await response.json();
    const activeSubs = data?.data?.currentAppInstallation?.activeSubscriptions ?? [];
    activeSubscription = activeSubs[0] || null;
  } catch (e) {
    // Development mode fallback
  }

  let currentPlan = "Free";

  if (activeSubscription && activeSubscription.status === "ACTIVE") {
    if (activeSubscription.name.toLowerCase().includes("enterprise")) {
      currentPlan = "Enterprise";
    } else if (activeSubscription.name.toLowerCase().includes("pro")) {
      currentPlan = "Pro";
    }
    await prisma.shop.update({
      where: { shop: session.shop },
      data: { plan: currentPlan },
    });
  } else {
    const shopRecord = await prisma.shop.findUnique({ where: { shop: session.shop } });
    const rawPlan = shopRecord?.plan || "Free";
    currentPlan =
      rawPlan.toLowerCase() === "starter" ||
      rawPlan.toLowerCase() === "free plan" ||
      rawPlan.toLowerCase() === "free"
        ? "Free"
        : rawPlan;
  }

  return {
    shopDomain: session.shop,
    currentPlan,
    justApproved: Boolean(planApproved),
    subscriptionDetails: activeSubscription,
  };
}

export async function action({ request }: ActionFunctionArgs) {
  const { admin, session } = await authenticate.admin(request);
  const formData = await request.formData();
  const selectedPlan = String(formData.get("plan") || "Free");
  const isTest = process.env.SHOPIFY_BILLING_TEST === "true";

  // 1. FREE PLAN
  if (selectedPlan === "Free" || selectedPlan === "Free Plan" || selectedPlan === "Starter") {
    await prisma.shop.update({
      where: { shop: session.shop },
      data: { plan: "Free" },
    });
    return { success: true, message: "Switched to Free Plan." };
  }

  // 2. PAID PLANS (Pro / Enterprise)
  const prices: Record<string, number> = {
    Pro: 4.99,
    Enterprise: 14.99,
  };

  const amount = prices[selectedPlan] || 4.99;
  const returnUrl = `${process.env.SHOPIFY_APP_URL || new URL(request.url).origin}/app/billing?plan_approved=${selectedPlan}`;

  try {
    const response = await admin.graphql(
      `#graphql
      mutation CreateAppSubscription($name: String!, $returnUrl: URL!, $amount: Decimal!, $test: Boolean!) {
        appSubscriptionCreate(
          name: $name
          returnUrl: $returnUrl
          test: $test
          lineItems: [
            {
              plan: {
                appRecurringPricingDetails: {
                  price: { amount: $amount, currencyCode: USD }
                  interval: EVERY_30_DAYS
                }
              }
            }
          ]
        ) {
          appSubscription {
            id
          }
          confirmationUrl
          userErrors {
            field
            message
          }
        }
      }
    `,
      {
        variables: {
          name: `Custom Checkout Rule ${selectedPlan} Plan`,
          returnUrl,
          amount,
          test: isTest,
        },
      }
    );

    const json = await response.json();
    const result = json?.data?.appSubscriptionCreate;

    if (result?.confirmationUrl) {
      return { confirmationUrl: result.confirmationUrl };
    }

    const errorMsg = result?.userErrors?.[0]?.message || "";
    if (isTest && (errorMsg.includes("public distribution") || errorMsg.includes("Billing API"))) {
      await prisma.shop.update({
        where: { shop: session.shop },
        data: { plan: selectedPlan },
      });

      return {
        success: true,
        isDevMode: true,
        message: `[Test Mode] Plan simulated as ${selectedPlan} for dev store testing.`,
      };
    }

    return { error: errorMsg || "Failed to initiate billing." };
  } catch (err: any) {
    if (isTest) {
      await prisma.shop.update({
        where: { shop: session.shop },
        data: { plan: selectedPlan },
      });
      return {
        success: true,
        isDevMode: true,
        message: `Plan updated to ${selectedPlan} in test mode.`,
      };
    }
    return { error: "Unable to connect to Shopify Billing. Please try again." };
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
const IconLeaf = ({ size = 24 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M5 19c0-8 4-13 14-14 0 10-5 14-13 14" />
    <path d="M5 19c2-4 5-7 9-9" />
  </svg>
);
const IconBolt = ({ size = 24 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
  </svg>
);
const IconCrown = ({ size = 24 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z" />
  </svg>
);
const IconLock = ({ size = 16 }: P) => (
  <svg {...svgBase(size)}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 118 0v2.5" />
  </svg>
);
const IconCalendar = ({ size = 16 }: P) => (
  <svg {...svgBase(size)}>
    <rect x="3.5" y="5" width="17" height="15" rx="3" />
    <path d="M3.5 10h17" />
    <path d="M8 3v4" />
    <path d="M16 3v4" />
  </svg>
);
const IconReceipt = ({ size = 16 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" />
    <path d="M9 8h6" />
    <path d="M9 12h6" />
  </svg>
);
const IconShieldCheck = ({ size = 18 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 3l7.5 3v5.5c0 4.5-3 8.2-7.5 9.5-4.5-1.3-7.5-5-7.5-9.5V6L12 3z" />
    <path d="M8.8 12l2.2 2.2 4.2-4.4" />
  </svg>
);
const IconArrow = ({ size = 15 }: P) => (
  <svg {...svgBase(size)} strokeWidth={2.2}>
    <path d="M5 12h14" />
    <path d="M13 6l6 6-6 6" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  Styles (Envision Charcoal + Gold Hybrid)                                  */
/* -------------------------------------------------------------------------- */

const css = `
.bl-root {
  --ink: #0b0b0e; --text: #18181b; --muted: #52525b; --line: #e4e4e7; --soft: #f4f4f2;
  --brand: #0b0b0e; --brand-d: #000000; --gold: #facc15; --gold-d: #ca8a04;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  max-width: 1160px; margin: 0 auto; padding: 8px 24px 56px;
  -webkit-font-smoothing: antialiased;
}
.bl-root *, .bl-root *::before, .bl-root *::after { box-sizing: border-box; }

/* Header */
.bl-header { text-align: center; margin: 12px auto 34px; max-width: 640px; animation: bl-rise .5s ease both; }
.bl-eyebrow {
  display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 999px;
  font-size: 11px; font-weight: 800; letter-spacing: 1px; color: #854d0e;
  background: #fef9c3; border: 1px solid #fde047;
}
.bl-header h1 { margin: 16px 0 10px; font-size: 34px; line-height: 1.15; font-weight: 800; letter-spacing: -1px; color: var(--ink); }
.bl-header h1 span { background: linear-gradient(90deg, #ca8a04, #eab308); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
.bl-header p { margin: 0; font-size: 14.5px; line-height: 1.65; color: var(--muted); }

/* Alerts */
.bl-alert {
  display: flex; align-items: center; justify-content: center; gap: 10px; text-align: left;
  max-width: 760px; margin: 0 auto 18px; padding: 13px 18px; border-radius: 12px;
  font-size: 13.5px; font-weight: 600; animation: bl-rise .35s ease both;
}
.bl-alert.ok { background: #fef9c3; color: #854d0e; border: 1px solid #fde047; }
.bl-alert.err { background: #fdeeea; color: #b3301d; border: 1px solid #f6cdc5; }
.bl-alert i { width: 22px; height: 22px; border-radius: 50%; flex: none; display: inline-flex; align-items: center; justify-content: center; background: currentColor; }
.bl-alert i svg { color: #fff; }

/* Active subscription */
.bl-sub {
  display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap;
  max-width: 760px; margin: 0 auto 30px; padding: 18px 22px; border-radius: 16px;
  background: linear-gradient(180deg, #fefce8, #fff); border: 1px solid #fde047;
  box-shadow: 0 10px 24px -18px rgba(202,138,4,.45); animation: bl-rise .5s ease both;
}
.bl-sub-main { display: flex; align-items: center; gap: 14px; }
.bl-sub-icon { width: 42px; height: 42px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; color: #facc15; background: linear-gradient(145deg, #1c1c24, #0b0b0e); }
.bl-sub h4 { margin: 0; font-size: 14.5px; font-weight: 800; color: var(--ink); }
.bl-sub p { margin: 2px 0 0; font-size: 12.5px; color: var(--muted); }
.bl-verified { display: inline-flex; align-items: center; gap: 7px; font-size: 11px; font-weight: 800; letter-spacing: .6px; padding: 6px 12px; border-radius: 999px; background: #0b0b0e; color: #facc15; }
.bl-verified i { width: 7px; height: 7px; border-radius: 50%; background: #facc15; box-shadow: 0 0 0 0 rgba(250,204,21,.6); animation: bl-pulse 2s infinite; display: block; }

/* Grid */
.bl-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 24px; align-items: stretch; padding-top: 14px; }

/* Plan card */
.bl-card {
  position: relative; display: flex; flex-direction: column;
  background: #fff; border: 1px solid var(--line); border-radius: 22px; padding: 30px 28px 28px;
  box-shadow: 0 1px 2px rgba(11,11,14,.04), 0 18px 36px -28px rgba(11,11,14,.25);
  transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease;
  animation: bl-rise .6s ease both;
}
.bl-card:hover { transform: translateY(-5px); box-shadow: 0 28px 48px -26px rgba(11,11,14,.3); }
.bl-card.current { border: 2px solid var(--ink); box-shadow: 0 0 0 5px rgba(250,204,21,.2), 0 22px 40px -26px rgba(11,11,14,.35); }

/* Popular (Envision Dark Charcoal + Gold) */
.bl-card.popular {
  color: #fff; border: 1px solid rgba(255,255,255,.08);
  background:
    radial-gradient(420px 220px at 100% 0%, rgba(250,204,21,.18), transparent 60%),
    linear-gradient(160deg, #09090b 0%, #121217 55%, #1c1c24 100%);
  box-shadow: 0 30px 56px -26px rgba(9,9,11,.75), inset 0 1px 0 rgba(255,255,255,.08);
}
.bl-card.popular.current { border: 2px solid #facc15; box-shadow: 0 0 0 5px rgba(250,204,21,.22), 0 30px 56px -26px rgba(9,9,11,.75); }
@media (min-width: 1000px) { .bl-card.popular { transform: translateY(-10px); } .bl-card.popular:hover { transform: translateY(-15px); } }

.bl-ribbon {
  position: absolute; top: -13px; left: 50%; transform: translateX(-50%);
  display: inline-flex; align-items: center; gap: 6px; white-space: nowrap;
  padding: 5px 14px; border-radius: 999px; font-size: 11px; font-weight: 800; letter-spacing: .8px; color: #facc15;
  background: linear-gradient(90deg, #18181b, #0b0b0e); box-shadow: 0 8px 16px -8px rgba(11,11,14,.8);
}
.bl-ribbon.pop { background: linear-gradient(90deg, #facc15, #fde047); color: #0b0b0e; }

.bl-plan-head { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; }
.bl-plan-icon { width: 48px; height: 48px; border-radius: 14px; display: inline-flex; align-items: center; justify-content: center; color: #0b0b0e; background: #fef9c3; }
.bl-card.popular .bl-plan-icon { color: #facc15; background: rgba(250,204,21,.12); border: 1px solid rgba(250,204,21,.25); }
.bl-card.enterprise .bl-plan-icon { color: #854d0e; background: #fef08a; }
.bl-plan-name { margin: 0; font-size: 21px; font-weight: 800; letter-spacing: -.4px; color: var(--ink); }
.bl-card.popular .bl-plan-name { color: #fff; }
.bl-plan-desc { margin: 0 0 22px; min-height: 40px; font-size: 13.5px; line-height: 1.55; color: var(--muted); }
.bl-card.popular .bl-plan-desc { color: rgba(244,244,245,.72); }

.bl-price { display: flex; align-items: baseline; gap: 8px; margin-bottom: 24px; }
.bl-price b { font-size: 46px; font-weight: 800; letter-spacing: -2px; line-height: 1; color: var(--ink); }
.bl-card.popular .bl-price b { color: #fff; }
.bl-price span { font-size: 13.5px; font-weight: 500; color: var(--muted); }
.bl-card.popular .bl-price span { color: rgba(244,244,245,.65); }

/* Buttons */
.bl-btn {
  width: 100%; display: inline-flex; align-items: center; justify-content: center; gap: 9px;
  padding: 13px 16px; border-radius: 12px; border: none; cursor: pointer; font-family: inherit;
  font-size: 14px; font-weight: 800; color: #fff; transition: transform .18s ease, box-shadow .18s ease, opacity .18s ease;
}
.bl-btn:hover:not(:disabled) { transform: translateY(-2px); }
.bl-btn:disabled { cursor: not-allowed; }
.bl-btn.dark { background: linear-gradient(180deg, #27272a, #0b0b0e); color: #facc15; box-shadow: 0 10px 18px -10px rgba(0,0,0,.7), inset 0 1px 0 rgba(255,255,255,.12); }
.bl-btn.green { background: linear-gradient(180deg, #fde047, #facc15); color: #0b0b0e; box-shadow: 0 12px 22px -10px rgba(250,204,21,.6), inset 0 1px 0 rgba(255,255,255,.4); }
.bl-btn.outline { background: #fff; color: var(--ink); border: 1.5px solid #d4d4d8; box-shadow: none; }
.bl-btn.outline:hover:not(:disabled) { border-color: var(--ink); background: #fefce8; }
.bl-btn.active { background: #f4f4f5; color: #71717a; box-shadow: none; }
.bl-card.popular .bl-btn.active { background: rgba(255,255,255,.1); color: rgba(255,255,255,.78); border: 1px solid rgba(250,204,21,.25); }
.bl-btn:disabled:not(.active) { opacity: .6; }

/* Features */
.bl-feat-wrap { margin-top: 26px; padding-top: 22px; border-top: 1px solid #f0f0ee; flex-grow: 1; }
.bl-card.popular .bl-feat-wrap { border-top-color: rgba(255,255,255,.12); }
.bl-feat-title { margin: 0 0 14px; font-size: 11.5px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: var(--muted); }
.bl-card.popular .bl-feat-title { color: rgba(244,244,245,.6); }
.bl-feats { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.bl-feats li { display: flex; align-items: flex-start; gap: 11px; font-size: 13.5px; line-height: 1.45; color: #3f3f46; }
.bl-card.popular .bl-feats li { color: rgba(255,255,255,.92); }
.bl-tick { flex: none; width: 20px; height: 20px; border-radius: 50%; margin-top: 1px; display: inline-flex; align-items: center; justify-content: center; color: #facc15; background: #0b0b0e; }
.bl-card.popular .bl-tick { background: #facc15; color: #0b0b0e; }
.bl-card.enterprise .bl-tick { background: #ca8a04; color: #fff; }

/* Trust strip */
.bl-trust {
  display: flex; justify-content: center; flex-wrap: wrap; gap: 14px 36px; margin-top: 40px; padding: 20px 24px;
  background: #fff; border: 1px solid var(--line); border-radius: 16px; animation: bl-rise .7s ease both;
}
.bl-trust-item { display: inline-flex; align-items: center; gap: 10px; font-size: 13px; font-weight: 600; color: #3f3f46; }
.bl-trust-item span { width: 34px; height: 34px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; color: #0b0b0e; background: #fef9c3; }

.bl-root button:focus-visible { outline: 3px solid rgba(234,179,8,.55); outline-offset: 2px; }

@keyframes bl-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@keyframes bl-pulse { 0% { box-shadow: 0 0 0 0 rgba(250,204,21,.55); } 70% { box-shadow: 0 0 0 8px rgba(250,204,21,0); } 100% { box-shadow: 0 0 0 0 rgba(250,204,21,0); } }
@media (max-width: 640px) { .bl-root { padding: 4px 14px 40px; } .bl-header h1 { font-size: 26px; } }
@media (prefers-reduced-motion: reduce) { .bl-root * { animation: none !important; transition: none !important; } }
`;

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function Billing() {
  const { currentPlan, justApproved, subscriptionDetails } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";
  const submittingPlan = navigation.formData?.get("plan");

  useEffect(() => {
    if (actionData?.confirmationUrl) {
      if (window.top) {
        window.top.location.href = actionData.confirmationUrl;
      } else {
        window.location.href = actionData.confirmationUrl;
      }
    }
  }, [actionData?.confirmationUrl]);

  const plans = [
    {
      name: "Free",
      price: "$0",
      period: "Forever Free",
      description: "For small stores testing basic checkout rules.",
      features: [
        "Up to 2 Active Payment Rules",
        "Up to 2 Active Shipping Rules",
        "Up to 2 Checkout Validation Rules",
        "Standard Speed Execution",
      ],
      isPopular: false,
      icon: <IconLeaf />,
    },
    {
      name: "Pro",
      price: "$4.99",
      period: "per month",
      description: "Unlimited checkout protection and automation rules.",
      features: [
        "Unlimited Payment Rules (COD Hide/Reorder/Rename)",
        "Unlimited Shipping Customization Rules",
        "Unlimited Checkout Validation Rules ($5,000+ Cap)",
        "Real-Time Protection Logs",
        "Priority Functions Execution",
        "Email Support",
      ],
      isPopular: true,
      icon: <IconBolt />,
    },
    {
      name: "Enterprise",
      price: "$14.99",
      period: "per month",
      description: "For high-volume stores needing dedicated rules & support.",
      features: [
        "Everything in Pro Plan",
        "Multi-Location & B2B Rules",
        "Custom Regex Address Validation",
        "Dedicated Account Manager",
        "24/7 Priority Support",
      ],
      isPopular: false,
      icon: <IconCrown />,
    },
  ];

  return (
    <div className="bl-root">
      <style>{css}</style>

      {/* ------------------------------ Header ------------------------------ */}
      <header className="bl-header">
        <span className="bl-eyebrow">
          <IconLock size={13} /> SECURE SHOPIFY BILLING
        </span>
        <h1>
          Simple plans that <span>scale with your store</span>
        </h1>
        <p>All subscriptions are processed securely through official Shopify App Billing.</p>
      </header>

      {/* ------------------------------ Alerts ------------------------------ */}
      {actionData?.error && (
        <div className="bl-alert err" role="alert">
          <i><IconX size={12} /></i>
          {actionData.error}
        </div>
      )}

      {actionData?.success && (
        <div className="bl-alert ok" role="status">
          <i><IconCheck size={12} /></i>
          {actionData.message}
        </div>
      )}

      {justApproved && (
        <div className="bl-alert ok" role="status">
          <i><IconCheck size={12} /></i>
          Payment approved! Your {currentPlan} Plan is now officially active via Shopify Billing.
        </div>
      )}

      {/* ------------------- Active Shopify subscription ------------------- */}
      {subscriptionDetails && (
        <div className="bl-sub">
          <div className="bl-sub-main">
            <span className="bl-sub-icon"><IconShieldCheck size={22} /></span>
            <div>
              <h4>Active Shopify Subscription: {subscriptionDetails.name}</h4>
              <p>Status: {subscriptionDetails.status} (Verified Live)</p>
            </div>
          </div>
          <span className="bl-verified"><i /> VERIFIED PAID</span>
        </div>
      )}

      {/* --------------------------- Pricing cards --------------------------- */}
      <div className="bl-grid">
        {plans.map((p, i) => {
          const isCurrent = currentPlan.toLowerCase() === p.name.toLowerCase();
          const isThisSubmitting = isSubmitting && submittingPlan === p.name;

          const btnClass = isCurrent
            ? "active"
            : p.isPopular
            ? "green"
            : p.name === "Free"
            ? "outline"
            : "dark";

          return (
            <div
              key={p.name}
              className={`bl-card ${p.isPopular ? "popular" : ""} ${p.name === "Enterprise" ? "enterprise" : ""} ${isCurrent ? "current" : ""}`}
              style={{ animationDelay: `${i * 90}ms` }}
            >
              {isCurrent ? (
                <span className="bl-ribbon">
                  <IconCheck size={11} /> CURRENT ACTIVE PLAN
                </span>
              ) : p.isPopular ? (
                <span className="bl-ribbon pop">★ MOST POPULAR</span>
              ) : null}

              <div className="bl-plan-head">
                <span className="bl-plan-icon">{p.icon}</span>
                <h3 className="bl-plan-name">{p.name}</h3>
              </div>
              <p className="bl-plan-desc">{p.description}</p>

              <div className="bl-price">
                <b>{p.price}</b>
                <span>/ {p.period}</span>
              </div>

              <Form method="post">
                <input type="hidden" name="plan" value={p.name} />
                <button type="submit" disabled={isCurrent || isSubmitting} className={`bl-btn ${btnClass}`}>
                  {isCurrent ? (
                    <>
                      <IconCheck size={15} /> Active Plan
                    </>
                  ) : isThisSubmitting ? (
                    "Processing..."
                  ) : (
                    <>
                      {p.name === "Free" ? "Downgrade to Free" : `Subscribe to ${p.name}`}
                      {p.name !== "Free" && <IconArrow />}
                    </>
                  )}
                </button>
              </Form>

              <div className="bl-feat-wrap">
                <p className="bl-feat-title">What&apos;s Included</p>
                <ul className="bl-feats">
                  {p.features.map((feat) => (
                    <li key={feat}>
                      <span className="bl-tick">
                        <IconCheck size={11} />
                      </span>
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      {/* ----------------------------- Trust strip ----------------------------- */}
      <div className="bl-trust">
        <div className="bl-trust-item">
          <span><IconShieldCheck size={18} /></span> Secure checkout via Shopify
        </div>
        <div className="bl-trust-item">
          <span><IconCalendar size={18} /></span> Billed every 30 days
        </div>
        <div className="bl-trust-item">
          <span><IconReceipt size={18} /></span> Charged on your Shopify invoice
        </div>
      </div>
    </div>
  );
}