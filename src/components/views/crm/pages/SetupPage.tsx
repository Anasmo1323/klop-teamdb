import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useCrmAccess, SectionHeader, StatusBadge } from "../CrmShell";
import { PageFrame, ReportToolbar, AdminBadge } from "../crmCommon";
export function SetupPage() {
  const { role, adminEmail } = useCrmAccess();
  const [labels, setLabels] = useState<Record<string, string>>({
    targets: "Targets",
    forecast: "Forecast",
    purchaseOrders: "Purchase Orders",
    pipelines: "Pipelines",
    invoices: "Invoices",
    salesTeam: "Sales Team",
  });
  const [labelSaved, setLabelSaved] = useState(false);
  useEffect(() => {
    const stored = window.localStorage.getItem("medsales-structure-labels");
    if (!stored) return;
    try {
      const parsed = JSON.parse(stored) as Record<string, string>;
      setLabels((current) => ({ ...current, ...parsed }));
    } catch {
      window.localStorage.removeItem("medsales-structure-labels");
    }
  }, []);
  const saveLabels = () => {
    window.localStorage.setItem(
      "medsales-structure-labels",
      JSON.stringify(labels),
    );
    setLabelSaved(true);
  };
  const resetEntireData = () => {
    if (role !== "admin") return;
    if (
      !window.confirm(
        "Reset all CRM data to the workbook snapshot? This removes saved corrections from this browser.",
      )
    )
      return;
    [
      "medsales-targets",
      "medsales-forecast",
      "medsales-purchase-orders",
      "medsales-invoices",
      "medsales-team",
      "medsales-structure-labels",
    ].forEach((key) => window.localStorage.removeItem(key));
    window.dispatchEvent(
      new CustomEvent("navigate-tab", { detail: "dashboard" }),
    );
    window.setTimeout(() => window.location.reload(), 50);
  };
  const setupRows = [
    ["Pipeline stages", "Prospecting, Cold, Warm, Closed Won, Closed Lost"],
    ["PO statuses", "Pending, Approved, Shipped, Delivered, Cancelled"],
    ["Invoice statuses", "Draft, Sent, Overdue, Paid"],
    ["Team statuses", "Active, Setup"],
  ];
  return (
    <PageFrame>
      <SectionHeader
        title="Lists & setup"
        action={
          <ReportToolbar
            title="Lists & setup"
            headers={["List", "Values"]}
            rows={setupRows}
            fileName="medsales-setup"
          />
        }
      />
      <div className="crm-setup-grid">
        {[
          [
            "Pipeline stages",
            ["Prospecting", "Cold", "Warm", "Closed Won", "Closed Lost"],
          ],
          [
            "PO statuses",
            ["Pending", "Approved", "Shipped", "Delivered", "Cancelled"],
          ],
          ["Invoice statuses", ["Draft", "Sent", "Paid"]],
          ["Team statuses", ["Active", "Setup"]],
        ].map(([label, values]) => (
          <section className="crm-card" key={label as string}>
            <div className="crm-card-heading">
              <div>
                <h2 className="crm-card-title">{label as string}</h2>
                <p className="crm-card-subtitle">Source lookup list</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {(values as string[]).map((value) => (
                <StatusBadge key={value} status={value} />
              ))}
            </div>
          </section>
        ))}
      </div>
      <section className="crm-card mt-5">
        <div className="crm-card-heading">
          <div>
            <h2 className="crm-card-title">Workbook notes</h2>
            <p className="crm-card-subtitle">
              What this web console is carrying forward from Excel.
            </p>
          </div>
        </div>
        <div className="crm-note-list">
          <div>
            Sample values in the target, forecast, PO, and invoice rows are
            adapted from the attached MedSales concept.
          </div>
          <div>
            Seven setup placeholders are included to bring the team to 12 seats.
          </div>
          <div>
            Formula-driven values are represented as live client-side metrics
            for this read-only web snapshot.
          </div>
          <div>Last updated in source workbook: September 3, 2026.</div>
        </div>
      </section>
      {role === "admin" && (
        <section className="crm-card mt-5 crm-admin-panel">
          <div className="crm-card-heading">
            <div>
              <h2 className="crm-card-title">Admin controls</h2>
              <p className="crm-card-subtitle">
                Only the admin account can reset all saved data, delete rows, or
                rename structure labels.
              </p>
            </div>
            <AdminBadge />
          </div>
          <div className="crm-admin-email">
            Admin: {adminEmail || "albear.rizkalla@gmail.com"}
          </div>
          <div className="crm-structure-grid">
            {Object.entries(labels).map(([key, value]) => (
              <label key={key} className="crm-structure-field">
                <span>{key.replace(/([A-Z])/g, " $1")}</span>
                <Input
                  value={value}
                  onChange={(event) => {
                    setLabelSaved(false);
                    setLabels((current) => ({
                      ...current,
                      [key]: event.target.value,
                    }));
                  }}
                />
              </label>
            ))}
          </div>
          <div className="crm-admin-actions">
            <Button className="btn-blue" onClick={saveLabels}>
              Save structure names
            </Button>
            <Button className="crm-danger-button" onClick={resetEntireData}>
              Reset entire data
            </Button>
            {labelSaved && (
              <span className="crm-saved-note">Structure saved</span>
            )}
          </div>
        </section>
      )}
    </PageFrame>
  );
}

// --- UPA Contracts Page ---
