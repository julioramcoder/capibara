import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import fs from "node:fs";
import path from "node:path";

// Resolve DATABASE_URL without depending on Next.js env loading.
function loadEnvFile(): Record<string, string> {
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "capi-app", ".env"),
  ];
  for (const file of candidates) {
    try {
      const raw = fs.readFileSync(file, "utf8");
      const out: Record<string, string> = {};
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eq = trimmed.indexOf("=");
        if (eq <= 0) continue;
        const key = trimmed.slice(0, eq).trim().replace(/^export\s+/i, "");
        let val = trimmed.slice(eq + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (key) out[key] = val;
      }
      return out;
    } catch {
      continue;
    }
  }
  return {};
}

const env = loadEnvFile();
const connectionString =
  env["DIRECT_URL"] ||
  env["DATABASE_URL"] ||
  process.env["DIRECT_URL"] ||
  process.env["DATABASE_URL"];

if (!connectionString) throw new Error("Missing DATABASE_URL or DIRECT_URL in .env");

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function hash(password: string) {
  return bcrypt.hash(password, 12);
}

// ─── Learning process definitions ────────────────────────────────────────────

type StepDef = {
  order: number;
  title: string;
  objective: string;
  explanation: string;
  action: string;
  validation: string;
  commonError: string;
  rule: string;
  example: string;
  expectedResult: string;
  estimatedMinutes: number;
  activities: ActivityDef[];
};

type ActivityDef = {
  type: "QUIZ" | "TRUE_FALSE" | "MULTIPLE_CHOICE" | "SCENARIO";
  question: string;
  options: string[] | null;
  correctAnswer: string;
  explanation: string;
  difficulty: number;
  points: number;
};

type ProcessDef = {
  slug: string;
  title: string;
  description: string;
  trainingRole:
    | "SUPERVISOR_PEDIDOS"
    | "AUXILIAR_INVENTARIO"
    | "COORDINADOR_RUTAS"
    | "COMPRADOR_PROVEEDORES"
    | "ANALISTA_KPIS";
  estimatedMinutes: number;
  steps: StepDef[];
};

