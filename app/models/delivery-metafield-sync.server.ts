import type { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import prisma from "../db.server";
import { getShippingRules } from "./shipping.server";

const FUNCTION_HANDLE = "delivery-rules-function";
const CUSTOMIZATION_TITLE = "Custom Checkout Rule Delivery Rules";

const METAFIELD_NAMESPACE = "\$app:delivery-rules-function";
const METAFIELD_KEY = "function-configuration";

const LEGACY_NAMESPACE = "\$app";
const LEGACY_KEY = "shipping_rules";

export async function getOrCreateDeliveryCustomizationId(
  admin: AdminApiContext["admin"],
  shopRecordId: number,
  existingId: string | null
): Promise<string | null> {
  if (existingId) {
    try {
      const verifyRes = await admin.graphql(
        `#graphql
        query VerifyCustomization($id: ID!) {
          deliveryCustomization(id: $id) {
            id
            enabled
          }
        }
      `,
        { variables: { id: existingId } }
      );
      const verifyJson = await verifyRes.json();
      if (verifyJson?.data?.deliveryCustomization?.id) {
        return existingId;
      }
    } catch (err) {
      console.warn("Stored deliveryCustomizationId invalid, discovering existing...", err);
    }
  }

  try {
    const listRes = await admin.graphql(
      `#graphql
      query FindExistingDeliveryCustomizations {
        deliveryCustomizations(first: 25) {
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
    const existing = listJson?.data?.deliveryCustomizations?.nodes?.find(
      (node: { id: string; title: string }) =>
        node.title === CUSTOMIZATION_TITLE || node.title.toLowerCase().includes("payflow")
    );

    if (existing?.id) {
      await prisma.shop.update({
        where: { id: shopRecordId },
        data: { deliveryCustomizationId: existing.id },
      });
      return existing.id;
    }
  } catch (err) {
    console.error("Error discovering delivery customizations:", err);
  }

  try {
    const response = await admin.graphql(
      `#graphql
      mutation CreateDeliveryRulesCustomization($functionHandle: String!, $title: String!) {
        deliveryCustomizationCreate(
          deliveryCustomization: {
            functionHandle: $functionHandle
            title: $title
            enabled: true
          }
        ) {
          deliveryCustomization {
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
          functionHandle: FUNCTION_HANDLE,
          title: CUSTOMIZATION_TITLE,
        },
      }
    );

    const json = await response.json();
    const result = json?.data?.deliveryCustomizationCreate;
    const newId: string | undefined = result?.deliveryCustomization?.id;

    if (newId) {
      await prisma.shop.update({
        where: { id: shopRecordId },
        data: { deliveryCustomizationId: newId },
      });
      return newId;
    }
  } catch (err) {
    console.error("Failed to execute deliveryCustomizationCreate:", err);
  }

  return null;
}

export async function syncDeliveryRulesMetafield(
  admin: AdminApiContext["admin"],
  shop: string
) {
  const shopRecord = await prisma.shop.findUnique({ where: { shop } });
  if (!shopRecord) return;

  const customizationId = await getOrCreateDeliveryCustomizationId(
    admin,
    shopRecord.id,
    shopRecord.deliveryCustomizationId ?? null
  );

  if (!customizationId) {
    console.error("syncDeliveryRulesMetafield: no delivery customization id available");
    return;
  }

  const rules = await getShippingRules(shop);
  const activeRules = rules
    .filter((rule) => rule.status)
    .sort((a, b) => a.priority - b.priority)
    .map((rule) => ({
      id: rule.id,
      priority: rule.priority,
      conditions: rule.conditions.map((c) => ({
        field: c.field,
        operator: c.operator,
        value: c.value,
      })),
      actions: rule.actions.map((a) => {
        let actionValue = a.actionValue;
        let customTitle = "";
        if (actionValue.includes(":::")) {
          const parts = actionValue.split(":::");
          actionValue = parts[0].trim();
          customTitle = parts[1].trim();
        }
        return {
          actionType: a.actionType,
          actionValue,
          customTitle,
        };
      }),
    }));

  const payloadString = JSON.stringify(activeRules);

  const response = await admin.graphql(
    `#graphql
    mutation SetDeliveryRulesMetafield($metafields: [MetafieldsSetInput!]!) {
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
            ownerId: customizationId,
            namespace: METAFIELD_NAMESPACE,
            key: METAFIELD_KEY,
            type: "json",
            value: payloadString,
          },
          {
            ownerId: customizationId,
            namespace: LEGACY_NAMESPACE,
            key: LEGACY_KEY,
            type: "json",
            value: payloadString,
          },
        ],
      },
    }
  );

  const responseJson = await response.json();
  const userErrors = responseJson?.data?.metafieldsSet?.userErrors;
  if (userErrors?.length) {
    console.error("syncDeliveryRulesMetafield userErrors:", userErrors);
  }
}