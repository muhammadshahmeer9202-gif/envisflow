import prisma from "../db.server";

const FUNCTION_HANDLE = "checkout-validation-rules";
const VALIDATION_TITLE = "Custom Checkout Rule Validation";
const METAFIELD_NAMESPACE = "$app:checkout-validation-rules";
const METAFIELD_KEY = "function-configuration";

/**
 * Shopify Admin se existing Validation Rule ka GID dhoondta hai
 */
async function getOrCreateValidationId(admin: any): Promise<string | null> {
  try {
    const listRes = await admin.graphql(
      `#graphql
        query FindValidations {
          validations(first: 25) {
            nodes {
              id
              title
              enabled
            }
          }
        }
      `
    );
    const listJson = await listRes.json();
    const nodes = listJson?.data?.validations?.nodes ?? [];
    
    // Admin mein banaya hua Payflow validation rule match karein
    const existing = nodes.find(
      (n: any) =>
        n.title === VALIDATION_TITLE ||
        n.title.toLowerCase().includes("payflow") ||
        n.title.toLowerCase().includes("validation")
    ) ?? nodes[0];

    if (existing?.id) {
      return existing.id;
    }
  } catch (err) {
    console.error("Error finding validations:", err);
  }

  // Agar na mile to create karein
  try {
    const createRes = await admin.graphql(
      `#graphql
        mutation CreateValidation($validation: ValidationCreateInput!) {
          validationCreate(validation: $validation) {
            validation {
              id
              enabled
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
          validation: {
            title: VALIDATION_TITLE,
            functionHandle: FUNCTION_HANDLE,
            enable: true,
            blockOnFailure: false,
          },
        },
      }
    );
    const createJson = await createRes.json();
    return createJson?.data?.validationCreate?.validation?.id ?? null;
  } catch (err) {
    console.error("Error creating validation:", err);
  }

  return null;
}

export async function syncCheckoutRulesMetafield(admin: any, shopDomain: string) {
  try {
    const validationId = await getOrCreateValidationId(admin);

    const rules = await prisma.checkoutRule.findMany({
      where: { shop: shopDomain, status: true },
      orderBy: { priority: "asc" },
    });

    const formattedRules = rules.map((r) => {
      if (r.message.includes(":::")) {
        const [ruleType, ruleValue, ...rest] = r.message.split(":::");
        return {
          id: r.id,
          name: r.name,
          ruleType,
          ruleValue,
          message: rest.join(":::"),
          priority: r.priority,
          status: r.status,
        };
      }
      return {
        id: r.id,
        name: r.name,
        ruleType: "min_order_total",
        ruleValue: "1000",
        message: r.message,
        priority: r.priority,
        status: r.status,
      };
    });

    const payload = JSON.stringify(formattedRules);

    const shopResponse = await admin.graphql(
      `#graphql
        query GetShopId {
          shop {
            id
          }
        }
      `
    );
    const shopJson = await shopResponse.json();
    const shopId = shopJson?.data?.shop?.id;

    const metafieldsToSet: any[] = [];

    // 1. Primary: Validation Object GID par attach karein
    if (validationId) {
      metafieldsToSet.push({
        ownerId: validationId,
        namespace: METAFIELD_NAMESPACE,
        key: METAFIELD_KEY,
        type: "json",
        value: payload,
      });
    }

    // 2. Fallback: Shop par bhi save karein
    if (shopId) {
      metafieldsToSet.push({
        ownerId: shopId,
        namespace: "flow_rules",
        key: "checkout_rules",
        type: "json",
        value: payload,
      });
    }

    if (metafieldsToSet.length === 0) return;

    const response = await admin.graphql(
      `#graphql
        mutation SetCheckoutValidationMetafield($metafields: [MetafieldsSetInput!]!) {
          metafieldsSet(metafields: $metafields) {
            metafields {
              id
              key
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
          metafields: metafieldsToSet,
        },
      }
    );

    const data = await response.json();
    console.log("Validation metafield sync result:", JSON.stringify(data));
    return data;
  } catch (error) {
    console.error("Error syncing checkout validation rules:", error);
  }
}