'use client';
import { useState, useEffect, useMemo, useRef } from 'react';

const SUCURSALES = [
  { codigo: 'SK TAL', nombre: 'SK TAL - Tala' },
  { codigo: 'SK SIS', nombre: 'SK SIS - San Isidro' },
  { codigo: 'SK HGO', nombre: 'SK HGO - Hidalgo' },
  { codigo: 'SK JUA', nombre: 'SK JUA - Juárez' },
  { codigo: 'SK CUA', nombre: 'SK CUA - Cuauhtémoc' },
  { codigo: 'SK SMI', nombre: 'SK SMI - San Miguel' },
  { codigo: 'SK SUM', nombre: 'SK SUM - Sum' },
  { codigo: 'SK SSB', nombre: 'SK SSB - San Sebastián' },
];

const BORRADOR_PEDIDO_KEY = 'TCP_BORRADOR_PEDIDO_AUTO';

// Regla de redondeo: .5 o menor baja al entero; .6 o mayor sube al siguiente entero
const redondearVentaEntera = (valor) => {
  const n = Number(valor || 0);
  if (n <= 0) return 0;
  const entero = Math.floor(n);
  const decimal = Number((n - entero).toFixed(4));
  return decimal > 0.5 ? entero + 1 : entero;
};

const CRITERIOS_EXCEL = {
  estatus: [
    { id: '🟢', icono: '🟢', label: 'Activo' },
    { id: '🔴', icono: '🔴', label: 'Inactivo / Rojo' },
  ],
  emp: [
    { id: '🥫', icono: '🥫', label: 'Abarrote / Pza' },
    { id: '📦', icono: '📦', label: 'Caja / Empaque' },
    { id: '✂️', icono: '✂️', label: 'Fraccionado' },
    { id: '☁️', icono: '☁️', label: 'Voluminoso' },
    { id: '🪣', icono: '🪣', label: 'Garrafón / Cubeta' },
    { id: '💰', icono: '💰', label: 'Granel / Bulto' },
    { id: '🏷️', icono: '🏷️', label: 'Pañal / Etiqueta' },
  ],
  mer: [
    { id: 'SIN_MER', icono: '⬜', label: 'Sin marca (General)' },
    { id: '🆑', icono: '🆑', label: 'Liquidación' },
    { id: '💊', icono: '💊', label: 'Farmacia' },
    { id: '🏭', icono: '🏭', label: 'Especial / Mayoreo' },
    { id: '🏪', icono: '🏪', label: 'Consumo Tienda' },
    { id: '🍸', icono: '🍸', label: 'Vinos y Licores' },
  ],
  volVal: [
    { id: 'AAA', icono: '🔥', label: 'AAA' },
    { id: 'AA', icono: '⭐', label: 'AA' },
    { id: 'A', icono: '⚡', label: 'A' },
    { id: 'B+', icono: '📈', label: 'B+' },
    { id: 'B-', icono: '📊', label: 'B-' },
    { id: 'C+', icono: '🔹', label: 'C+' },
    { id: 'C-', icono: '▫️', label: 'C-' },
    { id: 'SIN_VOL', icono: '➖', label: 'Sin clasificar' },
  ],
};

const crearEstadoInicialSwitches = () => ({
  estatus: {},
  emp: {},
  mer: {},
  volVal: {},
});

const cumpleCriterios = (item, filtros) => {
  const actEstatus = Object.keys(filtros.estatus).filter((k) => filtros.estatus[k]);
  if (actEstatus.length > 0 && !actEstatus.includes(item.estatusCat || '🟢')) return false;

  const actEmp = Object.keys(filtros.emp).filter((k) => filtros.emp[k]);
  if (actEmp.length > 0 && !actEmp.includes(item.emp || '🥫')) return false;

  const actMer = Object.keys(filtros.mer).filter((k) => filtros.mer[k]);
  const merVal = item.mer ? item.mer : 'SIN_MER';
  if (actMer.length > 0 && !actMer.includes(merVal)) return false;

  const actVol = Object.keys(filtros.volVal).filter((k) => filtros.volVal[k]);
  const volVal = item.volVal ? item.volVal : 'SIN_VOL';
  if (actVol.length > 0 && !actVol.includes(volVal)) return false;

  return true;
};

