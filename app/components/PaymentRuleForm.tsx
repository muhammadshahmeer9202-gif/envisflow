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
  border: "1px solid #c4cdd5",
  borderRadius: "6px",
  fontSize: "13px",
  background: "#fff",
  boxSizing: "border-box",
};

const rowCard: React.CSSProperties = {
  display: "flex",
  gap: "10px",
  alignItems: "center",
  padding: "10px 12px",
  border: "1px solid #e1e3e5",
  borderRadius: "8px",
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
        <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "24px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)", display: "flex", flexDirection: "column", gap: "20px" }}>
          {error && (
            <div style={{ background: "#ffebe6", color: "#d82c0d", padding: "12px 16px", borderRadius: "8px", fontWeight: "600", fontSize: "13px" }}>
              ✕ {error}
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "16px" }}>
            <div>
              <label style={{ display: "block", marginBottom: "6px", fontWeight: "600", fontSize: "13px" }}>Name *</label>
              <input name="name" type="text" placeholder="e.g., Hide Bank Deposit on Standard Shipping" value={ruleName} onChange={(e) => setRuleName(e.target.value)} required style={{ ...inputStyle, width: "100%" }} />
            </div>
            <div>
              <label style={{ display: "block", marginBottom: "6px", fontWeight: "600", fontSize: "13px" }}>Priority</label>
              <input name="priority" type="number" min={1} defaultValue={rule?.priority ?? 1} required style={{ ...inputStyle, width: "100%" }} />
            </div>
          </div>

          {/* Condition Groups (AND inside group, OR between groups) */}
          <div style={{ borderTop: "1px solid #f1f2f3", paddingTop: "18px" }}>
            <label style={{ display: "block", marginBottom: "4px", fontWeight: "600", fontSize: "14px" }}>
              When the following conditions are met:
            </label>
            <p style={{ margin: "0 0 12px", fontSize: "12px", color: "#6d7175" }}>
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
                      <div style={{ textAlign: "center", margin: "4px 0 10px", fontSize: "11px", fontWeight: "700", color: "#6d7175" }}>
                        — OR —
                      </div>
                    )}
                    <div style={{ border: "1px solid #dfe3e8", borderRadius: "10px", padding: "14px", background: "#f9fafb", display: "flex", flexDirection: "column", gap: "10px" }}>
                      {groupItems.map(({ c: condition, idx }) => (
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
                            <input
                              type="text"
                              placeholder="e.g. Standard, Express, Free Delivery"
                              value={condition.value}
                              onChange={(e) => updateCondition(idx, { value: e.target.value })}
                              style={{ ...inputStyle, flex: 1, minWidth: "180px" }}
                            />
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
                            style={{ border: "none", background: "transparent", color: conditions.length === 1 ? "#ccc" : "#d82c0d", cursor: conditions.length === 1 ? "not-allowed" : "pointer", fontSize: "18px", fontWeight: "700", padding: "0 6px" }}
                          >
                            ×
                          </button>
                        </div>
                      ))}

                      <div>
                        <button
                          type="button"
                          onClick={() => addAndCondition(groupId)}
                          style={{ border: "1px solid #c4cdd5", background: "#fff", color: "#202223", fontWeight: "600", fontSize: "12px", padding: "6px 12px", borderRadius: "6px", cursor: "pointer" }}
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
              <span style={{ fontSize: "11px", color: "#6d7175", alignSelf: "center" }}>Quick pick shipping:</span>
              {POPULAR_SHIPPING_METHODS.map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => {
                    const idx = conditions.findIndex((c) => c.field === "shipping_method");
                    if (idx >= 0) updateCondition(idx, { value: method });
                    else setConditions((prev) => [...prev, { field: "shipping_method", operator: "is_one_of", value: method, groupIndex: 0 }]);
                  }}
                  style={{ background: "#f1f2f3", border: "none", borderRadius: "4px", padding: "3px 8px", fontSize: "11px", cursor: "pointer", color: "#202223" }}
                >
                  + {method}
                </button>
              ))}
            </div>

            <div style={{ textAlign: "center", marginTop: "14px" }}>
              <button
                type="button"
                onClick={addOrGroup}
                style={{ border: "1px dashed #008060", background: "#fff", color: "#006f5c", fontWeight: "600", fontSize: "12px", padding: "7px 16px", borderRadius: "6px", cursor: "pointer" }}
              >
                + Add OR group
              </button>
            </div>
          </div>

          {/* Actions */}
          <div style={{ borderTop: "1px solid #f1f2f3", paddingTop: "18px" }}>
            <label style={{ display: "block", marginBottom: "4px", fontWeight: "600", fontSize: "14px" }}>
              Selected payment methods will be affected:
            </label>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "10px" }}>
              {actions.map((action, index) => {
                const isPredefined = action.targetMode === "pre_defined";
                return (
                  <div key={index} style={{ ...rowCard, background: "#f9fafb" }}>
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
                        style={{ ...inputStyle, width: "220px", borderColor: "#008060" }}
                        required
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => setActions((prev) => prev.filter((_, i) => i !== index))}
                      disabled={actions.length === 1}
                      style={{ border: "none", background: "transparent", color: actions.length === 1 ? "#ccc" : "#d82c0d", cursor: actions.length === 1 ? "not-allowed" : "pointer", fontSize: "18px", fontWeight: "700", padding: "0 6px" }}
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
              style={{ marginTop: "12px", border: "1px dashed #c4cdd5", background: "#fff", color: "#006f5c", fontWeight: "600", fontSize: "12px", padding: "7px 14px", borderRadius: "6px", cursor: "pointer" }}
            >
              + Add payment method
            </button>
          </div>

          <input type="hidden" name="conditionsJson" value={JSON.stringify(conditions)} />
          <input type="hidden" name="actionsJson" value={JSON.stringify(actions)} />

          <div style={{ borderTop: "1px solid #f1f2f3", paddingTop: "18px" }}>
            <button type="submit" disabled={isSubmitting} style={{ background: "#008060", color: "#fff", border: "none", padding: "10px 24px", borderRadius: "6px", fontWeight: "600", fontSize: "14px", cursor: isSubmitting ? "not-allowed" : "pointer" }}>
              {isSubmitting ? "Saving & Syncing..." : submitLabel}
            </button>
          </div>
        </div>

        {/* Right Sidebar */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "18px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <span style={{ fontWeight: "700", fontSize: "14px", color: "#202223" }}>Status</span>
              <span style={{ background: status ? "#cbe8ba" : "#fed3d1", color: status ? "#005c3a" : "#8e1f0b", fontSize: "11px", fontWeight: "700", padding: "2px 8px", borderRadius: "12px" }}>
                {status ? "Active" : "Draft"}
              </span>
            </div>
            <select name="status" value={status ? "on" : "off"} onChange={(e) => setStatus(e.target.value === "on")} style={{ ...inputStyle, width: "100%" }}>
              <option value="on">Active</option>
              <option value="off">Draft / Disabled</option>
            </select>
          </div>

          <div style={{ background: "#fff", border: "1px solid #e1e3e5", borderRadius: "10px", padding: "18px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
            <h3 style={{ margin: "0 0 8px", fontSize: "14px", fontWeight: "700", color: "#202223" }}>Preview</h3>
            <p style={{ margin: "0 0 14px", fontSize: "11px", color: "#6d7175", lineHeight: "1.4" }}>
              Always verify at checkout that rules target the correct payment method names.
            </p>
            <div style={{ background: "#f9fafb", padding: "12px", borderRadius: "6px", border: "1px solid #edf0f2" }}>
              <div style={{ fontSize: "11px", fontWeight: "700", color: "#6d7175", textTransform: "uppercase", marginBottom: "8px" }}>Target Summary</div>
              {actions.map((act, i) => (
                <div key={i} style={{ marginBottom: "8px", fontSize: "12px", color: "#202223" }}>
                  <span style={{ fontWeight: "700", color: act.actionType === "hide" ? "#d82c0d" : act.actionType === "rename" ? "#2c6ecb" : "#006f5c" }}>
                    {act.actionType.toUpperCase()}:
                  </span>{" "}
                  &quot;{act.actionValue || "None"}&quot;
                  {act.actionType === "rename" && act.customTitle && (
                    <div style={{ color: "#2c6ecb", fontWeight: "600", fontSize: "11px", marginTop: "2px" }}>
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