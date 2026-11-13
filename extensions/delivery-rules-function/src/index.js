// @ts-check

/**
 * @typedef {import("../generated/api").CartDeliveryOptionsTransformRunInput} CartDeliveryOptionsTransformRunInput
 * @typedef {import("../generated/api").CartDeliveryOptionsTransformRunResult} CartDeliveryOptionsTransformRunResult
 * @typedef {import("../generated/api").Operation} Operation
 */

/**
 * @type {CartDeliveryOptionsTransformRunResult}
 */
const NO_CHANGES = {
  operations: [],
};

/**
 * Shipping method title match helper
 * @param {string} optionTitle
 * @param {string} targetValue
 * @returns {boolean}
 */
function isDeliveryOptionMatch(optionTitle, targetValue) {
  const o = String(optionTitle || "").toLowerCase().trim();
  const t = String(targetValue || "").toLowerCase().trim();
  if (!o || !t) return false;

  if (o === t || o.includes(t) || t.includes(o)) return true;

  const oClean = o.replace(/[^a-z0-9]/g, "");
  const tClean = t.replace(/[^a-z0-9]/g, "");
  return oClean === tClean || oClean.includes(tClean) || tClean.includes(oClean);
}

/**
 * Condition evaluation (Cart total & Country)
 * @param {{ field: string, operator: string, value: string }} condition
 * @param {{ cartTotal: number, country: string | null }} context
 * @returns {boolean}
 */
function evaluateCondition(condition, context) {
  const field = String(condition.field || "").toLowerCase().trim();
  const op = String(condition.operator || "").toLowerCase().trim();
  const value = String(condition.value || "").trim();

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

  if (field === "country" || field === "shipping_country" || field === "shipping country") {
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

  return false;
}

/**
 * Entry point configured in shopify.extension.toml
 * @param {CartDeliveryOptionsTransformRunInput} input
 * @returns {CartDeliveryOptionsTransformRunResult}
 */
export function cartDeliveryOptionsTransformRun(input) {
  const rawConfig =
    input?.deliveryCustomization?.metafield?.value ??
    input?.deliveryCustomization?.legacyMetafield?.value ??
    "[]";

  /** @type {Array<{ id: number, priority: number, conditions: Array<{field: string, operator: string, value: string}>, actions: Array<{actionType: string, actionValue: string, customTitle?: string}> }>} */
  let rules = [];

  try {
    const parsed = JSON.parse(rawConfig);
    rules = Array.isArray(parsed) ? parsed : [];
  } catch {
    return NO_CHANGES;
  }

  if (rules.length === 0) {
    return NO_CHANGES;
  }

  rules.sort((a, b) => (a.priority || 1) - (b.priority || 1));

  const cartTotal = Number.parseFloat(
    input?.cart?.cost?.totalAmount?.amount ?? "0.0"
  );

  /** @type {Operation[]} */
  const operations = [];
  /** @type {Set<string>} */
  const hiddenHandles = new Set();

  for (const group of input?.cart?.deliveryGroups ?? []) {
    const country = group.deliveryAddress?.countryCode ?? null;
    const context = { cartTotal, country };
    const deliveryOptions = group.deliveryOptions ?? [];

    for (const rule of rules) {
      const conditions = rule.conditions ?? [];
      const matches = conditions.every((condition) =>
        evaluateCondition(condition, context)
      );

      if (!matches) continue;

      for (const action of rule.actions ?? []) {
        const actionType = action.actionType;
        const targetVal = String(action.actionValue || "").trim();
        const customTitle = String(action.customTitle || "").trim();

        const matchingOptions = deliveryOptions.filter((opt) =>
          isDeliveryOptionMatch(opt.title, targetVal)
        );

        for (const opt of matchingOptions) {
          if (actionType === "hide") {
            if (!hiddenHandles.has(opt.handle)) {
              hiddenHandles.add(opt.handle);
              operations.push({
                deliveryOptionHide: {
                  deliveryOptionHandle: opt.handle,
                },
              });
            }
          } else if (actionType === "rename") {
            operations.push({
              deliveryOptionRename: {
                deliveryOptionHandle: opt.handle,
                title: customTitle || `${opt.title} (Free Shipping)`,
              },
            });
          } else if (actionType === "move_first") {
            operations.push({
              deliveryOptionMove: {
                deliveryOptionHandle: opt.handle,
                index: 0,
              },
            });
          } else if (actionType === "move_last") {
            operations.push({
              deliveryOptionMove: {
                deliveryOptionHandle: opt.handle,
                index: Math.max(0, deliveryOptions.length - 1),
              },
            });
          }
        }
      }
    }
  }

  return { operations };
}

// Fallback alias
export function run(input) {
  return cartDeliveryOptionsTransformRun(input);
}
