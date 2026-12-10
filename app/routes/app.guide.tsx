import type { LoaderFunctionArgs } from "react-router";
import { Link } from "react-router";
import { authenticate } from "../shopify.server";

export async function loader({ request }: LoaderFunctionArgs) {
  await authenticate.admin(request);
  return null;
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

const IconBook = ({ size = 24 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M4 5.5A2.5 2.5 0 016.5 3H20v16H6.5A2.5 2.5 0 004 21.5v-16z" />
    <path d="M4 21.5A2.5 2.5 0 016.5 19H20" />
    <path d="M9 8h7" />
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
const IconShield = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M12 3l7.5 3v5.5c0 4.5-3 8.2-7.5 9.5-4.5-1.3-7.5-5-7.5-9.5V6L12 3z" />
    <path d="M8.8 12l2.2 2.2 4.2-4.4" />
  </svg>
);
const IconCheck = ({ size = 12 }: P) => (
  <svg {...svgBase(size)} strokeWidth={3}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const IconBolt = ({ size = 14 }: P) => (
  <svg {...svgBase(size)} fill="currentColor" stroke="none">
    <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
  </svg>
);
const IconWrench = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M14.7 6.3a4 4 0 005 5l-9.6 9.6a2.1 2.1 0 01-3-3L16.7 8.3" />
    <path d="M14.7 6.3l2.6-2.6a4 4 0 011.9 1.9l-2.6 2.6" />
  </svg>
);
const IconMail = ({ size = 22 }: P) => (
  <svg {...svgBase(size)}>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M4 7.5l8 6 8-6" />
  </svg>
);
const IconArrow = ({ size = 14 }: P) => (
  <svg {...svgBase(size)} strokeWidth={2.2}>
    <path d="M5 12h14" />
    <path d="M13 6l6 6-6 6" />
  </svg>
);
const IconBulb = ({ size = 16 }: P) => (
  <svg {...svgBase(size)}>
    <path d="M9 18h6" />
    <path d="M10 21h4" />
    <path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0012 3z" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  Styles                                                                    */
/* -------------------------------------------------------------------------- */

const css = `
.gd-root {
  --ink: #09090b; --text: #18181b; --muted: #52525b; --line: #e4e4e7; --soft: #f4f4f5;
  --brand: #ca8a04; --brand-d: #a16207; --gold: #facc15; --gold-l: #fde047;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  max-width: 1160px; margin: 0 auto; padding: 8px 24px 56px;
  -webkit-font-smoothing: antialiased;
}
.gd-root *, .gd-root *::before, .gd-root *::after { box-sizing: border-box; }
.gd-root a { text-decoration: none; }

/* Hero */
.gd-hero {
  position: relative; overflow: hidden; border-radius: 22px; padding: 38px 40px; margin-bottom: 28px; color: #fff;
  background:
    radial-gradient(900px 400px at 100% -10%, rgba(250,204,21,.22), transparent 60%),
    radial-gradient(600px 300px at -10% 120%, rgba(234,179,8,.14), transparent 60%),
    linear-gradient(135deg, #09090b 0%, #111116 50%, #1b1b22 100%);
  border: 1px solid rgba(250,204,21,.16);
  box-shadow: 0 24px 48px -20px rgba(9,9,11,.65), inset 0 1px 0 rgba(255,255,255,.06);
  animation: gd-rise .5s ease both;
}
.gd-hero::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background-image: linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px);
  background-size: 36px 36px;
  mask-image: radial-gradient(ellipse at 85% 15%, #000, transparent 70%);
  -webkit-mask-image: radial-gradient(ellipse at 85% 15%, #000, transparent 70%);
}
.gd-hero-inner { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 28px; flex-wrap: wrap; }
.gd-badge {
  display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 999px;
  font-size: 11px; font-weight: 700; letter-spacing: .9px;
  color: #fde047; background: rgba(250,204,21,.12); border: 1px solid rgba(250,204,21,.28);
}
.gd-hero h1 { margin: 16px 0 10px; font-size: 32px; line-height: 1.15; font-weight: 800; letter-spacing: -.8px; }
.gd-hero h1 span { background: linear-gradient(90deg, #fde047, #facc15 55%, #fff); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
.gd-hero p { margin: 0; max-width: 640px; font-size: 14.5px; line-height: 1.7; color: rgba(255,255,255,.78); }
.gd-hero-icon {
  width: 92px; height: 92px; border-radius: 26px; display: inline-flex; align-items: center; justify-content: center; color: #facc15;
  background: linear-gradient(160deg, rgba(250,204,21,.18), rgba(255,255,255,.04)); border: 1px solid rgba(250,204,21,.28);
  backdrop-filter: blur(10px); box-shadow: inset 0 1px 0 rgba(255,255,255,.15);
}

/* Section heading */
.gd-sec { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin: 0 0 16px; }
.gd-sec h2 { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -.4px; color: var(--ink); }
.gd-sec p { margin: 4px 0 0; font-size: 13px; color: var(--muted); }

/* Steps */
.gd-steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); gap: 20px; margin-bottom: 36px; }
.gd-step {
  position: relative; background: #fff; border: 1px solid var(--line); border-radius: 18px; padding: 24px;
  box-shadow: 0 1px 2px rgba(9,9,11,.04), 0 14px 28px -24px rgba(9,9,11,.25);
  transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease; animation: gd-rise .6s ease both;
}
.gd-step:hover { transform: translateY(-4px); border-color: #facc15; box-shadow: 0 22px 38px -24px rgba(202,138,4,.35); }
.gd-step-num {
  width: 40px; height: 40px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 16px;
  font-size: 16px; font-weight: 800; color: #facc15; background: linear-gradient(145deg, #18181b, #09090b);
  border: 1px solid rgba(250,204,21,.25);
  box-shadow: 0 10px 18px -8px rgba(9,9,11,.55), inset 0 1px 0 rgba(255,255,255,.12);
}
.gd-step-tag {
  position: absolute; top: 24px; right: 24px; font-size: 10.5px; font-weight: 800; letter-spacing: .8px;
  padding: 4px 10px; border-radius: 999px; color: #854d0e; background: #fef9c3; border: 1px solid #fde047;
}
.gd-step h3 { margin: 0 0 8px; font-size: 16px; font-weight: 800; letter-spacing: -.2px; color: var(--ink); }
.gd-step p { margin: 0; font-size: 13.5px; line-height: 1.7; color: var(--muted); }
.gd-step p a { color: var(--brand-d); font-weight: 700; border-bottom: 1.5px solid rgba(202,138,4,.35); transition: border-color .15s ease, color .15s ease; }
.gd-step p a:hover { color: #854d0e; border-bottom-color: var(--brand); }
.gd-step p strong { color: var(--ink); }
.gd-and { display: inline-block; font-size: 11px; font-weight: 800; padding: 1px 7px; border-radius: 6px; background: #e8f0fd; color: #2f6fdd; }
.gd-or { display: inline-block; font-size: 11px; font-weight: 800; padding: 1px 7px; border-radius: 6px; background: #fef3c7; color: #92400e; }

/* Modules */
.gd-modules { display: grid; grid-template-columns: repeat(auto-fit, minmax(330px, 1fr)); gap: 20px; margin-bottom: 36px; }
.gd-mod {
  position: relative; overflow: hidden; background: #fff; border: 1px solid var(--line); border-radius: 20px; padding: 26px;
  box-shadow: 0 1px 2px rgba(9,9,11,.04), 0 14px 28px -24px rgba(9,9,11,.25);
  transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease; animation: gd-rise .65s ease both;
}
.gd-mod::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 3px; background: linear-gradient(90deg, var(--accent), color-mix(in srgb, var(--accent) 40%, #fff)); }
.gd-mod:hover { transform: translateY(-4px); border-color: color-mix(in srgb, var(--accent) 30%, var(--line)); box-shadow: 0 24px 40px -24px rgba(9,9,11,.28); }
.gd-mod-head { display: flex; align-items: center; gap: 14px; margin-bottom: 18px; }
.gd-mod-icon {
  width: 48px; height: 48px; border-radius: 14px; display: inline-flex; align-items: center; justify-content: center; color: #fff;
  background: linear-gradient(145deg, var(--accent), color-mix(in srgb, var(--accent) 70%, #000)); box-shadow: 0 10px 18px -8px var(--accent);
}
.gd-mod h3 { margin: 0; font-size: 17px; font-weight: 800; letter-spacing: -.3px; color: var(--ink); }
.gd-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 13px; }
.gd-list li { position: relative; padding-left: 28px; font-size: 13.5px; line-height: 1.65; color: #3f3f46; }
.gd-list li::before {
  content: ""; position: absolute; left: 0; top: 3px; width: 18px; height: 18px; border-radius: 50%;
  background: color-mix(in srgb, var(--accent) 14%, #fff);
}
.gd-list li::after {
  content: ""; position: absolute; left: 6px; top: 8px; width: 6px; height: 3px;
  border-left: 2px solid var(--accent); border-bottom: 2px solid var(--accent); transform: rotate(-45deg);
}
.gd-list strong { color: var(--ink); font-weight: 800; }
.gd-list em { color: var(--ink); font-style: normal; font-weight: 600; background: var(--soft); padding: 1px 6px; border-radius: 5px; }
.gd-list code, .gd-trouble code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; padding: 2px 7px; border-radius: 6px;
  background: var(--soft); border: 1px solid var(--line); color: var(--ink);
}

/* Troubleshooting */
.gd-support { display: grid; grid-template-columns: 1.4fr 1fr; gap: 20px; }
@media (max-width: 860px) { .gd-support { grid-template-columns: 1fr; } }
.gd-trouble, .gd-help { border-radius: 20px; padding: 26px; animation: gd-rise .7s ease both; }
.gd-trouble { background: #fff; border: 1px solid var(--line); box-shadow: 0 1px 2px rgba(9,9,11,.04), 0 14px 28px -24px rgba(9,9,11,.25); }
.gd-trouble-head { display: flex; align-items: center; gap: 14px; margin-bottom: 18px; }
.gd-trouble-icon { width: 44px; height: 44px; border-radius: 13px; display: inline-flex; align-items: center; justify-content: center; color: #a16207; background: #fef9c3; border: 1px solid #fde047; }
.gd-trouble h2, .gd-help h2 { margin: 0; font-size: 18px; font-weight: 800; letter-spacing: -.3px; color: var(--ink); }
.gd-q { font-size: 14px; font-weight: 800; color: var(--ink); margin: 0 0 8px; display: flex; align-items: center; gap: 8px; }
.gd-trouble p { margin: 0; font-size: 13.5px; line-height: 1.75; color: #3f3f46; }
.gd-trouble p a { color: var(--brand-d); font-weight: 700; border-bottom: 1.5px solid rgba(202,138,4,.35); }
.gd-trouble p a:hover { color: #854d0e; border-bottom-color: var(--brand); }
.gd-trouble p strong { color: var(--ink); }
.gd-tip {
  display: flex; gap: 10px; align-items: flex-start; margin-top: 16px; padding: 12px 14px; border-radius: 12px;
  background: #fefce8; border: 1px solid #fde047; font-size: 12.5px; line-height: 1.6; color: #713f12;
}
.gd-tip svg { flex: none; margin-top: 2px; color: #ca8a04; }

.gd-help {
  position: relative; overflow: hidden; color: #fff; display: flex; flex-direction: column; justify-content: space-between;
  background:
    radial-gradient(420px 220px at 100% 0%, rgba(250,204,21,.22), transparent 60%),
    linear-gradient(155deg, #09090b 0%, #111116 55%, #1b1b22 100%);
  border: 1px solid rgba(250,204,21,.2);
  box-shadow: 0 26px 48px -26px rgba(9,9,11,.75), inset 0 1px 0 rgba(255,255,255,.08);
}
.gd-help-icon {
  width: 46px; height: 46px; border-radius: 14px; margin-bottom: 16px; display: inline-flex; align-items: center; justify-content: center;
  color: #facc15; background: rgba(250,204,21,.12); border: 1px solid rgba(250,204,21,.26);
}
.gd-help h2 { color: #fff; margin-bottom: 8px; }
.gd-help p { margin: 0 0 20px; font-size: 13.5px; line-height: 1.7; color: rgba(255,255,255,.76); }
.gd-mail {
  display: inline-flex; align-items: center; justify-content: center; gap: 9px; padding: 12px 18px; border-radius: 11px;
  font-size: 13px; font-weight: 800; color: #09090b; background: #facc15; word-break: break-all; text-align: center;
  box-shadow: 0 10px 20px -10px rgba(250,204,21,.45); transition: transform .18s ease, background .18s ease;
}
.gd-mail:hover { transform: translateY(-2px); background: #fde047; }

.gd-root a:focus-visible { outline: 3px solid rgba(250,204,21,.6); outline-offset: 2px; }

@keyframes gd-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (max-width: 640px) {
  .gd-root { padding: 4px 14px 40px; }
  .gd-hero { padding: 28px 22px; }
  .gd-hero h1 { font-size: 25px; }
  .gd-hero-icon { display: none; }
  .gd-modules { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) { .gd-root * { animation: none !important; transition: none !important; } }
`;

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function AppGuide() {
  return (
    <div className="gd-root">
      <style>{css}</style>

      {/* ------------------------------ Hero ------------------------------ */}
      <section className="gd-hero">
        <div className="gd-hero-inner">
          <div>
            <span className="gd-badge">
              <IconBolt /> SETUP GUIDE &amp; DOCUMENTATION
            </span>
            <h1>
              Custom Checkout Rule <span>Setup Guide</span> &amp; Documentation
            </h1>
            <p>
              Configure Payment, Shipping, and Checkout Validation rules in minutes. All rules run directly on Shopify Functions with zero storefront speed impact.
            </p>
          </div>
          <span className="gd-hero-icon">
            <IconBook size={40} />
          </span>
        </div>
      </section>

      {/* ------------------------- Quick Start 3 Steps ------------------------- */}
      <div className="gd-sec">
        <div>
          <h2>Quick Start (3 Steps)</h2>
          <p>From zero to a live checkout rule in a few minutes.</p>
        </div>
      </div>

      <section className="gd-steps">
        <article className="gd-step" style={{ animationDelay: "0ms" }}>
          <span className="gd-step-tag">STEP 1</span>
          <span className="gd-step-num">1</span>
          <h3>Create a Rule</h3>
          <p>
            Open <Link to="/app/payment-rules">Payment Rules</Link>, <Link to="/app/shipping-rules">Shipping Rules</Link>, or{" "}
            <Link to="/app/checkout-rules">Checkout Rules</Link> and click Create.
          </p>
        </article>

        <article className="gd-step" style={{ animationDelay: "90ms" }}>
          <span className="gd-step-tag">STEP 2</span>
          <span className="gd-step-num">2</span>
          <h3>Set Conditions &amp; Actions</h3>
          <p>
            Combine conditions using <span className="gd-and">AND</span> / <span className="gd-or">OR</span> groups, choose Hide, Rename, or Move, and set Status to Active.
          </p>
        </article>

        <article className="gd-step" style={{ animationDelay: "180ms" }}>
          <span className="gd-step-tag">STEP 3</span>
          <span className="gd-step-num">3</span>
          <h3>Verify at Checkout</h3>
          <p>Save your rule—it syncs automatically to Shopify checkout. Test on your storefront checkout page.</p>
        </article>
      </section>

      {/* ----------------------------- Module guides ----------------------------- */}
      <div className="gd-sec">
        <div>
          <h2>Module Guides</h2>
          <p>Everything each customization engine can do.</p>
        </div>
      </div>

      <section className="gd-modules">
        <article className="gd-mod" style={{ ["--accent" as string]: "#2f6fdd", animationDelay: "0ms" }}>
          <div className="gd-mod-head">
            <span className="gd-mod-icon"><IconCard /></span>
            <h3>Payment Customization</h3>
          </div>
          <ul className="gd-list">
            <li>
              <strong>Hide Methods:</strong> Hide COD, Bank Deposit, or Card gateways based on shipping rate, cart total, quantity, or country.
            </li>
            <li>
              <strong>Rename Methods:</strong> Add handling fees or notes (e.g., <em>&quot;Cash on Delivery (+ $15 Fee)&quot;</em>). Note: Wallet logos like Shop Pay cannot be renamed by Shopify.
            </li>
            <li>
              <strong>Reorder:</strong> Move preferred gateways to Top (#1) or Bottom.
            </li>
            <li>
              <strong>Matching Tip:</strong> Use <em>Contains text</em> with partial names (e.g., <code>Debit - Credit</code>) for reliable matching.
            </li>
          </ul>
        </article>

        <article className="gd-mod" style={{ ["--accent" as string]: "#ca8a04", animationDelay: "90ms" }}>
          <div className="gd-mod-head">
            <span className="gd-mod-icon"><IconTruck /></span>
            <h3>Shipping &amp; Delivery Rules</h3>
          </div>
          <ul className="gd-list">
            <li>
              <strong>Rename Rates:</strong> Highlight free delivery thresholds (e.g., <em>&quot;Standard&quot; → &quot;Free Standard Delivery&quot;</em>).
            </li>
            <li>
              <strong>Hide / Sort Rates:</strong> Hide express methods for specific countries or cart thresholds, or promote preferred carriers.
            </li>
            <li>
              <strong>Rate Name Match:</strong> Enter the exact rate title shown on your checkout page (e.g., <code>Standard</code>, <code>Express</code>).
            </li>
          </ul>
        </article>

        <article className="gd-mod" style={{ ["--accent" as string]: "#d6402b", animationDelay: "180ms" }}>
          <div className="gd-mod-head">
            <span className="gd-mod-icon"><IconShield /></span>
            <h3>Checkout Validation Shield</h3>
          </div>
          <ul className="gd-list">
            <li>
              <strong>Min / Max Order Limits:</strong> Enforce minimum spend or block high-risk orders above a threshold.
            </li>
            <li>
              <strong>PO Box Blocking:</strong> Automatically prevent checkout when a PO Box shipping address is detected.
            </li>
            <li>
              <strong>Country &amp; Regex Rules:</strong> Restrict unsupported regions or enforce custom address patterns server-side.
            </li>
          </ul>
        </article>
      </section>

      {/* ------------------------ Troubleshooting & Support ------------------------ */}
      <section className="gd-support">
        <div className="gd-trouble">
          <div className="gd-trouble-head">
            <span className="gd-trouble-icon"><IconWrench /></span>
            <h2>Troubleshooting &amp; Support</h2>
          </div>

          <div className="gd-q">Rule not applying at checkout?</div>
          <p>
            Go to <Link to="/app/settings">Settings</Link> and click <strong>Force Resync</strong>, then verify in Shopify Admin under{" "}
            <em>Settings → Payments / Shipping / Checkout</em> that the customization is Active.
          </p>

          <div className="gd-tip">
            <IconBulb />
            <span>Still not showing? Make sure the rule Status is set to Active before resyncing.</span>
          </div>
        </div>

        <div className="gd-help">
          <div>
            <span className="gd-help-icon"><IconMail /></span>
            <h2>Need help?</h2>
            <p>Contact our team and include your store URL and rule name.</p>
          </div>
          <a
            href="mailto:envisionit.io@gmail.com"
            target="_blank"
            rel="noopener noreferrer"
            className="gd-mail"
          >
            envisionit.io@gmail.com <IconArrow />
          </a>
        </div>
      </section>
    </div>
  );
}