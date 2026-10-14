import { useEffect, useState, useRef } from "react";
import { db } from "@/firebase";
import { collection, onSnapshot, writeBatch, doc, query, getDocs } from "firebase/firestore";
import { toast } from "sonner";

export function useFirebaseRows<T extends { id?: string }>(collectionName: string, initialRows: T[]) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const startEditingCell = (cellId: string) => { setEditingCell(cellId); setEditing(true); };
  const [saved, setSaved] = useState(false);
  const isLoaded = useRef(false);
  const initialRowsRef = useRef(initialRows);
  initialRowsRef.current = initialRows;

  useEffect(() => {
    isLoaded.current = false;
    setLoading(true);

    const colRef = collection(db, collectionName);
    const q = query(colRef);

    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        if (snapshot.empty) {
          // If Firestore is completely empty for this collection, seed with initialRows once
          const fallback = initialRowsRef.current || [];
          setRows(fallback);
          isLoaded.current = true;
          setLoading(false);

          if (fallback.length > 0) {
            try {
              const batch = writeBatch(db);
              for (const row of fallback) {
                const docId = row.id || doc(colRef).id;
                const docRef = doc(db, collectionName, docId);
                const cleanRow = Object.fromEntries(
                  Object.entries({ ...row, id: docId }).filter(([_, v]) => v !== undefined)
                );
                batch.set(docRef, cleanRow);
              }
              await batch.commit();
            } catch (err: any) {
              console.warn(`[${collectionName}] Auto-seed note:`, err.message);
            }
          }
          return;
        }

        const fetchedRows = snapshot.docs.map((d) => ({ ...d.data(), id: d.id })) as T[];
        setRows(fetchedRows);
        isLoaded.current = true;
        setLoading(false);
      },
      (error) => {
        console.error(`Firestore error on [${collectionName}]:`, error);
        toast.error(`Database connection issue on ${collectionName}: ${error.message}`);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [collectionName]);

  const updateRow = (index: number, patch: Partial<T>) => {
    setRows((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, ...patch } : row));
    setSaved(false);
  };

  const addRow = (row: T) => {
    setRows((current) => [...current, row]);
    setSaved(false);
    setEditing(true);
  };

  const deleteRow = (index: number) => {
    setRows((current) => current.filter((_row, rowIndex) => rowIndex !== index));
    setSaved(false);
    setEditing(true);
  };

  const save = async () => {
    try {
      const batch = writeBatch(db);
      
      // Get all existing docs in this collection to handle deletes
      const existingDocs = await getDocs(collection(db, collectionName));
      const existingIds = new Set(existingDocs.docs.map((d) => d.id));
      const currentIds = new Set<string>();

      for (const row of rows) {
        let docId = row.id;
        if (!docId) {
          docId = doc(collection(db, collectionName)).id;
          row.id = docId;
        }
        currentIds.add(docId);

        const docRef = doc(db, collectionName, docId);
        // Firestore batch.set fails if there are undefined values
        const cleanRow = Object.fromEntries(
          Object.entries({ ...row, id: docId }).filter(([_, v]) => v !== undefined)
        );
        batch.set(docRef, cleanRow);
      }
      
      // Delete missing docs
      for (const id of existingIds) {
        if (!currentIds.has(id)) {
          batch.delete(doc(db, collectionName, id));
        }
      }

      await batch.commit();
      setSaved(true);
      setEditing(false);
      setEditingCell(null);
      toast.success("Changes saved to database.");
    } catch (e: any) {
      console.error("Error saving to Firebase", e);
      toast.error("Failed to save to database: " + e.message);
    }
  };

  const reset = () => {
    setSaved(true);
    setEditing(false);
    setEditingCell(null);
  };

  return {
    loading,
    editingCell,
    startEditingCell,
    rows,
    editing,
    setEditing,
    updateRow,
    addRow,
    deleteRow,
    save,
    reset,
    saved,
  };
}

