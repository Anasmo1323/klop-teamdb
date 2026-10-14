import React, { useState, useMemo, useRef, useEffect, type FormEvent, type ReactNode } from "react";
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
import { StatCard, StatusBadge } from "../CrmShell";
import { useFirebaseRows as useEditableRows } from "@/hooks/useFirebaseRows";
import { useHighlightRow } from "@/hooks/useHighlightRow";
import {
  invoices,
  invoicesEGP,
  formatCurrency,
  formatCurrencyUSD,
  formatCurrencyEGP,
  formatDate,
  type InvoiceRow,
} from "@/data/crm";
import { db } from "@/firebase";
import { doc, updateDoc, collection, query, where, getDocs } from "firebase/firestore";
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
  formatCode,
  useTableSort,
  useTablePagination,
  ProductLineDivider,
} from "../crmCommon";

export function InvoicesPage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All statuses");
  const [adding, setAdding] = useState(false);
  const [invMode, setInvMode] = useState<"EUR" | "USD" | "EGP">(() => {
    return (localStorage.getItem("medsales_inv_mode") as "EUR" | "USD" | "EGP") || "EUR";
  });
  const handleSetInvMode = (val: "EUR" | "USD" | "EGP") => {
    setInvMode(val);
    localStorage.setItem("medsales_inv_mode", val);
  };
  const invFormatter = invMode === "EUR" ? formatCurrency : invMode === "USD" ? formatCurrencyUSD : formatCurrencyEGP;
  const [draft, setDraft] = useState<Record<string, string>>({
    code: "",
    productLine: "",
    invoiceNumber: "",
    client: "",
    po: "—",
    amount: "",
    downPayment: "",
    status: "Draft",
    issueDate: "",
    dueDate: "",
    daysOverdue: "0",
    followUp: "",
  });

  const handleJumpToPO = async (code?: string) => {
    if (!code) return;
    try {
      const poCollection = invMode === "EUR" ? "medsales-purchase-orders" : invMode === "USD" ? "medsales-purchase-orders-usd" : "medsales-purchase-orders-egp";
      const clean = code.replace(/^(PO-|IN-|PL-)/i, "");
      const poQuery = query(collection(db, poCollection), where("code", "in", [code, clean, `PO-${clean}`]));
      const poDocs = await getDocs(poQuery);
      if (!poDocs.empty) {
        sessionStorage.setItem('highlightRow', poDocs.docs[0].id);
      }
    } catch (e) {
      console.error(e);
    }
    window.dispatchEvent(new CustomEvent("navigate-tab", { detail: "orders" }));
  };
  const store = useEditableRows<InvoiceRow>(
    invMode === "EUR" ? "medsales-invoices" : invMode === "USD" ? "medsales-invoices-usd" : "medsales-invoices-egp",
    invMode === "EGP" ? invoicesEGP : []
  );
  const targetStore = useEditableRows("medsales-targets", []);

  let productLineOptions = Array.from(new Set(targetStore.rows.map((r: any) => r.productLine).filter(Boolean))) as string[];
  if (productLineOptions.length === 0) {
    productLineOptions = ["KLS Martin", "OperaMed", "Diagon", "Other"];
  }

  useEffect(() => {
    if (store.editing || store.loading || !store.rows.length) return;

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    Promise.all(
      store.rows.map(async (row) => {
        if (!row.id) return;
        let newStatus = row.invoiceStatus;
        let newDays = row.daysOverdue;
        const down = row.downPayment ?? 0;

        if (down > 0 && down >= row.amount && row.amount > 0) {
          newStatus = "Paid";
          newDays = 0;
        } else {
          if (row.dueDate && newStatus !== "Paid") {
            const due = new Date(row.dueDate);
            due.setHours(0, 0, 0, 0);
            const diffTime = now.getTime() - due.getTime();
            const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

            if (diffDays > 0) {
              newStatus = "Overdue";
              newDays = diffDays;
            } else {
              newDays = 0;
              if (down > 0 && down < row.amount) {
                newStatus = "Downpayment";
              } else if (newStatus === "Overdue" || newStatus === "Downpayment") {
                newStatus = "Issued";
              }
            }
          }
        }

        if (row.invoiceStatus !== newStatus || row.daysOverdue !== newDays) {
          const invCol =
            invMode === "EUR"
              ? "medsales-invoices"
              : invMode === "USD"
              ? "medsales-invoices-usd"
              : "medsales-invoices-egp";
          await updateDoc(doc(db, invCol, row.id), {
            invoiceStatus: newStatus,
            daysOverdue: newDays,
          });
        }
      })
    ).catch(console.error);
  }, [store.rows, store.editing, store.loading, invMode]);


  useHighlightRow(store.rows);

  const rows = store.rows.filter(
    (row) =>
      ((row.client || "") + (row.id || "") + (row.code || "") + (row.invoiceNumber || "") + (row.productLine || "")).toLowerCase().includes(search.toLowerCase()) &&
      (filter === "All statuses" || row.invoiceStatus === filter),
  );
  const exportRows = store.rows.map((row) => [
    formatCode("PO", row.code),
    row.invoiceNumber ?? "",
    row.productLine ?? "",
    row.client,
    row.amount,
    row.downPayment ?? 0,
    row.invoiceStatus,
    row.issueDate,
    row.dueDate,
    row.daysOverdue,
    row.followUp,
  ]);
  const addRecord = () => {
    const finalInvoiceStatus = (draft.invoiceStatus || "").trim() || "Issued";
    const finalShippingStatus = (draft.shippingStatus || "").trim() || "In stock";
    store.addRow({
      id: createRecordId("INV", store.rows),
      code: draft.code?.trim() || undefined,
      productLine: draft.productLine?.trim() || undefined,
      invoiceNumber: draft.invoiceNumber?.trim() || undefined,
      client: draft.client.trim(),
      amount: Number(draft.amount) || 0,
      downPayment: Number(draft.downPayment) || 0,
      invoiceStatus: finalInvoiceStatus as InvoiceRow["invoiceStatus"],
      shippingStatus: finalShippingStatus as InvoiceRow["shippingStatus"],
      issueDate: draft.issueDate,
      dueDate: draft.dueDate,
      daysOverdue: Number(draft.daysOverdue) || 0,
      followUp: draft.followUp.trim(),
    });
    setDraft({
      code: "",
      productLine: "",
      invoiceNumber: "",
      client: "",
      amount: "",
      downPayment: "",
      status: "Draft",
      issueDate: "",
      dueDate: "",
      daysOverdue: "0",
      followUp: "",
    });
    setAdding(false);
    toast.success("Invoice added. Save changes to keep it.");
  };
  const { sortedData, sortConfig, requestSort } = useTableSort(rows);
  const pagination = useTablePagination(sortedData, 20);
  return (
    <PageFrame>
      <RouteTableHeader
        title={`Invoices (${invMode})`}
        search={search}
        setSearch={setSearch}
        filter={filter}
        setFilter={setFilter}
        filterOptions={["All statuses", "Issued", "Paid", "Downpayment", "Overdue"]}
        action={
          <div className="crm-report-actions">
            <Select value={invMode} onValueChange={(val: any) => handleSetInvMode(val)}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="EUR">EUR</SelectItem>
                <SelectItem value="USD">USD</SelectItem>
                <SelectItem value="EGP">EGP</SelectItem>
              </SelectContent>
            </Select>
            <Button
              className="btn-secondary"
              onClick={() => setAdding(true)}
            >
              + Add invoice
            </Button>
            <ReportToolbar
              title="Invoices"
              headers={[
                "REF",
                "Invoice Number",
                "Product line",
                "Client",
                "Amount",
                "Down payment",
                "Status",
                "Invoice date",
                "Due date",
                "Days overdue",
                "Follow-up",
              ]}
              rows={exportRows}
              fileName={invMode === "EUR" ? "medsales-invoices" : invMode === "USD" ? "medsales-invoices-usd" : "medsales-invoices-egp"}
              editing={store.editing}
              onEdit={() => store.setEditing(true)}
              onSave={store.save}
              onReset={store.reset}
              saved={store.saved}
            />
          </div>
        }
      />

      {adding && (
        <AddRecordPanel
          title="Add invoice"
          fields={[
            { name: "productLine", label: "Product line", options: productLineOptions, required: true },
            { name: "invoiceNumber", label: "Invoice Number", required: false },
            { name: "client", label: "Client", required: true },
            { name: "amount", label: "Amount", type: "number", min: 0, step: "any", required: true },
            { name: "downPayment", label: "Down payment", type: "number", min: 0, step: 1, required: false },
            { name: "invoiceStatus", label: "Invoice Status", options: ["Issued", "Downpayment", "Paid"] },
            { name: "shippingStatus", label: "Shipping Status", options: ["In stock", "Contacted supplier", "Shipped", "Delivered to client"] },
            { name: "issueDate", label: "Invoice date", type: "date", required: true },
            { name: "dueDate", label: "Due date", type: "date", required: false },
            { name: "daysOverdue", label: "Days overdue", type: "number", min: 0, step: 1, required: false },
            { name: "followUp", label: "Follow-up", required: false },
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
          label="Total Issued Invoices"
          value={invFormatter(store.rows.reduce((sum, r) => sum + r.amount, 0), true)}
          helper={`${store.rows.length} invoices`}
          accent="navy"
        />
        <StatCard
          label="Total Revenue"
          value={invFormatter(store.rows.filter(r => r.invoiceStatus === "Paid" || r.invoiceStatus === "Downpayment").reduce((sum, r) => sum + (r.invoiceStatus === "Downpayment" ? (r.downPayment || 0) : r.amount), 0), true)}
          helper={`${store.rows.reduce((sum, r) => sum + r.amount, 0) > 0 ? Math.round((store.rows.filter(r => r.invoiceStatus === "Paid" || r.invoiceStatus === "Downpayment").reduce((sum, r) => sum + (r.invoiceStatus === "Downpayment" ? (r.downPayment || 0) : r.amount), 0) / store.rows.reduce((sum, r) => sum + r.amount, 0)) * 100) : 0}% collected`}
          accent="teal"
        />
        <StatCard
          label="Total Overdue"
          value={invFormatter(store.rows.filter(r => r.invoiceStatus === "Overdue" || (Number(r.daysOverdue) > 0 && r.invoiceStatus !== "Paid")).reduce((sum, r) => sum + r.amount, 0), true)}
          helper="Past due date"
          accent="rose"
        />
      </div>
      <section style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", boxShadow: "var(--shadow-card)", overflow: "hidden" }}>
        <div style={{ padding: "10px 16px 8px", display: "flex", alignItems: "center", gap: 8, borderBottom: "1px solid var(--border)" }}><AdminBadge /></div>
        <DataTable editing={store.editing} loading={store.loading} pagination={<TablePagination {...pagination} onPageChange={pagination.setCurrentPage} />}>
          <thead>
            <tr>
              <SortableHeader label="REF" sortKey="code" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Invoice Number" sortKey="invoiceNumber" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Product Line" sortKey="productLine" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Client" sortKey="client" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Amount" sortKey="amount" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Down payment" sortKey="downPayment" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Status" sortKey="invoiceStatus" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Due date" sortKey="dueDate" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Days overdue" sortKey="daysOverdue" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Follow-up" sortKey="followUp" sortConfig={sortConfig} requestSort={requestSort} />
              <th />
            </tr>
          </thead>
          <tbody>
            {pagination.pagedData.map((row, idx, arr) => {
              const originalIndex = store.rows.findIndex(
                (item) => item.id === row.id,
              );
              const currentLine = row.productLine || "General";
              const prevLine = idx > 0 ? (arr[idx - 1].productLine || "General") : null;
              const isFirstInGroup = currentLine !== prevLine;

              const groupItems = arr.filter(r => (r.productLine || "General") === currentLine);
              const groupSum = groupItems.reduce((acc, r) => acc + (r.amount || 0), 0);

              let computedDaysOverdue = row.daysOverdue;
              if (store.editing && row.dueDate) {
                const now = new Date();
                now.setHours(0, 0, 0, 0);
                const due = new Date(row.dueDate);
                due.setHours(0, 0, 0, 0);
                const diffTime = now.getTime() - due.getTime();
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                computedDaysOverdue = diffDays > 0 ? diffDays : 0;
              }
              const overdueCell =
                computedDaysOverdue > 0 ? (
                  <span className="text-[#c55a66] font-semibold">
                    {computedDaysOverdue} days
                  </span>
                ) : (
                  "—"
                );
              return (
                <React.Fragment key={row.id}>
                  {isFirstInGroup && (
                    <ProductLineDivider
                      productLine={currentLine}
                      colSpan={11}
                      count={groupItems.length}
                      totalAmount={invFormatter(groupSum, true)}
                    />
                  )}
                  <tr id={`row-${row.id}`}>
                    <td onDoubleClick={() => store.startEditingCell(`${row.id}-1`)}>
                      {store.editingCell === `${row.id}-${1}` ? (
                        <EditableInput
                          value={row.code ?? ""}
                          onChange={(value) =>
                            store.updateRow(originalIndex, { code: value })
                          }
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleJumpToPO(row.code)}
                          className="font-semibold text-primary hover:underline hover:text-blue-700 text-left"
                          title="Click to view related Purchase Order (double click to edit code)"
                        >
                          {formatCode("PO", row.code)}
                        </button>
                      )}
                    </td>
                    <td onDoubleClick={() => store.startEditingCell(`${row.id}-invNum`)}>
                      {store.editingCell === `${row.id}-invNum` ? (
                        <EditableInput
                          value={row.invoiceNumber ?? ""}
                          onChange={(value) =>
                            store.updateRow(originalIndex, { invoiceNumber: value })
                          }
                        />
                      ) : (
                        <span className="font-medium text-slate-800">
                          {row.invoiceNumber || <span className="text-slate-400">—</span>}
                        </span>
                      )}
                    </td>
                    <td onDoubleClick={() => store.startEditingCell(`${row.id}-line`)}>
                      {store.editingCell === `${row.id}-line` ? (
                        <Select
                          value={row.productLine || ""}
                          onValueChange={(value) =>
                            store.updateRow(originalIndex, { productLine: value })
                          }
                        >
                          <SelectTrigger style={{ height: 32, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontSize: 13, background: "var(--surface)" }}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {productLineOptions.map((value) => (
                              <SelectItem key={value} value={value}>
                                {value}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="font-medium text-slate-800">
                          {row.productLine || <span className="text-slate-400">—</span>}
                        </span>
                      )}
                    </td>
                    <td onDoubleClick={() => store.startEditingCell(`${row.id}-2`)}>
                      {store.editingCell === `${row.id}-${2}` ? (
                        <EditableInput
                          value={row.client}
                          onChange={(value) =>
                            store.updateRow(originalIndex, { client: value })
                          }
                        />
                      ) : (
                        row.client
                      )}
                    </td>
                    <td onDoubleClick={() => store.startEditingCell(`${row.id}-4`)}>
                      {store.editingCell === `${row.id}-${4}` ? (
                        <EditableInput
                          type="number"
                          value={row.amount}
                          onChange={(value) =>
                            store.updateRow(originalIndex, {
                              amount: Number(value) || 0,
                            })
                          }
                        />
                      ) : (
                        invFormatter(row.amount, true)
                      )}
                    </td>
                    <td onDoubleClick={() => store.startEditingCell(`${row.id}-5`)}>
                      {store.editingCell === `${row.id}-${5}` ? (
                        <EditableInput
                          type="number"
                          value={row.downPayment ?? 0}
                          onChange={(value) =>
                            store.updateRow(originalIndex, {
                              downPayment: Number(value) || 0,
                            })
                          }
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                          <span>{invFormatter(row.downPayment ?? 0, true)}</span>
                          <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                            {row.amount > 0 ? Math.round(((row.downPayment ?? 0) / row.amount) * 100) : 0}%
                          </span>
                        </div>
                      )}
                    </td>
                    <td onDoubleClick={() => store.startEditingCell(`${row.id}-6`)}>
                      {store.editingCell === `${row.id}-${6}` ? (
                        <Select
                          value={row.invoiceStatus}
                          onValueChange={(value) =>
                            store.updateRow(originalIndex, {
                              invoiceStatus: value as InvoiceRow["invoiceStatus"],
                            })
                          }
                        >
                          <SelectTrigger style={{ height: 32, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontSize: 13, background: "var(--surface)" }}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {["Issued", "Downpayment", "Paid"].map((value) => (
                              <SelectItem key={value} value={value}>
                                {value}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <StatusBadge status={row.invoiceStatus} />
                      )}
                    </td>
                    <td onDoubleClick={() => store.startEditingCell(`${row.id}-7`)}>
                      {store.editingCell === `${row.id}-${7}` ? (
                        <EditableInput
                          type="date"
                          value={row.dueDate}
                          onChange={(value) =>
                            store.updateRow(originalIndex, { dueDate: value })
                          }
                        />
                      ) : (
                        formatDate(row.dueDate)
                      )}
                    </td>
                    <td>
                      {overdueCell}
                    </td>
                    <td onDoubleClick={() => store.startEditingCell(`${row.id}-9`)}>
                      {store.editingCell === `${row.id}-${9}` ? (
                        <EditableInput
                          value={row.followUp}
                          onChange={(value) =>
                            store.updateRow(originalIndex, { followUp: value })
                          }
                        />
                      ) : (
                        row.followUp
                      )}
                    </td>
                    <td>
                      <AdminDeleteButton
                        onDelete={() => store.deleteRow(originalIndex)}
                      />
                    </td>
                  </tr>
                </React.Fragment>
              );
            })}
          </tbody>
        </DataTable>
      </section>
    </PageFrame>
  );
}