const PROCESSES: ProcessDef[] = [
  // ─── 1. Supervisión de Pedidos ──────────────────────────────────────────
  {
    slug: "supervision-pedidos",
    title: "Supervisión de Pedidos",
    description:
      "Proceso de aprendizaje para supervisores de pedidos: recepción, validación y seguimiento de órdenes en el sistema logístico.",
    trainingRole: "SUPERVISOR_PEDIDOS",
    estimatedMinutes: 120,
    steps: [
      {
        order: 1,
        title: "Inicio de turno y verificación del sistema",
        objective:
          "El empleado debe conocer cómo iniciar su turno correctamente y verificar que el sistema esté operativo.",
        explanation:
          "Al iniciar el turno, el supervisor debe verificar que el sistema WMS esté activo, revisar las alertas pendientes del turno anterior y confirmar que todos los terminales estén operativos.",
        action:
          "Ingresa al sistema con tus credenciales, navega al panel de turnos y valida el estado de los terminales y colas de pedidos.",
        validation:
          "El sistema debe mostrar el estado 'ACTIVO' en todos los terminales asignados y sin alertas críticas sin resolver.",
        commonError:
          "No revisar las alertas del turno anterior, lo que puede generar duplicidad en el procesamiento de pedidos.",
        rule: "Siempre validar el estado del sistema antes de liberar cualquier pedido para procesamiento.",
        example:
          "Al entrar al sistema a las 6:00 AM, verificas que los 4 terminales de picking están en estado ACTIVO y que la alerta de 'Pedido bloqueado #4521' del turno anterior ya fue resuelta.",
        expectedResult:
          "Turno iniciado con sistema validado y sin alertas críticas pendientes.",
        estimatedMinutes: 15,
        activities: [
          {
            type: "QUIZ",
            question: "¿Cuál es el PRIMER paso al iniciar el turno de supervisión?",
            options: null,
            correctAnswer: "Verificar el estado del sistema y alertas del turno anterior",
            explanation:
              "Verificar el sistema primero garantiza que se hereden y resuelvan correctamente los problemas del turno anterior antes de liberar nuevos pedidos.",
            difficulty: 1,
            points: 10,
          },
          {
            type: "TRUE_FALSE",
            question:
              "Es aceptable comenzar a liberar pedidos antes de verificar el estado de los terminales si el turno anterior no reportó problemas.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "Los problemas de sistema pueden ocurrir sin reporte del turno anterior. La verificación es obligatoria independientemente del reporte previo.",
            difficulty: 1,
            points: 10,
          },
        ],
      },
      {
        order: 2,
        title: "Revisión del dashboard de pedidos",
        objective:
          "Interpretar correctamente el dashboard de pedidos para priorizar el trabajo del turno.",
        explanation:
          "El dashboard muestra el estado de todos los pedidos activos: pendientes, en proceso, bloqueados y completados. El supervisor debe identificar los pedidos críticos según SLA (Service Level Agreement) antes de asignar tareas.",
        action:
          "Accede al módulo de Dashboard > Pedidos. Filtra por estado 'CRÍTICO' y 'PRÓXIMO A VENCER'. Ordena por hora de compromiso de entrega.",
        validation:
          "Identificar correctamente todos los pedidos con SLA inferior a 2 horas y asegurarse de que estén asignados.",
        commonError:
          "Revisar los pedidos en orden de llegada en lugar de por prioridad de SLA, causando incumplimientos de entrega.",
        rule: "Los pedidos se priorizan por SLA, no por orden de llegada.",
        example:
          "Al revisar el dashboard encuentras 12 pedidos en estado CRÍTICO. De estos, 3 vencen en menos de 60 minutos y deben asignarse inmediatamente.",
        expectedResult:
          "Lista de pedidos prioritarios identificada y asignada a picking team.",
        estimatedMinutes: 20,
        activities: [
          {
            type: "MULTIPLE_CHOICE",
            question:
              "Tienes 20 pedidos en cola. ¿Cómo debes priorizar su procesamiento?",
            options: [
              "Por orden de llegada (FIFO)",
              "Por SLA: primero los que vencen antes",
              "Por tamaño del pedido: primero los más grandes",
              "Por cliente: primero los clientes VIP sin importar el SLA",
            ],
            correctAnswer: "Por SLA: primero los que vencen antes",
            explanation:
              "El SLA define el compromiso de entrega con el cliente. Incumplirlo genera penalizaciones y afecta la reputación de la empresa.",
            difficulty: 2,
            points: 15,
          },
          {
            type: "TRUE_FALSE",
            question:
              "Un pedido marcado como CRÍTICO en el dashboard puede esperar si el supervisor está ocupado con otras tareas.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "Los pedidos CRÍTICOS tienen SLA próximo a vencer. Demorarlos genera incumplimiento de servicio y posibles penalizaciones contractuales.",
            difficulty: 1,
            points: 10,
          },
        ],
      },
      {
        order: 3,
        title: "Identificación de pedidos críticos",
        objective:
          "Aplicar correctamente los criterios de criticidad para identificar y escalar pedidos que requieren atención inmediata.",
        explanation:
          "Un pedido es crítico cuando: (1) el SLA vence en menos de 2 horas, (2) hay faltantes de inventario, (3) el cliente ha escalado la queja, o (4) hay un error de sistema que bloquea el procesamiento.",
        action:
          "Usa los filtros avanzados del sistema para identificar pedidos con estas condiciones. Marca los pedidos críticos y notifica al equipo de picking.",
        validation:
          "Todos los pedidos críticos deben tener un responsable asignado y un tiempo estimado de resolución registrado en el sistema.",
        commonError:
          "Confundir pedidos 'urgentes' (sin penalización) con pedidos 'críticos' (con penalización por incumplimiento).",
        rule: "Todo pedido crítico debe ser escalado al coordinador si no puede resolverse en 30 minutos.",
        example:
          "El pedido #7823 lleva 4 horas bloqueado por faltante de SKU-4521. Debe escalarse al área de inventario y notificarse al cliente.",
        expectedResult:
          "Pedidos críticos identificados, asignados y con tiempo de resolución registrado.",
        estimatedMinutes: 25,
        activities: [
          {
            type: "SCENARIO",
            question:
              "El pedido #9045 tiene SLA que vence en 45 minutos. El picking team informa que falta el 30% del producto. ¿Qué haces?",
            options: [
              "Esperar a que inventario reponga el faltante",
              "Cancelar el pedido y notificar al cliente",
              "Escalar al coordinador, notificar al cliente y registrar la novedad",
              "Despachar el pedido incompleto sin avisar al cliente",
            ],
            correctAnswer: "Escalar al coordinador, notificar al cliente y registrar la novedad",
            explanation:
              "Con 45 minutos de SLA y faltante de inventario, es imposible completar el pedido a tiempo sin intervención. El protocolo exige escalamiento, notificación al cliente y registro.",
            difficulty: 3,
            points: 20,
          },
          {
            type: "MULTIPLE_CHOICE",
            question:
              "¿Cuál de las siguientes situaciones convierte automáticamente un pedido en CRÍTICO?",
            options: [
              "El pedido tiene más de 50 líneas",
              "El cliente es frecuente",
              "El SLA vence en menos de 2 horas con inventario insuficiente",
              "El pedido fue recibido en hora pico",
            ],
            correctAnswer: "El SLA vence en menos de 2 horas con inventario insuficiente",
            explanation:
              "La combinación de SLA próximo a vencer y faltante de inventario es el criterio de criticidad más alto, requiriendo acción inmediata.",
            difficulty: 2,
            points: 15,
          },
        ],
      },
      {
        order: 4,
        title: "Revisión detallada del pedido",
        objective:
          "Realizar una revisión completa de un pedido antes de su despacho para garantizar exactitud.",
        explanation:
          "Antes de autorizar el despacho, el supervisor verifica: cantidades, SKUs, cliente, dirección de entrega, condiciones especiales y documentación requerida (factura, guía de remisión).",
        action:
          "Abre el pedido en el sistema, usa la función 'Revisión Pre-despacho' y valida cada campo contra la orden original del cliente.",
        validation:
          "El 100% de los campos del pedido deben coincidir con la orden del cliente. Cualquier discrepancia debe resolverse antes del despacho.",
        commonError:
          "Verificar solo las cantidades totales sin revisar los SKUs individuales, resultando en errores de producto.",
        rule: "Nunca autorizar despacho de un pedido sin haber completado la revisión pre-despacho en el sistema.",
        example:
          "Al revisar el pedido #6721 antes del despacho, detectas que el SKU-3341 tiene 5 unidades en el pedido pero solo 3 fueron pickeadas. Debes bloquear el despacho y resolver la diferencia.",
        expectedResult:
          "Pedido revisado y aprobado o bloqueado según resultado de verificación.",
        estimatedMinutes: 20,
        activities: [
          {
            type: "TRUE_FALSE",
            question:
              "Si el total de unidades del pedido es correcto, no es necesario verificar los SKUs individuales antes del despacho.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "Los totales pueden coincidir pero los SKUs individuales pueden estar incorrectos. Por ejemplo, 10 unidades correctas pero de productos equivocados.",
            difficulty: 2,
            points: 10,
          },
          {
            type: "SCENARIO",
            question:
              "Estás revisando el pedido #8834 y notas que la dirección de entrega en el sistema difiere de la orden original del cliente. ¿Qué haces?",
            options: [
              "Despachar con la dirección del sistema porque es la más reciente",
              "Llamar al cliente para confirmar antes de despachar",
              "Bloquear el despacho y escalar a servicio al cliente para confirmar la dirección",
              "Actualizar la dirección manualmente según la orden original",
            ],
            correctAnswer:
              "Bloquear el despacho y escalar a servicio al cliente para confirmar la dirección",
            explanation:
              "Un error de dirección puede resultar en un pedido no entregado. El protocolo correcto es bloquear y validar con el cliente antes de despachar.",
            difficulty: 3,
            points: 20,
          },
        ],
      },
      {
        order: 5,
        title: "Registro y escalamiento de novedades",
        objective:
          "Documentar y escalar correctamente las novedades que ocurren durante el turno.",
        explanation:
          "Una novedad es cualquier situación que afecta el normal procesamiento de pedidos: faltantes, daños, errores del sistema, quejas de clientes, etc. Todas deben registrarse en el sistema con código de novedad, descripción y acción tomada.",
        action:
          "Accede al módulo de Novedades > Nueva Novedad. Selecciona el tipo, describe la situación, registra la acción tomada y asigna responsable de seguimiento.",
        validation:
          "La novedad debe quedar registrada con: tipo, descripción detallada, pedido afectado, acción tomada y responsable.",
        commonError:
          "Registrar la novedad sin descripción detallada, lo que impide hacer seguimiento y análisis de causas raíz.",
        rule: "Toda novedad que no se resuelva en 15 minutos debe escalar al supervisor de turno superior.",
        example:
          "El sistema WMS presenta un error que bloquea 8 pedidos. Registras la novedad tipo 'ERROR_SISTEMA', describes el mensaje de error, notificas a IT y registras la hora de inicio.",
        expectedResult:
          "Novedad registrada completa en el sistema con seguimiento activo.",
        estimatedMinutes: 20,
        activities: [
          {
            type: "MULTIPLE_CHOICE",
            question:
              "¿Qué información es OBLIGATORIA al registrar una novedad en el sistema?",
            options: [
              "Solo el tipo de novedad y el pedido afectado",
              "Tipo, descripción detallada, pedido afectado, acción tomada y responsable",
              "El nombre del cliente y la fecha",
              "Solo la descripción del problema",
            ],
            correctAnswer:
              "Tipo, descripción detallada, pedido afectado, acción tomada y responsable",
            explanation:
              "El registro completo permite trazabilidad, análisis de causa raíz y seguimiento efectivo de la resolución.",
            difficulty: 2,
            points: 15,
          },
          {
            type: "QUIZ",
            question:
              "¿Cuánto tiempo máximo puede tardar en resolverse una novedad antes de escalarla al supervisor de turno superior?",
            options: null,
            correctAnswer: "15 minutos",
            explanation:
              "El protocolo establece 15 minutos como tiempo máximo de resolución antes de escalar. Esto garantiza que las novedades no bloqueen el flujo operativo.",
            difficulty: 2,
            points: 10,
          },
        ],
      },
    ],
  },

  // ─── 2. Control de Inventario WMS ──────────────────────────────────────
  {
    slug: "control-inventario-wms",
    title: "Control de Inventario WMS",
    description:
      "Gestión de inventario con sistema WMS: conteos, ajustes, ubicaciones y trazabilidad de stock.",
    trainingRole: "AUXILIAR_INVENTARIO",
    estimatedMinutes: 150,
    steps: [
      {
        order: 1,
        title: "Ingreso al conteo cíclico en WMS",
        objective:
          "Comprender qué es el conteo cíclico y cómo iniciarlo correctamente en el WMS.",
        explanation:
          "El conteo cíclico es un método de inventario donde se cuentan porciones del stock de forma rotatoria, sin detener operaciones. El WMS genera automáticamente las ubicaciones a contar según el ciclo configurado.",
        action:
          "Accede al WMS > Inventario > Conteo Cíclico. El sistema muestra las ubicaciones asignadas para el día. Descarga la lista de conteo en tu terminal.",
        validation:
          "La lista de conteo debe estar cargada en tu terminal de radiofrecuencia antes de ir a las ubicaciones físicas.",
        commonError:
          "Iniciar el conteo físico sin cargar la lista en el terminal, generando registros manuales que luego no coinciden con el sistema.",
        rule: "Siempre cargar la lista de conteo en el terminal antes de ir al almacén.",
        example:
          "El WMS asigna 45 ubicaciones para el conteo de hoy en la zona A. Descargas la lista en tu terminal RF y ves que la primera ubicación es A-01-03.",
        expectedResult:
          "Lista de conteo cargada en terminal y listo para iniciar el conteo físico.",
        estimatedMinutes: 15,
        activities: [
          {
            type: "TRUE_FALSE",
            question:
              "El conteo cíclico requiere detener todas las operaciones del almacén para realizarse correctamente.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "El conteo cíclico fue diseñado precisamente para no interrumpir operaciones. Se cuentan porciones del inventario de forma continua durante el trabajo normal.",
            difficulty: 1,
            points: 10,
          },
          {
            type: "MULTIPLE_CHOICE",
            question: "¿Qué debe hacerse ANTES de ir físicamente a las ubicaciones a contar?",
            options: [
              "Avisar al jefe de turno",
              "Cargar la lista de conteo en el terminal RF",
              "Imprimir la lista en papel",
              "Contar primero a ojo y luego registrar en el sistema",
            ],
            correctAnswer: "Cargar la lista de conteo en el terminal RF",
            explanation:
              "Cargar la lista en el terminal permite registrar el conteo en tiempo real directamente en el WMS, evitando errores de transcripción.",
            difficulty: 1,
            points: 10,
          },
        ],
      },
      {
        order: 2,
        title: "Creación de la orden de conteo",
        objective: "Crear y parametrizar correctamente una orden de conteo en el WMS.",
        explanation:
          "La orden de conteo es el documento digital que autoriza y registra un conteo de inventario. Debe especificar: zona, rango de ubicaciones, SKUs a contar y responsable.",
        action:
          "WMS > Inventario > Nueva Orden de Conteo. Selecciona la zona, define el rango de ubicaciones y asigna el personal responsable.",
        validation:
          "La orden debe estar aprobada por el jefe de inventario antes de iniciar el conteo físico.",
        commonError:
          "Crear la orden sin especificar el responsable, lo que impide el trazado de responsabilidades si hay diferencias.",
        rule: "Toda orden de conteo debe tener un responsable asignado y aprobación del jefe antes de ejecutarse.",
        example:
          "Creas la orden #CO-2025-0234 para la zona B, ubicaciones B-01-01 a B-05-10, asignada a ti mismo y aprobada por el jefe de inventario.",
        expectedResult:
          "Orden de conteo creada, parametrizada y aprobada en el sistema.",
        estimatedMinutes: 20,
        activities: [
          {
            type: "QUIZ",
            question:
              "¿Qué información es OBLIGATORIA al crear una orden de conteo en el WMS?",
            options: null,
            correctAnswer: "Zona, rango de ubicaciones y responsable asignado",
            explanation:
              "Estos tres datos son esenciales para garantizar que el conteo sea trazable, organizado y con responsabilidad clara.",
            difficulty: 2,
            points: 10,
          },
          {
            type: "TRUE_FALSE",
            question:
              "Se puede iniciar el conteo físico mientras la orden de conteo aún está pendiente de aprobación del jefe.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "Iniciar sin aprobación puede generar inconsistencias si la orden es rechazada o modificada posteriormente. La aprobación previa es obligatoria.",
            difficulty: 2,
            points: 10,
          },
        ],
      },
      {
        order: 3,
        title: "Ejecución del conteo físico",
        objective:
          "Realizar el conteo físico de manera precisa usando el terminal de radiofrecuencia.",
        explanation:
          "El conteo físico debe hacerse unidad por unidad, escaneando el código de barras de cada producto en la ubicación y registrando la cantidad contada. El terminal compara automáticamente con el sistema.",
        action:
          "En tu terminal RF, selecciona la ubicación a contar. Escanea el SKU del producto y registra la cantidad física real. Repite para cada producto en la ubicación.",
        validation:
          "Cada SKU debe ser escaneado, no registrado manualmente. La cantidad debe ser la contada físicamente, no la que el sistema espera.",
        commonError:
          "Registrar la cantidad del sistema en lugar de contar físicamente, anulando el propósito del conteo.",
        rule: "Nunca consultes la cantidad del sistema antes de contar físicamente. Cuenta primero, compara después.",
        example:
          "En la ubicación A-03-05 encuentras cajas de SKU-7821. Cuentas 48 unidades físicamente. Registras 48 en el terminal, aunque el sistema esperaba 50.",
        expectedResult:
          "Todas las ubicaciones asignadas contadas y registradas en el terminal RF.",
        estimatedMinutes: 40,
        activities: [
          {
            type: "TRUE_FALSE",
            question:
              "Para ahorrar tiempo, es correcto revisar la cantidad en el sistema y confirmarla en el terminal si parece correcta visualmente.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "Esta práctica invalida el conteo. El objetivo es detectar diferencias reales entre el físico y el sistema. Si confirmas sin contar, el conteo no tiene valor.",
            difficulty: 2,
            points: 10,
          },
          {
            type: "SCENARIO",
            question:
              "Al contar la ubicación B-02-07, encuentras un producto cuyo código de barras está dañado y no puede escanearse. ¿Qué haces?",
            options: [
              "Registrar manualmente el SKU que crees que es",
              "Omitir esa ubicación y continuar con las demás",
              "Registrar la ubicación como 'no contada' y notificar al jefe",
              "Sacar el producto del almacén para revisarlo en oficina",
            ],
            correctAnswer:
              "Registrar la ubicación como 'no contada' y notificar al jefe",
            explanation:
              "Un código dañado no debe registrarse manualmente por riesgo de error. La ubicación debe marcarse para revisión posterior con el responsable de inventario.",
            difficulty: 3,
            points: 20,
          },
        ],
      },
      {
        order: 4,
        title: "Registro de diferencias",
        objective:
          "Identificar y registrar correctamente las diferencias entre el conteo físico y el inventario del sistema.",
        explanation:
          "Una diferencia de inventario (discrepancia) ocurre cuando la cantidad física no coincide con el sistema. Puede ser positiva (sobrante) o negativa (faltante). Ambas deben registrarse con el código de diferencia correspondiente.",
        action:
          "El WMS muestra automáticamente las diferencias al finalizar el conteo. Para cada diferencia: registra el código de causa (faltante físico, error de recepción, etc.) y la descripción.",
        validation:
          "Toda diferencia superior a 2% del total debe tener una causa registrada y ser reportada al jefe de inventario.",
        commonError:
          "No registrar la causa de la diferencia, lo que impide identificar problemas sistémicos de inventario.",
        rule: "Diferencias mayores a 2% del valor del SKU requieren segunda verificación antes de ajustar.",
        example:
          "El conteo del SKU-4421 muestra diferencia de -15 unidades (sistema: 100, físico: 85). Registras causa 'DIFERENCIA_FISICA' y notificas al jefe para segunda verificación.",
        expectedResult:
          "Todas las diferencias registradas con causa y reportadas según protocolo.",
        estimatedMinutes: 30,
        activities: [
          {
            type: "MULTIPLE_CHOICE",
            question:
              "¿Qué porcentaje de diferencia en un SKU requiere segunda verificación obligatoria?",
            options: [
              "Cualquier diferencia, sin importar el porcentaje",
              "Más del 5%",
              "Más del 2% del valor del SKU",
              "Solo las diferencias negativas mayores al 10%",
            ],
            correctAnswer: "Más del 2% del valor del SKU",
            explanation:
              "El protocolo establece el 2% como umbral para segunda verificación. Esto balancea la eficiencia operativa con el control de inventario.",
            difficulty: 2,
            points: 15,
          },
          {
            type: "TRUE_FALSE",
            question:
              "Un sobrante de inventario (más unidades físicas que en el sistema) no requiere registro de causa porque no representa una pérdida.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "Los sobrantes también deben registrarse y tienen una causa. Pueden indicar errores de recepción, productos mal ubicados o fraude. Toda diferencia requiere causa.",
            difficulty: 2,
            points: 10,
          },
        ],
      },
      {
        order: 5,
        title: "Segunda verificación y ajuste de inventario",
        objective:
          "Realizar la segunda verificación de diferencias significativas y ejecutar los ajustes autorizados en el sistema.",
        explanation:
          "La segunda verificación es un reconteo independiente realizado por un segundo auxiliar para confirmar la diferencia. Si ambos conteos coinciden, se procede al ajuste en el WMS con autorización del jefe.",
        action:
          "WMS > Diferencias Pendientes > selecciona la diferencia a verificar. Realiza el segundo conteo físico. Si coincide, el jefe autoriza el ajuste en el sistema.",
        validation:
          "El ajuste de inventario solo puede ejecutarlo el jefe de inventario o un usuario con permisos de ajuste. El auxiliar solo puede registrar y proponer.",
        commonError:
          "Ajustar el inventario sin autorización del jefe, generando discrepancias no trazables.",
        rule: "Solo personal autorizado puede ejecutar ajustes de inventario en el WMS.",
        example:
          "La diferencia del SKU-4421 (-15 unidades) es confirmada por el segundo conteo. El jefe de inventario autoriza y ejecuta el ajuste en el sistema, dejando trazabilidad.",
        expectedResult:
          "Diferencias verificadas, ajustes autorizados ejecutados y trazabilidad registrada.",
        estimatedMinutes: 25,
        activities: [
          {
            type: "QUIZ",
            question:
              "¿Quién está autorizado para ejecutar un ajuste de inventario en el WMS?",
            options: null,
            correctAnswer: "El jefe de inventario o usuario con permisos de ajuste",
            explanation:
              "Los permisos de ajuste están restringidos para garantizar control y trazabilidad. El auxiliar puede registrar y proponer, pero no ejecutar.",
            difficulty: 2,
            points: 10,
          },
          {
            type: "SCENARIO",
            question:
              "La segunda verificación del SKU-7823 confirma -20 unidades de diferencia. El jefe no está disponible. ¿Qué haces?",
            options: [
              "Ejecutas el ajuste tú mismo ya que el conteo está confirmado",
              "Esperas a que el jefe esté disponible y registras el estado como 'pendiente de ajuste'",
              "Reportas la diferencia como error del sistema y la cierras",
              "Repites el conteo una tercera vez",
            ],
            correctAnswer:
              "Esperas a que el jefe esté disponible y registras el estado como 'pendiente de ajuste'",
            explanation:
              "Los ajustes requieren autorización del jefe sin excepciones. Registrar como 'pendiente' garantiza que no se pierda el seguimiento mientras se espera la autorización.",
            difficulty: 3,
            points: 20,
          },
        ],
      },
    ],
  },

  // ─── 3. Planeación de Rutas ─────────────────────────────────────────────
  {
    slug: "planeacion-rutas",
    title: "Planeación de Rutas",
    description:
      "Coordinación y optimización de rutas de distribución: asignación de vehículos, tiempos y zonas de entrega.",
    trainingRole: "COORDINADOR_RUTAS",
    estimatedMinutes: 180,
    steps: [
      {
        order: 1,
        title: "Revisión de pedidos para despacho",
        objective:
          "Identificar y consolidar todos los pedidos que serán despachados en la jornada.",
        explanation:
          "Antes de planear rutas, el coordinador debe revisar todos los pedidos confirmados para despacho, validar que estén completos (picking terminado) y agruparlos por zona geográfica.",
        action:
          "Accede al módulo de Despacho > Pedidos para Ruta. Filtra por estado 'LISTO_PARA_DESPACHO'. Exporta la lista con dirección y ventana de entrega.",
        validation:
          "Solo los pedidos en estado 'LISTO_PARA_DESPACHO' con picking 100% completado pueden incluirse en la ruta.",
        commonError:
          "Incluir pedidos que aún están en proceso de picking, generando demoras en el inicio de la ruta.",
        rule: "Verificar siempre el estado de picking antes de incluir un pedido en la planificación de ruta.",
        example:
          "La lista muestra 85 pedidos listos. Después de filtrar por estado correcto, son 78. Los 7 restantes aún están en picking y se programarán para la siguiente ruta.",
        expectedResult:
          "Lista consolidada de pedidos listos para ruta con direcciones y ventanas de entrega.",
        estimatedMinutes: 25,
        activities: [
          {
            type: "TRUE_FALSE",
            question:
              "Se puede incluir un pedido en la ruta de despacho si el 90% del picking está completado para ganar tiempo.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "Un pedido incompleto en ruta genera entregas parciales, reclamaciones y reprocesos más costosos que esperar a completar el picking.",
            difficulty: 2,
            points: 10,
          },
          {
            type: "MULTIPLE_CHOICE",
            question:
              "¿Cuál es el estado correcto que debe tener un pedido para incluirlo en la planificación de ruta?",
            options: [
              "PENDIENTE",
              "EN_PROCESO",
              "LISTO_PARA_DESPACHO",
              "CUALQUIER_ESTADO si el cliente lo solicita urgente",
            ],
            correctAnswer: "LISTO_PARA_DESPACHO",
            explanation:
              "Solo los pedidos en estado LISTO_PARA_DESPACHO tienen el picking completado y la documentación lista para ser cargados en el vehículo.",
            difficulty: 1,
            points: 10,
          },
        ],
      },
      {
        order: 2,
        title: "Zonificación y clusterización de rutas",
        objective:
          "Agrupar pedidos en clusters geográficos para optimizar las rutas de entrega.",
        explanation:
          "La zonificación agrupa entregas cercanas geográficamente para reducir distancia recorrida. El software de rutas usa algoritmos de clustering (agrupamiento) para sugerir zonas óptimas.",
        action:
          "Carga los pedidos en el software de ruteo. Ejecuta la función de zonificación automática. Revisa y ajusta los clusters según restricciones operativas (horarios de acceso, tipos de vehículo, etc.).",
        validation:
          "Cada cluster debe ser geográficamente coherente y compatible con la capacidad del vehículo asignado.",
        commonError:
          "Aceptar la zonificación automática sin revisar restricciones de acceso vehicular o horarios de entrega específicos.",
        rule: "La zonificación automática es un punto de partida, no el resultado final. Siempre revisar y ajustar.",
        example:
          "El software agrupa 78 pedidos en 5 zonas. Al revisar, notas que la Zona C incluye una empresa que no recibe entregas antes de las 10 AM. Ajustas manualmente para moverla a la ruta de tarde.",
        expectedResult:
          "Clusters de entrega definidos, geográficamente coherentes y operativamente viables.",
        estimatedMinutes: 35,
        activities: [
          {
            type: "QUIZ",
            question:
              "¿Por qué es necesario revisar manualmente los clusters después de la zonificación automática?",
            options: null,
            correctAnswer:
              "Porque el algoritmo no conoce restricciones operativas específicas como horarios de acceso o tipos de vehículo",
            explanation:
              "Los algoritmos optimizan por distancia pero no tienen información de horarios de recepción de clientes, restricciones de acceso vehicular u otras condiciones operativas.",
            difficulty: 2,
            points: 10,
          },
          {
            type: "SCENARIO",
            question:
              "El software agrupa 3 empresas en la misma zona. Una de ellas solo recibe mercancía en furgón (no camión). Tu zona tiene asignado un camión. ¿Qué haces?",
            options: [
              "Despachar con el camión y esperar que el cliente lo acepte",
              "Mover esa entrega a otro cluster que tenga furgón asignado",
              "Eliminar esa entrega de la ruta del día",
              "Esperar a que el cliente cambie su política de recepción",
            ],
            correctAnswer:
              "Mover esa entrega a otro cluster que tenga furgón asignado",
            explanation:
              "La restricción de tipo de vehículo debe respetarse. Lo correcto es reubicar la entrega en un cluster con el tipo de vehículo compatible.",
            difficulty: 3,
            points: 20,
          },
        ],
      },
      {
        order: 3,
        title: "Asignación de vehículos y conductores",
        objective:
          "Asignar el vehículo y conductor adecuados a cada ruta según capacidad y disponibilidad.",
        explanation:
          "La asignación considera: capacidad de carga del vehículo vs peso/volumen de la ruta, licencia del conductor para el tipo de vehículo, y horas de servicio disponibles del conductor.",
        action:
          "En el módulo de Flota > Asignación de Ruta, revisa la disponibilidad de vehículos y conductores. Asigna según capacidad y restricciones.",
        validation:
          "La carga total de la ruta no debe superar el 95% de la capacidad del vehículo. El conductor debe tener la licencia vigente para el vehículo asignado.",
        commonError:
          "Asignar un vehículo sin verificar que el conductor tiene la licencia requerida, generando problemas legales en ruta.",
        rule: "Siempre verificar vigencia de licencia y horas disponibles del conductor antes de asignar.",
        example:
          "La Ruta 3 tiene 2.8 toneladas. El camión C-07 tiene capacidad de 3 toneladas y el conductor Juan Pérez tiene licencia C2 vigente. La asignación es correcta.",
        expectedResult:
          "Todas las rutas con vehículo y conductor asignados, con capacidades y licencias verificadas.",
        estimatedMinutes: 30,
        activities: [
          {
            type: "TRUE_FALSE",
            question:
              "Se puede asignar un conductor a un vehículo si su licencia vence en 3 días, ya que la ruta es de solo 1 día.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "La licencia debe estar vigente en el momento de la operación. Una licencia próxima a vencer no invalida el viaje pero es un riesgo legal si no se renueva. El protocolo es no asignar conductores con licencia próxima a vencer sin renovación confirmada.",
            difficulty: 2,
            points: 10,
          },
          {
            type: "MULTIPLE_CHOICE",
            question:
              "¿Qué porcentaje máximo de la capacidad del vehículo debe usarse al planear la carga de una ruta?",
            options: ["70%", "85%", "95%", "100%"],
            correctAnswer: "95%",
            explanation:
              "Dejar un 5% de margen evita sobrecarga por variaciones en el peso real de los productos y garantiza seguridad en el transporte.",
            difficulty: 2,
            points: 15,
          },
        ],
      },
      {
        order: 4,
        title: "Cálculo de ventanas de tiempo de entrega",
        objective:
          "Calcular y ordenar las paradas de la ruta respetando las ventanas horarias de cada cliente.",
        explanation:
          "Las ventanas de tiempo son los horarios en que cada cliente acepta entregas. El coordinador debe ordenar las paradas para llegar a cada cliente dentro de su ventana, considerando los tiempos de tráfico y descargue.",
        action:
          "Usa el software de ruteo para calcular el orden óptimo de paradas. Ingresa las ventanas de tiempo de cada cliente. El sistema calcula el itinerario.",
        validation:
          "El horario calculado debe mostrar que el vehículo llegará dentro de la ventana de tiempo de cada cliente con al menos 15 minutos de margen.",
        commonError:
          "No ingresar las ventanas de tiempo en el software, generando rutas que incumplen compromisos con clientes.",
        rule: "Toda ruta debe respetar las ventanas de tiempo de los clientes. Si no es posible, escalar al área comercial.",
        example:
          "Cliente ABC recibe entregas de 8-10 AM. El software calcula llegada a las 9:45 AM con 15 minutos de margen. Aprobado.",
        expectedResult:
          "Itinerario de ruta con horarios estimados de llegada dentro de ventanas de tiempo de todos los clientes.",
        estimatedMinutes: 30,
        activities: [
          {
            type: "QUIZ",
            question:
              "¿Qué mínimo de margen de tiempo debe existir entre la hora calculada de llegada y el cierre de la ventana horaria del cliente?",
            options: null,
            correctAnswer: "15 minutos",
            explanation:
              "El margen de 15 minutos absorbe pequeñas variaciones de tráfico o demoras menores, garantizando que se cumpla la ventana sin presionar al conductor.",
            difficulty: 2,
            points: 10,
          },
          {
            type: "SCENARIO",
            question:
              "Al calcular la ruta, detectas que no es posible llegar a uno de los clientes dentro de su ventana horaria. ¿Qué haces?",
            options: [
              "Ignorar la ventana y despachar de todas formas",
              "Eliminar ese cliente de la ruta sin avisar",
              "Escalar al área comercial para que coordine con el cliente y reprogramar",
              "Asignar un segundo vehículo solo para ese cliente",
            ],
            correctAnswer:
              "Escalar al área comercial para que coordine con el cliente y reprogramar",
            explanation:
              "El área comercial tiene la relación con el cliente y puede renegociar la ventana o gestionar la expectativa. El coordinador no debe tomar esta decisión unilateralmente.",
            difficulty: 3,
            points: 20,
          },
        ],
      },
      {
        order: 5,
        title: "Seguimiento y monitoreo de rutas en curso",
        objective:
          "Monitorear las rutas activas para detectar y resolver incidencias en tiempo real.",
        explanation:
          "Una vez despachadas las rutas, el coordinador monitorea el GPS de los vehículos, recibe actualizaciones de los conductores y gestiona incidencias (accidentes, demoras de tráfico, rechazos de entrega).",
        action:
          "Accede al panel de monitoreo de rutas. Revisa la posición de cada vehículo vs el itinerario planeado. Contesta llamadas de conductores y gestiona incidencias.",
        validation:
          "Todo vehículo con retraso mayor a 30 minutos debe ser contactado y registrarse la causa del retraso.",
        commonError:
          "No monitorear activamente y enterarse de los problemas cuando ya es demasiado tarde para resolverlos.",
        rule: "Revisar el panel de monitoreo cada 30 minutos durante el horario de rutas activas.",
        example:
          "El vehículo C-07 lleva 45 minutos de retraso. Lo contactas. El conductor informa un accidente en la vía. Registras la novedad, notificas al cliente afectado y calculas nueva hora estimada.",
        expectedResult:
          "Rutas monitoreadas activamente con incidencias registradas y gestionadas en tiempo real.",
        estimatedMinutes: 40,
        activities: [
          {
            type: "MULTIPLE_CHOICE",
            question:
              "¿Con qué frecuencia debe revisarse el panel de monitoreo de rutas activas?",
            options: [
              "Solo al inicio y al final del turno",
              "Cada 2 horas",
              "Cada 30 minutos",
              "Solo cuando el conductor llama",
            ],
            correctAnswer: "Cada 30 minutos",
            explanation:
              "La revisión cada 30 minutos permite detectar retrasos o incidencias a tiempo para gestionarlos antes de que impacten el servicio al cliente.",
            difficulty: 1,
            points: 10,
          },
          {
            type: "TRUE_FALSE",
            question:
              "Si un conductor informa un rechazo de entrega por parte del cliente, el coordinador puede registrarlo al final del día.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "Los rechazos deben registrarse inmediatamente para que el área comercial pueda gestionar al cliente y el coordinador pueda evaluar si se puede hacer un segundo intento en la misma jornada.",
            difficulty: 2,
            points: 10,
          },
        ],
      },
    ],
  },

  // ─── 4. Compras y Proveedores ───────────────────────────────────────────
  {
    slug: "compras-proveedores",
    title: "Compras y Proveedores",
    description:
      "Proceso de compras: selección de proveedores, negociación, órdenes de compra y evaluación de desempeño.",
    trainingRole: "COMPRADOR_PROVEEDORES",
    estimatedMinutes: 135,
    steps: [
      {
        order: 1,
        title: "Identificación de necesidades de compra",
        objective:
          "Detectar y formalizar correctamente las necesidades de compra antes de iniciar cualquier proceso con proveedores.",
        explanation:
          "Las necesidades de compra se identifican desde tres fuentes: (1) solicitudes de las áreas operativas, (2) alertas de mínimos de inventario en el sistema, y (3) planificación de demanda. Todas deben formalizarse en una Requisición de Compra.",
        action:
          "Accede al módulo de Compras > Requisiciones. Crea una nueva requisición con: descripción del material, cantidad, fecha requerida y área solicitante.",
        validation:
          "La requisición debe tener justificación del negocio y ser aprobada por el jefe de área antes de proceder.",
        commonError:
          "Iniciar el proceso de cotización sin que la requisición esté aprobada, generando compras no autorizadas.",
        rule: "Ninguna orden de compra puede iniciarse sin una requisición aprobada como respaldo.",
        example:
          "El área de almacén solicita 500 cajas de embalaje. Creas la requisición REQ-2025-0892, indicas la fecha requerida y el jefe de almacén la aprueba digitalmente.",
        expectedResult:
          "Requisición de compra aprobada y lista para iniciar proceso de cotización.",
        estimatedMinutes: 20,
        activities: [
          {
            type: "MULTIPLE_CHOICE",
            question: "¿Cuáles son las tres fuentes principales de necesidades de compra?",
            options: [
              "Solicitudes de clientes, inventario mínimo y presupuesto disponible",
              "Solicitudes de áreas operativas, alertas de mínimos de inventario y planificación de demanda",
              "Proveedores, competencia y tendencias del mercado",
              "Gerencia, finanzas y logística",
            ],
            correctAnswer:
              "Solicitudes de áreas operativas, alertas de mínimos de inventario y planificación de demanda",
            explanation:
              "Estas tres fuentes cubren las necesidades reactivas (solicitudes y alertas) y proactivas (planificación), garantizando continuidad operativa.",
            difficulty: 2,
            points: 15,
          },
          {
            type: "TRUE_FALSE",
            question:
              "Si la necesidad de compra es urgente, se puede contactar al proveedor antes de tener la requisición aprobada.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "La urgencia no omite el proceso de aprobación. Puede acelerarse, pero nunca omitirse. Compras sin requisición aprobada no tienen respaldo presupuestal.",
            difficulty: 2,
            points: 10,
          },
        ],
      },
      {
        order: 2,
        title: "Evaluación y selección de proveedores",
        objective:
          "Aplicar los criterios de evaluación para seleccionar el proveedor más adecuado.",
        explanation:
          "La selección de proveedores evalúa: precio, calidad, tiempo de entrega, capacidad financiera y referencias. Se usa una matriz de evaluación con pesos por criterio. El proveedor con mayor puntaje es el recomendado.",
        action:
          "Abre la herramienta de evaluación de proveedores. Ingresa los datos de cada proveedor candidato para el material requerido. Calcula el puntaje de cada uno.",
        validation:
          "Deben evaluarse mínimo 3 proveedores antes de seleccionar. El proveedor seleccionado debe estar en el registro de proveedores aprobados.",
        commonError:
          "Seleccionar al proveedor más barato sin evaluar calidad y tiempo de entrega, generando rechazos de material.",
        rule: "Siempre evaluar mínimo 3 proveedores. El precio nunca es el único criterio de selección.",
        example:
          "Para cajas de embalaje evalúas 3 proveedores: Proveedor A (80/100), B (72/100), C (65/100). Seleccionas A pero documentas las razones de descarte de B y C.",
        expectedResult:
          "Proveedor seleccionado con base en matriz de evaluación y documentación de la decisión.",
        estimatedMinutes: 25,
        activities: [
          {
            type: "QUIZ",
            question:
              "¿Cuántos proveedores deben evaluarse mínimo antes de seleccionar uno?",
            options: null,
            correctAnswer: "3",
            explanation:
              "Evaluar mínimo 3 proveedores garantiza comparación real de mercado y evita dependencia de un solo proveedor.",
            difficulty: 1,
            points: 10,
          },
          {
            type: "SCENARIO",
            question:
              "El proveedor A ofrece el precio más bajo pero tiene historial de entregas tardías. El proveedor B es 15% más caro pero con entregas puntuales. ¿Qué considera la matriz de evaluación?",
            options: [
              "Seleccionar A porque el precio es el criterio más importante",
              "Seleccionar B si el peso del criterio 'tiempo de entrega' es suficiente para compensar el precio",
              "Descalificar a B por ser más caro",
              "Seleccionar el proveedor sin evaluar la matriz porque la urgencia no da tiempo",
            ],
            correctAnswer:
              "Seleccionar B si el peso del criterio 'tiempo de entrega' es suficiente para compensar el precio",
            explanation:
              "La matriz pondera todos los criterios. Si el tiempo de entrega tiene un peso alto (ej. 30%), el mejor historial de B puede compensar su diferencia de precio.",
            difficulty: 3,
            points: 20,
          },
        ],
      },
      {
        order: 3,
        title: "Solicitud de cotizaciones",
        objective:
          "Elaborar y enviar solicitudes de cotización claras y completas a los proveedores seleccionados.",
        explanation:
          "La solicitud de cotización (RFQ - Request for Quotation) debe incluir: especificaciones técnicas del material, cantidades, fecha de entrega requerida, términos de pago y condiciones de entrega (Incoterms).",
        action:
          "Crea la RFQ en el sistema de compras con todos los requisitos. Envíala a los proveedores y registra la fecha límite de respuesta.",
        validation:
          "La RFQ debe incluir fecha límite de respuesta. Las cotizaciones recibidas fuera del plazo no deben considerarse.",
        commonError:
          "Enviar RFQs incompletas sin especificaciones técnicas claras, generando cotizaciones no comparables.",
        rule: "La RFQ debe ser completa y técnicamente precisa. Cotizaciones de RFQs incompletas son inválidas.",
        example:
          "Envías RFQ-2025-0234 a 3 proveedores con especificaciones completas de las cajas y fecha límite de respuesta en 5 días hábiles.",
        expectedResult:
          "RFQ enviada a proveedores con especificaciones completas y fecha límite definida.",
        estimatedMinutes: 20,
        activities: [
          {
            type: "MULTIPLE_CHOICE",
            question: "¿Qué información es OBLIGATORIA en una solicitud de cotización (RFQ)?",
            options: [
              "Solo el precio y la cantidad",
              "Especificaciones técnicas, cantidad, fecha de entrega, términos de pago e Incoterms",
              "El nombre del proveedor y la dirección de entrega",
              "Solo las especificaciones técnicas",
            ],
            correctAnswer:
              "Especificaciones técnicas, cantidad, fecha de entrega, términos de pago e Incoterms",
            explanation:
              "Sin esta información completa, los proveedores no pueden hacer cotizaciones comparables entre sí, haciendo la evaluación imposible.",
            difficulty: 2,
            points: 15,
          },
          {
            type: "TRUE_FALSE",
            question:
              "Si un proveedor responde la RFQ un día después del plazo con una cotización muy competitiva, debe considerarse en la evaluación.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "Las reglas de la RFQ son iguales para todos. Hacer excepciones genera inequidad y crea riesgos legales. El plazo es vinculante.",
            difficulty: 2,
            points: 10,
          },
        ],
      },
      {
        order: 4,
        title: "Negociación y aprobación",
        objective:
          "Negociar condiciones favorables con el proveedor seleccionado y obtener las aprobaciones requeridas.",
        explanation:
          "La negociación busca mejorar precio, plazo de pago y condiciones de entrega dentro de los parámetros aprobados. Cualquier acuerdo debe quedar documentado. Las compras superiores a ciertos montos requieren aprobaciones adicionales.",
        action:
          "Usa la herramienta de negociación del sistema para registrar cada ronda de negociación. Documenta los acuerdos alcanzados y solicita las aprobaciones según la tabla de autorización de compras.",
        validation:
          "Todo acuerdo de negociación debe quedar en el sistema. Ninguna condición verbal es válida sin registro.",
        commonError:
          "Acordar condiciones verbalmente con el proveedor sin registrarlas, generando disputas posteriores.",
        rule: "Todo acuerdo de negociación debe registrarse en el sistema antes de emitir la orden de compra.",
        example:
          "Negocias un descuento del 5% con el proveedor A a cambio de pago anticipado del 30%. Registras el acuerdo en el sistema y el gerente de compras lo aprueba digitalmente.",
        expectedResult:
          "Condiciones negociadas registradas en el sistema y aprobadas según tabla de autorización.",
        estimatedMinutes: 25,
        activities: [
          {
            type: "SCENARIO",
            question:
              "El proveedor ofrece un descuento adicional del 8% si pagas en efectivo fuera del sistema. ¿Qué haces?",
            options: [
              "Aceptas porque el descuento beneficia a la empresa",
              "Rechazas y reportas la oferta al área de compliance",
              "Aceptas pero lo registras después de hacer el pago",
              "Consultas con tu jefe si puede hacerse una excepción",
            ],
            correctAnswer:
              "Rechazas y reportas la oferta al área de compliance",
            explanation:
              "Pagos en efectivo fuera del sistema son irregulares y potencialmente fraudulentos. Deben rechazarse y reportarse a compliance sin excepción.",
            difficulty: 3,
            points: 20,
          },
          {
            type: "TRUE_FALSE",
            question:
              "Si el proveedor confirma verbalmente las condiciones negociadas por teléfono, el registro en el sistema puede hacerse al día siguiente.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "Los acuerdos deben registrarse inmediatamente. Retrasar el registro crea riesgo de que las condiciones cambien o se disputen.",
            difficulty: 2,
            points: 10,
          },
        ],
      },
      {
        order: 5,
        title: "Generación de orden de compra",
        objective:
          "Crear y emitir correctamente la orden de compra en el sistema con todas las condiciones acordadas.",
        explanation:
          "La Orden de Compra (OC) es el documento legal que formaliza la compra. Debe reflejar exactamente lo negociado: producto, cantidad, precio, fecha de entrega, términos de pago y condiciones especiales.",
        action:
          "En el sistema de compras, crea la OC vinculada a la requisición y la cotización aprobada. Completa todos los campos. Envíala al proveedor y solicita confirmación de recepción.",
        validation:
          "La OC debe estar 100% vinculada a la requisición aprobada y la cotización seleccionada. No puede haber OCs sin estos documentos de respaldo.",
        commonError:
          "Crear OCs sin vincularlas a la requisición o cotización, imposibilitando la trazabilidad del proceso.",
        rule: "Toda OC debe tener número de requisición y cotización vinculados. Sin estos, la OC es inválida.",
        example:
          "Creas la OC #OC-2025-1234 vinculada a REQ-2025-0892 y COT-A-2025-0156. Incluyes todas las condiciones negociadas y la envías al proveedor para confirmación.",
        expectedResult:
          "Orden de compra emitida, vinculada a requisición y cotización, y confirmada por el proveedor.",
        estimatedMinutes: 25,
        activities: [
          {
            type: "QUIZ",
            question:
              "¿Qué documentos deben estar vinculados a toda Orden de Compra para que sea válida?",
            options: null,
            correctAnswer: "Número de requisición aprobada y cotización seleccionada",
            explanation:
              "La trazabilidad del proceso de compras requiere que toda OC pueda rastrearse hasta su origen (requisición) y la cotización que la respaldó.",
            difficulty: 2,
            points: 10,
          },
          {
            type: "MULTIPLE_CHOICE",
            question:
              "¿Qué debe hacer el comprador después de enviar la OC al proveedor?",
            options: [
              "Esperar a que el proveedor entregue sin más seguimiento",
              "Archivar la OC y esperar la factura",
              "Solicitar confirmación de recepción de la OC al proveedor",
              "Notificar solo al área financiera",
            ],
            correctAnswer:
              "Solicitar confirmación de recepción de la OC al proveedor",
            explanation:
              "La confirmación garantiza que el proveedor recibió y aceptó los términos. Sin confirmación, no hay certeza de que el pedido está en proceso.",
            difficulty: 2,
            points: 15,
          },
        ],
      },
    ],
  },

  // ─── 5. KPIs Logísticos ─────────────────────────────────────────────────
  {
    slug: "kpis-logisticos",
    title: "KPIs Logísticos",
    description:
      "Análisis e interpretación de indicadores clave de desempeño logístico: OTIF, fill rate, rotación de inventario.",
    trainingRole: "ANALISTA_KPIS",
    estimatedMinutes: 100,
    steps: [
      {
        order: 1,
        title: "Identificación de KPIs logísticos clave",
        objective:
          "Conocer y distinguir los principales KPIs logísticos y su propósito en la operación.",
        explanation:
          "Los KPIs logísticos miden la eficiencia de la cadena de suministro. Los principales son: OTIF (On Time In Full), Fill Rate, Rotación de Inventario, Costo por Pedido y Exactitud de Inventario. Cada uno mide un aspecto diferente del desempeño.",
        action:
          "Estudia las definiciones de cada KPI en el manual de métricas. Para cada KPI, identifica: qué mide, cómo se calcula y cuál es el benchmark de la industria.",
        validation:
          "Debes ser capaz de definir cada KPI, su fórmula de cálculo y el valor objetivo de la empresa.",
        commonError:
          "Confundir el Fill Rate con el OTIF, cuando ambos miden dimensiones distintas del cumplimiento.",
        rule: "Cada KPI tiene una fórmula específica. No pueden redefinirse o calcularse de forma diferente sin validación del área de analítica.",
        example:
          "El OTIF mide el porcentaje de pedidos entregados completos y a tiempo. Si enviaste 100 pedidos y 85 llegaron completos y en la fecha prometida, tu OTIF es 85%.",
        expectedResult:
          "Conocimiento verificado de los 5 KPIs principales con fórmulas y benchmarks.",
        estimatedMinutes: 20,
        activities: [
          {
            type: "MULTIPLE_CHOICE",
            question: "¿Qué significa OTIF en logística?",
            options: [
              "On Time In Flow",
              "Order Tracking In Fulfillment",
              "On Time In Full",
              "Order Time In Finance",
            ],
            correctAnswer: "On Time In Full",
            explanation:
              "OTIF (On Time In Full) mide el porcentaje de pedidos entregados completos (todas las líneas y cantidades) y en el tiempo acordado con el cliente.",
            difficulty: 1,
            points: 10,
          },
          {
            type: "TRUE_FALSE",
            question:
              "El Fill Rate y el OTIF miden exactamente lo mismo, por lo que pueden usarse de forma intercambiable en los reportes.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "El Fill Rate mide qué porcentaje de la cantidad solicitada fue entregada (sin considerar el tiempo). El OTIF considera tanto la completitud como la puntualidad. Son métricas complementarias.",
            difficulty: 2,
            points: 10,
          },
        ],
      },
      {
        order: 2,
        title: "Recolección y validación de datos",
        objective:
          "Extraer correctamente los datos necesarios para calcular los KPIs desde las fuentes autorizadas.",
        explanation:
          "Los KPIs se calculan con datos de: WMS (inventario y picking), TMS (transporte), ERP (pedidos y facturación). Los datos deben extraerse de las fuentes correctas y validarse antes del cálculo para garantizar precisión.",
        action:
          "Descarga los reportes del período desde WMS, TMS y ERP según el protocolo de extracción. Aplica las validaciones de calidad de datos (sin valores nulos, sin duplicados, fechas correctas).",
        validation:
          "Los datos deben pasar el checklist de calidad: completitud >98%, sin duplicados, fechas del período correcto.",
        commonError:
          "Calcular KPIs con datos crudos sin validar, generando métricas incorrectas que llevan a decisiones equivocadas.",
        rule: "Nunca calcular un KPI con datos no validados. Los datos deben pasar el checklist de calidad primero.",
        example:
          "Al extraer datos del WMS para el OTIF de marzo, encuentras 150 registros duplicados. Los eliminas antes de calcular, evitando inflar el denominador del indicador.",
        expectedResult:
          "Dataset limpio y validado listo para el cálculo de KPIs.",
        estimatedMinutes: 20,
        activities: [
          {
            type: "QUIZ",
            question:
              "¿De cuántos sistemas deben extraerse datos para calcular los KPIs logísticos principales?",
            options: null,
            correctAnswer: "3 (WMS, TMS y ERP)",
            explanation:
              "Cada sistema contiene información de diferentes partes del proceso. El WMS da datos de almacén, el TMS de transporte y el ERP de pedidos y facturación.",
            difficulty: 2,
            points: 10,
          },
          {
            type: "SCENARIO",
            question:
              "Al validar los datos para calcular el Fill Rate, encuentras que el 5% de los registros tienen cantidades en blanco. ¿Qué haces?",
            options: [
              "Calculas el KPI con los datos disponibles ignorando los blancos",
              "Reportas que los datos no cumplen el checklist de calidad y solicitas la corrección antes de calcular",
              "Rellenas los valores en blanco con el promedio de los demás registros",
              "Calculas el KPI y agregas una nota al pie indicando los datos faltantes",
            ],
            correctAnswer:
              "Reportas que los datos no cumplen el checklist de calidad y solicitas la corrección antes de calcular",
            explanation:
              "Datos incompletos generan KPIs incorrectos. La integridad del dato es más importante que la velocidad del cálculo. Deben corregirse en la fuente.",
            difficulty: 3,
            points: 20,
          },
        ],
      },
      {
        order: 3,
        title: "Análisis del indicador OTIF",
        objective:
          "Calcular, interpretar y analizar el OTIF para identificar causas de incumplimiento.",
        explanation:
          "OTIF = (Pedidos entregados completos Y a tiempo) / Total de pedidos × 100. Un OTIF bajo puede deberse a problemas de inventario (Fill Rate bajo), problemas de transporte (entregas tardías) o ambos. El análisis de causa raíz requiere desglosar el OTIF por dimensión.",
        action:
          "Calcula el OTIF del período. Si está por debajo del objetivo, desglosa por: % tardío (problema de transporte), % incompleto (problema de inventario) y % tardío e incompleto.",
        validation:
          "El OTIF calculado debe conciliarse con el reporte del ERP. Si hay diferencia mayor al 1%, revisar la extracción de datos.",
        commonError:
          "Reportar el OTIF sin análisis de causa, lo que no permite tomar acciones correctivas.",
        rule: "Todo OTIF por debajo del objetivo requiere análisis de causa raíz desglosado por dimensión.",
        example:
          "OTIF del mes: 82% (objetivo: 95%). Al desglosar: 10% tardío por transporte, 6% incompleto por inventario, 2% ambas causas. El principal problema es el transporte.",
        expectedResult:
          "OTIF calculado, comparado con objetivo y con análisis de causa raíz.",
        estimatedMinutes: 20,
        activities: [
          {
            type: "MULTIPLE_CHOICE",
            question: "El OTIF de tu empresa es 80% contra un objetivo del 95%. ¿Cuál es el primer paso del análisis?",
            options: [
              "Reportar el número directamente a la gerencia sin más análisis",
              "Desglosar el incumplimiento por dimensión: % tardío, % incompleto y % ambas causas",
              "Comparar el OTIF con el de la competencia",
              "Cambiar el objetivo a 80% para que el KPI sea verde",
            ],
            correctAnswer:
              "Desglosar el incumplimiento por dimensión: % tardío, % incompleto y % ambas causas",
            explanation:
              "Sin desglose de causa, el OTIF es solo un número. El desglose permite identificar si el problema es de inventario, transporte o ambos, y tomar acciones específicas.",
            difficulty: 2,
            points: 15,
          },
          {
            type: "QUIZ",
            question:
              "¿Cuál es la fórmula para calcular el OTIF?",
            options: null,
            correctAnswer:
              "(Pedidos entregados completos y a tiempo / Total de pedidos) × 100",
            explanation:
              "El OTIF requiere que el pedido cumpla AMBAS condiciones simultáneamente: entrega completa (todas las líneas y cantidades) Y entrega a tiempo (dentro de la ventana acordada).",
            difficulty: 2,
            points: 10,
          },
        ],
      },
      {
        order: 4,
        title: "Análisis de fill rate e inventario",
        objective:
          "Calcular el Fill Rate y la rotación de inventario para evaluar la gestión del stock.",
        explanation:
          "Fill Rate = (Unidades entregadas / Unidades solicitadas) × 100. Rotación de Inventario = Costo de ventas / Inventario promedio. Un Fill Rate bajo indica problemas de disponibilidad. Una rotación baja puede indicar exceso de stock.",
        action:
          "Calcula el Fill Rate y la Rotación de Inventario del período. Identifica las SKUs con mayor impacto negativo en el Fill Rate.",
        validation:
          "El Fill Rate debe calcularse a nivel de línea de pedido, no solo a nivel de pedido total.",
        commonError:
          "Calcular el Fill Rate a nivel de pedido total en lugar de línea, subestimando el impacto de faltantes de SKUs específicos.",
        rule: "El Fill Rate se mide a nivel de línea de pedido para identificar los SKUs problema.",
        example:
          "Fill Rate del mes: 91%. Al analizar por línea, el SKU-4521 tiene Fill Rate de 62% y representa el 40% del impacto total. Es el SKU prioritario para mejorar.",
        expectedResult:
          "Fill Rate y Rotación calculados con identificación de SKUs más impactados.",
        estimatedMinutes: 20,
        activities: [
          {
            type: "TRUE_FALSE",
            question:
              "Un Fill Rate del 95% a nivel de pedido significa que el 95% de los pedidos fueron entregados en su totalidad.",
            options: ["Verdadero", "Falso"],
            correctAnswer: "Falso",
            explanation:
              "Un Fill Rate del 95% a nivel de pedido significa que el 95% de las UNIDADES solicitadas fueron entregadas, o que el 95% de las LÍNEAS de pedido fueron completadas, según cómo se defina. No necesariamente el 95% de los pedidos estuvieron completos al 100%.",
            difficulty: 3,
            points: 15,
          },
          {
            type: "MULTIPLE_CHOICE",
            question:
              "¿Por qué es importante calcular el Fill Rate a nivel de línea de pedido en lugar de a nivel de pedido total?",
            options: [
              "Porque es más fácil de calcular",
              "Porque permite identificar los SKUs específicos que están causando el bajo Fill Rate",
              "Porque el cliente solo ve el total",
              "Porque el nivel de línea siempre da un número más alto",
            ],
            correctAnswer:
              "Porque permite identificar los SKUs específicos que están causando el bajo Fill Rate",
            explanation:
              "El análisis a nivel de línea revela cuáles SKUs tienen faltantes, permitiendo acciones específicas (reabastecimiento, ajuste de inventario) en lugar de solo ver un número global.",
            difficulty: 2,
            points: 15,
          },
        ],
      },
      {
        order: 5,
        title: "Generación de reporte e insights",
        objective:
          "Elaborar reportes de KPIs claros, accionables y con insights para la toma de decisiones.",
        explanation:
          "Un reporte de KPIs debe incluir: valor actual vs objetivo, tendencia (mejor/igual/peor que período anterior), análisis de causa raíz y recomendaciones de acción específicas. Los reportes sin insights no generan valor.",
        action:
          "Usa la plantilla de reporte de KPIs del sistema. Completa los indicadores, la comparación con el período anterior y escribe los insights y recomendaciones.",
        validation:
          "Cada KPI fuera del objetivo debe tener al menos una recomendación de acción específica y medible.",
        commonError:
          "Reportar solo los números sin contexto ni recomendaciones, dejando a la gerencia sin información para actuar.",
        rule: "Todo KPI fuera del objetivo debe incluir análisis de causa y recomendación accionable.",
        example:
          "Reportas OTIF 82% (obj. 95%, período anterior 85%) con análisis: 'El deterioro se debe principalmente a retrasos en las rutas zona norte. Recomendación: revisar capacidad de transporte para esa zona y analizar alternativas de carrier.'",
        expectedResult:
          "Reporte completo con KPIs, tendencias, causas e insights accionables.",
        estimatedMinutes: 20,
        activities: [
          {
            type: "SCENARIO",
            question:
              "Tu reporte de OTIF muestra que el indicador mejoró de 82% a 88% en el último mes. ¿Qué debes incluir en el reporte además del número?",
            options: [
              "Solo el número y el color (verde/rojo) del semáforo",
              "El número, la comparación con el período anterior y la causa de la mejora",
              "Solo indicar que está por debajo del objetivo del 95%",
              "Un gráfico sin explicación adicional",
            ],
            correctAnswer:
              "El número, la comparación con el período anterior y la causa de la mejora",
            explanation:
              "Entender la causa de la mejora es tan importante como la mejora misma. Permite replicar las acciones exitosas y mantener la tendencia positiva.",
            difficulty: 2,
            points: 20,
          },
          {
            type: "QUIZ",
            question:
              "¿Qué debe incluir obligatoriamente el reporte de un KPI que está fuera del objetivo?",
            options: null,
            correctAnswer:
              "Análisis de causa raíz y recomendación de acción específica y medible",
            explanation:
              "Sin causa y recomendación, el reporte es solo un semáforo rojo sin utilidad. La gerencia necesita saber por qué y qué hacer al respecto.",
            difficulty: 2,
            points: 10,
          },
        ],
      },
    ],
  },
];

