// @ts-check

/**
 * @typedef {import("../generated/api").CartPaymentMethodsTransformRunInput} CartPaymentMethodsTransformRunInput
 * @typedef {import("../generated/api").CartPaymentMethodsTransformRunResult} CartPaymentMethodsTransformRunResult
 */

/**
 * @type {CartPaymentMethodsTransformRunResult}
 */
const NO_CHANGES = {
  operations: [],
};

/**
 * @param {string} methodName
 * @param {string} targetValue
 * @returns {boolean}
 */
function isPaymentMethodMatch(methodName, targetValue) {
  const m = String(methodName || "").toLowerCase().trim();
  const t = String(targetValue || "").toLowerCase().trim();

  if (!m || !t) return false;

  if (m === t || m.includes(t) || t.includes(m)) {
    return true;
  }

  const mClean = m.replace(/[^a-z0-9]/g, "");
  const tClean = t.replace(/[^a-z0-9]/g, "");
  if (mClean === tClean || mClean.includes(tClean) || tClean.includes(mClean)) {
    return true;
  }

  const codAliases = [
    "cod",
    "cash on delivery",
    "cash_on_delivery",
    "cashondelivery",
  ];
  const isTargetCod =
    codAliases.some((alias) => t === alias || t.includes(alias)) ||
    (t.includes("cash") && t.includes("delivery"));
  const isMethodCod =
    codAliases.some((alias) => m === alias || m.includes(alias)) ||
    (m.includes("cash") && m.includes("delivery"));

  return isTargetCod && isMethodCod;
}

/**
 * @param {{ field: string, operator: string, value: string }} condition
 * @param {{ cartTotal: number, country: string | null, selectedShippingMethod: string | null }} context
 * @returns {boolean}
 */
function evaluateCondition(condition, context) {
  const field = String(condition.field || "").toLowerCase().trim();
  const op = String(condition.operator || "").toLowerCase().trim();
  const value = String(condition.value || "").trim();

  // 1. Cart Subtotal Amount
  if (field === "cart_total" || field === "cart total") {
    const target = Number.parseFloat(value);
    if (Number.isNaN(target)) return false;

    switch (op) {
      case "greater_than":
      case "is greater than":
      case ">":
        return context.cartTotal > target;
      case "greater_than_or_equal_to":
      case ">=":
        return context.cartTotal >= target;
      case "less_than":
      case "is less than":
      case "<":
        return context.cartTotal < target;
      case "less_than_or_equal_to":
      case "<=":
        return context.cartTotal <= target;
      case "is":
      case "equal_to":
      case "equals":
      case "=":
        return Math.abs(context.cartTotal - target) < 0.001;
      default:
        return false;
    }
  }

  // 2. Shipping / Billing Country
  if (
    field === "country" ||
    field === "shipping_country" ||
    field === "shipping country"
  ) {
    if (!context.country) return false;

    const currentCountry = String(context.country).toUpperCase().trim();
    const targetCountries = value
      .toUpperCase()
      .split(/[\s,]+/)
      .map((c) => c.trim())
      .filter(Boolean);

    if (targetCountries.length === 0) return false;
    const isMatch = targetCountries.includes(currentCountry);

    switch (op) {
      case "is":
      case "equal_to":
      case "equals":
      case "=":
      case "in":
        return isMatch;
      case "is not":
      case "is_not":
      case "not_equal_to":
      case "not equals":
      case "!=":
      case "not_in":
        return !isMatch;
      default:
        return false;
    }
  }

  // 3. Shipping Method Name
  if (
    field === "shipping_method" ||
    field === "shipping_method_name" ||
    field === "shipping method name"
  ) {
    if (!context.selectedShippingMethod) return false;

    const currentShipping = String(context.selectedShippingMethod).toLowerCase().trim();
    const targetList = value
      .split(",")
      .map((s) => s.toLowerCase().trim())
      .filter(Boolean);

    if (targetList.length === 0) return false;

    const isMatch = targetList.some((target) => {
      if (currentShipping === target) return true;
      if (currentShipping.includes(target) || target.includes(currentShipping)) return true;
      const cClean = currentShipping.replace(/[^a-z0-9]/g, "");
      const tClean = target.replace(/[^a-z0-9]/g, "");
      return cClean === tClean || cClean.includes(tClean);
    });

    switch (op) {
      case "is":
      case "is_one_of":
      case "equal_to":
      case "equals":
      case "=":
      case "contains":
        return isMatch;
      case "is_not":
      case "not_equal_to":
      case "!=":
        return !isMatch;
      default:
        return isMatch;
    }
  }

  return false;
}

