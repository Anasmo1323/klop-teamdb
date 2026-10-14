import { useState, useMemo, type FormEvent, type ReactNode } from "react";
import { MoreHorizontal, Trash2 } from "lucide-react";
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
import { StatCard, StatusBadge, EmptyState, ReportActions } from "../CrmShell";
import { useFirebaseRows as useEditableRows } from "@/hooks/useFirebaseRows";
import { useHighlightRow } from "@/hooks/useHighlightRow";
import {
  upaContracts,
  targets,
  formatCurrency,
  formatCurrencyUSD,
  formatCurrencyEGP,
  formatDate,
  type UpaContractRow,
  type TargetRow,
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
export function UpaContractsPage() {
  const store = useEditableRows<UpaContractRow>("upa-contracts", upaContracts);
  const targetStore = useEditableRows<TargetRow>("medsales-targets", targets);
  useHighlightRow(store.rows);

  // Derive unique supplier names from live Targets tab product lines
  const upaSuppliers = useMemo(() => {
    const lines = [...new Set(
      targetStore.rows
        .map(r => r.productLine ?? r.focus)
        .filter(Boolean)
    )] as string[];
    return lines.length > 0 ? lines : ["KLS Martin"];
  }, [targetStore.rows]);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All statuses");
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({
    customerName: "",
    supplier: "KLS Martin",
    contractValue: "",
    commissionPct: "0.09",
    expectedCollectionPeriod: "",
    status: "Pending" as UpaContractRow["status"],
  });

  const upaStatuses: UpaContractRow["status"][] = [
    "Pending",
    "In Progress",
    "Signed",
    "Delivered",
    "Delivered and Payment Received",
  ];

  const totalContractValue = store.rows.reduce((s, r) => s + r.contractValue, 0);
  const totalCommission = store.rows.reduce((s, r) => s + r.commissionValue, 0);
  const paidRows = store.rows.filter(r => r.status === "Delivered and Payment Received");
  const collectedCommission = paidRows.reduce((s, r) => s + r.commissionValue, 0);
  const pendingCommission = totalCommission - collectedCommission;
  const contractCount = store.rows.length;

  const rows = store.rows.filter(
    (r) =>
      ((r.customerName || "") + (r.supplier || "") + (r.id || "")).toLowerCase().includes(search.toLowerCase()) &&
      (filter === "All statuses" || r.status === filter),
  );

  const exportRows = store.rows.map((r) => [
    r.id, r.customerName, r.supplier, r.contractValue,
    `${Math.round(r.commissionPct * 100)}%`,
    r.expectedCollectionPeriod, r.commissionValue, r.status,
  ]);

  const addRecord = () => {
    if (!draft.customerName.trim()) {
      toast.error("Enter the customer name before adding.");
      return;
    }
    const contractValue = Number(draft.contractValue) || 0;
    const commissionPct = Number(draft.commissionPct) || 0;
    store.addRow({
      id: createRecordId("UPA", store.rows),
      customerName: draft.customerName.trim(),
      supplier: draft.supplier.trim(),
      contractValue,
      commissionPct,
      expectedCollectionPeriod: draft.expectedCollectionPeriod,
      commissionValue: contractValue * commissionPct,
      status: draft.status,
    });
    setDraft({ customerName: "", supplier: "KLS Martin", contractValue: "", commissionPct: "0.09", expectedCollectionPeriod: "", status: "Pending" });
    setAdding(false);
    toast.success("Contract added. Save changes to keep it.");
  };

  const { sortedData, sortConfig, requestSort } = useTableSort(rows);
  const pagination = useTablePagination(sortedData, 20);

  return (
    <PageFrame>
      <RouteTableHeader
        title="UPA Contracts"
        search={search}
        setSearch={setSearch}
        filter={filter}
        setFilter={setFilter}
        filterOptions={["All statuses", ...upaStatuses]}
        action={
          <div className="crm-report-actions">
            <Button className="btn-secondary" onClick={() => setAdding(true)}>+ Add contract</Button>
            <ReportActions
              title="UPA External Contracts for KLS Martin 2026"
              headers={["ID", "Customer Name", "Supplier", "Contract Value", "Commission %", "Collection Period", "Commission Value", "Status"]}
              rows={exportRows}
              fileName="upa-contracts"
              editing={store.editing}
              onEdit={() => store.setEditing(true)}
              onSave={() => store.save()}
              onReset={() => store.reset()}
              saved={store.saved}
            />
          </div>
        }
      />

      <div className="crm-stat-grid crm-stat-grid-4">
        <StatCard
          label="Total contract value"
          value={formatCurrency(totalContractValue, true)}
          helper={`${contractCount} contracts`}
          accent="navy"
        />
        <StatCard
          label="Total commission"
          value={formatCurrency(totalCommission, true)}
          helper={`${Math.round((totalCommission / (totalContractValue || 1)) * 100)}% avg rate`}
          accent="teal"
        />
        <StatCard
          label="Commission collected"
          value={formatCurrency(collectedCommission, true)}
          helper={`${paidRows.length} contracts paid`}
          accent="teal"
        />
        <StatCard
          label="Commission pending"
          value={formatCurrency(pendingCommission, true)}
          helper={`${store.rows.length - paidRows.length} contracts outstanding`}
          accent="rose"
        />
      </div>

      {adding && (
        <section className="crm-card mt-4">
          <div className="crm-card-heading">
            <h2 className="crm-card-title">New contract</h2>
          </div>
          <div className="crm-form-grid">
            <label className="crm-field">
              <span>Customer name *</span>
              <Input value={draft.customerName} onChange={(e) => setDraft(p => ({ ...p, customerName: e.target.value }))} placeholder="Customer name" />
            </label>
            <label className="crm-field">
              <span>Supplier</span>
              <Select value={draft.supplier} onValueChange={(v) => setDraft(p => ({ ...p, supplier: v }))}>
                <SelectTrigger style={{ height: 36, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontSize: 13, background: "var(--surface)" }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {upaSuppliers.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </label>
            <label className="crm-field">
              <span>Contract value (EUR)</span>
              <Input type="number" value={draft.contractValue} onChange={(e) => setDraft(p => ({ ...p, contractValue: e.target.value }))} placeholder="0.000" />
            </label>
            <label className="crm-field">
              <span>Commission %</span>
              <Input type="number" value={draft.commissionPct} step="0.01" onChange={(e) => setDraft(p => ({ ...p, commissionPct: e.target.value }))} placeholder="0.09" />
            </label>
            <label className="crm-field">
              <span>Expected collection period</span>
              <Input type="date" value={draft.expectedCollectionPeriod} onChange={(e) => setDraft(p => ({ ...p, expectedCollectionPeriod: e.target.value }))} />
            </label>
            <label className="crm-field">
              <span>Status</span>
              <Select value={draft.status} onValueChange={(v) => setDraft(p => ({ ...p, status: v as UpaContractRow["status"] }))}>
                <SelectTrigger style={{ height: 36, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontSize: 13, background: "var(--surface)" }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {upaStatuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </label>
          </div>
          <div className="flex gap-2 mt-3">
            <Button className="btn-blue" onClick={addRecord}>Add</Button>
            <Button className="btn-secondary" onClick={() => setAdding(false)}>Cancel</Button>
          </div>
        </section>
      )}

      <section className="crm-card mt-4">
        <DataTable editing={store.editing} loading={store.loading} pagination={<TablePagination {...pagination} onPageChange={pagination.setCurrentPage} />}>
          <thead>
            <tr>
              <SortableHeader label="ID" sortKey="id" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Customer name" sortKey="customerName" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Supplier" sortKey="supplier" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Contract value" sortKey="contractValue" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Commission %" sortKey="commissionPct" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Collection period" sortKey="expectedCollectionPeriod" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Commission value" sortKey="commissionValue" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Status" sortKey="status" sortConfig={sortConfig} requestSort={requestSort} />
              <th />
            </tr>
          </thead>
          <tbody>
            {sortedData.length === 0 ? (
              <tr><td colSpan={9}><EmptyState title="No contracts" detail="Add a contract or adjust your search." /></td></tr>
            ) : pagination.pagedData.map((row) => {
              const originalIndex = store.rows.findIndex(r => r.id === row.id);
              return (
                <tr key={row.id} id={`row-${row.id}`}>
                  <td style={{ fontWeight: 600, color: "var(--text-heading)", fontSize: 13 }}>{row.id}</td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-cname`)}>
                    {store.editingCell === `${row.id}-cname` ? (
                      <Input autoFocus value={row.customerName}
                        onChange={(e) => store.updateRow(originalIndex, { customerName: e.target.value })}
                        onBlur={() => store.startEditingCell("")} style={{ height: 28, fontSize: 13 }} />
                    ) : row.customerName}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-supp`)}>
                    {store.editingCell === `${row.id}-supp` ? (
                      <Select value={row.supplier} onValueChange={(v) => { store.updateRow(originalIndex, { supplier: v }); store.startEditingCell(""); }}>
                        <SelectTrigger style={{ height: 32, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontSize: 13, background: "var(--surface)" }}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {upaSuppliers.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    ) : row.supplier}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-cv`)}>
                    {store.editingCell === `${row.id}-cv` ? (
                      <Input autoFocus type="number" value={row.contractValue}
                        onChange={(e) => {
                          const cv = Number(e.target.value) || 0;
                          store.updateRow(originalIndex, { contractValue: cv, commissionValue: cv * row.commissionPct });
                        }}
                        onBlur={() => store.startEditingCell("")} style={{ height: 28, fontSize: 13 }} />
                    ) : formatCurrency(row.contractValue)}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-pct`)}>
                    {store.editingCell === `${row.id}-pct` ? (
                      <Input autoFocus type="number" step="0.01" value={row.commissionPct}
                        onChange={(e) => {
                          const pct = Number(e.target.value) || 0;
                          store.updateRow(originalIndex, { commissionPct: pct, commissionValue: row.contractValue * pct });
                        }}
                        onBlur={() => store.startEditingCell("")} style={{ height: 28, fontSize: 13 }} />
                    ) : `${Math.round(row.commissionPct * 100)}%`}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-ecp`)}>
                    {store.editingCell === `${row.id}-ecp` ? (
                      <Input autoFocus type="date" value={row.expectedCollectionPeriod}
                        onChange={(e) => store.updateRow(originalIndex, { expectedCollectionPeriod: e.target.value })}
                        onBlur={() => store.startEditingCell("")} style={{ height: 28, fontSize: 13 }} />
                    ) : (row.expectedCollectionPeriod ? formatDate(row.expectedCollectionPeriod) : <span style={{ color: "#b0bac8" }}>-</span>)}
                  </td>
                  <td style={{ fontWeight: 600 }}>{formatCurrency(row.commissionValue)}</td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-status`)}>
                    {store.editingCell === `${row.id}-status` ? (
                      <Select value={row.status} onValueChange={(v) => store.updateRow(originalIndex, { status: v as UpaContractRow["status"] })}>
                        <SelectTrigger style={{ height: 32, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontSize: 13, background: "var(--surface)" }}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {upaStatuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    ) : <StatusBadge status={row.status} />}
                  </td>
                  <td>
                    <button className="crm-icon-btn" title="Delete" onClick={() => store.deleteRow(originalIndex)}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr style={{ background: "var(--surface-2)", fontWeight: 700 }}>
              <td colSpan={3} style={{ paddingLeft: 12, color: "var(--text-muted)", fontSize: 12 }}>TOTALS</td>
              <td>{formatCurrency(store.rows.reduce((s, r) => s + r.contractValue, 0))}</td>
              <td /><td />
              <td>{formatCurrency(store.rows.reduce((s, r) => s + r.commissionValue, 0))}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </DataTable>
      </section>
    </PageFrame>
  );
}




