import React, { useState, useEffect, useCallback } from "react";
import {
  Plus, X, Wrench, Fuel, ClipboardCheck, Trash2, Pencil,
  ArrowLeft, Gauge, Calendar, AlertTriangle, CheckCircle2,
  Car, Loader2
} from "lucide-react";

/* ---------------------------------------------------------
   Paleta / tipografía — inspirado en placas y bitácoras de taller
   --------------------------------------------------------- */
const Styles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@500;600&display=swap');

    .fleet-root {
      --bg: #14171c;
      --panel: #1d222a;
      --panel-2: #242a34;
      --line: #333c49;
      --text: #eceef1;
      --muted: #8a93a3;
      --amber: #f2a93b;
      --amber-dim: #6b5427;
      --teal: #3fa796;
      --teal-dim: #1f4d45;
      --red: #d6584a;
      --red-dim: #5a2a24;
      font-family: 'IBM Plex Sans', sans-serif;
      background: var(--bg);
      color: var(--text);
      min-height: 100%;
      width: 100%;
    }
    .fleet-root * { box-sizing: border-box; }
    .f-display { font-family: 'Oswald', sans-serif; letter-spacing: 0.02em; text-transform: uppercase; }
    .f-mono { font-family: 'IBM Plex Mono', monospace; }

    .fleet-root ::selection { background: var(--amber); color: #14171c; }

    /* Scrollbar */
    .fleet-root ::-webkit-scrollbar { width: 8px; height: 8px; }
    .fleet-root ::-webkit-scrollbar-thumb { background: var(--line); border-radius: 4px; }

    /* Plate-style vehicle card */
    .plate-card {
      background: linear-gradient(180deg, var(--panel) 0%, var(--panel-2) 100%);
      border: 1px solid var(--line);
      border-radius: 10px;
      position: relative;
      transition: transform 0.15s ease, border-color 0.15s ease;
      cursor: pointer;
    }
    .plate-card:hover { transform: translateY(-2px); border-color: var(--amber); }
    .plate-card:focus-visible { outline: 2px solid var(--amber); outline-offset: 2px; }
    .plate-card::before, .plate-card::after {
      content: '';
      position: absolute;
      width: 6px; height: 6px;
      border-radius: 50%;
      background: var(--line);
      top: 10px;
    }
    .plate-card::before { left: 10px; }
    .plate-card::after { right: 10px; }

    .badge-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }

    .btn-primary {
      background: var(--amber);
      color: #1a1400;
      font-weight: 600;
      border: none;
      transition: filter 0.15s ease;
    }
    .btn-primary:hover { filter: brightness(1.08); }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }

    .btn-ghost {
      background: transparent;
      border: 1px solid var(--line);
      color: var(--text);
      transition: border-color 0.15s ease, background 0.15s ease;
    }
    .btn-ghost:hover { border-color: var(--amber); background: rgba(242,169,59,0.06); }

    .input-field {
      background: var(--bg);
      border: 1px solid var(--line);
      color: var(--text);
      border-radius: 6px;
      padding: 9px 11px;
      font-family: 'IBM Plex Sans', sans-serif;
      font-size: 14px;
      width: 100%;
    }
    .input-field:focus {
      outline: none;
      border-color: var(--amber);
    }
    .input-field::placeholder { color: var(--muted); }

    .modal-backdrop {
      position: fixed; inset: 0;
      background: rgba(10,12,15,0.7);
      display: flex; align-items: center; justify-content: center;
      z-index: 50;
      padding: 16px;
    }
    .modal-panel {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 12px;
      max-width: 480px;
      width: 100%;
      max-height: 90vh;
      overflow-y: auto;
    }

    .record-row {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 8px;
    }

    .type-chip {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 3px 9px; border-radius: 999px;
      font-size: 12px; font-weight: 600;
    }

    @media (prefers-reduced-motion: reduce) {
      .plate-card { transition: none; }
    }
  `}</style>
);

/* ---------------------------------------------------------
   Config de tipos de registro
   --------------------------------------------------------- */
const RECORD_TYPES = {
  servicio: { label: "Servicio", icon: ClipboardCheck, color: "var(--teal)", dim: "var(--teal-dim)" },
  reparacion: { label: "Reparación", icon: Wrench, color: "var(--amber)", dim: "var(--amber-dim)" },
  combustible: { label: "Combustible", icon: Fuel, color: "#7fb0e0", dim: "#233247" },
};

const currency = (n) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n || 0);

const fmtDate = (d) => {
  if (!d) return "—";
  const dt = new Date(d + "T00:00:00");
  return dt.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" });
};

const daysSince = (d) => {
  if (!d) return null;
  const diff = Date.now() - new Date(d + "T00:00:00").getTime();
  return Math.floor(diff / 86400000);
};

const statusColor = (days) => {
  if (days === null) return "var(--red)";
  if (days <= 30) return "var(--teal)";
  if (days <= 90) return "var(--amber)";
  return "var(--red)";
};

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/* ---------------------------------------------------------
   Storage helpers
   --------------------------------------------------------- */
async function loadVehicles() {
  try {
    const res = await window.storage.get("vehicles", true);
    return res ? JSON.parse(res.value) : [];
  } catch {
    return [];
  }
}
async function saveVehicles(list) {
  await window.storage.set("vehicles", JSON.stringify(list), true);
}
async function loadRecords(vehicleId) {
  try {
    const res = await window.storage.get(`records:${vehicleId}`, true);
    return res ? JSON.parse(res.value) : [];
  } catch {
    return [];
  }
}
async function saveRecords(vehicleId, list) {
  await window.storage.set(`records:${vehicleId}`, JSON.stringify(list), true);
}
async function deleteRecordsKey(vehicleId) {
  try { await window.storage.delete(`records:${vehicleId}`, true); } catch {}
}

/* ---------------------------------------------------------
   App principal
   --------------------------------------------------------- */
export default function App() {
  const [loading, setLoading] = useState(true);
  const [vehicles, setVehicles] = useState([]);
  const [recordsMap, setRecordsMap] = useState({}); // vehicleId -> records[]
  const [selectedId, setSelectedId] = useState(null);
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const refreshAll = useCallback(async () => {
    setLoading(true);
    const v = await loadVehicles();
    setVehicles(v);
    const entries = await Promise.all(v.map(async (veh) => [veh.id, await loadRecords(veh.id)]));
    const map = {};
    entries.forEach(([id, recs]) => { map[id] = recs; });
    setRecordsMap(map);
    setLoading(false);
  }, []);

  useEffect(() => { refreshAll(); }, [refreshAll]);

  const handleAddVehicle = async (data) => {
    const newVehicle = { id: uid(), ...data, createdAt: new Date().toISOString() };
    const next = [...vehicles, newVehicle];
    try {
      await saveVehicles(next);
      setVehicles(next);
      setRecordsMap((m) => ({ ...m, [newVehicle.id]: [] }));
      setShowAddVehicle(false);
    } catch {
      setErrorMsg("No se pudo guardar el vehículo. Intenta de nuevo.");
    }
  };

  const handleDeleteVehicle = async (id) => {
    const next = vehicles.filter((v) => v.id !== id);
    try {
      await saveVehicles(next);
      await deleteRecordsKey(id);
      setVehicles(next);
      setRecordsMap((m) => { const n = { ...m }; delete n[id]; return n; });
      if (selectedId === id) setSelectedId(null);
    } catch {
      setErrorMsg("No se pudo eliminar el vehículo.");
    }
  };

  const handleUpdateVehicle = async (id, patch) => {
    const next = vehicles.map((v) => (v.id === id ? { ...v, ...patch } : v));
    try {
      await saveVehicles(next);
      setVehicles(next);
    } catch {
      setErrorMsg("No se pudo actualizar el vehículo.");
    }
  };

  const handleAddRecord = async (vehicleId, record) => {
    const newRecord = { id: uid(), ...record };
    const next = [...(recordsMap[vehicleId] || []), newRecord];
    try {
      await saveRecords(vehicleId, next);
      setRecordsMap((m) => ({ ...m, [vehicleId]: next }));
      // Si el registro trae un km mayor al actual, actualiza el odómetro del vehículo
      const veh = vehicles.find((v) => v.id === vehicleId);
      if (veh && record.km && Number(record.km) > Number(veh.km || 0)) {
        await handleUpdateVehicle(vehicleId, { km: record.km });
      }
    } catch {
      setErrorMsg("No se pudo guardar el registro.");
    }
  };

  const handleDeleteRecord = async (vehicleId, recordId) => {
    const next = (recordsMap[vehicleId] || []).filter((r) => r.id !== recordId);
    try {
      await saveRecords(vehicleId, next);
      setRecordsMap((m) => ({ ...m, [vehicleId]: next }));
    } catch {
      setErrorMsg("No se pudo eliminar el registro.");
    }
  };

  const selectedVehicle = vehicles.find((v) => v.id === selectedId);

  return (
    <div className="fleet-root">
      <Styles />
      <div style={{ maxWidth: 1040, margin: "0 auto", padding: "28px 20px 60px" }}>
        {errorMsg && (
          <div style={{ background: "var(--red-dim)", border: "1px solid var(--red)", color: "#ffd9d3", padding: "10px 14px", borderRadius: 8, marginBottom: 16, display: "flex", justifyContent: "space-between", gap: 12 }}>
            <span style={{ fontSize: 14 }}>{errorMsg}</span>
            <button onClick={() => setErrorMsg("")} style={{ background: "none", border: "none", color: "#ffd9d3", cursor: "pointer" }}><X size={16} /></button>
          </div>
        )}

        {loading ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "120px 0", color: "var(--muted)" }}>
            <Loader2 className="animate-spin" size={28} style={{ marginBottom: 10 }} />
            <span className="f-mono" style={{ fontSize: 13 }}>Cargando flotilla…</span>
          </div>
        ) : selectedVehicle ? (
          <VehicleDetail
            vehicle={selectedVehicle}
            records={recordsMap[selectedVehicle.id] || []}
            onBack={() => setSelectedId(null)}
            onUpdateVehicle={handleUpdateVehicle}
            onDeleteVehicle={handleDeleteVehicle}
            onAddRecord={handleAddRecord}
            onDeleteRecord={handleDeleteRecord}
          />
        ) : (
          <Dashboard
            vehicles={vehicles}
            recordsMap={recordsMap}
            onSelect={setSelectedId}
            onAddClick={() => setShowAddVehicle(true)}
          />
        )}
      </div>

      {showAddVehicle && (
        <VehicleFormModal
          onClose={() => setShowAddVehicle(false)}
          onSubmit={handleAddVehicle}
        />
      )}
    </div>
  );
}

/* ---------------------------------------------------------
   Dashboard
   --------------------------------------------------------- */
function Dashboard({ vehicles, recordsMap, onSelect, onAddClick }) {
  return (
    <div>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 28, flexWrap: "wrap", gap: 14 }}>
        <div>
          <div className="f-mono" style={{ color: "var(--amber)", fontSize: 12, letterSpacing: "0.15em", marginBottom: 4 }}>CONTROL DE FLOTILLA</div>
          <h1 className="f-display" style={{ fontSize: 30, margin: 0, fontWeight: 700 }}>Vehículos de la empresa</h1>
        </div>
        <button onClick={onAddClick} className="btn-primary" style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderRadius: 8, fontSize: 14, cursor: "pointer" }}>
          <Plus size={17} /> Agregar vehículo
        </button>
      </header>

      {vehicles.length === 0 ? (
        <div style={{ border: "1px dashed var(--line)", borderRadius: 12, padding: "60px 20px", textAlign: "center", color: "var(--muted)" }}>
          <Car size={30} style={{ marginBottom: 10, opacity: 0.6 }} />
          <p style={{ margin: "0 0 4px", fontSize: 15, color: "var(--text)" }}>Todavía no hay vehículos registrados.</p>
          <p style={{ margin: 0, fontSize: 13 }}>Agrega el primero para empezar a llevar su control.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16 }}>
          {vehicles.map((v) => (
            <VehicleCard key={v.id} vehicle={v} records={recordsMap[v.id] || []} onClick={() => onSelect(v.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

function VehicleCard({ vehicle, records, onClick }) {
  const lastService = records.filter((r) => r.type === "servicio").sort((a, b) => b.date.localeCompare(a.date))[0];
  const lastFuel = records.filter((r) => r.type === "combustible").sort((a, b) => b.date.localeCompare(a.date))[0];
  const svcDays = lastService ? daysSince(lastService.date) : null;
  const fuelDays = lastFuel ? daysSince(lastFuel.date) : null;

  return (
    <div className="plate-card" style={{ padding: "18px 16px 14px" }} onClick={onClick} tabIndex={0} role="button"
      onKeyDown={(e) => { if (e.key === "Enter") onClick(); }}>
      <div className="f-mono" style={{ fontSize: 20, fontWeight: 600, letterSpacing: "0.06em", color: "var(--amber)", marginBottom: 2 }}>
        {vehicle.plate || "SIN PLACA"}
      </div>
      <div style={{ fontSize: 14, color: "var(--text)", marginBottom: 14 }}>
        {vehicle.brand} {vehicle.model} {vehicle.year ? `· ${vehicle.year}` : ""}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--muted)", marginBottom: 12 }}>
        <Gauge size={14} />
        <span className="f-mono" style={{ color: "var(--text)" }}>{Number(vehicle.km || 0).toLocaleString("es-MX")} km</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 6, borderTop: "1px solid var(--line)", paddingTop: 10 }}>
        <StatusLine icon={ClipboardCheck} label="Último servicio" date={lastService?.date} days={svcDays} />
        <StatusLine icon={Fuel} label="Última carga" date={lastFuel?.date} days={fuelDays} />
      </div>
    </div>
  );
}

function StatusLine({ icon: Icon, label, date, days }) {
  const color = statusColor(days);
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12.5 }}>
      <span style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--muted)" }}>
        <Icon size={13} /> {label}
      </span>
      <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span className="badge-dot" style={{ background: color }} />
        <span className="f-mono" style={{ color: "var(--text)" }}>
          {date ? fmtDate(date) : "Sin registro"}
        </span>
      </span>
    </div>
  );
}

/* ---------------------------------------------------------
   Detalle de vehículo
   --------------------------------------------------------- */
function VehicleDetail({ vehicle, records, onBack, onUpdateVehicle, onDeleteVehicle, onAddRecord, onDeleteRecord }) {
  const [showAddRecord, setShowAddRecord] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingKm, setEditingKm] = useState(false);
  const [kmDraft, setKmDraft] = useState(vehicle.km || "");

  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const lastService = records.filter((r) => r.type === "servicio").sort((a, b) => b.date.localeCompare(a.date))[0];
  const lastFuel = records.filter((r) => r.type === "combustible").sort((a, b) => b.date.localeCompare(a.date))[0];
  const totalCost = records.reduce((s, r) => s + (Number(r.cost) || 0), 0);

  const submitKm = async () => {
    await onUpdateVehicle(vehicle.id, { km: Number(kmDraft) || 0 });
    setEditingKm(false);
  };

  return (
    <div>
      <button onClick={onBack} className="btn-ghost" style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 12px", borderRadius: 7, fontSize: 13, cursor: "pointer", marginBottom: 20 }}>
        <ArrowLeft size={15} /> Volver a la flotilla
      </button>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14, marginBottom: 22 }}>
        <div>
          <div className="f-mono" style={{ fontSize: 26, fontWeight: 600, color: "var(--amber)", letterSpacing: "0.06em" }}>{vehicle.plate}</div>
          <div className="f-display" style={{ fontSize: 22, fontWeight: 600 }}>{vehicle.brand} {vehicle.model} {vehicle.year ? `· ${vehicle.year}` : ""}</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {!confirmDelete ? (
            <button onClick={() => setConfirmDelete(true)} className="btn-ghost" style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 7, fontSize: 13, cursor: "pointer" }}>
              <Trash2 size={14} /> Eliminar vehículo
            </button>
          ) : (
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ fontSize: 13, color: "var(--red)" }}>¿Eliminar y borrar su historial?</span>
              <button onClick={() => onDeleteVehicle(vehicle.id)} style={{ background: "var(--red)", color: "#fff", border: "none", borderRadius: 6, padding: "7px 12px", fontSize: 13, cursor: "pointer" }}>Sí, eliminar</button>
              <button onClick={() => setConfirmDelete(false)} className="btn-ghost" style={{ borderRadius: 6, padding: "7px 12px", fontSize: 13, cursor: "pointer" }}>Cancelar</button>
            </div>
          )}
        </div>
      </div>

      {/* Resumen */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12, marginBottom: 26 }}>
        <SummaryCard icon={Gauge} label="Odómetro actual" value={
          editingKm ? (
            <div style={{ display: "flex", gap: 6 }}>
              <input autoFocus type="number" value={kmDraft} onChange={(e) => setKmDraft(e.target.value)} className="input-field f-mono" style={{ padding: "4px 8px", fontSize: 15 }} />
              <button onClick={submitKm} className="btn-primary" style={{ padding: "4px 10px", borderRadius: 5, fontSize: 12, cursor: "pointer" }}>OK</button>
            </div>
          ) : (
            <span onClick={() => { setKmDraft(vehicle.km || ""); setEditingKm(true); }} style={{ cursor: "pointer" }} title="Editar odómetro">
              {Number(vehicle.km || 0).toLocaleString("es-MX")} km <Pencil size={11} style={{ opacity: 0.5, marginLeft: 4 }} />
            </span>
          )
        } />
        <SummaryCard icon={ClipboardCheck} label="Último servicio" value={lastService ? `${fmtDate(lastService.date)}` : "Sin registro"} sub={lastService ? `a ${Number(lastService.km || 0).toLocaleString("es-MX")} km` : null} color={statusColor(lastService ? daysSince(lastService.date) : null)} />
        <SummaryCard icon={Fuel} label="Última carga" value={lastFuel ? `${fmtDate(lastFuel.date)}` : "Sin registro"} color={statusColor(lastFuel ? daysSince(lastFuel.date) : null)} />
        <SummaryCard icon={Wrench} label="Gasto total registrado" value={currency(totalCost)} mono />
      </div>

      {/* Bitácora */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <h2 className="f-display" style={{ fontSize: 17, margin: 0, fontWeight: 600, color: "var(--muted)" }}>Bitácora</h2>
        <button onClick={() => setShowAddRecord(true)} className="btn-primary" style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 13px", borderRadius: 7, fontSize: 13, cursor: "pointer" }}>
          <Plus size={15} /> Agregar registro
        </button>
      </div>

      {sorted.length === 0 ? (
        <div style={{ border: "1px dashed var(--line)", borderRadius: 10, padding: "40px 20px", textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
          Sin registros todavía. Agrega el primer servicio, reparación o carga de combustible.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {sorted.map((r) => <RecordRow key={r.id} record={r} onDelete={() => onDeleteRecord(vehicle.id, r.id)} />)}
        </div>
      )}

      {showAddRecord && (
        <RecordFormModal
          currentKm={vehicle.km}
          onClose={() => setShowAddRecord(false)}
          onSubmit={(rec) => { onAddRecord(vehicle.id, rec); setShowAddRecord(false); }}
        />
      )}
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value, sub, color, mono }) {
  return (
    <div style={{ background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 10, padding: "13px 14px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--muted)", fontSize: 12, marginBottom: 6 }}>
        <Icon size={13} /> {label}
      </div>
      <div className={mono ? "f-mono" : ""} style={{ fontSize: 16, fontWeight: 600, color: color || "var(--text)" }}>{value}</div>
      {sub && <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function RecordRow({ record, onDelete }) {
  const [confirming, setConfirming] = useState(false);
  const conf = RECORD_TYPES[record.type];
  const Icon = conf.icon;
  return (
    <div className="record-row" style={{ padding: "13px 15px", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
      <span className="type-chip" style={{ background: conf.dim, color: conf.color }}>
        <Icon size={13} /> {conf.label}
      </span>
      <span className="f-mono" style={{ fontSize: 13, color: "var(--muted)", display: "flex", alignItems: "center", gap: 5 }}>
        <Calendar size={12} /> {fmtDate(record.date)}
      </span>
      {record.km ? <span className="f-mono" style={{ fontSize: 13, color: "var(--muted)" }}>{Number(record.km).toLocaleString("es-MX")} km</span> : null}
      <span style={{ fontSize: 13.5, flex: 1, minWidth: 140 }}>{record.description || <span style={{ color: "var(--muted)" }}>Sin descripción</span>}</span>
      {record.liters ? <span className="f-mono" style={{ fontSize: 12.5, color: "var(--muted)" }}>{record.liters} L</span> : null}
      <span className="f-mono" style={{ fontSize: 14, fontWeight: 600, color: "var(--amber)" }}>{currency(record.cost)}</span>
      {!confirming ? (
        <button onClick={() => setConfirming(true)} style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", padding: 4 }} title="Eliminar registro">
          <Trash2 size={14} />
        </button>
      ) : (
        <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <button onClick={onDelete} style={{ background: "var(--red)", color: "#fff", border: "none", borderRadius: 5, padding: "4px 9px", fontSize: 12, cursor: "pointer" }}>Sí</button>
          <button onClick={() => setConfirming(false)} className="btn-ghost" style={{ borderRadius: 5, padding: "4px 9px", fontSize: 12, cursor: "pointer" }}>No</button>
        </span>
      )}
    </div>
  );
}

/* ---------------------------------------------------------
   Modal: agregar vehículo
   --------------------------------------------------------- */
function VehicleFormModal({ onClose, onSubmit }) {
  const [form, setForm] = useState({ plate: "", brand: "", model: "", year: "", km: "" });
  const [saving, setSaving] = useState(false);
  const canSave = form.plate.trim() && form.brand.trim();

  const submit = async () => {
    if (!canSave) return;
    setSaving(true);
    await onSubmit({
      plate: form.plate.trim().toUpperCase(),
      brand: form.brand.trim(),
      model: form.model.trim(),
      year: form.year ? Number(form.year) : "",
      km: form.km ? Number(form.km) : 0,
    });
    setSaving(false);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()} style={{ padding: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 className="f-display" style={{ fontSize: 18, margin: 0, fontWeight: 600 }}>Agregar vehículo</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer" }}><X size={18} /></button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Field label="Placa *"><input className="input-field f-mono" value={form.plate} onChange={(e) => setForm({ ...form, plate: e.target.value })} placeholder="ABC-1234" /></Field>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Field label="Marca *"><input className="input-field" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} placeholder="Toyota" /></Field>
            <Field label="Modelo"><input className="input-field" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} placeholder="Hilux" /></Field>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Field label="Año"><input type="number" className="input-field f-mono" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} placeholder="2022" /></Field>
            <Field label="Km actual"><input type="number" className="input-field f-mono" value={form.km} onChange={(e) => setForm({ ...form, km: e.target.value })} placeholder="45000" /></Field>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
          <button onClick={onClose} className="btn-ghost" style={{ padding: "9px 16px", borderRadius: 7, fontSize: 14, cursor: "pointer" }}>Cancelar</button>
          <button onClick={submit} disabled={!canSave || saving} className="btn-primary" style={{ padding: "9px 16px", borderRadius: 7, fontSize: 14, cursor: "pointer" }}>
            {saving ? "Guardando…" : "Guardar vehículo"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   Modal: agregar registro (servicio / reparación / combustible)
   --------------------------------------------------------- */
function RecordFormModal({ currentKm, onClose, onSubmit }) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ type: "servicio", date: today, km: currentKm || "", description: "", cost: "", liters: "" });
  const [saving, setSaving] = useState(false);
  const canSave = form.date && form.cost !== "";

  const submit = async () => {
    if (!canSave) return;
    setSaving(true);
    await onSubmit({
      type: form.type,
      date: form.date,
      km: form.km ? Number(form.km) : "",
      description: form.description.trim(),
      cost: Number(form.cost) || 0,
      liters: form.type === "combustible" && form.liters ? Number(form.liters) : "",
    });
    setSaving(false);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()} style={{ padding: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 className="f-display" style={{ fontSize: 18, margin: 0, fontWeight: 600 }}>Nuevo registro</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer" }}><X size={18} /></button>
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          {Object.entries(RECORD_TYPES).map(([key, conf]) => {
            const Icon = conf.icon;
            const active = form.type === key;
            return (
              <button key={key} onClick={() => setForm({ ...form, type: key })}
                style={{
                  flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
                  padding: "10px 6px", borderRadius: 8, cursor: "pointer",
                  border: active ? `1px solid ${conf.color}` : "1px solid var(--line)",
                  background: active ? conf.dim : "var(--bg)",
                  color: active ? conf.color : "var(--muted)",
                }}>
                <Icon size={16} />
                <span style={{ fontSize: 11.5, fontWeight: 600 }}>{conf.label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Field label="Fecha *"><input type="date" className="input-field f-mono" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Kilometraje"><input type="number" className="input-field f-mono" value={form.km} onChange={(e) => setForm({ ...form, km: e.target.value })} placeholder="45230" /></Field>
          </div>
          <Field label="Descripción"><input className="input-field" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder={form.type === "combustible" ? "Gasolinera / tipo de combustible" : "Qué se hizo"} /></Field>
          <div style={{ display: "grid", gridTemplateColumns: form.type === "combustible" ? "1fr 1fr" : "1fr", gap: 10 }}>
            <Field label="Costo (MXN) *"><input type="number" className="input-field f-mono" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} placeholder="850" /></Field>
            {form.type === "combustible" && (
              <Field label="Litros"><input type="number" className="input-field f-mono" value={form.liters} onChange={(e) => setForm({ ...form, liters: e.target.value })} placeholder="40" /></Field>
            )}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
          <button onClick={onClose} className="btn-ghost" style={{ padding: "9px 16px", borderRadius: 7, fontSize: 14, cursor: "pointer" }}>Cancelar</button>
          <button onClick={submit} disabled={!canSave || saving} className="btn-primary" style={{ padding: "9px 16px", borderRadius: 7, fontSize: 14, cursor: "pointer" }}>
            {saving ? "Guardando…" : "Guardar registro"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 12.5, color: "var(--muted)" }}>
      {label}
      {children}
    </label>
  );
}
