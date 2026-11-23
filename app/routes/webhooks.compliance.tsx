import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { topic, shop } = await authenticate.webhook(request);

  switch (topic) {
    case "CUSTOMERS_DATA_REQUEST":
      // PayFlow does not store personal customer PII in its database
      console.log(`[GDPR] Customer data request received for ${shop}`);
      return new Response("OK", { status: 200 });

    case "CUSTOMERS_REDACT":
      // PayFlow does not store personal customer PII
      console.log(`[GDPR] Customer redact request received for ${shop}`);
      return new Response("OK", { status: 200 });

    case "SHOP_REDACT":
    console.log(`[GDPR] Shop redact request received for ${shop}`);
    await prisma.checkoutRule.deleteMany({ where: { shop } });
    await prisma.shippingRule.deleteMany({ where: { shop } });
    await prisma.rule.deleteMany({ where: { shop: { shop } } });
    await prisma.shop.deleteMany({ where: { shop } });
    await prisma.session.deleteMany({ where: { shop } });
    return new Response("OK", { status: 200 });

    default:
      return new Response("Unhandled webhook topic", { status: 200 });
  }
};