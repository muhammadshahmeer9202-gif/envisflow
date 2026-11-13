import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useActionData, Form, Link, useNavigation, redirect } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { syncRulesToMetafields } from "../models/metafield.server";

export async function loader({ request, params }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);
  const { id } = params;

  const rule = await prisma.checkoutRule.findFirst({
    where: { id: Number(id), shop: session.shop },
  });

  if (!rule) {
    throw new Response("Checkout rule not found", { status: 404 });
  }

  return { rule };
}

export async function action({ request, params }: ActionFunctionArgs) {
  const { admin, session } = await authenticate.admin(request);
  const { id } = params;
  const formData = await request.formData();

  const name = String(formData.get("name") || "").trim();
  const message = String(formData.get("message") || "").trim();
  const priority = Number(formData.get("priority") || 1);
  const status = formData.get("status") === "on";

  if (!name || !message) {
    return { error: "Rule name and message are required." };
  }

  await prisma.checkoutRule.update({
    where: { id: Number(id) },
    data: {
      name,
      message,
      priority,
      status,
    },
  });

  await syncRulesToMetafields(admin, session.shop);

  return redirect("/app/checkout-rules");
}

export default function EditCheckoutRule() {
  const { rule } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  return (
    <div style={{ padding: "24px", maxWidth: "800px", margin: "0 auto" }}>
      <div style={{ marginBottom: "20px" }}>
        <Link to="/app/checkout-rules" style={{ color: "#006f5c", textDecoration: "none", fontWeight: "500" }}>
          ← Back to Checkout Rules
        </Link>
      </div>

      <header style={{ marginBottom: "24px" }}>
        <h1>Edit Checkout Rule: {rule.name}</h1>
        <p style={{ color: "#6d7175", margin: 0 }}>Modify checkout notice settings and priority.</p>
      </header>

      {actionData?.error && (
        <div style={{ background: "#ffebe6", color: "#d82c0d", padding: "12px", borderRadius: "8px", marginBottom: "20px" }}>
          {actionData.error}
        </div>
      )}

      <Form method="post" style={{ background: "#fff", border: "1px solid #ddd", padding: "24px", borderRadius: "10px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "16px", marginBottom: "16px" }}>
          <div>
            <label style={{ display: "block", fontWeight: "500", marginBottom: "6px" }}>Rule Name</label>
            <input 
              type="text" 
              name="name" 
              defaultValue={rule.name} 
              required
              style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #c4cdd5" }} 
            />
          </div>
          <div>
            <label style={{ display: "block", fontWeight: "500", marginBottom: "6px" }}>Priority</label>
            <input 
              type="number" 
              name="priority" 
              defaultValue={rule.priority} 
              style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #c4cdd5" }} 
            />
          </div>
        </div>

        <div style={{ marginBottom: "16px" }}>
          <label style={{ display: "block", fontWeight: "500", marginBottom: "6px" }}>Checkout Notice Message</label>
          <textarea 
            name="message" 
            defaultValue={rule.message} 
            rows={3}
            required
            style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #c4cdd5", fontFamily: "inherit" }} 
          />
        </div>

        <div style={{ display: "flex", alignItems: "center", marginBottom: "20px" }}>
          <input type="checkbox" name="status" id="status" defaultChecked={rule.status} style={{ width: "18px", height: "18px", marginRight: "10px" }} />
          <label htmlFor="status" style={{ fontWeight: "500", cursor: "pointer" }}>Enable Rule</label>
        </div>

        <div style={{ display: "flex", gap: "12px" }}>
          <button 
            type="submit" 
            style={{
              background: "#008060",
              color: "#fff",
              border: "none",
              padding: "10px 20px",
              borderRadius: "6px",
              fontWeight: "500",
              cursor: "pointer"
            }}
          >
            {isSubmitting ? "Updating..." : "Update Rule"}
          </button>
          <Link 
            to="/app/checkout-rules" 
            style={{
              background: "#f1f2f3",
              color: "#202223",
              padding: "10px 20px",
              borderRadius: "6px",
              fontWeight: "500",
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center"
            }}
          >
            Cancel
          </Link>
        </div>
      </Form>
    </div>
  );
}