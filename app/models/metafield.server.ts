import prisma from "../db.server";

export async function syncRulesToMetafields(admin: any, shopDomain: string) {
  try {
    // 1. Pehle Shop ka GID fetch karein (metafieldsSet ke liye ownerId zaroori hai)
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
    const shopId = shopJson.data?.shop?.id;

    if (!shopId) {
      console.error("Failed to fetch shop GID for metafield sync");
      return;
    }

    // 2. Database se active rules fetch karein
    const checkoutRules = await prisma.checkoutRule.findMany({
      where: { shop: shopDomain, status: true },
      orderBy: { priority: "asc" },
    });

    const shippingRules = await prisma.shippingRule.findMany({
      where: { shop: shopDomain, status: true },
      orderBy: { priority: "asc" },
    });

    const payload = {
      checkoutRules,
      shippingRules,
      updatedAt: new Date().toISOString(),
    };

    // 3. Shopify Metafields Set Mutation
    const response = await admin.graphql(
      `#graphql
        mutation metafieldsSet($metafields: [MetafieldInput!]!) {
          metafieldsSet(metafields: $metafields) {
            metafields {
              id
              key
              value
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
              namespace: "flow_rules",
              key: "app_config",
              type: "json",
              value: JSON.stringify(payload),
              ownerId: shopId,
            },
          ],
        },
      }
    );

    const data = await response.json();
    if (data.data?.metafieldsSet?.userErrors?.length > 0) {
      console.error("Metafield sync errors:", data.data.metafieldsSet.userErrors);
    }
    return data;
  } catch (error) {
    console.error("Error syncing rules to metafields:", error);
  }
}