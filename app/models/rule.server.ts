import prisma from "../db.server";

export async function getRules(shopId: number) {
  return prisma.rule.findMany({
    where: {
      shopId,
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

export async function createRule(data: any) {
  return prisma.rule.create({
    data,
  });
}

export async function deleteRule(id: number) {
  return prisma.rule.delete({
    where: { id },
  });
}