import type { ActionFunctionArgs } from "react-router";
import { redirect, useActionData, Link } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import {
  createPaymentRule,
  getPaymentRules,
  type RuleCondition,
  type RuleActionInput,
} from "../models/payment.server";
import PaymentRuleForm from "../components/PaymentRuleForm";

const CUSTOMIZATION_TITLE = "Envisflow Payment Rules";
const METAFIELD_NAMESPACE = "$app:payment-rules-function";
const METAFIELD_KEY = "function-configuration";

async function syncPaymentRulesLocal(admin: any, shop: string) {
  try {
    const shopRecord = await prisma.shop.findUnique({ where: { shop } });
    if (!shopRecord) return;

    let customizationId = shopRecord.paymentCustomizationId;

    if (!customizationId) {
      const listRes = await admin.graphql(
        `#graphql
        query FindCustomizations {
          paymentCustomizations(first: 25) {
            nodes {
              id
              title
            }
          }
        }
        `
      );
      const listJson = await listRes.json();
      const existing = listJson?.data?.paymentCustomizations?.nodes?.find(
        (n: any) =>
          n.title === CUSTOMIZATION_TITLE ||
          n.title?.toLowerCase().includes("envisflow") ||
          n.title?.toLowerCase().includes("payflow")
      );

      if (existing?.id) {
        customizationId = existing.id;
      } else {
        const funcRes = await admin.graphql(
          `#graphql
          query GetPaymentFunctionId {
            shopifyFunctions(first: 25) {
              nodes {
                id
                apiType
                title
              }
            }
          }
          `
        );
        const funcJson = await funcRes.json();
        const funcNode = funcJson?.data?.shopifyFunctions?.nodes?.find(
          (f: any) =>
            f.apiType?.includes("payment") ||
            f.title?.toLowerCase().includes("payment")
        );

        if (funcNode?.id) {
          const createRes = await admin.graphql(
            `#graphql
            mutation CreatePaymentCustomization($input: PaymentCustomizationInput!) {
              paymentCustomizationCreate(paymentCustomization: $input) {
                paymentCustomization {
                  id
                }
                userErrors {
                  field
                  message
                }
              }
            }
            `,
            {
              variables: {
                input: {
                  functionId: funcNode.id,
                  title: CUSTOMIZATION_TITLE,
                  enabled: true,
                },
              },
            }
          );
          const createJson = await createRes.json();
          customizationId =
            createJson?.data?.paymentCustomizationCreate?.paymentCustomization?.id;
        }
      }

      if (customizationId) {
        await prisma.shop.update({
          where: { id: shopRecord.id },
          data: { paymentCustomizationId: customizationId },
        });
      }
    }

    if (!customizationId) return;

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
        })),
      }));

    const payloadString = JSON.stringify(activeRules);

    await admin.graphql(
      `#graphql
      mutation SetPaymentRulesMetafield($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            id
          }
          userErrors {
            field
            message
          }
        }
      }
      `,
      {
        variables: {
          metafields: [
            {
              ownerId: customizationId,
              namespace: METAFIELD_NAMESPACE,
              key: METAFIELD_KEY,
              type: "json",
              value: payloadString,
            },
            {
              ownerId: customizationId,
              namespace: "$app",
              key: "payment_rules",
              type: "json",
              value: payloadString,
            },
          ],
        },
      }
    );
  } catch (err) {
    console.error("Payment rules sync error:", err);
  }
}

function parseConditions(raw: FormDataEntryValue | null): RuleCondition[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((c) => c && c.value !== "")
      .map((c) => ({
        field:
          c.field === "country"
            ? "country"
            : c.field === "shipping_method"
            ? "shipping_method"
            : c.field === "cart_quantity"
            ? "cart_quantity"
            : "cart_total",
        operator: String(c.operator || ""),
        value: String(c.value || ""),
        groupIndex: Number.isFinite(Number(c.groupIndex)) ? Number(c.groupIndex) : 0,
      }));
  } catch {
    return [];
  }
}

function parseActions(raw: FormDataEntryValue | null): RuleActionInput[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((a) => a && a.actionValue !== "")
      .map((a) => ({
        actionType:
          a.actionType === "rename" ||
          a.actionType === "move_first" ||
          a.actionType === "move_last"
            ? a.actionType
            : "hide",
        actionValue: String(a.actionValue || ""),
        customTitle: a.customTitle ? String(a.customTitle) : undefined,
      }));
  } catch {
    return [];
  }
}

export async function action({ request }: ActionFunctionArgs) {
  const { session, admin } = await authenticate.admin(request);
  const formData = await request.formData();

  const name = String(formData.get("name") || "").trim();
  const priority = Number(formData.get("priority") || 1);
  const status = formData.get("status") === "on";
  const conditions = parseConditions(formData.get("conditionsJson"));
  const actions = parseActions(formData.get("actionsJson"));

  if (!name) {
    return { error: "Rule name is required." };
  }

  if (actions.length === 0) {
    return { error: "Add at least one action with a payment method name." };
  }

  await createPaymentRule({
    shop: session.shop,
    name,
    priority,
    status,
    conditions,
    actions,
  });

  await syncPaymentRulesLocal(admin, session.shop);

  return redirect("/app/payment-rules");
}

export default function NewPaymentRule() {
  const actionData = useActionData<typeof action>();

  return (
    <div style={{ maxWidth: "900px", margin: "0 auto", padding: "0 24px", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
        <h1 style={{ fontSize: "24px", fontWeight: "700", margin: 0, color: "#202223" }}>Create Payment Rule</h1>
        <Link to="/app/payment-rules" style={{ color: "#006f5c", fontSize: "13px", fontWeight: "600", textDecoration: "none" }}>
          ← Back to Payment Rules
        </Link>
      </div>

      <PaymentRuleForm submitLabel="Create Rule" error={actionData?.error} />
    </div>
  );
}