// ─── Demo employees ───────────────────────────────────────────────────────────

const DEMO_EMPLOYEES = [
  {
    name: "Supervisor Pedidos Demo",
    email: "supervisor.pedidos@demo.com",
    password: "Demo1234!",
    trainingRole: "SUPERVISOR_PEDIDOS" as const,
    processSlug: "supervision-pedidos",
  },
  {
    name: "Auxiliar Inventario Demo",
    email: "inventario@demo.com",
    password: "Demo1234!",
    trainingRole: "AUXILIAR_INVENTARIO" as const,
    processSlug: "control-inventario-wms",
  },
  {
    name: "Coordinador Rutas Demo",
    email: "rutas@demo.com",
    password: "Demo1234!",
    trainingRole: "COORDINADOR_RUTAS" as const,
    processSlug: "planeacion-rutas",
  },
  {
    name: "Comprador Proveedores Demo",
    email: "compras@demo.com",
    password: "Demo1234!",
    trainingRole: "COMPRADOR_PROVEEDORES" as const,
    processSlug: "compras-proveedores",
  },
  {
    name: "Analista KPIs Demo",
    email: "kpis@demo.com",
    password: "Demo1234!",
    trainingRole: "ANALISTA_KPIS" as const,
    processSlug: "kpis-logisticos",
  },
];

