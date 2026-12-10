import { useState } from "react";
import { Form, Link } from "react-router";

type Condition = {
  field: "cart_total" | "country";
  operator: string;
  value: string;
};

type RuleAction = {
  actionType: "rename" | "hide" | "move_first" | "move_last";
  actionValue: string;
  customTitle?: string;
};

type ShippingRule = {
  name?: string;
  priority?: number;
  status?: boolean;
  conditions?: Condition[];
  actions?: RuleAction[];
};

interface Props {
  rule?: ShippingRule;
  submitLabel?: string;
  error?: string;
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  border: "1px solid #d4d4d8",
  borderRadius: "8px",
  background: "#fff",
  color: "#18181b",
  fontSize: "14px",
  boxSizing: "border-box",
};

const cardStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #e4e4e7",
  borderRadius: "16px",
  padding: "24px",
  marginBottom: "20px",
  boxShadow: "0 1px 3px rgba(9,9,11,0.05)",
};

export default function ShippingRuleForm({
  rule,
  submitLabel = "Save Shipping Rule",
  error,
}: Props) {
  const [conditions, setConditions] = useState<Condition[]>(
    rule?.conditions && rule.conditions.length > 0
      ? rule.conditions
      : [{ field: "cart_total", operator: "greater_than_or_equal_to", value: "" }]
  );

  const [actions, setActions] = useState<RuleAction[]>(
    rule?.actions && rule.actions.length > 0
      ? rule.actions
      : [{ actionType: "rename", actionValue: "", customTitle: "" }]
  );

  function addCondition() {
    setConditions((prev) => [
      ...prev,
      { field: "cart_total", operator: "greater_than_or_equal_to", value: "" },
    ]);
  }

  function removeCondition(index: number) {
    setConditions((prev) => prev.filter((_, i) => i !== index));
  }

  function updateCondition(index: number, patch: Partial<Condition>) {
    setConditions((prev) =>
      prev.map((c, i) => (i === index ? { ...c, ...patch } : c))
    );
  }

  function addAction() {
    setActions((prev) => [
      ...prev,
      { actionType: "rename", actionValue: "", customTitle: "" },
    ]);
  }

  function removeAction(index: number) {
    setActions((prev) => prev.filter((_, i) => i !== index));
  }

  function updateAction(index: number, patch: Partial<RuleAction>) {
    setActions((prev) =>
      prev.map((a, i) => (i === index ? { ...a, ...patch } : a))
    );
  }

  return (
    <Form method="post" style={{ maxWidth: "880px", margin: "0 auto" }}>
      {error && (
        <div
          style={{
            background: "#fdeeea",
            color: "#b3301d",
            border: "1px solid #f6cdc5",
            padding: "12px 16px",
            borderRadius: "10px",
            marginBottom: "20px",
            fontWeight: "600",
            fontSize: "13px",
          }}
        >
          {error}
        </div>
      )}

      {/* Basic Details */}
      <div style={cardStyle}>
        <h3 style={{ marginTop: 0, marginBottom: "16px", fontSize: "16px", fontWeight: "800", color: "#09090b" }}>Rule Details</h3>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "16px", marginBottom: "16px" }}>
          <div>
            <label style={{ display: "block", fontWeight: "700", fontSize: "13px", color: "#09090b", marginBottom: "6px" }}>
              Rule Name
            </label>
            <input
              type="text"
              name="name"
              defaultValue={rule?.name || ""}
              placeholder="e.g. Free Standard Delivery Over $100"
              required
              style={inputStyle}
            />
          </div>
          <div>
            <label style={{ display: "block", fontWeight: "700", fontSize: "13px", color: "#09090b", marginBottom: "6px" }}>
              Priority (1 = Highest)
            </label>
            <input
              type="number"
              name="priority"
              defaultValue={rule?.priority ?? 1}
              min={1}
              style={inputStyle}
            />
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center" }}>
          <input
            type="checkbox"
            name="status"
            id="status"
            defaultChecked={rule?.status ?? true}
            style={{ width: "18px", height: "18px", marginRight: "10px", accentColor: "#ca8a04", cursor: "pointer" }}
          />
          <label htmlFor="status" style={{ fontWeight: "600", fontSize: "13.5px", color: "#18181b", cursor: "pointer" }}>
            Enable this rule
          </label>
        </div>
      </div>

      {/* Conditions */}
      <div style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "800", color: "#09090b" }}>Conditions (When to apply)</h3>
          <button
            type="button"
            onClick={addCondition}
            style={{ background: "#fefce8", border: "1px dashed #ca8a04", color: "#a16207", fontWeight: "700", fontSize: "12px", padding: "7px 14px", borderRadius: "8px", cursor: "pointer" }}
          >
            + Add Condition
          </button>
        </div>

        {conditions.map((c, i) => (
          <div
            key={i}
            style={{
              display: "grid",
              gridTemplateColumns: "1.5fr 1.5fr 2fr auto",
              gap: "10px",
              alignItems: "center",
              marginBottom: "12px",
              background: "#fafafa",
              border: "1px solid #e4e4e7",
              padding: "12px",
              borderRadius: "10px",
            }}
          >
            <select
              value={c.field}
              onChange={(e) =>
                updateCondition(i, {
                  field: e.target.value as "cart_total" | "country",
                  operator: e.target.value === "country" ? "is" : "greater_than_or_equal_to",
                })
              }
              style={inputStyle}
            >
              <option value="cart_total">Cart Total</option>
              <option value="country">Shipping Country</option>
            </select>

            <select
              value={c.operator}
              onChange={(e) => updateCondition(i, { operator: e.target.value })}
              style={inputStyle}
            >
              {c.field === "cart_total" ? (
                <>
                  <option value="greater_than_or_equal_to">&gt;= (Greater or Equal)</option>
                  <option value="greater_than">&gt; (Greater than)</option>
                  <option value="less_than_or_equal_to">&lt;= (Less or Equal)</option>
                  <option value="less_than">&lt; (Less than)</option>
                  <option value="equal_to">= (Equal)</option>
                </>
              ) : (
                <>
                  <option value="is">is</option>
                  <option value="is_not">is not</option>
                  <option value="in">in (comma separated)</option>
                </>
              )}
            </select>

            <input
              type="text"
              value={c.value}
              onChange={(e) => updateCondition(i, { value: e.target.value })}
              placeholder={c.field === "cart_total" ? "e.g. 100" : "e.g. US, PK"}
              style={inputStyle}
            />

            {conditions.length > 1 && (
              <button
                type="button"
                onClick={() => removeCondition(i)}
                style={{ background: "transparent", border: "none", color: "#d6402b", cursor: "pointer", fontWeight: "bold", fontSize: "16px" }}
              >
                ✕
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Actions */}
      <div style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "800", color: "#09090b" }}>Actions (What to do with shipping rates)</h3>
          <button
            type="button"
            onClick={addAction}
            style={{ background: "#fefce8", border: "1px dashed #ca8a04", color: "#a16207", fontWeight: "700", fontSize: "12px", padding: "7px 14px", borderRadius: "8px", cursor: "pointer" }}
          >
            + Add Action
          </button>
        </div>

        {actions.map((a, i) => (
          <div
            key={i}
            style={{
              background: "#fafafa",
              border: "1px solid #e4e4e7",
              padding: "14px",
              borderRadius: "10px",
              marginBottom: "12px",
            }}
          >
            <div style={{ display: "grid", gridTemplateColumns: "1.5fr 2fr auto", gap: "10px", alignItems: "center" }}>
              <select
                value={a.actionType}
                onChange={(e) => updateAction(i, { actionType: e.target.value as any })}
                style={inputStyle}
              >
                <option value="rename">Rename Rate</option>
                <option value="hide">Hide Rate</option>
                <option value="move_first">Move to Top</option>
                <option value="move_last">Move to Bottom</option>
              </select>

              <input
                type="text"
                value={a.actionValue}
                onChange={(e) => updateAction(i, { actionValue: e.target.value })}
                placeholder="Target rate name (e.g. Standard)"
                style={inputStyle}
              />

              {actions.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeAction(i)}
                  style={{ background: "transparent", border: "none", color: "#d6402b", cursor: "pointer", fontWeight: "bold", fontSize: "16px" }}
                >
                  ✕
                </button>
              )}
            </div>

            {a.actionType === "rename" && (
              <div style={{ marginTop: "10px" }}>
                <input
                  type="text"
                  value={a.customTitle || ""}
                  onChange={(e) => updateAction(i, { customTitle: e.target.value })}
                  placeholder="New display title (e.g. Free Standard Delivery)"
                  style={{ ...inputStyle, borderColor: "#ca8a04" }}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <input type="hidden" name="conditionsJson" value={JSON.stringify(conditions)} />
      <input type="hidden" name="actionsJson" value={JSON.stringify(actions)} />

      <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end", marginTop: "20px" }}>
        <Link
          to="/app/shipping-rules"
          style={{
            background: "#f4f4f5",
            color: "#18181b",
            border: "1px solid #e4e4e7",
            padding: "11px 20px",
            borderRadius: "10px",
            textDecoration: "none",
            fontWeight: "700",
            fontSize: "13.5px",
          }}
        >
          Cancel
        </Link>
        <button
          type="submit"
          style={{
            background: "linear-gradient(180deg, #fde047, #facc15)",
            color: "#09090b",
            border: "none",
            padding: "11px 24px",
            borderRadius: "10px",
            fontWeight: "800",
            fontSize: "13.5px",
            boxShadow: "0 8px 16px -8px rgba(202,138,4,0.55)",
            cursor: "pointer",
          }}
        >
          {submitLabel}
        </button>
      </div>
    </Form>
  );
}