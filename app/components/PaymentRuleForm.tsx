import { useState } from "react";
import { Form, useNavigation } from "react-router";

type Condition = {
  field: "cart_total" | "cart_quantity" | "country" | "shipping_method";
  operator: string;
  value: string;
  groupIndex?: number;
};

type RuleAction = {
  actionType: "hide" | "rename" | "move_first" | "move_last";
  targetMode?: "pre_defined" | "contains";
  actionValue: string;
  customTitle?: string;
};

type PaymentRule = {
  name?: string;
  priority?: number;
  status?: boolean;
  conditions?: Condition[];
  actions?: RuleAction[];
};

interface Props {
  rule?: PaymentRule;
  submitLabel?: string;
  error?: string;
}

const PREDEFINED_GATEWAYS = [
  "Cash on Delivery",
  "Cash on Delivery (COD)",
  "Bank Deposit",
  "Credit card",
  "Debit - Credit Card",
  "Manual Payment",
];

const POPULAR_SHIPPING_METHODS = [
  "Standard",
  "Express",
  "Free Delivery",
  "Cash on Delivery",
  "Standard Shipping",
];

const FIELD_OPERATORS: Record<Condition["field"], { value: string; label: string }[]> = {
  shipping_method: [
    { value: "is_one_of", label: "Is one of (exact match)" },
    { value: "contains", label: "Contains text" },
    { value: "is_not", label: "Is not" },
  ],
  cart_total: [
    { value: "greater_than", label: "is greater than (>)" },
    { value: "less_than", label: "is less than (<)" },
    { value: "equal_to", label: "equals (=)" },
  ],
  cart_quantity: [
    { value: "greater_than", label: "is greater than (>)" },
    { value: "less_than", label: "is less than (<)" },
    { value: "equal_to", label: "equals (=)" },
  ],
  country: [
    { value: "equal_to", label: "is (in list)" },
    { value: "not_equal_to", label: "is not" },
  ],
};

const inputStyle: React.CSSProperties = {
  padding: "9px 12px",
  border: "1px solid #d4d4d8",
  borderRadius: "8px",
  fontSize: "13px",
  background: "#fff",
  color: "#18181b",
  boxSizing: "border-box",
};

const rowCard: React.CSSProperties = {
  display: "flex",
  gap: "10px",
  alignItems: "center",
  padding: "12px",
  border: "1px solid #e4e4e7",
  borderRadius: "10px",
  background: "#fff",
  flexWrap: "wrap",
};