// ─── Seed logic ───────────────────────────────────────────────────────────────

async function main() {
  console.log("Seeding FlowLogix...\n");

  // 1. Admin user
  const adminEmail = "admin@flowlogix.com";
  let adminId: number;
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (existingAdmin) {
    const u = await prisma.user.update({
      where: { email: adminEmail },
      data: { platformRole: "ADMIN", isActive: true, name: "FlowLogix Admin" },
    });
    adminId = u.id;
    console.log(`Admin updated: ${adminEmail}`);
  } else {
    const u = await prisma.user.create({
      data: {
        name: "FlowLogix Admin",
        email: adminEmail,
        passwordHash: await hash("Admin1234!"),
        platformRole: "ADMIN",
        isActive: true,
      },
    });
    adminId = u.id;
    console.log(`Admin created: ${adminEmail} / Admin1234!`);
  }

  // 2. Learning processes with steps and activities
  const processIdMap: Record<string, number> = {};
  const stepIdMap: Record<string, number> = {}; // key: "slug:order"

  for (const proc of PROCESSES) {
    // Upsert process
    let processId: number;
    const existingProc = await prisma.learningProcess.findUnique({ where: { slug: proc.slug } });
    if (existingProc) {
      await prisma.learningProcess.update({
        where: { slug: proc.slug },
        data: {
          title: proc.title,
          description: proc.description,
          trainingRole: proc.trainingRole,
          estimatedMinutes: proc.estimatedMinutes,
          isPublished: true,
        },
      });
      processId = existingProc.id;
      console.log(`Process updated: ${proc.slug}`);
    } else {
      const p = await prisma.learningProcess.create({
        data: {
          slug: proc.slug,
          title: proc.title,
          description: proc.description,
          trainingRole: proc.trainingRole,
          estimatedMinutes: proc.estimatedMinutes,
          isPublished: true,
        },
      });
      processId = p.id;
      console.log(`Process created: ${proc.slug}`);
    }
    processIdMap[proc.slug] = processId;

    // Upsert steps
    for (const stepDef of proc.steps) {
      const existingStep = await prisma.learningStep.findUnique({
        where: { processId_order: { processId, order: stepDef.order } },
      });

      let stepId: number;
      const stepData = {
        title: stepDef.title,
        objective: stepDef.objective,
        explanation: stepDef.explanation,
        action: stepDef.action,
        validation: stepDef.validation,
        commonError: stepDef.commonError,
        rule: stepDef.rule,
        example: stepDef.example,
        expectedResult: stepDef.expectedResult,
        estimatedMinutes: stepDef.estimatedMinutes,
      };

      if (existingStep) {
        await prisma.learningStep.update({ where: { id: existingStep.id }, data: stepData });
        stepId = existingStep.id;
      } else {
        const s = await prisma.learningStep.create({
          data: { processId, order: stepDef.order, ...stepData },
        });
        stepId = s.id;
      }

      stepIdMap[`${proc.slug}:${stepDef.order}`] = stepId;

      // Upsert activities for this step
      for (const actDef of stepDef.activities) {
        const existing = await prisma.learningActivity.findFirst({
          where: { stepId, question: actDef.question },
        });
        const actData = {
          processId,
          stepId,
          type: actDef.type,
          question: actDef.question,
          options: actDef.options ?? undefined,
          correctAnswer: actDef.correctAnswer,
          explanation: actDef.explanation,
          difficulty: actDef.difficulty,
          points: actDef.points,
        };
        if (existing) {
          await prisma.learningActivity.update({ where: { id: existing.id }, data: actData });
        } else {
          await prisma.learningActivity.create({ data: actData });
        }
      }
    }
    console.log(`  Steps: ${proc.steps.length}, Activities: ${proc.steps.reduce((sum, s) => sum + s.activities.length, 0)}`);
  }

  // 3. Demo employees and assignments
  for (const emp of DEMO_EMPLOYEES) {
    const processId = processIdMap[emp.processSlug];
    if (!processId) {
      console.warn(`Process not found for ${emp.email}, skipping.`);
      continue;
    }

    let userId: number;
    const existing = await prisma.user.findUnique({ where: { email: emp.email } });
    if (existing) {
      const u = await prisma.user.update({
        where: { email: emp.email },
        data: {
          name: emp.name,
          platformRole: "EMPLOYEE",
          trainingRole: emp.trainingRole,
          isActive: true,
        },
      });
      userId = u.id;
      console.log(`Employee updated: ${emp.email}`);
    } else {
      const u = await prisma.user.create({
        data: {
          name: emp.name,
          email: emp.email,
          passwordHash: await hash(emp.password),
          platformRole: "EMPLOYEE",
          trainingRole: emp.trainingRole,
          isActive: true,
        },
      });
      userId = u.id;
      console.log(`Employee created: ${emp.email} / ${emp.password}`);
    }

    const existingAssignment = await prisma.userTrainingAssignment.findUnique({
      where: { userId_processId: { userId, processId } },
    });
    if (!existingAssignment) {
      await prisma.userTrainingAssignment.create({
        data: { userId, processId, assignedById: adminId, status: "NOT_STARTED", progress: 0 },
      });
      console.log(`  Assigned: ${emp.processSlug}`);
    }
  }

  console.log("\n✓ Seed complete.");
  console.log("\nCredentials:");
  console.log("  Admin:    admin@flowlogix.com / Admin1234!");
  DEMO_EMPLOYEES.forEach((e) => {
    console.log(`  Employee: ${e.email} / ${e.password}`);
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
