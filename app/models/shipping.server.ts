import prisma from "../db.server";

export type RuleCondition = {
  field: "cart_total" | "country";
  operator: string;
  value: string;
};

export type RuleActionInput = {
  actionType: "rename" | "hide" | "move_first" | "move_last";
  actionValue: string;
  customTitle?: string;
};

export async function getShippingRules(shop: string) {
  const shopRecord = await prisma.shop.findUnique({
    where: { shop },
  });

  if (!shopRecord) {
    return [];
  }

  return prisma.rule.findMany({
    where: {
      shopId: shopRecord.id,
      type: "SHIPPING",
    },
    include: {
      conditions: true,
      actions: true,
    },
    orderBy: {
      priority: "asc",
    },
  });
}

export async function getShippingRule(id: number, shop: string) {
  return prisma.rule.findFirst({
    where: {
      id,
      type: "SHIPPING",
      shop: { shop },
    },
    include: {
      conditions: true,
      actions: true,
    },
  });
}

export async function createShippingRule(data: {
  shop: string;
  name: string;
  priority: number;
  status: boolean;
  conditions: RuleCondition[];
  actions: RuleActionInput[];
}) {
  const shopRecord = await prisma.shop.findUnique({
    where: { shop: data.shop },
  });

  if (!shopRecord) {
    throw new Error(`Shop not found: ${data.shop}`);
  }

  return prisma.rule.create({
    data: {
      shopId: shopRecord.id,
      type: "SHIPPING",
      name: data.name,
      priority: data.priority,
      status: data.status,
      conditions: {
        create: data.conditions.map((c) => ({
          field: c.field,
          operator: c.operator,
          value: c.value,
        })),
      },
      actions: {
        create: data.actions.map((a) => ({
          actionType: a.actionType,
          actionValue:
            a.actionType === "rename" && a.customTitle
              ? `${a.actionValue}:::${a.customTitle}`
              : a.actionValue,
        })),
      },
    },
  });
}

export async function updateShippingRule(
  id: number,
  data: {
    shop: string;
    name: string;
    priority: number;
    status: boolean;
    conditions: RuleCondition[];
    actions: RuleActionInput[];
  }
) {
  const existing = await getShippingRule(id, data.shop);
  if (!existing) {
    throw new Error(`Shipping rule ${id} not found for shop ${data.shop}`);
  }

  return prisma.$transaction(async (tx) => {
    await tx.condition.deleteMany({ where: { ruleId: id } });
    await tx.ruleAction.deleteMany({ where: { ruleId: id } });

    return tx.rule.update({
      where: { id },
      data: {
        name: data.name,
        priority: data.priority,
        status: data.status,
        conditions: {
          create: data.conditions.map((c) => ({
            field: c.field,
            operator: c.operator,
            value: c.value,
          })),
        },
        actions: {
          create: data.actions.map((a) => ({
            actionType: a.actionType,
            actionValue:
              a.actionType === "rename" && a.customTitle
                ? `${a.actionValue}:::${a.customTitle}`
                : a.actionValue,
          })),
        },
      },
    });
  });
}

export async function deleteShippingRule(id: number, shop: string) {
  const existing = await getShippingRule(id, shop);
  if (!existing) {
    throw new Error(`Shipping rule ${id} not found for shop ${shop}`);
  }

  return prisma.rule.delete({
    where: { id },
  });
}