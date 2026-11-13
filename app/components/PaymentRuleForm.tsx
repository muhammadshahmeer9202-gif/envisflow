import { useState } from "react";
import { Form, useNavigation } from "react-router";

type Condition = {
  field: "cart_total" | "country";
  operator: string;
  value: string;
};

type RuleAction = {
  actionType: "hide" | "move_first" | "move_last";
  actionValue: string;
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

const FIELD_OPERATORS: Record<Condition["field"], { value: string; label: string }[]> = {
  cart_total: [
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
  padding: "12px",
  border: "1px solid #e1e3e5",
  borderRadius: "8px",
  background: "#f9fafb",
};

export default function PaymentRuleForm({
  rule,
  submitLabel = "Save Rule",
  error,
}: Props) {
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const [conditions, setConditions] = useState<Condition[]>(
    rule?.conditions && rule.conditions.length > 0
      ? rule.conditions
      : [{ field: "cart_total", operator: "greater_than", value: "" }]
  );

  const [actions, setActions] = useState<RuleAction[]>(
    rule?.actions && rule.actions.length > 0
      ? rule.actions
      : [{ actionType: "hide", actionValue: "" }]
  );

  function updateCondition(index: number, patch: Partial<Condition>) {
    setConditions((prev) =>
      prev.map((c, i) => (i === index ? { ...c, ...patch } : c))
    );
  }

  function updateAction(index: number, patch: Partial<RuleAction>) {
    setActions((prev) =>
      prev.map((a, i) => (i === index ? { ...a, ...patch } : a))
    );
  }

  return (
    <Form method="post">
      <div
        style={{
          background: "#fff",
          border: "1px solid #e1e3e5",
          borderRadius: "10px",
          padding: "24px",
          boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
          display: "flex",
          flexDirection: "column",
          gap: "20px",
        }}
      >
        {error && (
          <div
            style={{
              background: "#ffebe6",
              color: "#d82c0d",
              padding: "12px 16px",
              borderRadius: "8px",
              fontWeight: "600",
              fontSize: "13px",
            }}
          >
            ✕ {error}
          </div>
        )}

        {/* Rule Name & Priority Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "16px" }}>
          <div>
            <label style={{ display: "block", marginBottom: "6px", fontWeight: "600", fontSize: "13px" }}>
              Rule Name *
            </label>
            <input
              name="name"
              type="text"
              placeholder="e.g., Hide COD for High Value Orders"
              defaultValue={rule?.name ?? ""}
              required
              style={{ ...inputStyle, width: "100%" }}
            />
          </div>

          <div>
            <label style={{ display: "block", marginBottom: "6px", fontWeight: "600", fontSize: "13px" }}>
              Execution Priority
            </label>
            <input
              name="priority"
              type="number"
              min={1}
              defaultValue={rule?.priority ?? 1}
              required
              style={{ ...inputStyle, width: "100%" }}
            />
          </div>
        </div>

        <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: "500", cursor: "pointer" }}>
          <input
            type="checkbox"
            name="status"
            defaultChecked={rule?.status ?? true}
            style={{ width: "16px", height: "16px" }}
          />
          Enable Rule Immediately at Checkout
        </label>

        {/* Conditions Section */}
        <div style={{ borderTop: "1px solid #f1f2f3", paddingTop: "18px" }}>
          <label style={{ display: "block", marginBottom: "4px", fontWeight: "600", fontSize: "14px" }}>
            1. When Conditions Match
          </label>
          <p style={{ margin: "0 0 12px", fontSize: "12px", color: "#6d7175" }}>
            All conditions below must match for this payment rule to trigger.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {conditions.map((condition, index) => (
              <div key={index} style={rowCard}>
                <select
                  value={condition.field}
                  onChange={(e) => {
                    const field = e.target.value as Condition["field"];
                    updateCondition(index, {
                      field,
                      operator: FIELD_OPERATORS[field][0].value,
                    });
                  }}
                  style={inputStyle}
                >
                  <option value="cart_total">Cart Subtotal Amount</option>
                  <option value="country">Shipping / Billing Country</option>
                </select>

                <select
                  value={condition.operator}
                  onChange={(e) => updateCondition(index, { operator: e.target.value })}
                  style={inputStyle}
                >
                  {FIELD_OPERATORS[condition.field].map((op) => (
                    <option key={op.value} value={op.value}>
                      {op.label}
                    </option>
                  ))}
                </select>

                {condition.field === "cart_total" ? (
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Amount (e.g. 5000)"
                    value={condition.value}
                    onChange={(e) => updateCondition(index, { value: e.target.value })}
                    style={{ ...inputStyle, flex: 1 }}
                  />
                ) : (
                  <input
                    type="text"
                    placeholder="Country codes (e.g. PK, US, AE)"
                    value={condition.value}
                    onChange={(e) =>
                      updateCondition(index, { value: e.target.value.toUpperCase() })
                    }
                    style={{ ...inputStyle, flex: 1 }}
                  />
                )}

                <button
                  type="button"
                  onClick={() => setConditions((prev) => prev.filter((_, i) => i !== index))}
                  disabled={conditions.length === 1}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: conditions.length === 1 ? "#ccc" : "#d82c0d",
                    cursor: conditions.length === 1 ? "not-allowed" : "pointer",
                    fontSize: "18px",
                    fontWeight: "700",
                    padding: "0 6px",
                  }}
                  title="Remove condition"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setConditions((prev) => [
                ...prev,
                { field: "cart_total", operator: "greater_than", value: "" },
              ])
            }
            style={{
              marginTop: "10px",
              border: "1px dashed #c4cdd5",
              background: "#fff",
              color: "#006f5c",
              fontWeight: "600",
              fontSize: "12px",
              padding: "7px 14px",
              borderRadius: "6px",
              cursor: "pointer",
            }}
          >
            + Add Another Condition
          </button>
        </div>

        {/* Actions Section */}
        <div style={{ borderTop: "1px solid #f1f2f3", paddingTop: "18px" }}>
          <label style={{ display: "block", marginBottom: "4px", fontWeight: "600", fontSize: "14px" }}>
            2. Perform Payment Gateway Actions
          </label>
          <p style={{ margin: "0 0 12px", fontSize: "12px", color: "#6d7175" }}>
            Tip: Use &quot;Cash on Delivery&quot; or &quot;COD&quot; to target COD, or &quot;Bank Deposit&quot; for bank transfers.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {actions.map((action, index) => (
              <div key={index} style={rowCard}>
                <select
                  value={action.actionType}
                  onChange={(e) =>
                    updateAction(index, {
                      actionType: e.target.value as RuleAction["actionType"],
                    })
                  }
                  style={inputStyle}
                >
                  <option value="hide">Hide Payment Method</option>
                  <option value="move_first">Move to Top (#1 Priority)</option>
                  <option value="move_last">Move to Bottom (Last)</option>
                </select>

                <input
                  type="text"
                  placeholder="Gateway name, e.g. Cash on Delivery or Bank Deposit"
                  value={action.actionValue}
                  onChange={(e) => updateAction(index, { actionValue: e.target.value })}
                  style={{ ...inputStyle, flex: 1 }}
                />

                <button
                  type="button"
                  onClick={() => setActions((prev) => prev.filter((_, i) => i !== index))}
                  disabled={actions.length === 1}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: actions.length === 1 ? "#ccc" : "#d82c0d",
                    cursor: actions.length === 1 ? "not-allowed" : "pointer",
                    fontSize: "18px",
                    fontWeight: "700",
                    padding: "0 6px",
                  }}
                  title="Remove action"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setActions((prev) => [...prev, { actionType: "hide", actionValue: "" }])
            }
            style={{
              marginTop: "10px",
              border: "1px dashed #c4cdd5",
              background: "#fff",
              color: "#006f5c",
              fontWeight: "600",
              fontSize: "12px",
              padding: "7px 14px",
              borderRadius: "6px",
              cursor: "pointer",
            }}
          >
            + Add Another Action
          </button>
        </div>

        {/* Hidden JSON Inputs */}
        <input type="hidden" name="conditionsJson" value={JSON.stringify(conditions)} />
        <input type="hidden" name="actionsJson" value={JSON.stringify(actions)} />

        {/* Submit Button */}
        <div style={{ borderTop: "1px solid #f1f2f3", paddingTop: "18px" }}>
          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              background: "#008060",
              color: "#fff",
              border: "none",
              padding: "10px 24px",
              borderRadius: "6px",
              fontWeight: "600",
              fontSize: "14px",
              cursor: isSubmitting ? "not-allowed" : "pointer",
            }}
          >
            {isSubmitting ? "Saving & Syncing..." : submitLabel}
          </button>
        </div>
      </div>
    </Form>
  );
}