export default function PaymentRuleForm({
  rule,
  submitLabel = "Save Rule",
  error,
}: Props) {
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const [ruleName, setRuleName] = useState(rule?.name ?? "");
  const [status, setStatus] = useState(rule?.status ?? true);
  const [shippingDrafts, setShippingDrafts] = useState<Record<number, string>>({});

  const [conditions, setConditions] = useState<Condition[]>(
    rule?.conditions && rule.conditions.length > 0
      ? rule.conditions.map((c) => ({ ...c, groupIndex: c.groupIndex ?? 0 }))
      : [{ field: "shipping_method", operator: "is_one_of", value: "Standard", groupIndex: 0 }]
  );

  const [actions, setActions] = useState<RuleAction[]>(
    rule?.actions && rule.actions.length > 0
      ? rule.actions.map((a) => ({
          ...a,
          targetMode:
            a.targetMode ||
            (PREDEFINED_GATEWAYS.includes(a.actionValue) ? "pre_defined" : "contains"),
        }))
      : [{ actionType: "hide", targetMode: "pre_defined", actionValue: "Bank Deposit" }]
  );

  const groupIds = Array.from(new Set(conditions.map((c) => c.groupIndex ?? 0))).sort((a, b) => a - b);

  function updateCondition(index: number, patch: Partial<Condition>) {
    setConditions((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  function updateAction(index: number, patch: Partial<RuleAction>) {
    setActions((prev) => prev.map((a, i) => (i === index ? { ...a, ...patch } : a)));
  }

  function getTags(val: string) {
    return val
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function addShippingTag(condIndex: number, rawTag: string) {
    const clean = rawTag.trim();
    if (!clean) return;
    const current = getTags(conditions[condIndex]?.value || "");
    if (!current.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      updateCondition(condIndex, { value: [...current, clean].join(", ") });
    }
    setShippingDrafts((prev) => ({ ...prev, [condIndex]: "" }));
  }

  function removeShippingTag(condIndex: number, tagToRemove: string) {
    const remaining = getTags(conditions[condIndex]?.value || "").filter(
      (t) => t !== tagToRemove
    );
    updateCondition(condIndex, { value: remaining.join(", ") });
  }

  function addAndCondition(groupId: number) {
    setConditions((prev) => [
      ...prev,
      { field: "cart_total", operator: "greater_than", value: "", groupIndex: groupId },
    ]);
  }

  function addOrGroup() {
    const nextGroupId = groupIds.length > 0 ? Math.max(...groupIds) + 1 : 1;
    setConditions((prev) => [
      ...prev,
      { field: "shipping_method", operator: "is_one_of", value: "", groupIndex: nextGroupId },
    ]);
  }

  return (
    <Form method="post">
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px", alignItems: "start" }}>
        <div
          style={{
            background: "#fff",
            border: "1px solid #e4e4e7",
            borderRadius: "16px",
            padding: "24px",
            boxShadow: "0 1px 3px rgba(9,9,11,0.05)",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          {error && (
            <div style={{ background: "#fdeeea", color: "#b3301d", border: "1px solid #f6cdc5", padding: "12px 16px", borderRadius: "10px", fontWeight: "600", fontSize: "13px" }}>
              ✕ {error}
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "16px" }}>
            <div>
              <label style={{ display: "block", marginBottom: "6px", fontWeight: "700", fontSize: "13px", color: "#09090b" }}>Name *</label>
              <input
                name="name"
                type="text"
                placeholder="e.g., Hide Bank Deposit on Standard Shipping"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                required
                style={{ ...inputStyle, width: "100%" }}
              />
            </div>
            <div>
              <label style={{ display: "block", marginBottom: "6px", fontWeight: "700", fontSize: "13px", color: "#09090b" }}>Priority</label>
              <input name="priority" type="number" min={1} defaultValue={rule?.priority ?? 1} required style={{ ...inputStyle, width: "100%" }} />
            </div>
          </div>

          {/* Condition Groups */}
          <div style={{ borderTop: "1px solid #f4f4f5", paddingTop: "18px" }}>
            <label style={{ display: "block", marginBottom: "4px", fontWeight: "700", fontSize: "14px", color: "#09090b" }}>
              When the following conditions are met:
            </label>
            <p style={{ margin: "0 0 12px", fontSize: "12px", color: "#52525b" }}>
              Conditions inside a box match together (AND). Separate boxes match as alternatives (OR).
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {groupIds.map((groupId, gIdx) => {
                const groupItems = conditions
                  .map((c, idx) => ({ c, idx }))
                  .filter(({ c }) => (c.groupIndex ?? 0) === groupId);

                return (
                  <div key={groupId}>
                    {gIdx > 0 && (
                      <div style={{ textAlign: "center", margin: "4px 0 10px", fontSize: "11px", fontWeight: "800", color: "#a16207" }}>
                        — OR —
                      </div>
                    )}
                    <div style={{ border: "1px solid #e4e4e7", borderRadius: "12px", padding: "14px", background: "#fafafa", display: "flex", flexDirection: "column", gap: "10px" }}>
                      {groupItems.map(({ c: condition, idx }) => {
                        const tags = condition.field === "shipping_method" ? getTags(condition.value) : [];

                        return (
                          <div key={idx} style={rowCard}>
                            <select
                              value={condition.field}
                              onChange={(e) => {
                                const field = e.target.value as Condition["field"];
                                updateCondition(idx, {
                                  field,
                                  operator: FIELD_OPERATORS[field][0].value,
                                  value: field === "shipping_method" ? "Standard" : "",
                                });
                              }}
                              style={inputStyle}
                            >
                              <option value="shipping_method">Shipping method name (Popular)</option>
                              <option value="cart_total">Cart Subtotal Amount</option>
                              <option value="cart_quantity">Cart Item Quantity</option>
                              <option value="country">Shipping / Billing Country</option>
                            </select>

                            <select
                              value={condition.operator}
                              onChange={(e) => updateCondition(idx, { operator: e.target.value })}
                              style={inputStyle}
                            >
                              {FIELD_OPERATORS[condition.field].map((op) => (
                                <option key={op.value} value={op.value}>{op.label}</option>
                              ))}
                            </select>

                            {condition.field === "shipping_method" ? (
                              <div style={{ flex: "1 1 100%", display: "flex", flexDirection: "column", gap: "8px" }}>
                                <div style={{ display: "flex", gap: "6px" }}>
                                  <input
                                    type="text"
                                    placeholder="Type shipping method & press Enter (e.g. Cash on Delivery)"
                                    value={shippingDrafts[idx] ?? ""}
                                    onChange={(e) =>
                                      setShippingDrafts((prev) => ({ ...prev, [idx]: e.target.value }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        addShippingTag(idx, shippingDrafts[idx] ?? "");
                                      }
                                    }}
                                    onBlur={() => addShippingTag(idx, shippingDrafts[idx] ?? "")}
                                    style={{ ...inputStyle, flex: 1 }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => addShippingTag(idx, shippingDrafts[idx] ?? "")}
                                    style={{ ...inputStyle, cursor: "pointer", fontWeight: "700", background: "#f4f4f5" }}
                                  >
                                    + Add
                                  </button>
                                </div>

                                {tags.length > 0 && (
                                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                    {tags.map((tag) => (
                                      <span
                                        key={tag}
                                        style={{
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "6px",
                                          background: "#fef9c3",
                                          border: "1px solid #fde047",
                                          color: "#854d0e",
                                          padding: "4px 10px",
                                          borderRadius: "6px",
                                          fontSize: "12px",
                                          fontWeight: "600",
                                        }}
                                      >
                                        <span>{tag}</span>
                                        <button
                                          type="button"
                                          onClick={() => removeShippingTag(idx, tag)}
                                          style={{ border: "none", background: "transparent", cursor: "pointer", color: "#854d0e", fontWeight: "700", padding: 0, fontSize: "13px", lineHeight: 1 }}
                                          title="Remove tag"
                                        >
                                          ×
                                        </button>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ) : condition.field === "cart_total" ? (
                              <input
                                type="number"
                                step="0.01"
                                placeholder="Amount (e.g. 5000)"
                                value={condition.value}
                                onChange={(e) => updateCondition(idx, { value: e.target.value })}
                                style={{ ...inputStyle, flex: 1, minWidth: "150px" }}
                              />
                            ) : condition.field === "cart_quantity" ? (
                              <input
                                type="number"
                                step="1"
                                min="1"
                                placeholder="Items count (e.g. 3)"
                                value={condition.value}
                                onChange={(e) => updateCondition(idx, { value: e.target.value })}
                                style={{ ...inputStyle, flex: 1, minWidth: "150px" }}
                              />
                            ) : (
                              <input
                                type="text"
                                placeholder="Country codes (e.g. PK, US, AE)"
                                value={condition.value}
                                onChange={(e) => updateCondition(idx, { value: e.target.value.toUpperCase() })}
                                style={{ ...inputStyle, flex: 1, minWidth: "150px" }}
                              />
                            )}

                            <button
                              type="button"
                              onClick={() => setConditions((prev) => prev.filter((_, i) => i !== idx))}
                              disabled={conditions.length === 1}
                              style={{ border: "none", background: "transparent", color: conditions.length === 1 ? "#d4d4d8" : "#d6402b", cursor: conditions.length === 1 ? "not-allowed" : "pointer", fontSize: "18px", fontWeight: "700", padding: "0 6px", marginLeft: "auto" }}
                            >
                              ×
                            </button>
                          </div>
                        );
                      })}

                      <div>
                        <button
                          type="button"
                          onClick={() => addAndCondition(groupId)}
                          style={{ border: "1px solid #d4d4d8", background: "#fff", color: "#18181b", fontWeight: "700", fontSize: "12px", padding: "6px 12px", borderRadius: "8px", cursor: "pointer" }}
                        >
                          + Add AND condition
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "10px" }}>
              <span style={{ fontSize: "11px", color: "#52525b", alignSelf: "center" }}>Quick pick shipping:</span>
              {POPULAR_SHIPPING_METHODS.map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => {
                    const idx = conditions.findIndex((c) => c.field === "shipping_method");
                    if (idx >= 0) addShippingTag(idx, method);
                    else setConditions((prev) => [...prev, { field: "shipping_method", operator: "is_one_of", value: method, groupIndex: 0 }]);
                  }}
                  style={{ background: "#f4f4f5", border: "1px solid #e4e4e7", borderRadius: "6px", padding: "3px 9px", fontSize: "11px", fontWeight: "600", cursor: "pointer", color: "#18181b" }}
                >
                  + {method}
                </button>
              ))}
            </div>

            <div style={{ textAlign: "center", marginTop: "14px" }}>
              <button
                type="button"
                onClick={addOrGroup}
                style={{ border: "1px dashed #ca8a04", background: "#fefce8", color: "#a16207", fontWeight: "700", fontSize: "12px", padding: "7px 16px", borderRadius: "8px", cursor: "pointer" }}
              >
                + Add OR group
              </button>
            </div>
          </div>

          {/* Actions Section */}
          <div style={{ borderTop: "1px solid #f4f4f5", paddingTop: "18px" }}>
            <label style={{ display: "block", marginBottom: "10px", fontWeight: "700", fontSize: "14px", color: "#09090b" }}>
              Selected payment methods will be customized:
            </label>

            {/* Info Banner */}
            <div
              style={{
                background: "#fefce8",
                border: "1px solid #fde047",
                color: "#854d0e",
                borderRadius: "10px",
                padding: "10px 14px",
                fontSize: "12px",
                fontWeight: "600",
                marginBottom: "12px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <span>ℹ️</span>
              <span>Payment methods matching the rules below will be hidden, renamed, or reordered at checkout.</span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {actions.map((action, index) => {
                const isPredefined = action.targetMode === "pre_defined";
                return (
                  <div key={index} style={{ ...rowCard, background: "#fafafa" }}>
                    <select
                      value={action.actionType}
                      onChange={(e) => updateAction(index, { actionType: e.target.value as RuleAction["actionType"] })}
                      style={inputStyle}
                    >
                      <option value="hide">Hide</option>
                      <option value="rename">Rename</option>
                      <option value="move_first">Move to Top</option>
                      <option value="move_last">Move to Bottom</option>
                    </select>

                    <select
                      value={action.targetMode ?? "pre_defined"}
                      onChange={(e) => {
                        const mode = e.target.value as "pre_defined" | "contains";
                        updateAction(index, {
                          targetMode: mode,
                          actionValue: mode === "pre_defined" ? PREDEFINED_GATEWAYS[0] : "",
                        });
                      }}
                      style={inputStyle}
                    >
                      <option value="pre_defined">Pre-defined</option>
                      <option value="contains">Contains text</option>
                    </select>

                    {isPredefined ? (
                      <select
                        value={action.actionValue}
                        onChange={(e) => updateAction(index, { actionValue: e.target.value })}
                        style={{ ...inputStyle, flex: 1, minWidth: "160px" }}
                      >
                        {PREDEFINED_GATEWAYS.map((gateway) => (
                          <option key={gateway} value={gateway}>{gateway}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        placeholder="e.g. Debit - Credit Card or Stripe"
                        value={action.actionValue}
                        onChange={(e) => updateAction(index, { actionValue: e.target.value })}
                        style={{ ...inputStyle, flex: 1, minWidth: "160px" }}
                      />
                    )}

                    {action.actionType === "rename" && (
                      <input
                        type="text"
                        placeholder="New Name (e.g. COD + Rs.150 Fee)"
                        value={action.customTitle || ""}
                        onChange={(e) => updateAction(index, { customTitle: e.target.value })}
                        style={{ ...inputStyle, width: "220px", borderColor: "#ca8a04" }}
                        required
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => setActions((prev) => prev.filter((_, i) => i !== index))}
                      disabled={actions.length === 1}
                      style={{ border: "none", background: "transparent", color: actions.length === 1 ? "#d4d4d8" : "#d6402b", cursor: actions.length === 1 ? "not-allowed" : "pointer", fontSize: "18px", fontWeight: "700", padding: "0 6px" }}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setActions((prev) => [...prev, { actionType: "hide", targetMode: "pre_defined", actionValue: PREDEFINED_GATEWAYS[0] }])}
              style={{ marginTop: "12px", border: "1px dashed #ca8a04", background: "#fefce8", color: "#a16207", fontWeight: "700", fontSize: "12px", padding: "7px 14px", borderRadius: "8px", cursor: "pointer" }}
            >
              + Add payment method
            </button>
          </div>

          <input type="hidden" name="conditionsJson" value={JSON.stringify(conditions)} />
          <input type="hidden" name="actionsJson" value={JSON.stringify(actions)} />

          <div style={{ borderTop: "1px solid #f4f4f5", paddingTop: "18px" }}>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                background: "linear-gradient(180deg, #fde047, #facc15)",
                color: "#09090b",
                border: "none",
                padding: "11px 24px",
                borderRadius: "10px",
                fontWeight: "800",
                fontSize: "14px",
                boxShadow: "0 8px 16px -8px rgba(202,138,4,0.55)",
                cursor: isSubmitting ? "not-allowed" : "pointer",
                opacity: isSubmitting ? 0.6 : 1,
              }}
            >
              {isSubmitting ? "Saving & Syncing..." : submitLabel}
            </button>
          </div>
        </div>

        {/* Right Sidebar */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ background: "#fff", border: "1px solid #e4e4e7", borderRadius: "16px", padding: "18px", boxShadow: "0 1px 3px rgba(9,9,11,0.05)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <span style={{ fontWeight: "800", fontSize: "14px", color: "#09090b" }}>Status</span>
              <span style={{ background: status ? "#e5f6ec" : "#fdeeea", color: status ? "#0b6b3f" : "#b3301d", fontSize: "11px", fontWeight: "800", padding: "3px 9px", borderRadius: "999px" }}>
                {status ? "Active" : "Draft"}
              </span>
            </div>
            <select name="status" value={status ? "on" : "off"} onChange={(e) => setStatus(e.target.value === "on")} style={{ ...inputStyle, width: "100%" }}>
              <option value="on">Active</option>
              <option value="off">Draft / Disabled</option>
            </select>
          </div>

          <div style={{ background: "#fff", border: "1px solid #e4e4e7", borderRadius: "16px", padding: "18px", boxShadow: "0 1px 3px rgba(9,9,11,0.05)" }}>
            <h3 style={{ margin: "0 0 8px", fontSize: "14px", fontWeight: "800", color: "#09090b" }}>Preview</h3>
            <p style={{ margin: "0 0 14px", fontSize: "11.5px", color: "#52525b", lineHeight: "1.45" }}>
              Always verify at checkout that rules target the correct payment method names.
            </p>
            <div style={{ background: "#fafafa", padding: "12px", borderRadius: "10px", border: "1px solid #e4e4e7" }}>
              <div style={{ fontSize: "11px", fontWeight: "800", color: "#52525b", textTransform: "uppercase", marginBottom: "8px" }}>Target Summary</div>
              {actions.map((act, i) => (
                <div key={i} style={{ marginBottom: "8px", fontSize: "12px", color: "#18181b" }}>
                  <span style={{ fontWeight: "800", color: act.actionType === "hide" ? "#d6402b" : act.actionType === "rename" ? "#2f6fdd" : "#a16207" }}>
                    {act.actionType.toUpperCase()}:
                  </span>{" "}
                  &quot;{act.actionValue || "None"}&quot;
                  {act.actionType === "rename" && act.customTitle && (
                    <div style={{ color: "#2f6fdd", fontWeight: "600", fontSize: "11px", marginTop: "2px" }}>
                      ↳ New Name: &quot;{act.customTitle}&quot;
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Form>
  );
}