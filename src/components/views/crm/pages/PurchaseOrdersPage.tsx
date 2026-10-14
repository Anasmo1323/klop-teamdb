import React, { useState, useMemo, useRef, useEffect, type FormEvent, type ReactNode } from "react";
import { MoreHorizontal, Check, ReceiptText } from "lucide-react";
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
  purchaseOrders,
  formatCurrency,
  formatCurrencyUSD,
  formatCurrencyEGP,
  formatDate,
  type PurchaseOrderRow,
  type InvoiceRow,
} from "@/data/crm";
import { db } from "@/firebase";
import { collection, query, where, getDocs, doc, setDoc, updateDoc } from "firebase/firestore";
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
  toLocalISO,
  useTableSort,
  useTablePagination,
  ProductLineDivider,
} from "../crmCommon";
export function PurchaseOrdersPage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All statuses");
  const [adding, setAdding] = useState(false);
  const [poMode, setPoMode] = useState<"EUR" | "USD" | "EGP">(() => {
    return (localStorage.getItem("medsales_po_mode") as "EUR" | "USD" | "EGP") || "EUR";
  });
  const handleSetPoMode = (val: "EUR" | "USD" | "EGP") => {
    setPoMode(val);
    localStorage.setItem("medsales_po_mode", val);
  };
  const poFormatter = poMode === "EUR" ? formatCurrency : poMode === "USD" ? formatCurrencyUSD : formatCurrencyEGP;
  const [draft, setDraft] = useState<Record<string, string>>({
    code: "",
    poNumber: "",
    productLine: "",
    client: "",
    amount: "",
    status: "Pending",
    orderDate: "",
    deliveryDate: "",
    followUp: "",
  });

  const handleConvertToInvoice = async (po: PurchaseOrderRow) => {
    try {
      if (po.code) {
        const invQuery = query(collection(db, "medsales-invoices"), where("code", "==", po.code));
        const invDocs = await getDocs(invQuery);
        if (!invDocs.empty) {
          const existingInv = invDocs.docs[0];
          toast.success("This Purchase Order is already converted to an Invoice.");
          sessionStorage.setItem('highlightRow', existingInv.id);
          window.dispatchEvent(new CustomEvent("navigate-tab", { detail: "invoices" }));
          return;
        }
      }

      const newId = `INV-${Date.now().toString().slice(-4)}`;
      const newInvoice: InvoiceRow = {
        code: po.code,
        id: newId,
        productLine: po.productLine,
        client: po.client,
        amount: po.amount,
        invoiceStatus: "Issued",
        shippingStatus: "In stock",
        issueDate: new Date().toISOString().split('T')[0],
        dueDate: "",
        daysOverdue: 0,
        followUp: po.followUp || "From PO",
      };
      await setDoc(doc(db, "medsales-invoices", newId), newInvoice);
      await updateDoc(doc(db, "medsales-purchase-orders", po.id), {
        status: "Invoiced"
      });
      toast.success("Converted to Invoice successfully.");
    } catch (e: any) {
      toast.error("Error converting to Invoice: " + e.message);
    }
  };
  const store = useEditableRows<PurchaseOrderRow>(poMode === "EUR" ? "medsales-purchase-orders" : poMode === "USD" ? "medsales-purchase-orders-usd" : "medsales-purchase-orders-egp", []);
  const targetStore = useEditableRows("medsales-targets", []);
  useHighlightRow(store.rows);

  let productLineOptions = Array.from(new Set(targetStore.rows.map((r: any) => r.productLine).filter(Boolean))) as string[];
  if (productLineOptions.length === 0) {
    productLineOptions = ["KLS Martin", "OperaMed", "Diagon", "Other"];
  }

  const rows = store.rows.filter(
    (row) =>
      ((row.client || "") + (row.id || "") + (row.code || "") + (row.poNumber || "") + (row.productLine || "")).toLowerCase().includes(search.toLowerCase()) &&
      (filter === "All statuses" || row.status === filter),
  );
  const exportRows = store.rows.map((row) => [
    formatCode("PO", row.code),
    row.poNumber ?? "",
    row.productLine ?? "",
    row.client,
    row.amount,
    row.status,
    row.orderDate,
    row.deliveryDate,
    row.followUp,
  ]);
  const addRecord = () => {
    const finalStatus = draft.status.trim() || "Pending";
    store.addRow({
      id: createRecordId("PO", store.rows),
      code: draft.code?.trim() || undefined,
      poNumber: draft.poNumber?.trim() || undefined,
      productLine: draft.productLine.trim() || undefined,
      client: draft.client.trim(),
      amount: Number(draft.amount) || 0,
      status: finalStatus as PurchaseOrderRow["status"],
      orderDate: draft.orderDate,
      deliveryDate: draft.deliveryDate,
      followUp: draft.followUp.trim(),
    });
    setDraft({
      code: "",
      poNumber: "",
      productLine: "",
      client: "",
      amount: "",
      status: "Pending",
      orderDate: "",
      deliveryDate: "",
      followUp: "",
    });
    setAdding(false);
    toast.success("Purchase order added. Save changes to keep it.");
  };
  const { sortedData, sortConfig, requestSort } = useTableSort(rows);
  const pagination = useTablePagination(sortedData, 20);
  return (
    <PageFrame>
      <RouteTableHeader
        title={`Purchase orders (${poMode})`}
        search={search}
        setSearch={setSearch}
        filter={filter}
        setFilter={setFilter}
        filterOptions={["All statuses", "Pending", "Approved", "Shipped", "Invoiced"]}
        action={
          <div className="crm-report-actions">
            <Select value={poMode} onValueChange={(val: any) => handleSetPoMode(val)}>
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
              + Add purchase order
            </Button>
            <ReportToolbar
              title="Purchase orders"
              headers={[
                "REF",
                "PO Number",
                "Product line",
                "Client",
                "Amount",
                "Status",
                "Order date",
                "Delivery date",
                "Follow-up",
              ]}
              rows={exportRows}
              fileName={poMode === "EUR" ? "medsales-purchase-orders" : poMode === "USD" ? "medsales-purchase-orders-usd" : "medsales-purchase-orders-egp"}
              editing={store.editing}
              onEdit={() => store.setEditing(true)}
              onSave={store.save}
              onReset={store.reset}
              saved={store.saved}
            />
          </div>
        }
      />
      <div className="crm-stat-grid crm-stat-grid-4">
        <StatCard
          label="Total Amount of POs"
          value={poFormatter(store.rows.reduce((sum, r) => sum + r.amount, 0), true)}
          helper={`${store.rows.length} total orders`}
          accent="navy"
        />
        <StatCard
          label="Shipped POs"
          value={poFormatter(store.rows.filter(r => r.status === "Shipped").reduce((sum, r) => sum + r.amount, 0), true)}
          helper="In transit"
          accent="teal"
        />
        <StatCard
          label="Approved POs"
          value={poFormatter(store.rows.filter(r => r.status === "Approved").reduce((sum, r) => sum + r.amount, 0), true)}
          helper="Processing"
          accent="navy"
        />
        <StatCard
          label="Pending POs"
          value={poFormatter(store.rows.filter(r => r.status === "Pending").reduce((sum, r) => sum + r.amount, 0), true)}
          helper="Awaiting approval"
          accent="amber"
        />
      </div>
      {adding && (
        <AddRecordPanel
          title="Add purchase order"
          fields={[
            { name: "poNumber", label: "PO Number", required: false },
            { name: "productLine", label: "Product line", options: productLineOptions, required: true },
            { name: "client", label: "Client", required: true },
            { name: "amount", label: "Amount", type: "number", min: 0, step: "any", required: true },
            { name: "status", label: "Status", options: ["Pending", "Approved", "Shipped"] },
            { name: "orderDate", label: "Order date", type: "date", required: true },
            { name: "deliveryDate", label: "Delivery date", type: "date", required: false },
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
      <section style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", boxShadow: "var(--shadow-card)", overflow: "hidden" }}>
        <div style={{ padding: "10px 16px 8px", display: "flex", alignItems: "center", gap: 8, borderBottom: "1px solid var(--border)" }}><AdminBadge /></div>
        <DataTable editing={store.editing} loading={store.loading} pagination={<TablePagination {...pagination} onPageChange={pagination.setCurrentPage} />}>
          <thead>
            <tr>
              <SortableHeader label="REF" sortKey="code" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="PO Number" sortKey="poNumber" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Product Line" sortKey="productLine" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Client" sortKey="client" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Amount" sortKey="amount" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Status" sortKey="status" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Order date" sortKey="orderDate" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Delivery date" sortKey="deliveryDate" sortConfig={sortConfig} requestSort={requestSort} />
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

              return (
                <React.Fragment key={row.id}>
                  {isFirstInGroup && (
                    <ProductLineDivider
                      productLine={currentLine}
                      colSpan={10}
                      count={groupItems.length}
                      totalAmount={poFormatter(groupSum, true)}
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
                        <div className="font-semibold text-primary">{formatCode("PO", row.code)}</div>
                      )}
                    </td>
                    <td onDoubleClick={() => store.startEditingCell(`${row.id}-poNum`)}>
                      {store.editingCell === `${row.id}-poNum` ? (
                        <EditableInput
                          value={row.poNumber ?? ""}
                          onChange={(value) =>
                            store.updateRow(originalIndex, { poNumber: value })
                          }
                        />
                      ) : (
                        <span className="font-medium text-slate-800">
                          {row.poNumber || <span className="text-slate-400">—</span>}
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
                      poFormatter(row.amount, true)
                    )}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-5`)}>
                    {store.editingCell === `${row.id}-${5}` ? (
                      <Select
                        value={row.status}
                        onValueChange={(value) =>
                          store.updateRow(originalIndex, {
                            status: value as PurchaseOrderRow["status"],
                          })
                        }
                      >
                        <SelectTrigger style={{ height: 32, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontSize: 13, background: "var(--surface)" }}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {["Pending", "Approved", "Shipped"].map((value) => (
                            <SelectItem key={value} value={value}>
                              {value}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <StatusBadge status={row.status} />
                    )}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-6`)}>
                    {store.editingCell === `${row.id}-${6}` ? (
                      <EditableInput
                        type="date"
                        value={row.orderDate}
                        onChange={(value) =>
                          store.updateRow(originalIndex, { orderDate: value })
                        }
                      />
                    ) : (
                      formatDate(row.orderDate)
                    )}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-7`)}>
                    {store.editingCell === `${row.id}-${7}` ? (
                      <EditableInput
                        type="date"
                        value={row.deliveryDate}
                        onChange={(value) =>
                          store.updateRow(originalIndex, {
                            deliveryDate: value,
                          })
                        }
                      />
                    ) : (
                      formatDate(row.deliveryDate)
                    )}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-8`)}>
                    {store.editingCell === `${row.id}-${8}` ? (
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
                    <div className="flex items-center justify-end gap-1">
                      {row.status === "Invoiced" ? (
                        <span className="win-check-icon" title="Already invoiced">
                          <Check size={16} strokeWidth={2.5} />
                        </span>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-primary hover:text-primary hover:bg-primary/10"
                          title="Translate to Invoice"
                          onClick={() => handleConvertToInvoice(row)}
                        >
                          <ReceiptText size={14} />
                        </Button>
                      )}
                      <AdminDeleteButton
                        onDelete={() => store.deleteRow(originalIndex)}
                      />
                    </div>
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

