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
    currentPlan = rawPlan.toLowerCase() === "starter" ? "Free" : rawPlan;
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
  if (selectedPlan === "Free" || selectedPlan === "Starter") {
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
          name: `Envisflow ${selectedPlan} Plan`,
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

export default function Billing() {
  const { currentPlan, justApproved, subscriptionDetails } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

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
    },
  ];

  return (
    <div style={{ padding: "0 24px", maxWidth: "1150px", margin: "0 auto" }}>
      {/* Header */}
      <header style={{ textAlign: "center", marginBottom: "32px" }}>
        <h1 style={{ fontSize: "28px", fontWeight: "700", margin: "0 0 8px 0", color: "#202223" }}>
          Subscription Plans &amp; Pricing
        </h1>
        <p style={{ color: "#6d7175", fontSize: "14px", margin: 0 }}>
          All subscriptions are processed securely through official Shopify App Billing.
        </p>
      </header>

      {/* Error Banner */}
      {actionData?.error && (
        <div style={{ background: "#ffebe6", color: "#d82c0d", padding: "14px 20px", borderRadius: "8px", marginBottom: "28px", textAlign: "center", fontWeight: "600", fontSize: "14px" }}>
          ✕ {actionData.error}
        </div>
      )}

      {/* Success / Dev Mode Banner */}
      {actionData?.success && (
        <div style={{ background: "#e3f1df", color: "#007f5f", padding: "14px 20px", borderRadius: "8px", marginBottom: "28px", textAlign: "center", fontWeight: "600", fontSize: "14px" }}>
          ✓ {actionData.message}
        </div>
      )}

      {justApproved && (
        <div style={{ background: "#e3f1df", color: "#007f5f", padding: "14px 20px", borderRadius: "8px", marginBottom: "28px", textAlign: "center", fontWeight: "600", fontSize: "14px" }}>
          Payment approved! Your {currentPlan} Plan is now officially active via Shopify Billing.
        </div>
      )}

      {/* Real Active Subscription Details (If on Live Shopify Plan) */}
      {subscriptionDetails && (
        <div style={{ background: "#fff", border: "1px solid #cce8db", borderRadius: "10px", padding: "16px 20px", marginBottom: "28px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <strong style={{ fontSize: "14px", color: "#007f5f" }}>✓ Active Shopify Subscription: {subscriptionDetails.name}</strong>
            <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#6d7175" }}>Status: {subscriptionDetails.status} (Verified Live)</p>
          </div>
          <span style={{ background: "#e3f1df", color: "#007f5f", padding: "4px 10px", borderRadius: "12px", fontSize: "12px", fontWeight: "700" }}>
            VERIFIED PAID
          </span>
        </div>
      )}

      {/* Pricing Cards Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: "24px", alignItems: "stretch" }}>
        {plans.map((p) => {
          const isCurrent = currentPlan.toLowerCase() === p.name.toLowerCase();

          return (
            <div
              key={p.name}
              style={{
                background: "#fff",
                border: isCurrent ? "2px solid #008060" : p.isPopular ? "2px solid #202223" : "1px solid #e1e3e5",
                borderRadius: "12px",
                padding: "28px",
                display: "flex",
                flexDirection: "column",
                position: "relative",
                boxShadow: isCurrent ? "0 4px 14px rgba(0, 128, 96, 0.15)" : "0 1px 3px rgba(0,0,0,0.05)",
              }}
            >
              {isCurrent && (
                <span
                  style={{
                    position: "absolute",
                    top: "-12px",
                    left: "50%",
                    transform: "translateX(-50%)",
                    background: "#008060",
                    color: "#fff",
                    fontSize: "11px",
                    fontWeight: "700",
                    padding: "3px 12px",
                    borderRadius: "20px",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                  }}
                >
                  Current Active Plan
                </span>
              )}

              <h3 style={{ fontSize: "20px", fontWeight: "700", margin: "0 0 6px", color: "#202223" }}>{p.name}</h3>
              <p style={{ color: "#6d7175", fontSize: "13px", minHeight: "36px", margin: "0 0 20px" }}>{p.description}</p>

              <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginBottom: "24px" }}>
                <span style={{ fontSize: "36px", fontWeight: "800", color: "#202223" }}>{p.price}</span>
                <span style={{ fontSize: "14px", color: "#6d7175" }}>/ {p.period}</span>
              </div>

              <Form method="post" style={{ marginBottom: "28px" }}>
                <input type="hidden" name="plan" value={p.name} />
                <button
                  type="submit"
                  disabled={isCurrent || isSubmitting}
                  style={{
                    width: "100%",
                    padding: "12px",
                    borderRadius: "8px",
                    fontWeight: "600",
                    fontSize: "14px",
                    cursor: isCurrent ? "default" : "pointer",
                    border: "none",
                    background: isCurrent ? "#f1f2f3" : p.isPopular ? "#008060" : "#202223",
                    color: isCurrent ? "#8c9196" : "#fff",
                  }}
                >
                  {isCurrent ? "✓ Active Plan" : p.name === "Free" ? "Downgrade to Free" : `Subscribe to ${p.name}`}
                </button>
              </Form>

              <div style={{ borderTop: "1px solid #f1f2f3", paddingTop: "20px", flexGrow: 1 }}>
                <p style={{ fontSize: "12px", fontWeight: "700", textTransform: "uppercase", color: "#6d7175", marginBottom: "12px" }}>
                  What&apos;s Included:
                </p>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
                  {p.features.map((feat) => (
                    <li key={feat} style={{ display: "flex", alignItems: "flex-start", gap: "10px", fontSize: "13px", color: "#454f5b" }}>
                      <span style={{ color: "#008060", fontWeight: "700", fontSize: "14px" }}>✓</span>
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}