/**
 * @param {CartPaymentMethodsTransformRunInput} input
 * @returns {CartPaymentMethodsTransformRunResult}
 */
export function cartPaymentMethodsTransformRun(input) {
  const rawConfig =
    input?.paymentCustomization?.metafield?.value ??
    input?.paymentCustomization?.legacyMetafield?.value ??
    "[]";

  /** @type {Array<{ id: number, priority: number, conditions: Array<{field: string, operator: string, value: string}>, actions: Array<{actionType: string, actionValue: string, customTitle?: string}> }>} */
  let rules = [];

  try {
    const parsed = JSON.parse(rawConfig);
    rules = Array.isArray(parsed) ? parsed : [];
  } catch {
    return NO_CHANGES;
  }

  if (rules.length === 0) return NO_CHANGES;

  rules.sort((a, b) => (a.priority || 1) - (b.priority || 1));

  const cartTotal = Number.parseFloat(
    input?.cart?.cost?.totalAmount?.amount ?? "0.0"
  );

  const country =
    input?.cart?.deliveryGroups?.find((group) => group.deliveryAddress?.countryCode)
      ?.deliveryAddress?.countryCode ??
    input?.cart?.billingAddress?.countryCode ??
    null;

  const selectedShippingMethod =
    input?.cart?.deliveryGroups?.find((group) => group.selectedDeliveryOption?.title)
      ?.selectedDeliveryOption?.title ?? null;

  const context = { cartTotal, country, selectedShippingMethod };
  const paymentMethods = input?.paymentMethods ?? [];

  /** @type {import("../generated/api").Operation[]} */
  const operations = [];
  /** @type {Set<string>} */
  const hiddenMethodIds = new Set();

  for (const rule of rules) {
    const conditions = rule.conditions ?? [];
    const matches = conditions.every((condition) =>
      evaluateCondition(condition, context)
    );

    if (!matches) continue;

    for (const action of rule.actions ?? []) {
      const actionType = action.actionType;
      let rawTarget = String(action.actionValue || "").trim();
      let targetVal = rawTarget;
      let newName = String(action.customTitle || "").trim();

      if (rawTarget.includes(":::")) {
        const parts = rawTarget.split(":::");
        targetVal = parts[0].trim();
        if (!newName) newName = parts[1].trim();
      }

      const matchingMethods = paymentMethods.filter((m) =>
        isPaymentMethodMatch(m.name, targetVal)
      );

      for (const method of matchingMethods) {
        if (actionType === "hide") {
          if (!hiddenMethodIds.has(method.id)) {
            hiddenMethodIds.add(method.id);
            operations.push({
              paymentMethodHide: {
                paymentMethodId: method.id,
              },
            });
          }
        } else if (actionType === "rename") {
          if (newName) {
            operations.push({
              paymentMethodRename: {
                paymentMethodId: method.id,
                name: newName,
              },
            });
          }
        } else if (actionType === "move_first") {
          operations.push({
            paymentMethodMove: {
              paymentMethodId: method.id,
              index: 0,
            },
          });
        } else if (actionType === "move_last") {
          operations.push({
            paymentMethodMove: {
              paymentMethodId: method.id,
              index: Math.max(0, paymentMethods.length - 1),
            },
          });
        }
      }
    }
  }

  return { operations };
}

export function run(input) {
  return cartPaymentMethodsTransformRun(input);
}