export default function PedidosAutomaticosModal({ isOpen, onClose, surtidores, foliosCount, onDispersar }) {
  const [sucursal, setSucursal] = useState('SK TAL');
  const [diasCobertura, setDiasCobertura] = useState(15);
  const [tipoAjusteVenta, setTipoAjusteVenta] = useState('INCREMENTO'); // 'INCREMENTO' | 'DECREMENTO'
  const [porcentajeVenta, setPorcentajeVenta] = useState(0); // 0 a 100
  const [paso, setPaso] = useState('EXISTENCIAS'); // 'EXISTENCIAS' | 'CARGANDO' | 'PEDIDO' | 'COMPARATIVA'
  const [progreso, setProgreso] = useState(0);
  const [mensajeCarga, setMensajeCarga] = useState('');
  const [folioGenerado, setFolioGenerado] = useState('');
  const [pedidoGenerado, setPedidoGenerado] = useState([]);

  // Modal de Asignación de Surtidores (2 columnas: Surtidores + Iconos/Criterios o Ubicaciones A-Z)
  const [showAsignarModal, setShowAsignarModal] = useState(false);
  const [surtidorActivo, setSurtidorActivo] = useState('');
  const [modoAsignacion, setModoAsignacion] = useState('CRITERIOS'); // 'CRITERIOS' | 'UBICACIONES'

  // Buscador rápido, renglón activo y referencias para navegar con Enter / Flechas arriba-abajo en Cant. Surtir
  const [busquedaPedido, setBusquedaPedido] = useState('');
  const [claveActiva, setClaveActiva] = useState(null);
  const cantidadInputRefs = useRef([]);

  // Recuperar borrador automáticamente si se recargó la página o se cerró el modal a medias
  useEffect(() => {
    if (!isOpen) return;
    try {
      const guardado = localStorage.getItem(BORRADOR_PEDIDO_KEY);
      if (!guardado) return;
      const borrador = JSON.parse(guardado);
      if (Array.isArray(borrador?.pedidoGenerado) && borrador.pedidoGenerado.length > 0) {
        setSucursal(borrador.sucursal || 'SK TAL');
        setDiasCobertura(borrador.diasCobertura || 15);
        setFolioGenerado(borrador.folioGenerado || '');
        setPedidoGenerado(borrador.pedidoGenerado);
        setPaso('PEDIDO');
      }
    } catch (err) {
      console.error('Error al recuperar borrador del pedido:', err);
    }
  }, [isOpen]);

  // Autoguardar en localStorage cada que se modifica el pedido en revisión
  useEffect(() => {
    if (paso !== 'PEDIDO' || pedidoGenerado.length === 0) return;
    try {
      localStorage.setItem(
        BORRADOR_PEDIDO_KEY,
        JSON.stringify({
          sucursal,
          diasCobertura,
          folioGenerado,
          pedidoGenerado,
          actualizadoEn: Date.now(),
        })
      );
    } catch (err) {
      console.error('Error al autoguardar borrador del pedido:', err);
    }
  }, [paso, sucursal, diasCobertura, folioGenerado, pedidoGenerado]);

  // Datos de la sucursal seleccionada + MATRIZ
  const [datosCrudos, setDatosCrudos] = useState([]);
  const [cargandoDatos, setCargandoDatos] = useState(false);
  const [errorCarga, setErrorCarga] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [soloFaltantes, setSoloFaltantes] = useState(true);

  // Estados para el panel de Switches de Criterios del Excel
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [filtrosActivos, setFiltrosActivos] = useState(crearEstadoInicialSwitches);

  // Estados para la vista Comparativa Global (MATRIZ vs 8 Sucursales)
  const [comparativaData, setComparativaData] = useState([]);
  const [cargandoComp, setCargandoComp] = useState(false);
  const [errorComp, setErrorComp] = useState('');
  const [busquedaComp, setBusquedaComp] = useState('');
  const [soloStockMatrizComp, setSoloStockMatrizComp] = useState(false);

  const toggleSwitch = (grupo, id) => {
    setFiltrosActivos((prev) => ({
      ...prev,
      [grupo]: {
        ...prev[grupo],
        [id]: !prev[grupo][id],
      },
    }));
  };

  const limpiarFiltros = () => setFiltrosActivos(crearEstadoInicialSwitches());

  const totalFiltrosPrendidos = useMemo(() => {
    return Object.values(filtrosActivos).reduce(
      (acc, grupo) => acc + Object.values(grupo).filter(Boolean).length,
      0
    );
  }, [filtrosActivos]);

  // Cargar existencias de la sucursal seleccionada + MATRIZ en paralelo
  useEffect(() => {
    if (!isOpen) return;

    let cancelado = false;

    const cargarExistencias = async () => {
      setCargandoDatos(true);
      setErrorCarga('');
      try {
        const [resSuc, resMatriz] = await Promise.all([
          fetch(`/api/existencias?sucursal=${encodeURIComponent(sucursal)}`),
          fetch('/api/existencias?sucursal=MATRIZ'),
        ]);

        const [jsonSuc, jsonMatriz] = await Promise.all([
          resSuc.json(),
          resMatriz.json(),
        ]);

        if (!jsonSuc.ok) throw new Error(jsonSuc.error || `Error al cargar ${sucursal}`);
        if (!jsonMatriz.ok) throw new Error(jsonMatriz.error || 'Error al cargar MATRIZ');

        const mapaMatriz = new Map();
        for (const m of jsonMatriz.data || []) {
          mapaMatriz.set(m.clave, {
            existencia: Number(m.existencia || 0),
            ubicacion: m.ubicacion || 'SIN-UBI',
          });
        }

        const combinado = (jsonSuc.data || []).map((item) => {
          const infoMatriz = mapaMatriz.get(item.clave);
          return {
            ...item,
            ubicacion: infoMatriz?.ubicacion || item.ubicacion || 'SIN-UBI',
            stockMatriz: infoMatriz ? infoMatriz.existencia : 0,
          };
        });

        if (!cancelado) setDatosCrudos(combinado);
      } catch (err) {
        if (!cancelado) {
          console.error('Error cargando existencias:', err);
          setErrorCarga(err.message || 'No se pudieron cargar las existencias.');
          setDatosCrudos([]);
        }
      } finally {
        if (!cancelado) setCargandoDatos(false);
      }
    };

    cargarExistencias();
    return () => {
      cancelado = true;
    };
  }, [isOpen, sucursal]);

  // Cargar comparativa global (MATRIZ + 8 sucursales) bajo demanda
  const abrirComparativa = async () => {
    setPaso('COMPARATIVA');
    if (comparativaData.length > 0) return;

    setCargandoComp(true);
    setErrorComp('');
    try {
      const codigos = ['MATRIZ', ...SUCURSALES.map((s) => s.codigo)];
      const respuestas = await Promise.all(
        codigos.map((cod) =>
          fetch(`/api/existencias?sucursal=${encodeURIComponent(cod)}`).then((r) => r.json())
        )
      );

      const mapaProductos = new Map();

      respuestas.forEach((json, idx) => {
        const codigoSuc = codigos[idx];
        if (!json.ok || !Array.isArray(json.data)) return;

        for (const item of json.data) {
          const clave = item.clave;
          if (!mapaProductos.has(clave)) {
            mapaProductos.set(clave, {
              clave,
              desc: item.desc || 'SIN DESCRIPCIÓN',
              ubicacionMatriz: codigoSuc === 'MATRIZ' ? item.ubicacion || 'SIN-UBI' : 'SIN-UBI',
              existencias: {},
            });
          }
          const registro = mapaProductos.get(clave);
          if (codigoSuc === 'MATRIZ') {
            registro.desc = item.desc || registro.desc;
            registro.ubicacionMatriz = item.ubicacion || 'SIN-UBI';
          }
          registro.existencias[codigoSuc] = Number(item.existencia || 0);
        }
      });

      const lista = Array.from(mapaProductos.values()).sort((a, b) =>
        a.desc.localeCompare(b.desc)
      );
      setComparativaData(lista);
    } catch (err) {
      console.error('Error cargando comparativa global:', err);
      setErrorComp('No se pudo cargar la comparativa global de sucursales.');
    } finally {
      setCargandoComp(false);
    }
  };

  const comparativaFiltrada = useMemo(() => {
    const q = busquedaComp.trim().toLowerCase();
    return comparativaData.filter((row) => {
      if (soloStockMatrizComp && (row.existencias.MATRIZ || 0) <= 0) return false;
      if (!q) return true;
      return (
        row.clave.toLowerCase().includes(q) ||
        row.desc.toLowerCase().includes(q) ||
        row.ubicacionMatriz.toLowerCase().includes(q)
      );
    });
  }, [comparativaData, busquedaComp, soloStockMatrizComp]);

  const comparativaVisible = comparativaFiltrada.slice(0, 200);

  const exportarComparativaExcel = () => {
    if (comparativaFiltrada.length === 0) return;

    const encabezados = [
      'Clave',
      'Producto',
      'Ubicacion Matriz',
      'MATRIZ',
      ...SUCURSALES.map((s) => s.codigo),
    ];

    const filas = comparativaFiltrada.map((row) => [
      `="${row.clave}"`,
      `"${(row.desc || '').replace(/"/g, '""')}"`,
      `"${row.ubicacionMatriz}"`,
      row.existencias.MATRIZ ?? 0,
      ...SUCURSALES.map((s) => row.existencias[s.codigo] ?? 0),
    ]);

    const contenido =
      '\uFEFF' + [encabezados.join(','), ...filas.map((f) => f.join(','))].join('\n');
    const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const fecha = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Comparativa_Existencias_Matriz_vs_Sucursales_${fecha}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Recálculo automático con % de Incremento/Decremento, Vta/Mes entera y candado de Matriz
  const inventarioCalculado = useMemo(() => {
    const dias = Math.max(1, Number(diasCobertura) || 15);
    const pct = Math.min(100, Math.max(0, Number(porcentajeVenta) || 0));
    const factorVenta =
      tipoAjusteVenta === 'INCREMENTO' ? 1 + pct / 100 : Math.max(0, 1 - pct / 100);

    return datosCrudos.map((item) => {
      const ventaMensualRaw = Number(item.ventaMensual || 0);
      const ventaDiariaRaw = Number(item.ventaDiaria || 0);

      // Venta mensual base con el incremento/decremento aplicado y redondeada a entero cerrado
      const ventaMensualBase = ventaMensualRaw > 0 ? ventaMensualRaw : ventaDiariaRaw * 30;
      const ventaMensualAjustada = ventaMensualBase * factorVenta;
      const ventaMensualEntera = redondearVentaEntera(ventaMensualAjustada);

      const ventaDiariaBase = ventaMensualEntera > 0 ? ventaMensualEntera / 30 : 0;
      const usaVentas = ventaMensualBase > 0;

      // Fraccionamiento (múltiplo de surtido) y Porcentaje de Abasto (punto de reorden)
      const frac = Math.max(1, Number(item.frac || 1));
      const abasRaw = Number(item.abas || 0.25);
      const abas = abasRaw > 1 ? abasRaw / 100 : abasRaw > 0 ? abasRaw : 0.25;

      // Máximo redondeado hacia arriba al múltiplo exacto de Frac
      const metaBase = usaVentas ? ventaDiariaBase * dias : Number(item.maximo || 0) * factorVenta;
      const metaStock = metaBase > 0 ? Math.ceil(metaBase / frac) * frac : 0;

      // Mínimo = ROUND(Max * Abas)
      const minimoCalc = metaStock > 0 ? Math.round(metaStock * abas) : 0;

      const esNegativa = Number(item.existencia) < 0;
      const existenciaReal = Math.max(0, Number(item.existencia || 0));

      // Solo entra a pedido si la existencia de sucursal está en o por debajo del Mínimo (Abas)
      const requiere = metaStock > 0 && existenciaReal <= minimoCalc;
      const faltanteBruto = requiere ? Math.max(0, metaStock - existenciaReal) : 0;
      const faltante = faltanteBruto > 0 ? Math.ceil(faltanteBruto / frac) * frac : 0;

      // Candado de Matriz: si está en 0 no pide; si hay menos de lo requerido, pide lo disponible en Matriz
      const disponibleMatriz = Math.max(0, Math.floor(Number(item.stockMatriz || 0)));
      let surtible = 0;
      if (requiere && disponibleMatriz > 0) {
        if (disponibleMatriz >= faltante) {
          surtible = faltante;
        } else if (disponibleMatriz >= frac) {
          surtible = Math.floor(disponibleMatriz / frac) * frac;
        } else {
          surtible = disponibleMatriz;
        }
      }

      let estadoStock = 'OK';
      if (requiere) {
        if (surtible <= 0) estadoStock = 'SIN_STOCK';
        else if (surtible < faltante) estadoStock = 'PARCIAL';
        else estadoStock = 'COMPLETO';
      }

      return {
        ...item,
        frac,
        abas,
        ventaDiariaBase,
        ventaMensualCalc: ventaMensualEntera,
        usaVentas,
        metaStock,
        minimoCalc,
        esNegativa,
        requiere,
        faltante,
        surtible,
        estadoStock,
      };
    });
  }, [datosCrudos, diasCobertura, tipoAjusteVenta, porcentajeVenta]);

  // Aplica los switches de criterios del Excel
  const itemsConFaltante = useMemo(
    () =>
      inventarioCalculado.filter(
        (item) => item.requiere && cumpleCriterios(item, filtrosActivos)
      ),
    [inventarioCalculado, filtrosActivos]
  );

  const itemsPorSurtir = useMemo(
    () =>
      itemsConFaltante
        .filter((item) => item.surtible > 0)
        .map((item) => ({
          ...item,
          cantSolicitada: item.faltante,
          surtidorAsignado: '',
        })),
    [itemsConFaltante]
  );

  const listaFiltrada = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return inventarioCalculado.filter((item) => {
      if (soloFaltantes && !item.requiere) return false;
      if (!cumpleCriterios(item, filtrosActivos)) return false;
      if (!q) return true;
      return (
        item.clave.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.ubicacion.toLowerCase().includes(q)
      );
    });
  }, [inventarioCalculado, soloFaltantes, busqueda, filtrosActivos]);

  const listaVisible = listaFiltrada.slice(0, 200);

  // Pedido ordenado alfabéticamente para la pantalla de revisión y navegación con teclado
  const pedidoOrdenado = useMemo(
    () =>
      [...pedidoGenerado].sort((a, b) =>
        String(a.desc || '').localeCompare(String(b.desc || ''), 'es', {
          sensitivity: 'base',
        })
      ),
    [pedidoGenerado]
  );

  // Filtro rápido en tiempo real para la pantalla de revisión (busca por producto, clave o ubicación)
  const pedidoFiltrado = useMemo(() => {
    const q = busquedaPedido.trim().toLowerCase();
    if (!q) return pedidoOrdenado;
    return pedidoOrdenado.filter(
      (item) =>
        String(item.desc || '').toLowerCase().includes(q) ||
        String(item.clave || '').toLowerCase().includes(q) ||
        String(item.ubicacion || '').toLowerCase().includes(q)
    );
  }, [pedidoOrdenado, busquedaPedido]);

  // Solo los productos con cantidad mayor a 0 (los en 0 se excluyen de dispersión, Excel, PDF y Ticket)
  const pedidoValido = useMemo(
    () => pedidoOrdenado.filter((p) => Number(p.cantSolicitada) > 0),
    [pedidoOrdenado]
  );

  // Ubicaciones únicas agrupadas por letra (A-Z) solo de productos con cantidad > 0
  const ubicacionesPorLetra = useMemo(() => {
    const mapa = {};
    const unicas = [...new Set(pedidoValido.map((p) => String(p.ubicacion || 'SIN-UBI').trim()))].sort(
      (a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' })
    );

    for (const ubi of unicas) {
      const letra = ubi.charAt(0).toUpperCase() || '#';
      if (!mapa[letra]) mapa[letra] = [];
      mapa[letra].push(ubi);
    }

    return Object.entries(mapa).sort(([a], [b]) => a.localeCompare(b, 'es'));
  }, [pedidoValido]);

  // Agrupación por Iconos / Criterios (Empaque, Mercado/Marca y Estatus) solo de productos con cantidad > 0
  const gruposPorCriterios = useMemo(() => {
    const secciones = [
      {
        campo: 'emp',
        titulo: '📦 Por Empaque / Tipo de Surtido',
        opciones: CRITERIOS_EXCEL.emp,
        obtenerValor: (p) => p.emp || '🥫',
      },
      {
        campo: 'mer',
        titulo: '🏷️ Por Mercado / Marca',
        opciones: CRITERIOS_EXCEL.mer,
        obtenerValor: (p) => (p.mer ? p.mer : 'SIN_MER'),
      },
      {
        campo: 'estatus',
        titulo: '🚦 Por Estatus (Activo / Rojo)',
        opciones: CRITERIOS_EXCEL.estatus,
        obtenerValor: (p) => p.estatusCat || '🟢',
      },
    ];

    return secciones
      .map((sec) => {
        const items = sec.opciones
          .map((op) => {
            const prods = pedidoValido.filter((p) => sec.obtenerValor(p) === op.id);
            const piezas = prods.reduce((acc, p) => acc + Number(p.cantSolicitada || 0), 0);
            const surtidoresUnicos = [...new Set(prods.map((p) => p.surtidorAsignado).filter(Boolean))];
            return {
              ...op,
              campo: sec.campo,
              productos: prods,
              piezas,
              surtidoresUnicos,
            };
          })
          .filter((g) => g.productos.length > 0);
        return { ...sec, items };
      })
      .filter((sec) => sec.items.length > 0);
  }, [pedidoValido]);

  const totalPiezasPedido = useMemo(
    () => pedidoValido.reduce((acc, item) => acc + (Number(item.cantSolicitada) || 0), 0),
    [pedidoValido]
  );

  if (!isOpen) return null;

  const iniciarGeneracion = () => {
    if (itemsPorSurtir.length === 0) {
      alert(`La sucursal ${sucursal} no tiene productos por surtir con los criterios actuales y stock en MATRIZ.`);
      return;
    }

    const nuevoFolio = `FOL-2026-00${foliosCount + 1}`;
    setFolioGenerado(nuevoFolio);
    setPaso('CARGANDO');
    setProgreso(0);
    setMensajeCarga(`Calculando cobertura a ${diasCobertura} días con Frac/Abas para ${sucursal}...`);

    let actual = 0;
    const intervalo = setInterval(() => {
      actual += Math.floor(Math.random() * 20) + 18;
      if (actual >= 40 && actual < 75) {
        setMensajeCarga('Validando múltiplos de fraccionamiento en MATRIZ...');
      } else if (actual >= 75) {
        setMensajeCarga('Preparando pantalla de revisión previa...');
      }

      if (actual >= 100) {
        actual = 100;
        clearInterval(intervalo);
        setTimeout(() => {
          setPedidoGenerado(itemsPorSurtir);
          setPaso('PEDIDO');
        }, 250);
      }
      setProgreso(actual);
    }, 180);
  };

  // Abrir modal de Asignar Surtidores
  const abrirModalAsignar = (modoInicial = 'CRITERIOS') => {
    if (!surtidorActivo && surtidores.length > 0) {
      const primero = typeof surtidores[0] === 'string' ? surtidores[0] : surtidores[0].nombre;
      setSurtidorActivo(primero);
    }
    setModoAsignacion(modoInicial);
    setShowAsignarModal(true);
  };

  // Guardar respaldo del pedido en archivo (.json) y pasar directo a Asignar Surtidores por Iconos
  const guardarPedidoYAsignar = () => {
    if (pedidoValido.length === 0) {
      alert('No hay productos con cantidad mayor a 0 para guardar.');
      return;
    }

    const respaldo = {
      folio: folioGenerado,
      sucursal,
      diasCobertura,
      tipoAjusteVenta,
      porcentajeVenta,
      guardadoEn: new Date().toISOString(),
      totalProductos: pedidoValido.length,
      totalPiezas: totalPiezasPedido,
      productos: pedidoValido,
    };

    try {
      localStorage.setItem(BORRADOR_PEDIDO_KEY, JSON.stringify({
        sucursal,
        diasCobertura,
        folioGenerado,
        pedidoGenerado,
        actualizadoEn: Date.now(),
      }));
    } catch (err) {
      console.error('Error guardando respaldo en localStorage:', err);
    }

    const blob = new Blob([JSON.stringify(respaldo, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const fecha = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Respaldo_${folioGenerado}_${sucursal.replace(/\s+/g, '_')}_${fecha}.json`;
    link.click();
    URL.revokeObjectURL(url);

    abrirModalAsignar('CRITERIOS');
  };

  // Candado: al asignar a un surtidor, SOLO toma productos libres (!item.surtidorAsignado).
  // Solo se libera si Dirección elige explícitamente "Quitar asignación" (nombreSurtidor === '').
  const aplicarAsignacionSegura = (item, nombreSurtidor) => {
    if (nombreSurtidor === '') {
      return { ...item, surtidorAsignado: '' };
    }
    if (item.surtidorAsignado) {
      return item;
    }
    return { ...item, surtidorAsignado: nombreSurtidor };
  };

  // Asignar todos los productos LIBRES que coincidan con un Icono / Criterio
  const asignarPorCriterio = (campo, idValor, nombreSurtidor) => {
    setPedidoGenerado((prev) =>
      prev.map((item) => {
        if (Number(item.cantSolicitada) <= 0) return item;
        let valorItem = '';
        if (campo === 'emp') valorItem = item.emp || '🥫';
        else if (campo === 'mer') valorItem = item.mer ? item.mer : 'SIN_MER';
        else if (campo === 'estatus') valorItem = item.estatusCat || '🟢';

        return valorItem === idValor
          ? aplicarAsignacionSegura(item, nombreSurtidor)
          : item;
      })
    );
  };

  // Asignar toda una letra (A, B, C...) respetando lo ya asignado a otros surtidores
  const asignarPorLetra = (letra, nombreSurtidor) => {
    setPedidoGenerado((prev) =>
      prev.map((item) =>
        Number(item.cantSolicitada) > 0 &&
        String(item.ubicacion || 'SIN-UBI').trim().charAt(0).toUpperCase() === letra
          ? aplicarAsignacionSegura(item, nombreSurtidor)
          : item
      )
    );
  };

  // Asignar una ubicación/pasillo específico (ej. K23) respetando lo ya asignado
  const asignarPorUbicacion = (ubicacion, nombreSurtidor) => {
    setPedidoGenerado((prev) =>
      prev.map((item) =>
        Number(item.cantSolicitada) > 0 &&
        String(item.ubicacion || 'SIN-UBI').trim() === ubicacion
          ? aplicarAsignacionSegura(item, nombreSurtidor)
          : item
      )
    );
  };

  const actualizarCantidad = (clave, valor) => {
    if (valor === '') {
      setPedidoGenerado((prev) =>
        prev.map((item) => (item.clave === clave ? { ...item, cantSolicitada: '' } : item))
      );
      return;
    }
    const num = parseInt(valor, 10);
    if (Number.isNaN(num)) return;
    setPedidoGenerado((prev) =>
      prev.map((item) =>
        item.clave === clave ? { ...item, cantSolicitada: Math.max(0, num) } : item
      )
    );
  };

  // Permite dejar en 0 para excluir del pedido
  const normalizarCantidad = (clave) => {
    setPedidoGenerado((prev) =>
      prev.map((item) => {
        if (item.clave !== clave) return item;
        const num = parseInt(item.cantSolicitada, 10);
        return { ...item, cantSolicitada: Number.isNaN(num) || num < 0 ? 0 : num };
      })
    );
  };

  // Navegación con teclado (Enter, Flecha Abajo, Flecha Arriba) sin brincos de scroll
  const manejarTecladoCantidad = (e, idx, clave) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      normalizarCantidad(clave);
      const siguiente = cantidadInputRefs.current[idx + 1];
      if (siguiente) {
        siguiente.focus({ preventScroll: true });
        siguiente.select();
        siguiente.closest('tr')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      normalizarCantidad(clave);
      const anterior = cantidadInputRefs.current[idx - 1];
      if (anterior) {
        anterior.focus({ preventScroll: true });
        anterior.select();
        anterior.closest('tr')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    }
  };

  const eliminarRenglon = (clave) => {
    setPedidoGenerado((prev) => prev.filter((item) => item.clave !== clave));
  };

  // 1. Exportar pedido a Excel (.csv) — excluye productos en 0
  const exportarExcel = () => {
    if (pedidoValido.length === 0) return;

    const encabezados = [
      'Ubicacion Matriz',
      'Clave',
      'Producto',
      'Frac',
      'Abas %',
      'Venta Mensual',
      'Existencia Sucursal',
      'Stock Matriz',
      `Cant. Surtir (${diasCobertura}d)`,
      'Surtidor',
    ];
    const filas = pedidoValido.map((p) => [
      `"${p.ubicacion}"`,
      `="${p.clave}"`,
      `"${(p.desc || '').replace(/"/g, '""')}"`,
      p.frac,
      `${Math.round(p.abas * 100)}%`,
      p.ventaMensualCalc,
      p.existencia,
      p.stockMatriz,
      p.cantSolicitada,
      `"${p.surtidorAsignado || 'LIBRE'}"`,
    ]);

    const contenido = '\uFEFF' + [encabezados.join(','), ...filas.map((f) => f.join(','))].join('\n');
    const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `${folioGenerado}_${sucursal.replace(/\s+/g, '_')}_${diasCobertura}d.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // 2. Imprimir / Guardar como PDF (Hoja Carta) — excluye productos en 0
  const imprimirPDF = () => {
    if (pedidoValido.length === 0) return;

    const ventana = window.open('', '_blank', 'width=900,height=700');
    if (!ventana) return;

    const fecha = new Date().toLocaleString('es-MX');
    const textoAjuste =
      porcentajeVenta > 0
        ? `${tipoAjusteVenta === 'INCREMENTO' ? '+' : '-'}${porcentajeVenta}% (${tipoAjusteVenta === 'INCREMENTO' ? 'Incremento' : 'Decremento'})`
        : '0% (Sin ajuste)';

    const filasHtml = pedidoValido
      .map(
        (p, idx) => `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td style="font-family:monospace; font-weight:bold;">${p.ubicacion}</td>
          <td style="font-family:monospace;">${p.clave}</td>
          <td>${p.desc}</td>
          <td style="text-align:center;">x${p.frac}</td>
          <td style="text-align:center;">${p.existencia}</td>
          <td style="text-align:center;">${p.stockMatriz}</td>
          <td style="text-align:center; font-weight:bold; font-size:13px;">${p.cantSolicitada}</td>
          <td>${p.surtidorAsignado || 'Libre'}</td>
        </tr>`
      )
      .join('');

    ventana.document.write(`
      <html>
        <head>
          <title>Pedido ${folioGenerado} - ${sucursal}</title>
          <style>
            @page { size: letter portrait; margin: 12mm; }
            body { font-family: Arial, sans-serif; font-size: 11px; color: #111; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 12px; }
            h1 { margin: 0; font-size: 18px; }
            .meta { font-size: 11px; line-height: 1.5; }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; }
            th, td { border: 1px solid #cbd5e1; padding: 5px 6px; text-align: left; }
            th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; }
            .totales { margin-top: 12px; text-align: right; font-size: 12px; font-weight: bold; }
            .firmas { display: flex; justify-content: space-between; margin-top: 40px; }
            .firma { width: 28%; border-top: 1px solid #111; text-align: center; padding-top: 4px; font-size: 10px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1>TU COMPRA PRÁCTICA — ORDEN DE SURTIDO</h1>
              <div class="meta">
                <strong>Origen:</strong> MATRIZ &rarr; <strong>Destino:</strong> ${sucursal}<br/>
                <strong>Cobertura calculada:</strong> ${diasCobertura} días (Múltiplos Frac + % Abas)<br/>
                <strong>Ajuste de venta:</strong> ${textoAjuste}
              </div>
            </div>
            <div class="meta" style="text-align:right;">
              <strong>FOLIO:</strong> ${folioGenerado}<br/>
              <strong>FECHA:</strong> ${fecha}
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="text-align:center;">#</th>
                <th>Ubicación</th>
                <th>Clave</th>
                <th>Producto</th>
                <th style="text-align:center;">Frac</th>
                <th style="text-align:center;">Exist. Suc</th>
                <th style="text-align:center;">Stock Matriz</th>
                <th style="text-align:center;">A Surtir</th>
                <th>Surtidor</th>
              </tr>
            </thead>
            <tbody>${filasHtml}</tbody>
          </table>

          <div class="totales">
            Total Renglones: ${pedidoValido.length} &nbsp;|&nbsp; Total Piezas a Surtir: ${totalPiezasPedido}
          </div>

          <div class="firmas">
            <div class="firma">Elaboró / Dirección</div>
            <div class="firma">Surtió (Bodega Matriz)</div>
            <div class="firma">Recibió (${sucursal})</div>
          </div>

          <script>
            window.onload = () => { window.print(); };
          </script>
        </body>
      </html>
    `);
    ventana.document.close();
  };

  // 3. Imprimir Ticket Térmico (80mm) — excluye productos en 0
  const imprimirTicket = () => {
    if (pedidoValido.length === 0) return;

    const ventana = window.open('', '_blank', 'width=350,height=600');
    if (!ventana) return;

    const fecha = new Date().toLocaleString('es-MX');
    const textoAjuste =
      porcentajeVenta > 0
        ? `${tipoAjusteVenta === 'INCREMENTO' ? '+' : '-'}${porcentajeVenta}%`
        : '0%';

    const filasHtml = pedidoValido
      .map(
        (p) => `
        <tr>
          <td style="font-weight:bold; padding:3px 0; vertical-align:top;">${p.ubicacion}</td>
          <td style="padding:3px 4px;">
            ${p.desc}<br/>
            <span style="font-size:10px;">${p.clave} · x${p.frac}${p.surtidorAsignado ? ` · ${p.surtidorAsignado}` : ''}</span>
          </td>
          <td style="text-align:right; font-weight:bold; font-size:13px; vertical-align:top;">${p.cantSolicitada}</td>
        </tr>`
      )
      .join('');

    ventana.document.write(`
      <html>
        <head>
          <title>Ticket ${folioGenerado}</title>
          <style>
            @page { size: 80mm auto; margin: 2mm; }
            body { font-family: monospace; font-size: 11px; width: 76mm; margin: 0 auto; color: #000; }
            h2 { text-align: center; margin: 0 0 4px 0; font-size: 14px; }
            .meta { border-top: 1px dashed #000; border-bottom: 1px dashed #000; padding: 4px 0; margin-bottom: 6px; }
            table { width: 100%; border-collapse: collapse; }
            th { border-bottom: 1px solid #000; text-align: left; font-size: 10px; padding-bottom: 2px; }
            tr { border-bottom: 1px dotted #ccc; }
            .totales { margin-top: 8px; border-top: 1px dashed #000; padding-top: 6px; font-weight: bold; text-align: right; }
          </style>
        </head>
        <body>
          <h2>TU COMPRA PRACTICA</h2>
          <div class="meta">
            <div>FOLIO: <strong>${folioGenerado}</strong></div>
            <div>ORIGEN: MATRIZ &rarr; DESTINO: <strong>${sucursal}</strong></div>
            <div>COBERTURA: ${diasCobertura} DIAS | AJUSTE: <strong>${textoAjuste}</strong></div>
            <div>FECHA: ${fecha}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>UBIC</th>
                <th>PRODUCTO</th>
                <th style="text-align:right;">CANT</th>
              </tr>
            </thead>
            <tbody>${filasHtml}</tbody>
          </table>
          <div class="totales">
            RENGLONES: ${pedidoValido.length} | PIEZAS: ${totalPiezasPedido}
          </div>
          <script>
            window.onload = () => { window.print(); window.close(); };
          </script>
        </body>
      </html>
    `);
    ventana.document.close();
  };

  // Dispersa ya ordenado por Ubicación (*, números, A-Z) para que el surtidor no reciba nada aleatorio
  const confirmarDispersion = () => {
    if (pedidoValido.length === 0) {
      alert('No hay productos con cantidad mayor a 0 para dispersar.');
      return;
    }

    const sinAsignar = pedidoValido.filter((p) => !p.surtidorAsignado);
    if (sinAsignar.length > 0) {
      const continuar = confirm(
        `Hay ${sinAsignar.length} producto(s) sin surtidor asignado (quedarán libres). ¿Deseas dispersar el pedido así?`
      );
      if (!continuar) return;
    }

    const ordenadosPorUbicacion = [...pedidoValido].sort((a, b) =>
      String(a.ubicacion || 'ZZZ').trim().localeCompare(
        String(b.ubicacion || 'ZZZ').trim(),
        'es',
        { numeric: true, sensitivity: 'base' }
      )
    );

    const productosListos = ordenadosPorUbicacion.map((p) => ({
      clave: p.clave,
      desc: p.desc,
      ubicacion: p.ubicacion,
      clavesAlternas: p.clavesAlternas || [],
      presentaciones: p.presentaciones || [],
      cantSolicitada: parseInt(p.cantSolicitada, 10),
      cantAuditoria: 0,
      folio: folioGenerado,
      estatus: 'EN_PROCESO',
      surtidorReal: null,
      surtidorAsignado: p.surtidorAsignado || null,
      sucursal: sucursal,
    }));

    localStorage.removeItem(BORRADOR_PEDIDO_KEY);
    onDispersar(productosListos, folioGenerado);
    cerrarYResetear();
  };

  const cerrarYResetear = () => {
    setPaso('EXISTENCIAS');
    setProgreso(0);
    setPedidoGenerado([]);
    setBusqueda('');
    setBusquedaPedido('');
    setBusquedaComp('');
    setComparativaData([]);
    setMostrarFiltros(false);
    setShowAsignarModal(false);
    setClaveActiva(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-[#131b2c] border border-cyan-500/50 w-full max-w-7xl rounded-2xl p-6 shadow-2xl relative max-h-[92vh] flex flex-col">

        {/* HEADER DEL MODAL */}
        <div className="flex flex-wrap justify-between items-center gap-3 border-b border-[#1e293b] pb-3 mb-4 shrink-0">
          <div>
            <h3 className="text-base font-black text-white uppercase flex items-center">
              <span className="text-xl mr-2">🤖</span>
              {paso === 'COMPARATIVA'
                ? 'Comparativa Global de Existencias (Matriz vs Todas las Sucursales)'
                : `Pedidos Automáticos (${diasCobertura} Días · Frac + % Abas)`}
            </h3>
            <p className="text-[11px] text-slate-400">
              {paso === 'EXISTENCIAS' && 'Paso 1: Elige sucursal, días de cobertura y ajuste de venta (%) para calcular el resurtido contra stock de MATRIZ.'}
              {paso === 'CARGANDO' && 'Paso 2: Filtrando productos surtibles...'}
              {paso === 'PEDIDO' && `Paso 3 (Revisión Previa): Solo productos a surtir del folio ${folioGenerado}. Usa Enter o ↑/↓ para moverte; pon 0 para excluir un producto.`}
              {paso === 'COMPARATIVA' && 'Vista completa de existencias por sucursal comparadas contra MATRIZ.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {paso === 'EXISTENCIAS' && (
              <>
                <button
                  onClick={() => setMostrarFiltros(true)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black transition shadow flex items-center gap-1.5 ${
                    totalFiltrosPrendidos > 0
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-600'
                  }`}
                >
                  🎛️ Criterios
                  {totalFiltrosPrendidos > 0 && (
                    <span className="bg-slate-950 text-amber-400 px-1.5 py-0.5 rounded-full text-[10px] font-mono">
                      {totalFiltrosPrendidos}
                    </span>
                  )}
                </button>
                <button
                  onClick={abrirComparativa}
                  className="px-3.5 py-2 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white transition shadow"
                >
                  🌐 Comparativa Todas vs Matriz
                </button>
              </>
            )}
            {paso === 'COMPARATIVA' && (
              <button
                onClick={() => setPaso('EXISTENCIAS')}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
              >
                ← Volver a Pedidos
              </button>
            )}
            <button onClick={cerrarYResetear} className="text-slate-400 hover:text-white text-xl transition px-1">
              ✕
            </button>
          </div>
        </div>

        {/* ============================================================ */}
        {/* PANTALLA EXTRA: COMPARATIVA GLOBAL TODAS LAS SUCURSALES VS MATRIZ */}
        {/* ============================================================ */}
        {paso === 'COMPARATIVA' && (
          <div className="flex-1 flex flex-col min-h-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b0f19] p-3.5 rounded-xl border border-[#1e293b] shrink-0">
              <div className="flex-1 min-w-[240px]">
                <input
                  type="text"
                  value={busquedaComp}
                  onChange={(e) => setBusquedaComp(e.target.value)}
                  placeholder="Buscar por clave, producto o ubicación de Matriz..."
                  className="w-full bg-[#131b2c] border border-slate-700 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={soloStockMatrizComp}
                  onChange={(e) => setSoloStockMatrizComp(e.target.checked)}
                  className="accent-cyan-400"
                />
                Solo con existencia en Matriz
              </label>

              <div className="text-xs text-slate-400 font-mono">
                Total: <strong className="text-white">{comparativaFiltrada.length}</strong> productos
              </div>

              <button
                onClick={exportarComparativaExcel}
                disabled={cargandoComp || comparativaFiltrada.length === 0}
                className="px-4 py-2.5 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white transition disabled:opacity-40"
              >
                📊 Exportar Comparativa a Excel
              </button>
            </div>

            {errorComp && (
              <div className="bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs p-3 rounded-xl">
                ❌ {errorComp}
              </div>
            )}

            <div className="flex-1 overflow-auto border border-[#1e293b] rounded-xl bg-[#0b0f19]">
              {cargandoComp ? (
                <div className="py-20 text-center text-xs text-cyan-400 font-bold animate-pulse">
                  ⏳ Consultando existencias de MATRIZ y las 8 sucursales en paralelo...
                </div>
              ) : (
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-900 text-slate-400 uppercase font-bold sticky top-0 border-b border-[#1e293b] z-10">
                    <tr>
                      <th className="p-3">Clave</th>
                      <th className="p-3">Producto</th>
                      <th className="p-3 text-center bg-cyan-950/60 text-cyan-300 border-x border-cyan-500/30">
                        MATRIZ
                      </th>
                      {SUCURSALES.map((s) => (
                        <th key={s.codigo} className="p-3 text-center">
                          {s.codigo}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e293b]">
                    {comparativaVisible.length === 0 ? (
                      <tr>
                        <td colSpan={3 + SUCURSALES.length} className="p-8 text-center text-slate-500">
                          No hay productos que coincidan con la búsqueda.
                        </td>
                      </tr>
                    ) : (
                      comparativaVisible.map((row) => {
                        const stockM = row.existencias.MATRIZ ?? 0;
                        return (
                          <tr key={row.clave} className="hover:bg-slate-800/40">
                            <td className="p-3 font-mono text-slate-400">{row.clave}</td>
                            <td className="p-3 max-w-[260px] truncate" title={row.desc}>
                              <span className="font-bold text-white">{row.desc}</span>
                            </td>
                            <td className="p-3 text-center font-mono font-black bg-cyan-950/30 border-x border-cyan-500/20">
                              <span className={stockM > 0 ? 'text-[#00f0b5]' : 'text-slate-500'}>
                                {stockM}
                              </span>
                            </td>
                            {SUCURSALES.map((s) => {
                              const val = row.existencias[s.codigo] ?? 0;
                              return (
                                <td key={s.codigo} className="p-3 text-center font-mono font-bold">
                                  <span
                                    className={
                                      val < 0
                                        ? 'text-rose-400'
                                        : val === 0
                                        ? 'text-slate-600'
                                        : 'text-slate-200'
                                    }
                                  >
                                    {val}
                                  </span>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              )}
            </div>

            {comparativaFiltrada.length > 200 && (
              <p className="text-[11px] text-slate-400 text-right shrink-0">
                Mostrando los primeros 200 de {comparativaFiltrada.length} productos (al exportar a Excel se descargan todos).
              </p>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* PANTALLA 1: EXISTENCIAS + SELECTOR DE DÍAS Y PORCENTAJE */}
        {/* ============================================================ */}
        {paso === 'EXISTENCIAS' && (
          <div className="flex-1 flex flex-col min-h-0 space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-3 items-end bg-[#0b0f19] p-4 rounded-xl border border-[#1e293b]">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                  Sucursal Destino:
                </label>
                <select
                  value={sucursal}
                  onChange={(e) => setSucursal(e.target.value)}
                  disabled={cargandoDatos}
                  className="w-full bg-[#131b2c] border border-slate-700 rounded-xl p-2.5 text-xs text-white font-bold focus:outline-none focus:border-cyan-400 disabled:opacity-50"
                >
                  {SUCURSALES.map((s) => (
                    <option key={s.codigo} value={s.codigo}>
                      {s.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end gap-2">
                <div className="w-20 shrink-0">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                    Días:
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={diasCobertura}
                    onChange={(e) => setDiasCobertura(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-full text-center bg-[#131b2c] border border-slate-700 rounded-xl py-2.5 text-xs font-mono font-black text-cyan-300 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="flex-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                    Ajuste Venta (%):
                  </label>
                  <div className="flex items-center gap-1">
                    <select
                      value={tipoAjusteVenta}
                      onChange={(e) => setTipoAjusteVenta(e.target.value)}
                      className="bg-[#131b2c] border border-slate-700 rounded-xl py-2.5 px-2 text-xs font-black text-white focus:outline-none focus:border-cyan-400"
                    >
                      <option value="INCREMENTO">+ Inc</option>
                      <option value="DECREMENTO">- Dec</option>
                    </select>
                    <select
                      value={porcentajeVenta}
                      onChange={(e) => setPorcentajeVenta(Number(e.target.value))}
                      className="flex-1 bg-[#131b2c] border border-slate-700 rounded-xl py-2.5 px-2 text-xs font-mono font-black text-[#00f0b5] focus:outline-none focus:border-cyan-400"
                    >
                      {Array.from({ length: 21 }, (_, i) => i * 5).map((p) => (
                        <option key={p} value={p}>
                          {p}%
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                  Buscar clave, producto o ubicación:
                </label>
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Ej. 750630, ZOTE, K23..."
                  className="w-full bg-[#131b2c] border border-slate-700 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="flex items-center justify-between gap-2 bg-[#131b2c] px-3 py-2 rounded-xl border border-[#1e293b]">
                <div className="text-[11px] text-slate-300">
                  <div>
                    Faltantes: <span className="font-black text-amber-400 font-mono">{itemsConFaltante.length}</span>
                  </div>
                  <div>
                    Surtibles: <span className="font-black text-[#00f0b5] font-mono">{itemsPorSurtir.length}</span>
                  </div>
                </div>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={soloFaltantes}
                    onChange={(e) => setSoloFaltantes(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  Solo faltantes
                </label>
              </div>
            </div>

            {errorCarga && (
              <div className="bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs p-3 rounded-xl">
                ❌ {errorCarga}
              </div>
            )}

            <div className="flex-1 overflow-y-auto border border-[#1e293b] rounded-xl bg-[#0b0f19]">
              {cargandoDatos ? (
                <div className="py-16 text-center text-xs text-cyan-400 font-bold animate-pulse">
                  ⏳ Cargando catálogo completo de {sucursal} y cruzando con MATRIZ...
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-400 uppercase font-bold sticky top-0 border-b border-[#1e293b]">
                    <tr>
                      <th className="p-3">Ubic. Matriz</th>
                      <th className="p-3">Código / Producto</th>
                      <th className="p-3 text-center">Máx / Mín ({diasCobertura}d)</th>
                      <th className="p-3 text-center">Vta/Mes</th>
                      <th className="p-3 text-center">Stock Matriz</th>
                      <th className="p-3 text-center">Exist. Suc</th>
                      <th className="p-3 text-center">Status</th>
                      <th className="p-3 text-center">Faltante</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e293b]">
                    {listaVisible.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-500">
                          No hay productos que coincidan con el filtro actual.
                        </td>
                      </tr>
                    ) : (
                      listaVisible.map((item) => (
                        <tr
                          key={item.clave}
                          className={`hover:bg-slate-800/40 ${item.requiere ? 'bg-amber-500/5' : 'opacity-60'}`}
                        >
                          <td className="p-3 font-mono font-bold text-[#00f0b5]">{item.ubicacion}</td>
                          <td className="p-3">
                            <span className="block font-bold text-white">{item.desc}</span>
                            <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1.5">
                              <span>{item.clave}</span>
                              <span>{item.estatusCat}</span>
                              <span>{item.emp}</span>
                              {item.mer && <span>{item.mer}</span>}
                              {item.volVal && (
                                <span className="px-1 rounded bg-slate-800 text-cyan-300 font-bold">
                                  {item.volVal}
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="p-3 text-center font-mono">
                            <span className="text-slate-200 font-bold">
                              {item.metaStock} / {item.minimoCalc}
                            </span>
                            <span className="block text-[9px] text-slate-400">
                              Frac x{item.frac} · {Math.round(item.abas * 100)}%
                            </span>
                          </td>
                          <td className="p-3 text-center font-mono text-cyan-300 font-bold">
                            {item.usaVentas ? item.ventaMensualCalc : '-'}
                          </td>
                          <td className="p-3 text-center font-mono font-bold text-slate-200">
                            {item.stockMatriz}
                          </td>
                          <td className="p-3 text-center font-mono font-black text-sm">
                            <span className={item.requiere ? 'text-rose-400' : 'text-emerald-400'}>
                              {item.existencia}
                            </span>
                            {item.esNegativa && (
                              <span className="block text-[9px] text-rose-400 font-bold uppercase">
                                Revisar inv.
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-center">
                            {item.estadoStock === 'COMPLETO' && (
                              <span className="px-2.5 py-1 rounded bg-cyan-500/20 text-cyan-300 font-mono font-black">
                                COMPLETO (+{item.surtible})
                              </span>
                            )}
                            {item.estadoStock === 'PARCIAL' && (
                              <span className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 font-mono font-black">
                                PARCIAL (+{item.surtible})
                              </span>
                            )}
                            {item.estadoStock === 'SIN_STOCK' && (
                              <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 text-[10px] font-bold">
                                Sin stock Matriz
                              </span>
                            )}
                            {item.estadoStock === 'OK' && (
                              <span className="text-[10px] text-emerald-400 font-bold">OK</span>
                            )}
                          </td>
                          <td className="p-3 text-center font-mono text-amber-300 font-black text-sm">
                            {item.requiere ? item.faltante : '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>

            {listaFiltrada.length > 200 && (
              <p className="text-[11px] text-slate-400 text-right">
                Mostrando los primeros 200 de {listaFiltrada.length} productos (al pasar a revisión se incluyen todos los surtibles).
              </p>
            )}

            <div className="flex justify-end gap-3 pt-1 shrink-0">
              <button
                onClick={cerrarYResetear}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-800 text-slate-300 hover:bg-slate-700"
              >
                Cancelar
              </button>
              <button
                onClick={iniciarGeneracion}
                disabled={cargandoDatos || itemsPorSurtir.length === 0}
                className="px-6 py-2.5 rounded-xl text-xs font-black bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition shadow-lg disabled:opacity-40"
              >
                👁️ Revisar Pedido a Surtir ({itemsPorSurtir.length} productos)
              </button>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* PANTALLA 2: BARRA DE CARGA */}
        {/* ============================================================ */}
        {paso === 'CARGANDO' && (
          <div className="py-16 flex flex-col items-center justify-center space-y-5">
            <div className="text-5xl animate-bounce">📦</div>
            <h4 className="text-sm font-black text-cyan-400 uppercase tracking-wider">{mensajeCarga}</h4>
            <div className="w-full max-w-md bg-slate-800 rounded-full h-4 overflow-hidden border border-slate-700 p-0.5">
              <div
                className="bg-gradient-to-r from-cyan-500 to-[#00f0b5] h-full rounded-full transition-all duration-300"
                style={{ width: `${progreso}%` }}
              ></div>
            </div>
            <span className="text-2xl font-black font-mono text-white">{progreso}%</span>
          </div>
        )}

        {/* ============================================================ */}
        {/* PANTALLA 3: REVISIÓN PREVIA (SOLO LO QUE SE SURTIRÁ) */}
        {/* ============================================================ */}
        {paso === 'PEDIDO' && (
          <div className="flex-1 flex flex-col min-h-0 space-y-3">

            <div className="flex flex-wrap justify-between items-center bg-[#0b0f19] p-3 rounded-xl border border-cyan-500/30 gap-2 shrink-0">
              <div className="flex items-center gap-3">
                <span className="text-xs font-black font-mono text-cyan-400 bg-cyan-500/10 px-3 py-1 rounded-lg border border-cyan-500/30">
                  {folioGenerado}
                </span>
                <span className="text-xs font-bold text-white">
                  MATRIZ → {sucursal} ({diasCobertura} días)
                </span>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-400 font-bold">
                <span>
                  Productos a surtir: <strong className="text-[#00f0b5]">{pedidoValido.length}</strong>
                </span>
                <span>
                  Piezas totales: <strong className="text-cyan-400 font-mono">{totalPiezasPedido}</strong>
                </span>
              </div>
            </div>

            {/* Buscador rápido en tiempo real */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">
                  🔍
                </span>
                <input
                  type="text"
                  value={busquedaPedido}
                  onChange={(e) => setBusquedaPedido(e.target.value)}
                  placeholder="Buscar rápido por producto, clave o ubicación..."
                  className="w-full bg-[#0b0f19] border border-slate-700 rounded-xl pl-8 pr-8 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
                {busquedaPedido && (
                  <button
                    type="button"
                    onClick={() => setBusquedaPedido('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs font-bold"
                  >
                    ✕
                  </button>
                )}
              </div>
              {busquedaPedido && (
                <span className="text-[11px] font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 px-2.5 py-2 rounded-xl shrink-0">
                  {pedidoFiltrado.length} / {pedidoOrdenado.length}
                </span>
              )}
            </div>

            <div className="flex-1 overflow-y-auto border border-[#1e293b] rounded-xl bg-[#0b0f19]">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900 text-slate-400 uppercase font-bold sticky top-0 border-b border-[#1e293b]">
                  <tr>
                    <th className="p-3">Ubicación</th>
                    <th className="p-3">Producto</th>
                    <th className="p-3 text-center">Exist. Matriz</th>
                    <th className="p-3 text-center">Exist. Sucursal</th>
                    <th className="p-3 text-center">Cant. Surtir</th>
                    <th className="p-3 text-center">Quitar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e293b]">
                  {(() => {
                    cantidadInputRefs.current = [];
                    return pedidoFiltrado.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-500">
                          No se encontraron productos con "{busquedaPedido}".
                        </td>
                      </tr>
                    ) : (
                      pedidoFiltrado.map((item, idx) => {
                        const excedeMatriz = Number(item.cantSolicitada) > item.stockMatriz;
                        const esActivo = claveActiva === item.clave;
                        const enCero = Number(item.cantSolicitada || 0) <= 0;
                        return (
                          <tr
                            key={item.clave}
                            className={`transition-colors ${
                              esActivo
                                ? 'bg-cyan-500/15'
                                : enCero
                                ? 'opacity-40 bg-rose-950/20'
                                : 'hover:bg-slate-800/40'
                            }`}
                          >
                            <td className="p-3 font-mono font-black text-[#00f0b5]">
                              {item.ubicacion}
                            </td>
                            <td className="p-3">
                              <span className="block font-bold text-white">{item.desc}</span>
                              <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1.5 flex-wrap">
                                <span>{item.clave} · Frac x{item.frac}</span>
                                <span>{item.estatusCat || '🟢'}</span>
                                <span>{item.emp || '🥫'}</span>
                                {item.mer && <span>{item.mer}</span>}
                                {item.surtidorAsignado && (
                                  <span className="text-[#00f0b5] font-bold">
                                    · 👷 {item.surtidorAsignado}
                                  </span>
                                )}
                                {enCero && <span className="text-rose-400 font-bold">· Excluido (0)</span>}
                              </span>
                            </td>
                            <td className="p-3 text-center font-mono font-bold text-cyan-400">
                              {item.stockMatriz}
                            </td>
                            <td className="p-3 text-center font-mono font-bold text-slate-200">
                              {item.existencia}
                            </td>
                            <td className="p-3 text-center">
                              <input
                                ref={(el) => {
                                  cantidadInputRefs.current[idx] = el;
                                }}
                                type="text"
                                inputMode="numeric"
                                value={item.cantSolicitada}
                                onFocus={(e) => {
                                  setClaveActiva(item.clave);
                                  e.target.select();
                                }}
                                onChange={(e) =>
                                  actualizarCantidad(item.clave, e.target.value.replace(/\D/g, ''))
                                }
                                onKeyDown={(e) => manejarTecladoCantidad(e, idx, item.clave)}
                                onBlur={() => normalizarCantidad(item.clave)}
                                title={
                                  excedeMatriz
                                    ? `Supera el stock disponible en MATRIZ (${item.stockMatriz})`
                                    : `Múltiplo: x${item.frac} | Stock en MATRIZ: ${item.stockMatriz} | Enter o ↑/↓ para moverte`
                                }
                                className={`w-20 text-center border rounded-lg px-2 py-1.5 font-mono font-black focus:outline-none transition-colors ${
                                  excedeMatriz
                                    ? 'bg-amber-500/20 border-amber-400 text-amber-300 focus:border-amber-300'
                                    : esActivo
                                    ? 'bg-cyan-500/25 border-cyan-400 text-white ring-2 ring-cyan-400/30'
                                    : enCero
                                    ? 'bg-rose-950/30 border-rose-500/40 text-rose-300'
                                    : 'bg-[#131b2c] border-slate-700 text-white focus:border-cyan-400'
                                }`}
                              />
                            </td>
                            <td className="p-3 text-center">
                              <button
                                onClick={() => eliminarRenglon(item.clave)}
                                className="text-rose-500 hover:text-rose-400 p-1 rounded hover:bg-rose-500/10"
                              >
                                🗑️
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    );
                  })()}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2 shrink-0">
              <button
                onClick={() => {
                  const salir = confirm('¿Volver a existencias? Se borrará el borrador guardado de este pedido.');
                  if (!salir) return;
                  localStorage.removeItem(BORRADOR_PEDIDO_KEY);
                  setPaso('EXISTENCIAS');
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-700 text-slate-300 hover:bg-slate-800"
              >
                ← Volver
              </button>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={imprimirPDF}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition"
                >
                  📄 PDF
                </button>
                <button
                  onClick={exportarExcel}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition"
                >
                  📊 Excel
                </button>
                <button
                  onClick={imprimirTicket}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-700 hover:bg-slate-600 text-white transition"
                >
                  🖨️ Ticket 80mm
                </button>
                <button
                  type="button"
                  onClick={guardarPedidoYAsignar}
                  className="px-4 py-2.5 rounded-xl text-xs font-black bg-cyan-600 hover:bg-cyan-500 text-white transition shadow"
                >
                  💾 Guardar Pedido y Asignar
                </button>
                <button
                  type="button"
                  onClick={() => abrirModalAsignar('CRITERIOS')}
                  className="px-4 py-2.5 rounded-xl text-xs font-black bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition"
                >
                  👷 Asignar Surtidores
                </button>
                <button
                  onClick={confirmarDispersion}
                  className="px-5 py-2.5 rounded-xl text-xs font-black bg-[#00f0b5] hover:bg-[#00d69f] text-slate-950 transition shadow-lg"
                >
                  🚀 Dispersar a Surtidores
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* SUB-MODAL: ASIGNAR SURTIDORES (2 COLUMNAS: SURTIDORES + ICONOS / UBICACIONES) */}
        {/* ============================================================ */}
        {showAsignarModal && (
          <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#0b0f19] border border-[#00f0b5]/40 rounded-2xl w-full max-w-5xl h-[84vh] flex flex-col shadow-2xl overflow-hidden">
              <div className="bg-[#131b2c] px-5 py-4 border-b border-[#1e293b] flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-black text-white">
                    📍 Dispersión Rápida a Surtidores (Por Iconos de Criterios o Ubicación Matriz)
                  </h3>
                  <p className="text-xs text-slate-400">
                    1. Elige un surtidor a la izquierda · 2. Asigna a la derecha (no sobreescribe lo ya asignado a otros surtidores)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAsignarModal(false)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-lg text-xs font-black shrink-0"
                >
                  ✕ Cerrar
                </button>
              </div>

              <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0">
                {/* COLUMNA 1: SURTIDORES */}
                <div className="md:col-span-4 border-r border-[#1e293b] p-4 overflow-y-auto space-y-2 bg-[#0f1624]">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-2">
                    👷 Surtidores ({surtidores.length})
                  </span>

                  <button
                    type="button"
                    onClick={() => setSurtidorActivo('')}
                    className={`w-full text-left p-3 rounded-xl border text-xs font-bold transition ${
                      surtidorActivo === ''
                        ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                        : 'bg-[#131b2c] border-[#1e293b] text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    🧹 Quitar asignación (Dejar Libre)
                  </button>

                  {surtidores.map((s, idx) => {
                    const nombre = typeof s === 'string' ? s : s.nombre;
                    const asignados = pedidoValido.filter((p) => p.surtidorAsignado === nombre);
                    const piezas = asignados.reduce((acc, p) => acc + Number(p.cantSolicitada || 0), 0);
                    const activo = surtidorActivo === nombre;

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSurtidorActivo(nombre)}
                        className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between ${
                          activo
                            ? 'bg-[#00f0b5]/15 border-[#00f0b5] text-white shadow-lg'
                            : 'bg-[#131b2c] border-[#1e293b] text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div>
                          <span className={`block text-xs font-black ${activo ? 'text-[#00f0b5]' : 'text-white'}`}>
                            {nombre}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {asignados.length} prod · {piezas} pzas
                          </span>
                        </div>
                        {activo && (
                          <span className="text-[10px] font-black bg-[#00f0b5] text-slate-950 px-2 py-0.5 rounded-full">
                            ACTIVO
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* COLUMNA 2: PESTAÑAS (ICONOS DE CRITERIOS vs UBICACIONES A-Z) */}
                <div className="md:col-span-8 p-4 overflow-y-auto space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e293b] pb-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setModoAsignacion('CRITERIOS')}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black transition ${
                          modoAsignacion === 'CRITERIOS'
                            ? 'bg-[#00f0b5] text-slate-950 shadow'
                            : 'bg-[#131b2c] text-slate-300 border border-[#1e293b] hover:border-slate-600'
                        }`}
                      >
                        🎯 Por Iconos / Criterios
                      </button>
                      <button
                        type="button"
                        onClick={() => setModoAsignacion('UBICACIONES')}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black transition ${
                          modoAsignacion === 'UBICACIONES'
                            ? 'bg-[#00f0b5] text-slate-950 shadow'
                            : 'bg-[#131b2c] text-slate-300 border border-[#1e293b] hover:border-slate-600'
                        }`}
                      >
                        📦 Por Ubicaciones (A-Z)
                      </button>
                    </div>
                    <span className="text-xs text-slate-400">
                      Asignando a:{' '}
                      <strong className="text-amber-300">
                        {surtidorActivo || 'Libre (Quitar asignación)'}
                      </strong>
                    </span>
                  </div>

                  {/* VISTA 1: POR ICONOS / CRITERIOS */}
                  {modoAsignacion === 'CRITERIOS' && (
                    <div className="space-y-4">
                      {gruposPorCriterios.map((seccion) => (
                        <div
                          key={seccion.campo}
                          className="bg-[#131b2c] border border-[#1e293b] rounded-xl p-3.5 space-y-3"
                        >
                          <span className="block text-xs font-black text-cyan-400 uppercase tracking-wider">
                            {seccion.titulo}
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {seccion.items.map((grupo) => {
                              const tieneAsignado = grupo.surtidoresUnicos.length > 0;
                              return (
                                <button
                                  key={`${seccion.campo}-${grupo.id}`}
                                  type="button"
                                  onClick={() =>
                                    asignarPorCriterio(seccion.campo, grupo.id, surtidorActivo)
                                  }
                                  className={`p-3 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                                    tieneAsignado
                                      ? 'bg-[#00f0b5]/10 border-[#00f0b5]/50 text-white'
                                      : 'bg-[#0b0f19] border-slate-700 text-slate-200 hover:border-amber-400'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="text-2xl shrink-0">{grupo.icono}</span>
                                    <div className="min-w-0">
                                      <span className="block text-xs font-black text-white truncate">
                                        {grupo.label}
                                      </span>
                                      <span className="block text-[10px] font-mono text-amber-300">
                                        {grupo.productos.length} prod · {grupo.piezas} pzas
                                      </span>
                                      <span className="block text-[10px] text-slate-400 truncate">
                                        {tieneAsignado
                                          ? `👷 ${grupo.surtidoresUnicos.join(', ')}`
                                          : 'Sin asignar'}
                                      </span>
                                    </div>
                                  </div>
                                  <span className="text-[10px] font-black text-cyan-300 bg-cyan-500/15 px-2 py-1 rounded-lg shrink-0">
                                    Asignar
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* VISTA 2: POR UBICACIONES A-Z */}
                  {modoAsignacion === 'UBICACIONES' && (
                    <div className="space-y-4">
                      {ubicacionesPorLetra.map(([letra, ubicacionesDeLetra]) => (
                        <div
                          key={letra}
                          className="bg-[#131b2c] border border-[#1e293b] rounded-xl p-3 space-y-2.5"
                        >
                          <div className="flex items-center justify-between border-b border-[#1e293b] pb-2">
                            <span className="text-sm font-black font-mono text-amber-400">
                              Letra {letra}
                            </span>
                            <button
                              type="button"
                              onClick={() => asignarPorLetra(letra, surtidorActivo)}
                              className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 transition"
                            >
                              Asignar toda la {letra} ({ubicacionesDeLetra.length} ubic.)
                            </button>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {ubicacionesDeLetra.map((ubi) => {
                              const prodsUbi = pedidoValido.filter(
                                (p) => String(p.ubicacion || 'SIN-UBI').trim() === ubi
                              );
                              const surtidoresUbi = [
                                ...new Set(prodsUbi.map((p) => p.surtidorAsignado).filter(Boolean)),
                              ];

                              return (
                                <button
                                  key={ubi}
                                  type="button"
                                  onClick={() => asignarPorUbicacion(ubi, surtidorActivo)}
                                  className={`px-3 py-2 rounded-lg border text-left transition ${
                                    surtidoresUbi.length > 0
                                      ? 'bg-[#00f0b5]/10 border-[#00f0b5]/50 text-white'
                                      : 'bg-[#0b0f19] border-slate-700 text-slate-300 hover:border-amber-400'
                                  }`}
                                >
                                  <span className="block font-mono text-xs font-black text-amber-300">
                                    {ubi}{' '}
                                    <span className="text-[10px] text-slate-400 font-normal">
                                      ({prodsUbi.length})
                                    </span>
                                  </span>
                                  <span className="block text-[10px] text-slate-400">
                                    {surtidoresUbi.length > 0
                                      ? `👷 ${surtidoresUbi.join(', ')}`
                                      : 'Sin asignar'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-[#131b2c] px-5 py-3 border-t border-[#1e293b] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAsignarModal(false)}
                  className="px-5 py-2 rounded-xl text-xs font-black bg-slate-700 hover:bg-slate-600 text-white transition"
                >
                  ✅ Volver al pedido
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAsignarModal(false);
                    confirmarDispersion();
                  }}
                  className="px-6 py-2 rounded-xl text-xs font-black bg-[#00f0b5] hover:bg-[#00d69f] text-slate-950 transition shadow-lg"
                >
                  🚀 Dispersar a Surtidores
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* PANTALLA PEQUEÑA: SWITCHES DE CRITERIOS DEL EXCEL */}
        {/* ============================================================ */}
        {mostrarFiltros && (
          <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-[60] p-4 backdrop-blur-xs">
            <div className="bg-[#0f172a] border border-cyan-500/50 w-full max-w-2xl rounded-2xl p-5 shadow-2xl max-h-[85vh] flex flex-col">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3 mb-4">
                <div>
                  <h4 className="text-sm font-black text-white uppercase">
                    🎛️ Filtros de Criterios (Excel Pedido Automático)
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Prende los switches que quieras incluir en el pedido. Si todos están apagados en un grupo, pasan todos.
                  </p>
                </div>
                <button
                  onClick={() => setMostrarFiltros(false)}
                  className="text-slate-400 hover:text-white text-lg px-1"
                >
                  ✕
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                {[
                  { key: 'estatus', titulo: 'Estatus' },
                  { key: 'emp', titulo: 'Empaque (Emp)' },
                  { key: 'mer', titulo: 'Mercado / Marca (Mer)' },
                  { key: 'volVal', titulo: 'Volumen / Valor (Vol/Val)' },
                ].map((seccion) => (
                  <div key={seccion.key} className="bg-[#131b2c] p-3 rounded-xl border border-slate-800">
                    <span className="block text-[10px] font-black text-cyan-400 uppercase tracking-wider mb-2.5">
                      {seccion.titulo}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {CRITERIOS_EXCEL[seccion.key].map((c) => {
                        const prendido = !!filtrosActivos[seccion.key][c.id];
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => toggleSwitch(seccion.key, c.id)}
                            className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-left transition ${
                              prendido
                                ? 'bg-cyan-500/15 border-cyan-400 text-white'
                                : 'bg-[#0b0f19] border-slate-800 text-slate-400 hover:border-slate-600'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 text-xs font-bold truncate">
                              <span className="text-sm">{c.icono}</span>
                              <span className="truncate">{c.label}</span>
                            </span>
                            <span
                              className={`w-8 h-4 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                                prendido ? 'bg-[#00f0b5] justify-end' : 'bg-slate-700 justify-start'
                              }`}
                            >
                              <span className="w-3 h-3 rounded-full bg-white shadow" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-between items-center pt-3 mt-3 border-t border-slate-800">
                <button
                  onClick={limpiarFiltros}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-500/10 transition"
                >
                  Apagar todos
                </button>
                <button
                  onClick={() => setMostrarFiltros(false)}
                  className="px-5 py-2 rounded-xl text-xs font-black bg-[#00f0b5] hover:bg-[#00d69f] text-slate-950 transition"
                >
                  Aplicar Filtros ({totalFiltrosPrendidos})
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}