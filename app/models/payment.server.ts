import prisma from "../db.server";

export type RuleCondition = {
  field: "cart_total" | "country";
  operator: string;
  value: string;
};

export type RuleActionInput = {
  actionType: "hide" | "move_first" | "move_last";
  actionValue: string;
};

export async function getPaymentRules(shop: string) {
  const shopRecord = await prisma.shop.findUnique({
    where: { shop },
  });

  if (!shopRecord) {
    return [];
  }

  return prisma.rule.findMany({
    where: {
      shopId: shopRecord.id,
      type: "PAYMENT",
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

// Scoped to `shop` so a rule belonging to a different merchant can never be
// read, edited, or deleted through a guessed/incremented id (IDOR fix).
export async function getPaymentRule(id: number, shop: string) {
  return prisma.rule.findFirst({
    where: {
      id,
      type: "PAYMENT",
      shop: { shop },
    },
    include: {
      conditions: true,
      actions: true,
    },
  });
}

export async function createPaymentRule(data: {
  shop: string;
  name: string;
  priority: number;
  status: boolean;
  conditions: RuleCondition[];
  actions: RuleActionInput[];
}) {
  let shopRecord = await prisma.shop.findUnique({
    where: { shop: data.shop },
  });

  if (!shopRecord) {
    shopRecord = await prisma.shop.create({
      data: { shop: data.shop },
    });
  }

  return prisma.rule.create({
    data: {
      shopId: shopRecord.id,
      name: data.name,
      type: "PAYMENT",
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
          actionValue: a.actionValue,
        })),
      },
    },
  });
}

// updateMany can't touch nested relations, so we verify ownership first,
// then replace conditions/actions inside a transaction. Either way the
// rule id is always checked against `shop` before anything is written.
export async function updatePaymentRule(
  id: number,
  shop: string,
  data: {
    name: string;
    priority: number;
    status: boolean;
    conditions: RuleCondition[];
    actions: RuleActionInput[];
  }
) {
  const owned = await prisma.rule.findFirst({
    where: { id, type: "PAYMENT", shop: { shop } },
    select: { id: true },
  });

  if (!owned) {
    throw new Response("Rule not found", { status: 404 });
  }

  return prisma.$transaction([
    prisma.condition.deleteMany({ where: { ruleId: id } }),
    prisma.ruleAction.deleteMany({ where: { ruleId: id } }),
    prisma.rule.update({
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
            actionValue: a.actionValue,
          })),
        },
      },
    }),
  ]);
}

export async function deletePaymentRule(id: number, shop: string) {
  const result = await prisma.rule.deleteMany({
    where: {
      id,
      type: "PAYMENT",
      shop: { shop },
    },
  });

  if (result.count === 0) {
    throw new Response("Rule not found", { status: 404 });
  }

  return result;
}
