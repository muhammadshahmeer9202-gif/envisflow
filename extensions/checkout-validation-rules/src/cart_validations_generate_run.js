// @ts-check

/**
 * @typedef {import("../generated/api").CartValidationsGenerateRunInput} CartValidationsGenerateRunInput
 * @typedef {import("../generated/api").CartValidationsGenerateRunResult} CartValidationsGenerateRunResult
 */

const NO_CHANGES = {
  operations: [],
};

export function cartValidationsGenerateRun(input) {
  const rawConfig =
    input?.validation?.metafield?.value || input?.shop?.metafield?.value;
  if (!rawConfig) {
    return NO_CHANGES;
  }

  let rules = [];
  try {
    const parsed = JSON.parse(rawConfig);
    rules = Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return NO_CHANGES;
  }

  if (rules.length === 0) {
    return NO_CHANGES;
  }

  const errors = [];
  const cartTotal = Number.parseFloat(input?.cart?.cost?.totalAmount?.amount ?? "0.0");
  const deliveryAddress = input?.cart?.deliveryGroups?.[0]?.deliveryAddress;
  const address1 = String(deliveryAddress?.address1 || "");
  const address2 = String(deliveryAddress?.address2 || "");
  const fullAddress = `${address1} ${address2}`.trim();
  const countryCode = String(
    deliveryAddress?.countryCode || input?.cart?.billingAddress?.countryCode || ""
  ).toUpperCase();

  for (const rule of rules) {
    if (rule.status === false) continue;

    const ruleType = String(rule.ruleType || "").toLowerCase().trim();
    const targetValue = Number.parseFloat(rule.ruleValue || "0");
    const errorMsg = rule.message || "Order validation failed.";

    // 1. Max Order Total Check
    if (ruleType === "max_order_total" || ruleType === "max_amount") {
      if (targetValue > 0 && cartTotal > targetValue) {
        errors.push({ message: errorMsg, target: "cart" });
      }
    }

    // 2. Min Order Total Check
    if (ruleType === "min_order_total" || ruleType === "min_amount") {
      if (targetValue > 0 && cartTotal < targetValue) {
        errors.push({ message: errorMsg, target: "cart" });
      }
    }

    // 3. Block PO Box (Pro Feature)
    if (ruleType === "block_po_box") {
      const poBoxRegex = /\b(p\.?\s*o\.?\s*box|post\s*office\s*box|pobox)\b/i;
      if (
        poBoxRegex.test(address1.toLowerCase()) ||
        poBoxRegex.test(address2.toLowerCase())
      ) {
        errors.push({ message: errorMsg, target: "cart" });
      }
    }

    // 4. Block Country (Enterprise Feature)
    if (ruleType === "block_country") {
      const blockedCountries = String(rule.ruleValue || "")
        .toUpperCase()
        .split(/[\s,]+/)
        .filter(Boolean);
      if (countryCode && blockedCountries.includes(countryCode)) {
        errors.push({ message: errorMsg, target: "cart" });
      }
    }

    // 5. Custom Regex Address Validation (Enterprise Feature)
    if (ruleType === "custom_regex" && rule.ruleValue && fullAddress) {
      try {
        const customPattern = new RegExp(String(rule.ruleValue), "i");
        if (customPattern.test(fullAddress)) {
          errors.push({ message: errorMsg, target: "cart" });
        }
      } catch (e) {
        // Ignore invalid regex syntax
      }
    }
  }

  if (errors.length === 0) {
    return NO_CHANGES;
  }

  return {
    operations: [
      {
        validationAdd: {
          errors: errors,
        },
      },
    ],
  };
}