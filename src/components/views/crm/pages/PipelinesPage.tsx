import React, { useState, useMemo, useRef, useEffect, type FormEvent, type ReactNode } from "react";
import { MoreHorizontal, ChevronRight, CircleAlert, Check, ShoppingCart, ArrowDownRight } from "lucide-react";
import { toast } from "sonner";
import { db } from "@/firebase";
import { collection, query, where, getDocs, doc, setDoc, updateDoc } from "firebase/firestore";
import { useHighlightRow } from "@/hooks/useHighlightRow";
import { useExchangeRates } from "@/contexts/ExchangeRatesContext";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Line,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatCard, StatusBadge, SectionHeader } from "../CrmShell";
import { useFirebaseRows as useEditableRows } from "@/hooks/useFirebaseRows";
import {
  deals,
  targets,
  stageColors,
  stageOrder,
  formatCurrency,
  formatCurrencyUSD,
  formatCurrencyEGP,
  formatDate,
  type DealRow,
  type TargetRow,
  type PurchaseOrderRow,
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
  StagePill,
  formatCode,
  toLocalISO,
  ChartCard,
  chartTooltip,
  useTableSort,
  useTablePagination,
  ProductLineDivider,
} from "../crmCommon";
export function ForecastPage() {
  const { eurToEgp, usdToEgp } = useExchangeRates();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All stages");
  const [adding, setAdding] = useState(false);
  const [pipelineMode, setPipelineMode] = useState<"EUR" | "USD" | "EGP">(() => {
    return (localStorage.getItem("medsales_pipeline_mode") as "EUR" | "USD" | "EGP") || "EUR";
  });
  const handleSetPipelineMode = (val: "EUR" | "USD" | "EGP") => {
    setPipelineMode(val);
    localStorage.setItem("medsales_pipeline_mode", val);
  };
  const currentRate = pipelineMode === "EUR" ? eurToEgp : pipelineMode === "USD" ? usdToEgp : 1;
  const currentFormatter = pipelineMode === "EUR" ? formatCurrency : pipelineMode === "USD" ? formatCurrencyUSD : formatCurrencyEGP;
  const [draft, setDraft] = useState<Record<string, string>>({
    code: "",
    productLine: "",
    client: "",
    product: "",
    stage: "Prospecting",
    amount: "",
    margin: "0.30",
    closeDate: "",
    nextAction: "",
  });

  const handleConvertToPO = async (deal: DealRow) => {
    try {
      if (deal.code) {
        const poQuery = query(collection(db, "medsales-purchase-orders"), where("code", "==", deal.code));
        const poDocs = await getDocs(poQuery);
        if (!poDocs.empty) {
          const existingPo = poDocs.docs[0];
          toast.success("This deal is already converted to a Purchase Order.");
          sessionStorage.setItem('highlightRow', existingPo.id);
          window.dispatchEvent(new CustomEvent("navigate-tab", { detail: "orders" }));
          return;
        }
      }

      const newId = `PO-${Date.now().toString().slice(-4)}`;
      const newPO: PurchaseOrderRow = {
        code: deal.code,
        id: newId,
        client: deal.client,
        amount: deal.amount,
        status: "Pending",
        orderDate: new Date().toISOString().split('T')[0],
        deliveryDate: "",
        followUp: deal.nextAction || "From pipeline",
      };
      await setDoc(doc(db, "medsales-purchase-orders", newId), newPO);
      await updateDoc(doc(db, "medsales-forecast", deal.id), {
        stage: "Closed Won"
      });
      toast.success("Converted to Purchase Order successfully.");
    } catch (e: any) {
      toast.error("Error converting to PO: " + e.message);
    }
  };

  const store = useEditableRows(pipelineMode === "EUR" ? "medsales-forecast" : pipelineMode === "USD" ? "medsales-forecast-usd" : "medsales-forecast-egp", pipelineMode === "EUR" ? deals : []);
  const targetStore = useEditableRows("medsales-targets", []);
  useHighlightRow(store.rows);
  let productLineOptions = Array.from(new Set(targetStore.rows.map((r: any) => r.productLine).filter(Boolean))) as string[];
  if (productLineOptions.length === 0) {
    productLineOptions = ["KLS Martin", "OperaMed", "Diagon", "Other"];
  }
  const rows = store.rows.filter(
    (row) =>
      (row.client || "").toLowerCase().includes((search || "").toLowerCase()) &&
      (filter === "All stages" || row.stage === filter),
  );
  const liveOpenPipeline = store.rows
    .filter((row) => !["Closed Won", "Closed Lost"].includes(row.stage))
    .reduce((sum, row) => sum + row.amount, 0);
  const liveWonDeals = store.rows
    .filter((row) => row.stage === "Closed Won")
    .reduce((sum, row) => sum + row.amount, 0);
  const totalDealAmount = store.rows.reduce((sum, row) => sum + row.amount, 0);
  const liveActiveDeals = store.rows.filter(
    (row) =>
      !["Closed Won", "Closed Lost"].includes(row.stage) && row.amount > 0,
  ).length;
  const liveWinRate = totalDealAmount ? liveWonDeals / totalDealAmount : 0;
  const { sortedData, sortConfig, requestSort } = useTableSort(rows, { key: "code", direction: "asc" });
  const pagination = useTablePagination(sortedData, 20);
  const exportRows = sortedData.map((row) => [
    row.id,
    row.code ?? "",
    row.productLine ?? row.product,
    row.client,
    row.product,
    row.stage,
    row.amount,
    row.margin,
    row.amount * row.margin,
    row.amount * row.margin * currentRate,
    formatDate(row.closeDate),
    row.nextAction,
  ]);
  const addRecord = () => {
    const finalProductLine = draft.productLine.trim() || (productLineOptions.length > 0 ? productLineOptions[0] : "KLS Martin");
    const finalStage = draft.stage.trim() || "Cold";
    store.addRow({
      id: createRecordId("DEAL", store.rows),
      code: draft.code?.trim() || undefined,
      deal: "",
      client: draft.client.trim(),
      productLine: finalProductLine,
      product: "",
      stage: finalStage as DealRow["stage"],
      amount: Number(draft.amount) || 0,
      margin: Math.min(1, Math.max(0, Number(draft.margin) || 0)),
      closeDate: draft.closeDate || undefined,
      nextAction: draft.nextAction.trim(),
    });
    setDraft({
      code: "",
      productLine: "",
      client: "",
      product: "",
      stage: "Prospecting",
      amount: "",
      margin: "0.30",
      closeDate: "",
      nextAction: "",
    });
    setAdding(false);
    toast.success("Pipeline record added. Save changes to keep it.");
  };
  return (
    <PageFrame>
      <RouteTableHeader
        title={`Sales Pipeline (${pipelineMode})`}
        search={search}
        setSearch={setSearch}
        filter={filter}
        setFilter={setFilter}
        filterOptions={["All stages", ...stageOrder]}
        action={
          <div className="crm-report-actions">
            <Select value={pipelineMode} onValueChange={(val: any) => handleSetPipelineMode(val)}>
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
              + Add pipeline
            </Button>
            <ReportToolbar
              title="Sales Pipeline"
              headers={[
                "Deal ID",
                "Code",
                "Product Line",
                "Client",
                "Product",
                "Stage",
                "Amount",
                "Margin",
                "Gross profit",
                "Gross profit (EGP)",
                "Quotation date",
                "Next action",
              ]}
              rows={exportRows}
              fileName={pipelineMode === "EUR" ? "medsales-forecast" : pipelineMode === "USD" ? "medsales-forecast-usd" : "medsales-forecast-egp"}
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
          title="Add pipeline record"
          fields={[
            { name: "code", label: "Pipeline Code", required: false },
            { name: "productLine", label: "Product line", options: productLineOptions, required: true },
            { name: "client", label: "Client", required: true },
            { name: "stage", label: "Stage", options: stageOrder.filter(s => s !== "Closed Won") },
            { name: "amount", label: "Amount", type: "number", min: 0, step: "any", required: true },
            { name: "margin", label: "Margin (decimal)", type: "number", min: 0, max: 1, step: 0.01, required: true },
            { name: "closeDate", label: "Quotation date", type: "date", required: true },
            { name: "nextAction", label: "Next action", required: true },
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
          label="Win rate"
          value={`${Math.round(liveWinRate * 100)}%`}
          helper="Closed won / total money"
          accent="teal"
        />
        <StatCard
          label="Active Deals"
          value={store.rows.filter(r => r.stage === "Warm" && r.amount > 0).length.toString()}
          helper="Open warm deals"
          accent="amber"
        />
        <StatCard
          label="Total open pipelines"
          value={currentFormatter(liveOpenPipeline, true)}
          helper="Excludes closed won/lost"
          accent="navy"
        />
      </div>
      <section style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", boxShadow: "var(--shadow-card)", overflow: "hidden" }}>
        <div style={{ padding: "10px 16px 8px", display: "flex", alignItems: "center", gap: 8, borderBottom: "1px solid var(--border)" }}><AdminBadge /></div>
        <DataTable editing={store.editing} loading={store.loading} pagination={<TablePagination {...pagination} onPageChange={pagination.setCurrentPage} />}>
          <thead>
            <tr>
              <SortableHeader label="REF" sortKey="code" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Client" sortKey="client" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Product Line" sortKey="productLine" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Stage" sortKey="stage" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Amount" sortKey="amount" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Margin" sortKey="margin" sortConfig={sortConfig} requestSort={requestSort} />
              <th>Gross profit</th>
              <th>Gross profit (EGP)</th>
              <SortableHeader label="Quotation date" sortKey="closeDate" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Next action" sortKey="nextAction" sortConfig={sortConfig} requestSort={requestSort} />
              <th />
            </tr>
          </thead>
          <tbody>
            {pagination.pagedData.map((row, idx, arr) => {
              const originalIndex = store.rows.findIndex(
                (item) => item.id === row.id,
              );
              const currentLine = row.productLine ?? row.product ?? "General";
              const prevLine = idx > 0 ? (arr[idx - 1].productLine ?? arr[idx - 1].product ?? "General") : null;
              const isFirstInGroup = currentLine !== prevLine;

              // Compute group stats for this page slice
              const groupItems = arr.filter(r => (r.productLine ?? r.product ?? "General") === currentLine);
              const groupSum = groupItems.reduce((acc, r) => acc + (r.amount || 0), 0);

              return (
                <React.Fragment key={row.id}>
                  {isFirstInGroup && (
                    <ProductLineDivider
                      productLine={currentLine}
                      colSpan={11}
                      count={groupItems.length}
                      totalAmount={currentFormatter(groupSum, true)}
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
                      <div className="font-semibold text-primary">{formatCode("PL", row.code)}</div>
                    )}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-2`)}>
                    {store.editingCell === `${row.id}-${2}` ? (
                      <EditableInput
                        value={row.client}
                        onChange={(value) =>
                          store.updateRow(originalIndex, {
                            client: value,
                            deal: value,
                          })
                        }
                      />
                    ) : (
                      <>
                        <div style={{ fontWeight: 600, color: "var(--text-heading)", fontSize: 14 }}><span dir="auto">{row.client}</span></div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 1 }}>
                          {row.id}
                        </div>
                      </>
                    )}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-3`)}>
                    {store.editingCell === `${row.id}-${3}` ? (
                      <Select
                        value={row.productLine ?? row.product}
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
                      (row.productLine ?? row.product)
                    )}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-4`)}>
                    {store.editingCell === `${row.id}-${4}` ? (
                      <Select
                        value={row.stage}
                        onValueChange={(value) =>
                          store.updateRow(originalIndex, {
                            stage: value as DealRow["stage"],
                          })
                        }
                      >
                        <SelectTrigger style={{ height: 32, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontSize: 13, background: "var(--surface)" }}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {stageOrder.filter(s => s !== "Closed Won").map((value) => (
                            <SelectItem key={value} value={value}>
                              {value}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <StagePill stage={row.stage} />
                    )}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-5`)}>
                    {store.editingCell === `${row.id}-${5}` ? (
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
                      currentFormatter(row.amount, true)
                    )}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-6`)}>
                    {store.editingCell === `${row.id}-${6}` ? (
                      <EditableInput
                        type="number"
                        value={row.margin}
                        min={0}
                        max={1}
                        step={0.01}
                        onChange={(value) =>
                          store.updateRow(originalIndex, {
                            margin: Math.min(
                              1,
                              Math.max(0, Number(value) || 0),
                            ),
                          })
                        }
                      />
                    ) : (
                      (() => {
                        const pct = Math.round(row.margin * 100);
                        const chipCls = pct >= 35 ? "badge badge-success" : pct >= 20 ? "badge badge-warning" : "badge badge-danger";
                        return <span className={chipCls}>{pct}%</span>;
                      })()
                    )}
                  </td>
                  <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 600, color: "var(--text-heading)", fontSize: 13 }}>
                    {currentFormatter(row.amount * row.margin, false)}
                  </td>
                  <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontSize: 12, color: "var(--text-muted)" }}>
                    {formatCurrencyEGP(row.amount * row.margin * currentRate, false)}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-9`)}>
                    {store.editingCell === `${row.id}-${9}` ? (
                      <EditableInput
                        type="date"
                        value={row.closeDate ?? ""}
                        onChange={(value) =>
                          store.updateRow(originalIndex, {
                            closeDate: value || undefined,
                          })
                        }
                      />
                    ) : (
                      formatDate(row.closeDate)
                    )}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-10`)}>
                    {store.editingCell === `${row.id}-${10}` ? (
                      <EditableInput
                        value={row.nextAction}
                        onChange={(value) =>
                          store.updateRow(originalIndex, { nextAction: value })
                        }
                      />
                    ) : (
                      <span className="ct-next-action">{row.nextAction}</span>
                    )}
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      {row.stage === "Closed Won" ? (
                        <span className="win-check-icon" title="Already converted to PO">
                          <Check size={16} strokeWidth={2.5} />
                        </span>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-primary hover:text-primary hover:bg-primary/10"
                          title="Translate to PO"
                          onClick={() => handleConvertToPO(row)}
                        >
                          <ShoppingCart size={14} />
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


export function PipelinesPage() {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({
    deal: "",
    client: "",
    product: "",
    stage: "Prospecting",
    amount: "",
    margin: "0.30",
    closeDate: "",
    nextAction: "",
  });
  const store = useEditableRows("medsales-forecast", deals);
  const { sortedData, sortConfig, requestSort } = useTableSort(store.rows);
  const pagination = useTablePagination(sortedData, 20);
  const exportRows = store.rows.map((row) => [
    row.id,
    row.deal,
    row.client,
    row.stage,
    row.amount,
    `${Math.round(row.margin * 100)}%`,
    row.nextAction,
  ]);
  const livePipelineByStage = stageOrder.map((stage) => ({
    stage,
    amount: store.rows
      .filter((row) => row.stage === stage)
      .reduce((sum, row) => sum + row.amount, 0),
    count: store.rows.filter((row) => row.stage === stage).length,
    weighted: store.rows
      .filter((row) => row.stage === stage)
      .reduce((sum, row) => sum + row.amount * row.margin, 0),
  }));
  const liveOpenPipeline = store.rows
    .filter((row) => !["Closed Won", "Closed Lost"].includes(row.stage))
    .reduce((sum, row) => sum + row.amount, 0);
  const liveWeightedPipeline = store.rows
    .filter((row) => !["Closed Won", "Closed Lost"].includes(row.stage))
    .reduce((sum, row) => sum + row.amount * row.margin, 0);
  const liveActiveDeals = store.rows.filter(
    (row) =>
      !["Closed Won", "Closed Lost"].includes(row.stage) && row.amount > 0,
  ).length;
  const liveWonDeals = store.rows
    .filter((row) => row.stage === "Closed Won")
    .reduce((sum, row) => sum + row.amount, 0);
  const totalDealAmount = store.rows.reduce((sum, row) => sum + row.amount, 0);
  const liveWinRate = totalDealAmount ? liveWonDeals / totalDealAmount : 0;
  const addRecord = () => {
    if (

      !draft.client.trim() ||
      !draft.product.trim() ||
      !draft.nextAction.trim()
    ) {
      toast.error(
        "Enter the deal, client, product, and next action before adding the pipeline record.",
      );
      return;
    }
    store.addRow({
      id: createRecordId("DEAL", store.rows),
      deal: draft.deal.trim() || "",
      client: draft.client.trim(),
      product: draft.product.trim(),
      stage: draft.stage as DealRow["stage"],
      amount: Number(draft.amount) || 0,
      margin: Math.min(1, Math.max(0, Number(draft.margin) || 0)),
      closeDate: draft.closeDate || undefined,
      nextAction: draft.nextAction.trim(),
    });
    setDraft({
      deal: "",
      client: "",
      product: "",
      stage: "Prospecting",
      amount: "",
      margin: "0.30",
      closeDate: "",
      nextAction: "",
    });
    setAdding(false);
    toast.success("Pipeline record added. Save changes to keep it.");
  };
  return (
    <PageFrame>
      <SectionHeader
        title="Pipeline analysis"
        action={
          <div className="crm-report-actions">

            <Button
              className="btn-secondary"
              onClick={() => setAdding(true)}
            >
              + Add pipeline
            </Button>
            <ReportToolbar
              title="Pipeline analysis"
              headers={[
                "Deal ID",
                "Deal",
                "Client",
                "Stage",
                "Amount",
                "Margin",
                "Next action",
              ]}
              rows={exportRows}
              fileName="medsales-pipeline"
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
          title="Add pipeline record"
          fields={[
            { name: "deal", label: "Deal", required: true },
            { name: "client", label: "Client", required: true },
            { name: "product", label: "Product", required: true },
            { name: "stage", label: "Stage", options: stageOrder.filter(s => s !== "Closed Won") },
            {
              name: "amount",
              label: "Amount",
              type: "number",
              min: 0,
              step: "any",
            },
            {
              name: "margin",
              label: "Margin (decimal)",
              type: "number",
              min: 0,
              max: 1,
              step: 0.01,
              required: true,
            },
            { name: "closeDate", label: "Close date", type: "date" },
            { name: "nextAction", label: "Next action", required: true },
          ]}
          values={draft}
          onChange={(name, value) =>
            setDraft((current) => ({ ...current, [name]: value }))
          }
          onSubmit={addRecord}
          onCancel={() => setAdding(false)}
        />
      )}
      <div className="crm-stat-grid crm-stat-grid-4">
        <StatCard
          label="Open pipeline"
          value={formatCurrency(liveOpenPipeline, true)}
          helper="Excludes closed deals"
          accent="navy"
        />
        <StatCard
          label="Weighted pipeline"
          value={formatCurrency(liveWeightedPipeline, true)}
          helper="Probability-adjusted"
          accent="amber"
        />
        <StatCard
          label="Active deals"
          value={`${liveActiveDeals}`}
          helper="With positive amount"
          accent="teal"
        />
        <StatCard
          label="Win rate"
          value={`${Math.round(liveWinRate * 100)}%`}
          helper="Progressed opportunities"
          accent="rose"
        />
      </div>
      <div className="crm-dashboard-grid">
        <ChartCard
          title="Stage volume"
          subtitle="Count and open value by stage"
        >
          <div className="crm-chart-wrap">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={livePipelineByStage}
                margin={{ top: 8, right: 12, left: -10, bottom: 0 }}
              >
                <CartesianGrid vertical={false} stroke="#edf0f5" />
                <XAxis
                  dataKey="stage"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#8b98aa" }}
                />
                <YAxis
                  yAxisId="amount"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#8b98aa" }}
                  tickFormatter={(value: number) =>
                    `€${Math.round(value / 1_000_000)}M`
                  }
                />
                <YAxis
                  yAxisId="count"
                  orientation="right"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#8b98aa" }}
                />
                <Tooltip
                  {...chartTooltip}
                  formatter={(value, name) =>
                    name === "amount"
                      ? formatCurrency(Number(value ?? 0))
                      : Number(value ?? 0)
                  }
                />
                <Bar
                  yAxisId="amount"
                  dataKey="amount"
                  fill="#2a9d8f"
                  radius={[6, 6, 0, 0]}
                />
                <Line
                  yAxisId="count"
                  type="monotone"
                  dataKey="count"
                  stroke="#f4a261"
                  strokeWidth={2.5}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        <ChartCard
          title="Gross Profit Analysis"
          subtitle="Gross profit by stage based on Amount × Margin"
        >
          <div className="crm-stage-list">
            {livePipelineByStage.map((row) => (
              <div key={row.stage} className="crm-stage-row">
                <div className="flex items-center gap-3">
                  <span
                    className="crm-stage-dot"
                    style={{ backgroundColor: stageColors[row.stage] }}
                  />
                  <div>
                    <div className="text-[12px] font-semibold text-[#34425a]">
                      {row.stage}
                    </div>
                    <div className="text-[11px] text-[#98a4b5]">
                      {row.count} deal{row.count === 1 ? "" : "s"}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[12px] font-bold text-[#2d3b52]">
                    {formatCurrency(row.weighted, true)}
                  </div>
                  <div className="text-[11px] text-[#8a98ad]">
                    {row.amount
                      ? Math.round((row.weighted / row.amount) * 100)
                      : 0}
                    % gross profit rate
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>
      <section className="crm-card mt-5">
        <div className="crm-card-heading">
          <div>
            <h2 className="crm-card-title">Pipeline hygiene</h2>
            <p className="crm-card-subtitle">
              Signals worth discussing in the next commercial review.
            </p>
          </div>
        </div>
        <div className="crm-insight-grid">
          <div className="crm-insight">
            <CircleAlert size={18} className="text-[#d86c75]" />
            <div>
              <div className="font-semibold text-[#34425a]">
                Two high-value opportunities need a next step
              </div>
              <p>
                City General and Metro Clinic are both past their original close
                dates.
              </p>
            </div>
          </div>
          <div className="crm-insight">
            <ArrowDownRight size={18} className="text-[#f4a261]" />
            <div>
              <div className="font-semibold text-[#34425a]">
                Prospecting is carrying the most volume
              </div>
              <p>
                Three records are still unassigned, which makes coverage look
                larger than it is.
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="crm-card mt-5">
        <div className="crm-card-heading">
          <div>
            <h2 className="crm-card-title">Correct pipeline entries</h2>
            <p className="crm-card-subtitle">
              This table reads the same saved pipeline records as the Pipelines
              page and updates automatically after changes are saved.
            </p>
          </div>
          <AdminBadge />
        </div>
        <DataTable editing={store.editing} loading={store.loading} pagination={<TablePagination {...pagination} onPageChange={pagination.setCurrentPage} />}>
          <thead>
            <tr>
              <SortableHeader label="Deal" sortKey="deal" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Client" sortKey="client" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Stage" sortKey="stage" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Amount" sortKey="amount" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Next action" sortKey="nextAction" sortConfig={sortConfig} requestSort={requestSort} />
              <th />
            </tr>
          </thead>
          <tbody>
            {pagination.pagedData.map((row) => {
              const originalIndex = store.rows.findIndex(
                (item) => item.id === row.id,
              );
              return (
                <tr key={row.id} id={`row-${row.id}`}>
                  <td style={{ fontWeight: 600, color: "var(--text-heading)", fontSize: 14 }}>{row.deal}</td>
                  <td>{row.client}</td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-3`)}>
                    {store.editingCell === `${row.id}-${3}` ? (
                      <Select
                        value={row.stage}
                        onValueChange={(value) =>
                          store.updateRow(originalIndex, {
                            stage: value as DealRow["stage"],
                          })
                        }
                      >
                        <SelectTrigger style={{ height: 32, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontSize: 13, background: "var(--surface)" }}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {stageOrder.filter(s => s !== "Closed Won").map((value) => (
                            <SelectItem key={value} value={value}>
                              {value}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <StatusBadge status={row.stage} />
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
                      formatCurrency(row.amount, true)
                    )}
                  </td>
                  <td onDoubleClick={() => store.startEditingCell(`${row.id}-5`)}>
                    {store.editingCell === `${row.id}-${5}` ? (
                      <EditableInput
                        value={row.nextAction}
                        onChange={(value) =>
                          store.updateRow(originalIndex, { nextAction: value })
                        }
                      />
                    ) : (
                      row.nextAction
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
      </section>
    </PageFrame>
  );
}

