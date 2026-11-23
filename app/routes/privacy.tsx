export default function PrivacyPolicy() {
  return (
    <div style={{ maxWidth: "760px", margin: "40px auto", padding: "0 20px", fontFamily: "system-ui, sans-serif", lineHeight: "1.6", color: "#202223" }}>
      <h1>Privacy Policy — Envisflow</h1>
      <p><strong>Effective Date:</strong> November 2026</p>
      <p>Envisflow (&quot;the App&quot;) provides checkout payment, delivery, and validation customization rules for Shopify merchants.</p>
      <h2>1. Information We Collect</h2>
      <p>When you install the App, we access only the store domain, rule configurations you create, and required Shopify API scopes to sync checkout customizations. We do not store personal customer PII (names, emails, addresses, or payment details).</p>
      <h2>2. Data Retention &amp; GDPR Compliance</h2>
      <p>We process mandatory Shopify GDPR webhooks (<code>customers/data_request</code>, <code>customers/redact</code>, <code>shop/redact</code>). All store data is permanently deleted upon uninstall/redaction.</p>
      <h2>3. Contact</h2>
      <p>For privacy inquiries, contact: <a href="mailto:envisionit.io@gmail.com">envisionit.io@gmail.com</a></p>
    </div>
  );
}