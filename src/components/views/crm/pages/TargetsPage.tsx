import { useState, useMemo, type FormEvent, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatCard, StatusBadge, EmptyState, useCrmAccess } from "../CrmShell";
import { useExchangeRates } from "@/contexts/ExchangeRatesContext";
import { useHighlightRow } from "@/hooks/useHighlightRow";
import { useFirebaseRows as useEditableRows } from "@/hooks/useFirebaseRows";
import {
  targets,
  deals,
  formatCurrency,
  formatCurrencyUSD,
  formatCurrencyEGP,
  type TargetRow,
  type InvoiceRow,
} from "@/data/crm";
import {
  PageFrame,
  RouteTableHeader,
  ReportToolbar,
  AddRecordPanel,
  DataTable,
  SortableHeader,
  TablePagination,
  EditableInput,
  AdminBadge,
  AdminDeleteButton,
  createRecordId,
  useTableSort,
  useTablePagination,
} from "../crmCommon";
export function TargetsPage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All statuses");
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({
    productLine: "",
    target: "",
    status: "On Track",
    currency: "EUR",
  });
  const { role } = useCrmAccess();
  const canEditTargets = role === "admin";
  const { eurToEgp = 54, usdToEgp = 50 } = useExchangeRates();

  const store = useEditableRows("medsales-targets", targets);
  const pipelineEUR = useEditableRows("medsales-forecast", deals);
  const pipelineUSD = useEditableRows("medsales-forecast-usd", []);
  const pipelineEGP = useEditableRows("medsales-forecast-egp", []);

  const invoiceEUR = useEditableRows<InvoiceRow>("medsales-invoices", []);
  const invoiceUSD = useEditableRows<InvoiceRow>("medsales-invoices-usd", []);
  const invoiceEGP = useEditableRows<InvoiceRow>("medsales-invoices-egp", []);
  useHighlightRow(store.rows);

  const getComputedAchieved = (productLine: string, targetCurrency: string = "EUR") => {
    if (!productLine || productLine === "To be assigned") return 0;
    
    // Collect deal codes associated with this productLine across all pipelines
    const allPipelineDeals = [...pipelineEUR.rows, ...pipelineUSD.rows, ...pipelineEGP.rows];
    const dealCodes = new Set(
      allPipelineDeals
        .filter(d => (d.productLine ?? d.product) === productLine)
        .map(d => d.code)
        .filter(Boolean)
    );

    // Sum matching invoices across EUR, USD, and EGP
    const calcFromInvoices = (invoices: InvoiceRow[], currency: "EUR" | "USD" | "EGP") => {
      return invoices
        .filter(inv => {
          // If invoice explicitly has productLine, match directly
          if (inv.productLine) return inv.productLine === productLine;
          // Otherwise match via related pipeline deal code
          return inv.code && dealCodes.has(inv.code);
        })
        .reduce((sum, inv) => {
          const invAmount = inv.amount || 0;
          if (currency === targetCurrency) return sum + invAmount;
          // Convert to target currency
          if (targetCurrency === "EGP") {
            const rate = currency === "USD" ? usdToEgp : eurToEgp;
            return sum + (invAmount * rate);
          }
          if (targetCurrency === "USD") {
            const toEgp = currency === "EUR" ? eurToEgp : 1;
            return sum + ((invAmount * toEgp) / (usdToEgp || 1));
          }
          // targetCurrency is EUR
          const toEgp = currency === "USD" ? usdToEgp : 1;
          return sum + ((invAmount * toEgp) / (eurToEgp || 1));
        }, 0);
    };

    return (
      calcFromInvoices(invoiceEUR.rows, "EUR") +
      calcFromInvoices(invoiceUSD.rows, "USD") +
      calcFromInvoices(invoiceEGP.rows, "EGP")
    );
  };

  const rows = store.rows.filter(
    (row) =>
      `${row.productLine ?? row.focus ?? ""} ${row.rep}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (filter === "All statuses" || row.status === filter),
  );

  const targetTotal = store.rows.reduce((sum, row) => sum + row.target, 0);
  const achievedTotal = store.rows.reduce((sum, row) => sum + getComputedAchieved(row.productLine ?? row.focus ?? "To be assigned", row.currency || "EUR"), 0);
  const targetAttainment = targetTotal ? achievedTotal / targetTotal : 0;

  const exportRows = store.rows.map((row) => {
    const productLine = row.productLine ?? row.focus ?? "To be assigned";
    const computedAchieved = getComputedAchieved(productLine, row.currency || "EUR");
    return [
      row.id,
      productLine,
      row.target,
      row.currency || "EUR",
      computedAchieved,
      `${row.target ? Math.round((computedAchieved / row.target) * 100) : 0}%`,
      row.status,
    ];
  });
  const addRecord = () => {
    if (!canEditTargets) {
      toast.error("Admin authorization required to add a target.");
      return;
    }
    if (!draft.productLine.trim()) {
      toast.error("Enter the product line before adding the target.");
      return;
    }
    store.addRow({
      id: createRecordId("REP", store.rows),
      rep: "—",
      region: "—",
      focus: draft.productLine.trim() || "To be assigned",
      productLine: draft.productLine.trim() || "To be assigned",
      target: Number(draft.target) || 0,
      achieved: 0,
      status: draft.status as TargetRow["status"],
      currency: (draft.currency as "EUR" | "USD" | "EGP") || "EUR",
    });
    setDraft({ productLine: "", target: "", status: "On Track", currency: "EUR" });
    setAdding(false);
    toast.success("Target record added. Save changes to keep it.");
  };
  const { sortedData, sortConfig, requestSort } = useTableSort(rows);
  const pagination = useTablePagination(sortedData, 20);
  return (
    <PageFrame>
      <RouteTableHeader
        title="Sales targets"
        search={search}
        setSearch={setSearch}
        filter={filter}
        setFilter={setFilter}
        filterOptions={["All statuses", "On Track", "At Risk", "Setup"]}
        action={
          <div className="crm-report-actions">
            {canEditTargets && (
              <Button
                className="btn-secondary"
                onClick={() => setAdding(true)}
              >
                + Add target
              </Button>
            )}
            <ReportToolbar
              title="Sales targets"
              headers={[
                "Target ID",
                "Product Line",
                "Target",
                "Currency",
                "Target (EGP)",
                "Achieved",
                "Achieved (EGP)",
                "Progress",
                "Status",
              ]}
              rows={exportRows}
              fileName="medsales-targets"
              editing={canEditTargets ? store.editing : undefined}
              onEdit={canEditTargets ? () => store.setEditing(true) : undefined}
              onSave={canEditTargets ? store.save : undefined}
              onReset={canEditTargets ? store.reset : undefined}
              saved={canEditTargets ? store.saved : undefined}
            />
          </div>
        }
      />
      {adding && canEditTargets && (
        <AddRecordPanel
          title="Add target record"
          fields={[
            { name: "productLine", label: "Product line", required: true },
            {
              name: "target",
              label: "Target",
              type: "number",
              min: 0,
              step: "any",
            },
            {
              name: "status",
              label: "Status",
              options: ["On Track", "Watch", "At Risk", "Setup"],
            },
            {
              name: "currency",
              label: "Currency",
              options: ["EUR", "USD", "EGP"],
            },
          ]}
          values={draft}
          onChange={(name, value) =>
            setDraft((current) => ({ ...current, [name]: value }))
          }
          onSubmit={addRecord}
          onCancel={() => setAdding(false)}
        />
      )}
      <div className="crm-stat-grid crm-stat-grid-3">
        <StatCard
          label="Annual target"
          value={formatCurrency(targetTotal, true)}
          helper={`Sum of Target column · ${formatCurrencyEGP(targetTotal * eurToEgp, true)}`}
          accent="navy"
        />
        <StatCard
          label="Achieved"
          value={formatCurrency(achievedTotal, true)}
          helper={`${Math.round(targetAttainment * 100)}% attainment · ${formatCurrencyEGP(achievedTotal * eurToEgp, true)}`}
          accent="teal"
        />
        <StatCard
          label="Gap to target"
          value={formatCurrency(targetTotal - achievedTotal, true)}
          helper={`Target minus Won deals · ${formatCurrencyEGP((targetTotal - achievedTotal) * eurToEgp, true)}`}
          accent="amber"
        />
      </div>
      <section style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", boxShadow: "var(--shadow-card)", overflow: "hidden" }}>
        <div style={{ padding: "10px 16px 8px", display: "flex", alignItems: "center", gap: 8, borderBottom: "1px solid var(--border)" }}><AdminBadge /></div>
        <DataTable editing={store.editing} loading={store.loading} pagination={<TablePagination {...pagination} onPageChange={pagination.setCurrentPage} />}>
          <thead>
            <tr>
              <SortableHeader label="Product Line" sortKey="productLine" sortConfig={sortConfig} requestSort={requestSort} />
              <th>Target</th>
              <th>Currency</th>
              <th>Target (EGP)</th>
              <th>Achieved</th>
              <th>Achieved (EGP)</th>
              <th>Progress</th>
              <SortableHeader label="Invoice Status" sortKey="invoiceStatus" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Shipping Status" sortKey="shippingStatus" sortConfig={sortConfig} requestSort={requestSort} />
              <th />
            </tr>
          </thead>
          <tbody>
            {pagination.pagedData.map((row) => {
              const originalIndex = store.rows.findIndex(
                (item) => item.id === row.id,
              );
              const productLine =
                row.productLine ?? row.focus ?? "To be assigned";
              const computedAchieved = getComputedAchieved(productLine, row.currency || "EUR");
              const pct = row.target
                ? Math.round((computedAchieved / row.target) * 100)
                : 0;
              return (
                <tr key={row.id} id={`row-${row.id}`}>
                  <td onDoubleClick={canEditTargets ? () => store.startEditingCell(`${row.id}-1`) : undefined}>
                    <div style={{ fontWeight: 600, color: "var(--text-heading)", fontSize: 14 }}>
                      {store.editingCell === `${row.id}-${1}` ? (
                        <EditableInput
                          value={productLine}
                          onChange={(value) =>
                            store.updateRow(originalIndex, {
                              productLine: value,
                            })
                          }
                        />
                      ) : (
                        productLine
                      )}
                    </div>
                  </td>
                  <td onDoubleClick={canEditTargets ? () => store.startEditingCell(`${row.id}-2`) : undefined}>
                    {store.editingCell === `${row.id}-${2}` ? (
                      <EditableInput
                        type="number"
                        value={row.target}
                        onChange={(value) =>
                          store.updateRow(originalIndex, {
                            target: Number(value) || 0,
                          })
                        }
                      />
                    ) : (
                      (row.currency === "USD" ? formatCurrencyUSD : row.currency === "EGP" ? formatCurrencyEGP : formatCurrency)(row.target, true)
                    )}
                  </td>
                  <td onDoubleClick={canEditTargets ? () => store.startEditingCell(`${row.id}-3`) : undefined}>
                    {store.editingCell === `${row.id}-${3}` ? (
                      <Select
                        value={row.currency || "EUR"}
                        onValueChange={(value) =>
                          store.updateRow(originalIndex, {
                            currency: value as "EUR" | "USD" | "EGP",
                          })
                        }
                      >
                        <SelectTrigger style={{ height: 32, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontSize: 13, background: "var(--surface)" }}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="EUR">EUR</SelectItem>
                          <SelectItem value="USD">USD</SelectItem>
                          <SelectItem value="EGP">EGP</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      row.currency || "EUR"
                    )}
                  </td>
                  <td>{formatCurrencyEGP(row.target * (row.currency === "USD" ? usdToEgp : row.currency === "EGP" ? 1 : eurToEgp), true)}</td>
                  <td>{(row.currency === "USD" ? formatCurrencyUSD : row.currency === "EGP" ? formatCurrencyEGP : formatCurrency)(computedAchieved, true)}</td>
                  <td>{formatCurrencyEGP(computedAchieved * (row.currency === "USD" ? usdToEgp : row.currency === "EGP" ? 1 : eurToEgp), true)}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="crm-progress">
                        <span style={{ width: `${Math.min(pct, 100)}%` }} />
                      </div>
                      <span className="text-[11px] font-semibold text-[#627089]">
                        {pct}%
                      </span>
                    </div>
                  </td>
                  <td onDoubleClick={canEditTargets ? () => store.startEditingCell(`${row.id}-5`) : undefined}>
                    {store.editingCell === `${row.id}-${5}` ? (
                      <Select
                        value={row.status}
                        onValueChange={(value) =>
                          store.updateRow(originalIndex, {
                            status: value as TargetRow["status"],
                          })
                        }
                      >
                        <SelectTrigger style={{ height: 32, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontSize: 13, background: "var(--surface)" }}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {["On Track", "Watch", "At Risk", "Setup"].map(
                            (value) => (
                              <SelectItem key={value} value={value}>
                                {value}
                              </SelectItem>
                            ),
                          )}
                        </SelectContent>
                      </Select>
                    ) : (
                      <StatusBadge status={row.status} />
                    )}
                  </td>
                  <td>
                    <AdminDeleteButton
                      onDelete={() => store.deleteRow(originalIndex)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
        {rows.length === 0 && (
          <EmptyState
            title="No target records found"
            detail="Try a different search or status filter."
          />
        )}
      </section>
    </PageFrame>
  );
}

