import type { LoaderFunctionArgs } from "react-router";
import { Link } from "react-router";
import { authenticate } from "../shopify.server";

export async function loader({ request }: LoaderFunctionArgs) {
  await authenticate.admin(request);
  return null;
}

const cardStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #e1e3e5",
  borderRadius: "10px",
  padding: "22px",
  boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
};

const badgeStyle: React.CSSProperties = {
  display: "inline-block",
  background: "#e3f1df",
  color: "#005c3a",
  fontSize: "11px",
  fontWeight: "700",
  padding: "3px 10px",
  borderRadius: "12px",
  marginBottom: "8px",
};

export default function AppGuide() {
  return (
    <div style={{ maxWidth: "1150px", margin: "0 auto", padding: "0 24px" }}>
      {/* Hero Banner */}
      <div
        style={{
          background: "linear-gradient(135deg, #004c3f 0%, #008060 100%)",
          color: "#fff",
          borderRadius: "12px",
          padding: "28px 32px",
          marginBottom: "24px",
        }}
      >
        <h1 style={{ fontSize: "24px", fontWeight: "800", margin: "0 0 8px 0" }}>
          Envisflow Setup Guide & Documentation
        </h1>
        <p style={{ margin: 0, fontSize: "14px", opacity: 0.92, maxWidth: "700px" }}>
          Configure Payment, Shipping, and Checkout Validation rules in minutes. All rules run directly on Shopify Functions with zero storefront speed impact.
        </p>
      </div>

      {/* Quick Start 3 Steps */}
      <div style={{ ...cardStyle, marginBottom: "20px" }}>
        <h2 style={{ fontSize: "17px", fontWeight: "700", margin: "0 0 14px 0" }}>
          Quick Start (3 Steps)
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px" }}>
          <div style={{ background: "#f9fafb", padding: "14px", borderRadius: "8px", border: "1px solid #edf0f2" }}>
            <span style={badgeStyle}>STEP 1</span>
            <h3 style={{ fontSize: "14px", margin: "0 0 6px 0" }}>Create a Rule</h3>
            <p style={{ fontSize: "13px", color: "#5c5f62", margin: 0 }}>
              Open <Link to="/app/payment-rules" style={{ color: "#008060", fontWeight: "600" }}>Payment Rules</Link>,{" "}
              <Link to="/app/shipping-rules" style={{ color: "#008060", fontWeight: "600" }}>Shipping Rules</Link>, or{" "}
              <Link to="/app/checkout-rules" style={{ color: "#008060", fontWeight: "600" }}>Checkout Rules</Link> and click Create.
            </p>
          </div>

          <div style={{ background: "#f9fafb", padding: "14px", borderRadius: "8px", border: "1px solid #edf0f2" }}>
            <span style={badgeStyle}>STEP 2</span>
            <h3 style={{ fontSize: "14px", margin: "0 0 6px 0" }}>Set Conditions & Actions</h3>
            <p style={{ fontSize: "13px", color: "#5c5f62", margin: 0 }}>
              Combine conditions using <strong>AND</strong> / <strong>OR</strong> groups, choose Hide, Rename, or Move, and set Status to Active.
            </p>
          </div>

          <div style={{ background: "#f9fafb", padding: "14px", borderRadius: "8px", border: "1px solid #edf0f2" }}>
            <span style={badgeStyle}>STEP 3</span>
            <h3 style={{ fontSize: "14px", margin: "0 0 6px 0" }}>Verify at Checkout</h3>
            <p style={{ fontSize: "13px", color: "#5c5f62", margin: 0 }}>
              Save your rule—it syncs automatically to Shopify checkout. Test on your storefront checkout page.
            </p>
          </div>
        </div>
      </div>

      {/* Module Guides */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px", marginBottom: "20px" }}>
        <div style={cardStyle}>
          <h3 style={{ fontSize: "16px", fontWeight: "700", margin: "0 0 10px 0" }}>💳 Payment Customization</h3>
          <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13px", color: "#454f5b", lineHeight: "1.7" }}>
            <li><strong>Hide Methods:</strong> Hide COD, Bank Deposit, or Card gateways based on shipping rate, cart total, quantity, or country.</li>
            <li><strong>Rename Methods:</strong> Add handling fees or notes (e.g., <em>&quot;Cash on Delivery (+ $15 Fee)&quot;</em>). Note: Wallet logos like Shop Pay cannot be renamed by Shopify.</li>
            <li><strong>Reorder:</strong> Move preferred gateways to Top (#1) or Bottom.</li>
            <li><strong>Matching Tip:</strong> Use <em>Contains text</em> with partial names (e.g., <code>Debit - Credit</code>) for reliable matching.</li>
          </ul>
        </div>

        <div style={cardStyle}>
          <h3 style={{ fontSize: "16px", fontWeight: "700", margin: "0 0 10px 0" }}>🚚 Shipping & Delivery Rules</h3>
          <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13px", color: "#454f5b", lineHeight: "1.7" }}>
            <li><strong>Rename Rates:</strong> Highlight free delivery thresholds (e.g., <em>&quot;Standard&quot; → &quot;Free Standard Delivery&quot;</em>).</li>
            <li><strong>Hide / Sort Rates:</strong> Hide express methods for specific countries or cart thresholds, or promote preferred carriers.</li>
            <li><strong>Rate Name Match:</strong> Enter the exact rate title shown on your checkout page (e.g., <code>Standard</code>, <code>Express</code>).</li>
          </ul>
        </div>

        <div style={cardStyle}>
          <h3 style={{ fontSize: "16px", fontWeight: "700", margin: "0 0 10px 0" }}>🛡️ Checkout Validation Shield</h3>
          <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13px", color: "#454f5b", lineHeight: "1.7" }}>
            <li><strong>Min / Max Order Limits:</strong> Enforce minimum spend or block high-risk orders above a threshold.</li>
            <li><strong>PO Box Blocking:</strong> Automatically prevent checkout when a PO Box shipping address is detected.</li>
            <li><strong>Country & Regex Rules:</strong> Restrict unsupported regions or enforce custom address patterns server-side.</li>
          </ul>
        </div>
      </div>

      {/* Troubleshooting & Support */}
      <div style={cardStyle}>
        <h2 style={{ fontSize: "17px", fontWeight: "700", margin: "0 0 12px 0" }}>
          Troubleshooting & Support
        </h2>
        <div style={{ fontSize: "13px", color: "#454f5b", lineHeight: "1.7" }}>
          <p style={{ margin: "0 0 8px 0" }}>
            <strong>Rule not applying at checkout?</strong> Go to{" "}
            <Link to="/app/settings" style={{ color: "#008060", fontWeight: "600" }}>Settings</Link> and click{" "}
            <strong>Force Resync</strong>, then verify in Shopify Admin under <em>Settings → Payments / Shipping / Checkout</em> that the customization is Active.
          </p>
          <p style={{ margin: 0 }}>
            <strong>Need help?</strong> Contact our team at{" "}
            <a href="mailto:envisionit.io@gmail.com" style={{ color: "#008060", fontWeight: "600" }}>
              envisionit.io@gmail.com
            </a>{" "}
            and include your store URL and rule name.
          </p>
        </div>
      </div>
    </div>
  );
}