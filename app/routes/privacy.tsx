export default function PrivacyPolicy() {
  return (
    <div
      style={{
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        backgroundColor: "#f6f6f7",
        color: "#202223",
        minHeight: "100vh",
        padding: "40px 20px",
      }}
    >
      <div
        style={{
          maxWidth: "820px",
          margin: "0 auto",
          background: "#ffffff",
          border: "1px solid #e1e3e5",
          borderRadius: "12px",
          padding: "36px 40px",
          boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
          lineHeight: "1.7",
        }}
      >
        <div
          style={{
            borderBottom: "2px solid #008060",
            paddingBottom: "16px",
            marginBottom: "24px",
          }}
        >
          <span
            style={{
              background: "#e3f1df",
              color: "#005c3a",
              fontSize: "11px",
              fontWeight: "700",
              padding: "3px 10px",
              borderRadius: "12px",
              textTransform: "uppercase",
            }}
          >
            Legal & Compliance
          </span>
          <h1 style={{ fontSize: "28px", fontWeight: "800", margin: "10px 0 4px 0" }}>
            Privacy Policy — Custom Checkout Rule
          </h1>
          <p style={{ margin: 0, fontSize: "13px", color: "#6d7175" }}>
            <strong>Effective Date:</strong> November 2026 &nbsp;|&nbsp; <strong>Developer:</strong> Envision IT
          </p>
        </div>

        <p style={{ fontSize: "14px" }}>
          Custom Checkout Rule (&quot;the App&quot;) provides checkout payment, delivery, and validation customization tools for Shopify merchants. This Privacy Policy describes how information is collected, used, and protected when you install or use the App.
        </p>

        <h2 style={{ fontSize: "18px", fontWeight: "700", marginTop: "24px" }}>
          1. Information We Collect
        </h2>
        <p style={{ fontSize: "14px" }}>
          When you install the App through Shopify, we are authorized to access only the minimum store information required to operate checkout customizations:
        </p>
        <ul style={{ fontSize: "14px", paddingLeft: "20px" }}>
          <li><strong>Store Information:</strong> Your Shopify store domain (<code>.myshopify.com</code>), store name, and active subscription plan tier.</li>
          <li><strong>Rule Configurations:</strong> Payment, delivery, and checkout validation rules you create inside the App, which are synced to Shopify Metafields.</li>
          <li><strong>Session Tokens:</strong> Encrypted Shopify OAuth tokens required to authenticate Admin API requests.</li>
        </ul>

        <h2 style={{ fontSize: "18px", fontWeight: "700", marginTop: "24px" }}>
          2. Customer Personal Data (Zero PII Storage)
        </h2>
        <p style={{ fontSize: "14px" }}>
          Custom Checkout Rule runs checkout logic natively via <strong>Shopify Functions (WebAssembly)</strong> inside Shopify&apos;s own infrastructure. We <strong>do not</strong> collect, store, sell, or process customer personal identifiable information (PII) such as customer names, emails, phone numbers, shipping addresses, or credit card details on our servers.
        </p>

        <h2 style={{ fontSize: "18px", fontWeight: "700", marginTop: "24px" }}>
          3. Data Retention &amp; GDPR / CCPA Compliance
        </h2>
        <p style={{ fontSize: "14px" }}>
          We comply with all mandatory Shopify privacy webhooks (<code>customers/data_request</code>, <code>customers/redact</code>, and <code>shop/redact</code>). If you uninstall the App, all store records, rule configurations, and session tokens are permanently deleted from our database upon receiving Shopify&apos;s redaction webhook.
        </p>

        <h2 style={{ fontSize: "18px", fontWeight: "700", marginTop: "24px" }}>
          4. Data Security
        </h2>
        <p style={{ fontSize: "14px" }}>
          All communication between Shopify and Custom Checkout Rule is encrypted using HTTPS/TLS. Webhook payloads are verified via cryptographic HMAC signatures, and database access is strictly scoped per merchant store.
        </p>

        <h2 style={{ fontSize: "18px", fontWeight: "700", marginTop: "24px" }}>
          5. Contact Us
        </h2>
        <p style={{ fontSize: "14px", marginBottom: 0 }}>
          If you have any questions about this Privacy Policy or wish to request data deletion, please contact us at:{" "}
          <a href="mailto:envisionit.io@gmail.com" style={{ color: "#008060", fontWeight: "600" }}>
            envisionit.io@gmail.com
          </a>
        </p>
      </div>
    </div>
  );
}