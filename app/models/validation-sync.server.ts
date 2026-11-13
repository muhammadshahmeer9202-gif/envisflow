import type { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import prisma from "../db.server";

const METAFIELD_NAMESPACE = "$app:checkout-validation-rules";
const METAFIELD_KEY = "function-configuration";

export async function syncCheckoutRulesMetafield(
  admin: AdminApiContext["admin"],
  shop: string
) {
  try {
    // 1. Shopify se active Validation ki ID fetch karein
    const valRes = await admin.graphql(
      `#graphql
      query GetValidations {
        validations(first: 10) {
          nodes {
            id
            title
          }
        }
      }
      `
    );
    const valJson = await valRes.json();
    const validations = valJson?.data?.validations?.nodes ?? [];
    
    // Hamari PayFlow checkout validation dhundhein
    const targetValidation = validations.find((v: any) => 
      v.title?.toLowerCase().includes("payflow") || 
      v.title?.toLowerCase().includes("checkout")
    ) || validations[0];

    if (!targetValidation?.id) {
      console.warn("No active checkout validation found in Shopify to sync.");
      return;
    }

    // 2. Database se active checkout rules lein
    const activeRules = await prisma.checkoutRule.findMany({
      where: { shop, status: true },
      orderBy: { priority: "asc" },
    });

    const payload = JSON.stringify(activeRules);

    // 3. Shopify Validation object par Metafield set karein
    const syncRes = await admin.graphql(
      `#graphql
      mutation SetValidationMetafield($metafields: [MetafieldsSetInput!]!) {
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
          metafields: [
            {
              ownerId: targetValidation.id,
              namespace: METAFIELD_NAMESPACE,
              key: METAFIELD_KEY,
              type: "json",
              value: payload,
            },
          ],
        },
      }
    );

    const syncJson = await syncRes.json();
    if (syncJson?.data?.metafieldsSet?.userErrors?.length) {
      console.error("Validation sync errors:", syncJson.data.metafieldsSet.userErrors);
    }
  } catch (err) {
    console.error("Error in syncCheckoutRulesMetafield:", err);
  }
}