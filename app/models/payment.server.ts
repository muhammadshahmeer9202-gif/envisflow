import prisma from "../db.server";

export type RuleCondition = {
  field: "cart_total" | "cart_quantity" | "country" | "shipping_method";
  operator: string;
  value: string;
  groupIndex?: number;
};

export type RuleActionInput = {
  actionType: "hide" | "rename" | "move_first" | "move_last";
  targetMode?: "pre_defined" | "contains" | "not_contains" | "equals_to";
  actionValue: string;
  customTitle?: string;
};

function decodeCondition<T extends { field: string; operator: string; value: string }>(c: T) {
  let operator = c.operator;
  let groupIndex = 0;
  const match = /^g(\d+)::(.+)$/.exec(c.operator);
  if (match) {
    groupIndex = Number(match[1]);
    operator = match[2];
  }
  return { ...c, operator, groupIndex };
}

function encodeOperator(operator: string, groupIndex?: number) {
  const g = Number.isFinite(groupIndex) ? Number(groupIndex) : 0;
  return g > 0 ? `g${g}::${operator}` : operator;
}

function encodeActionValue(a: RuleActionInput) {
  let val = a.actionValue;
  if (a.actionType === "rename" && a.customTitle) {
    val = `${val}:::${a.customTitle}`;
  }
  if (a.targetMode === "not_contains" || a.targetMode === "equals_to") {
    return `@@${a.targetMode}@@${val}`;
  }
  return val;
}

function decodeAction<T extends { actionType: string; actionValue: string }>(a: T) {
  let actionValue = a.actionValue;
  let targetMode: RuleActionInput["targetMode"] | undefined;
  let customTitle: string | undefined;

  const modeMatch = /^@@(not_contains|equals_to)@@(.+)$/.exec(actionValue);
  if (modeMatch) {
    targetMode = modeMatch[1] as "not_contains" | "equals_to";
    actionValue = modeMatch[2];
  }

  if (a.actionType === "rename" && actionValue.includes(":::")) {
    const parts = actionValue.split(":::");
    actionValue = parts[0].trim();
    customTitle = parts.slice(1).join(":::").trim();
  }
  return { ...a, actionValue, targetMode, customTitle };
}

export async function getPaymentRules(shop: string) {
  const shopRecord = await prisma.shop.findUnique({ where: { shop } });
  if (!shopRecord) return [];

  const rules = await prisma.rule.findMany({
    where: { shopId: shopRecord.id, type: "PAYMENT" },
    include: { conditions: true, actions: true },
    orderBy: { priority: "asc" },
  });

  return rules.map((r) => ({
    ...r,
    conditions: r.conditions.map(decodeCondition),
    actions: r.actions.map(decodeAction),
  }));
}

export async function getPaymentRule(id: number, shop: string) {
  const r = await prisma.rule.findFirst({
    where: { id, type: "PAYMENT", shop: { shop } },
    include: { conditions: true, actions: true },
  });
  if (!r) return null;
  return {
    ...r,
    conditions: r.conditions.map(decodeCondition),
    actions: r.actions.map(decodeAction),
  };
}

export async function createPaymentRule(data: {
  shop: string;
  name: string;
  priority: number;
  status: boolean;
  conditions: RuleCondition[];
  actions: RuleActionInput[];
}) {
  let shopRecord = await prisma.shop.findUnique({ where: { shop: data.shop } });
  if (!shopRecord) {
    shopRecord = await prisma.shop.create({ data: { shop: data.shop } });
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
          operator: encodeOperator(c.operator, c.groupIndex),
          value: c.value,
        })),
      },
      actions: {
        create: data.actions.map((a) => ({
          actionType: a.actionType,
          actionValue: encodeActionValue(a),
        })),
      },
    },
  });
}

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
  if (!owned) throw new Response("Rule not found", { status: 404 });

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
            operator: encodeOperator(c.operator, c.groupIndex),
            value: c.value,
          })),
        },
        actions: {
          create: data.actions.map((a) => ({
            actionType: a.actionType,
            actionValue: encodeActionValue(a),
          })),
        },
      },
    }),
  ]);
}

export async function deletePaymentRule(id: number, shop: string) {
  const result = await prisma.rule.deleteMany({
    where: { id, type: "PAYMENT", shop: { shop } },
  });
  if (result.count === 0) throw new Response("Rule not found", { status: 404 });
  return result;
}