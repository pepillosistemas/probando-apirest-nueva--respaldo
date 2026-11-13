// models/LogisticaModel.js
// Este es nuestro "Modelo". Por ahora contiene los datos iniciales simulando una base de datos.
// En el futuro, aquí se conectará Prisma, Firebase o tu API (PostgreSQL/MySQL).

export const initialProductosData = [
  { clave: "7506306249288", desc: "AC.SAVILE 700ML ACEITE ARGAN", ubicacion: "K23-1", cantSolicitada: 12, cantAuditoria: 0, folio: "FOL-2026-001", estatus: "EN_PROCESO" },
  { clave: "7506306225732", desc: "AC.SAVILE 700ML ALMENDRAS VITAMINA E", ubicacion: "K23-2", cantSolicitada: 24, cantAuditoria: 0, folio: "FOL-2026-001", estatus: "EN_PROCESO" },
  { clave: "7506306249295", desc: "AC.SAVILE 700ML BIOTINA", ubicacion: "K23-3", cantSolicitada: 6, cantAuditoria: 0, folio: "FOL-2026-001", estatus: "EN_PROCESO" },
  { clave: "7506306249296", desc: "AC.SAVILE 700ML ROMERO", ubicacion: "K238-1", cantSolicitada: 6, cantAuditoria: 0, folio: "FOL-2026-001", estatus: "EN_PROCESO" },
  { clave: "7506306249297", desc: "AC.SAVILE 700ML COCO", ubicacion: "K33-1", cantSolicitada: 6, cantAuditoria: 0, folio: "FOL-2026-001", estatus: "EN_PROCESO" },
  { clave: "7506306249298", desc: "AC.SAVILE 700ML FRUTOS ROJOS", ubicacion: "K20-1", cantSolicitada: 6, cantAuditoria: 0, folio: "FOL-2026-001", estatus: "EN_PROCESO" },
  { clave: "7506306249299", desc: "AC.SAVILE 700ML SAVILA Y CHILE ", ubicacion: "K17-1", cantSolicitada: 6, cantAuditoria: 0, folio: "FOL-2026-001", estatus: "EN_PROCESO" },
  { clave: "7506306249300", desc: "AC.SAVILE 700ML HERBAL Y JAZMIN", ubicacion: "K15-1", cantSolicitada: 6, cantAuditoria: 0, folio: "FOL-2026-001", estatus: "EN_PROCESO" },

];

export const surtidoresList = [
  { nombre: "Juan Pérez", pin: "1234" },
  { nombre: "María López", pin: "5678" }
];

export const auditoresList = ["Carlos Ruiz (Auditor)", "Ana Torres (Auditora)"];

export const getPendientes = (productos, folio) => {
  return productos.filter(p => p.folio === folio && p.estatus === 'EN_PROCESO');
};