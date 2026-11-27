// @ts-check

/**
 * @typedef {import("../generated/api").CartPaymentMethodsTransformRunInput} CartPaymentMethodsTransformRunInput
 * @typedef {import("../generated/api").CartPaymentMethodsTransformRunResult} CartPaymentMethodsTransformRunResult
 */

const NO_CHANGES = {
  operations: [],
};

function isPaymentMethodMatch(methodName, targetValue, targetMode = "contains") {
  const m = String(methodName || "").toLowerCase().trim();
  const t = String(targetValue || "").toLowerCase().trim();

  if (!m || !t) return false;

  if (targetMode === "equals_to") {
    return m === t;
  }

  if (targetMode === "not_contains") {
    return !m.includes(t);
  }

  // Default: pre_defined / contains
  if (m === t || m.includes(t) || t.includes(m)) return true;

  const mClean = m.replace(/[^a-z0-9]/g, "");
  const tClean = t.replace(/[^a-z0-9]/g, "");
  if (mClean === tClean || mClean.includes(tClean) || tClean.includes(mClean)) {
    return true;
  }

  const codAliases = ["cod", "cash on delivery", "cash_on_delivery", "cashondelivery"];
  const isTargetCod =
    codAliases.some((alias) => t === alias || t.includes(alias)) ||
    (t.includes("cash") && t.includes("delivery"));
  const isMethodCod =
    codAliases.some((alias) => m === alias || m.includes(alias)) ||
    (m.includes("cash") && m.includes("delivery"));

  return isTargetCod && isMethodCod;
}

function compareNumber(actual, op, target) {
  switch (op) {
    case "greater_than":
    case "is greater than":
    case ">":
      return actual > target;
    case "greater_than_or_equal_to":
    case ">=":
      return actual >= target;
    case "less_than":
    case "is less than":
    case "<":
      return actual < target;
    case "less_than_or_equal_to":
    case "<=":
      return actual <= target;
    case "is":
    case "equal_to":
    case "equals":
    case "=":
      return Math.abs(actual - target) < 0.001;
    default:
      return false;
  }
}

function evaluateCondition(condition, context) {
  const field = String(condition.field || "").toLowerCase().trim();
  const op = String(condition.operator || "").toLowerCase().trim();
  const value = String(condition.value || "").trim();

  // 1. Cart Subtotal Amount
  if (field === "cart_total" || field === "cart total") {
    const target = Number.parseFloat(value);
    if (Number.isNaN(target)) return false;
    return compareNumber(context.cartTotal, op, target);
  }

  // 2. Cart Item Quantity
  if (field === "cart_quantity" || field === "cart quantity") {
    const target = Number.parseFloat(value);
    if (Number.isNaN(target)) return false;
    return compareNumber(context.cartQuantity, op, target);
  }

  // 3. Shipping / Billing Country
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

  // 4. Shipping Method Name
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
 * Evaluates conditionGroups (OR between groups, AND inside each group),
 * or falls back to flat conditions (AND) for legacy rules.
 */
function evaluateRule(rule, context) {
  if (Array.isArray(rule.conditionGroups) && rule.conditionGroups.length > 0) {
    return rule.conditionGroups.some(
      (group) =>
        Array.isArray(group) &&
        group.length > 0 &&
        group.every((c) => evaluateCondition(c, context))
    );
  }

  const conditions = rule.conditions ?? [];
  if (conditions.length === 0) return true;

  // Support groupIndex on flat conditions if present
  const groupsMap = new Map();
  for (const c of conditions) {
    const g = c.groupIndex ?? 0;
    if (!groupsMap.has(g)) groupsMap.set(g, []);
    groupsMap.get(g).push(c);
  }
  return Array.from(groupsMap.values()).some((group) =>
    group.every((c) => evaluateCondition(c, context))
  );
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

  let rules = [];
  try {
    const parsed = JSON.parse(rawConfig);
    rules = Array.isArray(parsed) ? parsed : [];
  } catch {
    return NO_CHANGES;
  }

  if (rules.length === 0) return NO_CHANGES;
  rules.sort((a, b) => (a.priority || 1) - (b.priority || 1));

  const cartTotal = Number.parseFloat(input?.cart?.cost?.totalAmount?.amount ?? "0.0");
  const cartQuantity = Number(input?.cart?.totalQuantity ?? 0);

  const country =
    input?.cart?.deliveryGroups?.find((group) => group.deliveryAddress?.countryCode)
      ?.deliveryAddress?.countryCode ??
    input?.cart?.billingAddress?.countryCode ??
    null;

  const selectedShippingMethod =
    input?.cart?.deliveryGroups?.find((group) => group.selectedDeliveryOption?.title)
      ?.selectedDeliveryOption?.title ?? null;

  const context = { cartTotal, cartQuantity, country, selectedShippingMethod };
  const paymentMethods = input?.paymentMethods ?? [];

  const operations = [];
  const hiddenMethodIds = new Set();

  for (const rule of rules) {
    if (!evaluateRule(rule, context)) continue;

    for (const action of rule.actions ?? []) {
      const actionType = action.actionType;
      let rawTarget = String(action.actionValue || "").trim();
      let targetVal = rawTarget;
      let newName = String(action.customTitle || "").trim();

      if (rawTarget.includes(":::")) {
        const parts = rawTarget.split(":::");
        targetVal = parts[0].trim();
        if (!newName) newName = parts.slice(1).join(":::").trim();
      }

      const matchingMethods = paymentMethods.filter((m) =>
        isPaymentMethodMatch(m.name, targetVal)
      );

      const targetMode = String(action.targetMode || "contains");
      const matchingMethods = paymentMethods.filter((m) =>
        isPaymentMethodMatch(m.name, targetVal, targetMode)
      );

      for (const method of matchingMethods) {
        if (actionType === "hide") {
          if (!hiddenMethodIds.has(method.id)) {
            hiddenMethodIds.add(method.id);
            operations.push({ paymentMethodHide: { paymentMethodId: method.id } });
          }
        } else if (actionType === "rename" && newName) {
          operations.push({ paymentMethodRename: { paymentMethodId: method.id, name: newName } });
        } else if (actionType === "move_first") {
          operations.push({ paymentMethodMove: { paymentMethodId: method.id, index: 0 } });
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