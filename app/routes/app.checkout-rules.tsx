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

  const currentPlan = shopRecord?.plan || "Starter";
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

  const currentPlan = shopRecord?.plan || "Starter";
  const planLower = currentPlan.toLowerCase();
  const isPro = planLower === "pro" || planLower === "enterprise";
  const isEnterprise = planLower === "enterprise";

  const ruleType = String(formData.get("ruleType") || "min_order_total").trim();

  if (!isPro && existingCount >= 2) {
    return { error: "Starter Plan allows up to 2 rules. Upgrade to Pro ($9/mo) for unlimited rules." };
  }

  if (!isPro && ruleType === "block_po_box") {
    return { error: "PO Box Blocking requires the Pro Plan ($9/mo)." };
  }

  if (!isEnterprise && (ruleType === "block_country" || ruleType === "custom_regex")) {
    return { error: "Multi-Zone Country Blocking and Custom Regex Validation require the Enterprise Plan ($29/mo)." };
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

  return (
    <div style={{ padding: "0 24px", maxWidth: "1050px", margin: "0 auto", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* Header */}
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: "700", margin: "0 0 6px 0", color: "#202223" }}>
            Checkout Validation Rules
          </h1>
          <p style={{ color: "#6d7175", margin: 0, fontSize: "14px" }}>
            Enforce order limits, PO Box restrictions, multi-location country blocks, and custom regex patterns.
          </p>
        </div>

        <span
          style={{
            background: isEnterprise ? "#202223" : isPro ? "#e3f1df" : "#f1f2f3",
            color: isEnterprise ? "#fff" : isPro ? "#007f5f" : "#454f5b",
            padding: "6px 12px",
            borderRadius: "20px",
            fontSize: "12px",
            fontWeight: "700",
          }}
        >
          {isEnterprise
            ? "★ Enterprise Plan (All Features Unlocked)"
            : isPro
            ? "✓ Pro Plan (Unlimited Rules)"
            : `${currentPlan} Plan (${rules.length}/2 Rules Used)`}
        </span>
      </header>

      {/* Limit Reached Banner for Starter Plan */}
      {isLimitReached && (
        <div
          style={{
            background: "#fff",
            border: "1px solid #ffd27d",
            borderRadius: "10px",
            padding: "16px 20px",
            marginBottom: "24px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <strong style={{ fontSize: "14px", color: "#8a6100" }}>🔒 Starter Plan Limit Reached (2/2 Validation Rules)</strong>
            <p style={{ margin: "2px 0 0", fontSize: "13px", color: "#6d7175" }}>
              Upgrade to PayFlow Pro ($4.99/mo) for unlimited validation rules and PO Box blocking.
            </p>
          </div>
          <Link
            to="/app/billing"
            style={{
              background: "#008060",
              color: "#fff",
              padding: "8px 16px",
              borderRadius: "6px",
              textDecoration: "none",
              fontSize: "13px",
              fontWeight: "600",
              whiteSpace: "nowrap",
            }}
          >
            Upgrade to Pro ($9/mo)
          </Link>
        </div>
      )}

      {actionData?.success && (
        <div style={{ background: "#e3f1df", color: "#007f5f", padding: "12px 16px", borderRadius: "8px", marginBottom: "20px", fontWeight: "600", fontSize: "13px" }}>
          ✓ {actionData.message}
        </div>
      )}

      {actionData?.error && (
        <div style={{ background: "#ffebe6", color: "#d82c0d", padding: "12px 16px", borderRadius: "8px", marginBottom: "20px", fontWeight: "600", fontSize: "13px" }}>
          ✕ {actionData.error}
        </div>
      )}

      {/* Rule Creation Form with 3-Tier Paywall */}
      <div style={{ position: "relative", marginBottom: "30px" }}>
        <Form method="post" style={{ background: "#fff", border: "1px solid #e1e3e5", padding: "24px", borderRadius: "10px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "600", color: "#202223" }}>
              Add New Validation Rule
            </h3>
            {!isEnterprise && (
              <span style={{ fontSize: "12px", color: "#6d7175" }}>
                {isPro ? "Need Custom Regex & Country Rules? " : "Want PO Box & Regex Blocking? "}
                <Link to="/app/billing" style={{ color: "#008060", fontWeight: "600", textDecoration: "underline" }}>
                  {isPro ? "Upgrade to Enterprise ($29/mo)" : "Compare Plans"}
                </Link>
              </span>
            )}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" }}>
            <div>
              <label style={{ display: "block", fontWeight: "500", fontSize: "13px", marginBottom: "6px" }}>Rule Name *</label>
              <input
                type="text"
                name="name"
                placeholder="e.g., Maximum Order $5000"
                required
                disabled={isLocked}
                style={{ width: "100%", padding: "9px 12px", borderRadius: "6px", border: "1px solid #c4cdd5", boxSizing: "border-box" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontWeight: "500", fontSize: "13px", marginBottom: "6px" }}>Rule Type *</label>
              <select
                name="ruleType"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                style={{ width: "100%", padding: "9px 12px", borderRadius: "6px", border: "1px solid #c4cdd5", boxSizing: "border-box", background: "#fff" }}
              >
                <option value="min_order_total">Minimum Order Amount (Starter / Free)</option>
                <option value="max_order_total">Maximum Order Amount (Starter / Free)</option>
                <option value="block_po_box">
                  {isPro ? "Block PO Box Shipping Addresses (Pro)" : "🔒 Block PO Box Shipping Addresses (Pro - $9/mo)"}
                </option>
                <option value="block_country">
                  {isEnterprise ? "Multi-Location & Country Blocking (Enterprise)" : "🔒 Multi-Location & Country Blocking (Enterprise - $29/mo)"}
                </option>
                <option value="custom_regex">
                  {isEnterprise ? "Custom Regex Address Validation (Enterprise)" : "🔒 Custom Regex Address Validation (Enterprise - $29/mo)"}
                </option>
              </select>
            </div>
          </div>

          {/* Blurred / Locked Fields Section */}
          <div style={{ position: "relative" }}>
            {isLocked && (
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: 10,
                  background: "rgba(255, 255, 255, 0.85)",
                  backdropFilter: "blur(4px)",
                  borderRadius: "8px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "20px",
                  textAlign: "center",
                  border: "1px dashed #c4cdd5",
                }}
              >
                <span style={{ fontSize: "26px", marginBottom: "6px" }}>🔒</span>
                <h4 style={{ margin: "0 0 4px 0", fontSize: "15px", fontWeight: "700", color: "#202223" }}>
                  {isEnterpriseRuleLocked
                    ? "Enterprise Exclusive Feature ($29/mo)"
                    : isLimitReached
                    ? "Starter Plan Limit Reached (2/2 Rules)"
                    : "Pro Plan Feature ($9/mo)"}
                </h4>
                <p style={{ margin: "0 0 14px 0", fontSize: "13px", color: "#6d7175", maxWidth: "440px" }}>
                  {isEnterpriseRuleLocked
                    ? "Multi-Location Country Blocking and Custom Regex Address Validation are available exclusively on the Enterprise Plan."
                    : isLimitReached
                    ? "You have reached the 2-rule limit on the free Starter plan. Upgrade to Pro for unlimited validation rules."
                    : "Blocking PO Box addresses requires the PayFlow Pro plan."}
                </p>
                <Link
                  to="/app/billing"
                  style={{
                    background: isEnterpriseRuleLocked ? "#202223" : "#008060",
                    color: "#fff",
                    padding: "8px 18px",
                    borderRadius: "6px",
                    fontSize: "13px",
                    fontWeight: "600",
                    textDecoration: "none",
                  }}
                >
                  {isEnterpriseRuleLocked ? "Upgrade to Enterprise ($29/mo)" : "Upgrade to Pro ($9/mo)"}
                </Link>
              </div>
            )}

            <div style={{ filter: isLocked ? "blur(3px)" : "none", pointerEvents: isLocked ? "none" : "auto" }}>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "16px", marginBottom: "16px" }}>
                <div>
                  <label style={{ display: "block", fontWeight: "500", fontSize: "13px", marginBottom: "6px" }}>
                    {selectedType === "min_order_total" && "Minimum Amount Required ($)"}
                    {selectedType === "max_order_total" && "Maximum Amount Allowed ($)"}
                    {selectedType === "block_po_box" && "Match Pattern (Automatic PO Box Detection)"}
                    {selectedType === "block_country" && "Restricted Country Codes (e.g. US, IN, AF)"}
                    {selectedType === "custom_regex" && "Custom Regex Pattern (Matched against Shipping Address)"}
                  </label>
                  <input
                    type="text"
                    name="ruleValue"
                    placeholder={
                      selectedType === "min_order_total"
                        ? "1000"
                        : selectedType === "max_order_total"
                        ? "5000"
                        : selectedType === "block_po_box"
                        ? "PO Box"
                        : selectedType === "block_country"
                        ? "US, IN"
                        : "^(?!.*(plot|house|street)).*$"
                    }
                    defaultValue={selectedType === "block_po_box" ? "po_box" : ""}
                    readOnly={selectedType === "block_po_box"}
                    required={selectedType !== "block_po_box"}
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      borderRadius: "6px",
                      border: "1px solid #c4cdd5",
                      boxSizing: "border-box",
                      background: selectedType === "block_po_box" ? "#f6f6f7" : "#fff",
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontWeight: "500", fontSize: "13px", marginBottom: "6px" }}>Priority</label>
                  <input
                    type="number"
                    name="priority"
                    defaultValue={1}
                    min={1}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "6px", border: "1px solid #c4cdd5", boxSizing: "border-box" }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label style={{ display: "block", fontWeight: "500", fontSize: "13px", marginBottom: "6px" }}>
                  Customer Error Message (Shown on Checkout/Storefront) *
                </label>
                <textarea
                  name="message"
                  placeholder="Enter the error message to show customer..."
                  rows={2}
                  required
                  style={{ width: "100%", padding: "9px 12px", borderRadius: "6px", border: "1px solid #c4cdd5", boxSizing: "border-box", fontFamily: "inherit" }}
                />
              </div>

              <div style={{ display: "flex", alignItems: "center", marginBottom: "20px" }}>
                <input type="checkbox" name="status" id="status" defaultChecked style={{ width: "16px", height: "16px", marginRight: "8px" }} />
                <label htmlFor="status" style={{ fontWeight: "500", fontSize: "14px", cursor: "pointer" }}>Enable Rule Immediately</label>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || isLocked}
                style={{
                  background: "#008060",
                  color: "#fff",
                  border: "none",
                  padding: "10px 20px",
                  borderRadius: "6px",
                  fontWeight: "600",
                  fontSize: "13px",
                  cursor: isSubmitting || isLocked ? "not-allowed" : "pointer",
                }}
              >
                {isSubmitting ? "Saving & Syncing..." : "Create Checkout Rule"}
              </button>
            </div>
          </div>
        </Form>
      </div>

      {/* Rules Table */}
      <div style={{ background: "#fff", border: "1px solid #e1e3e5", padding: "24px", borderRadius: "10px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
        <h3 style={{ marginTop: 0, marginBottom: "16px", fontSize: "16px", fontWeight: "600", color: "#202223" }}>
          Configured Checkout Validation Rules ({rules.length})
        </h3>
        {rules.length === 0 ? (
          <p style={{ color: "#6d7175", margin: 0, fontSize: "13px" }}>No active checkout validation rules. All orders allowed.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #e1e3e5", color: "#6d7175", fontSize: "12px", textTransform: "uppercase" }}>
                <th style={{ padding: "10px" }}>Name</th>
                <th style={{ padding: "10px" }}>Type</th>
                <th style={{ padding: "10px" }}>Condition</th>
                <th style={{ padding: "10px" }}>Error Message</th>
                <th style={{ padding: "10px" }}>Status</th>
                <th style={{ padding: "10px", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id} style={{ borderBottom: "1px solid #f1f2f3", fontSize: "13px" }}>
                  <td style={{ padding: "12px 10px", fontWeight: "600" }}>{rule.name}</td>
                  <td style={{ padding: "12px 10px", color: "#202223" }}>
                    {rule.ruleType === "min_order_total" && "Min Amount"}
                    {rule.ruleType === "max_order_total" && "Max Amount"}
                    {rule.ruleType === "block_po_box" && "Block PO Box"}
                    {rule.ruleType === "block_country" && "Block Country"}
                    {rule.ruleType === "custom_regex" && "Custom Regex"}
                  </td>
                  <td style={{ padding: "12px 10px", color: "#6d7175" }}>
                    {rule.ruleType === "block_po_box" ? "PO Box" : rule.ruleValue}
                  </td>
                  <td style={{ padding: "12px 10px", color: "#6d7175", maxWidth: "260px" }}>{rule.displayMessage}</td>
                  <td style={{ padding: "12px 10px" }}>
                    <span
                      style={{
                        padding: "3px 8px",
                        borderRadius: "4px",
                        fontSize: "12px",
                        fontWeight: "500",
                        background: rule.status ? "#e3f1df" : "#ffebe6",
                        color: rule.status ? "#007f5f" : "#d82c0d",
                      }}
                    >
                      {rule.status ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td style={{ padding: "12px 10px", textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: "10px", alignItems: "center" }}>
                      <Form method="post" style={{ display: "inline" }}>
                        <input type="hidden" name="intent" value="toggle" />
                        <input type="hidden" name="id" value={rule.id} />
                        <input type="hidden" name="currentStatus" value={String(rule.status)} />
                        <button type="submit" style={{ background: "transparent", border: "none", color: "#006f5c", cursor: "pointer", fontWeight: "600", padding: 0 }}>
                          {rule.status ? "Disable" : "Enable"}
                        </button>
                      </Form>
                      <span style={{ color: "#d2d5d8" }}>|</span>
                      <Form method="post" style={{ display: "inline" }}>
                        <input type="hidden" name="intent" value="delete" />
                        <input type="hidden" name="id" value={rule.id} />
                        <button type="submit" style={{ background: "transparent", border: "none", color: "#d82c0d", cursor: "pointer", fontWeight: "600", padding: 0 }}>
                          Delete
                        </button>
                      </Form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}