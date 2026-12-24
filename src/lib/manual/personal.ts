import type { Rol } from "@/generated/prisma/client";
import type { Capitulo } from "./tipos";

/**
 * Manual del personal. Cada quien ve lo que su rol puede hacer. Los nombres
 * entre «comillas» son los de la pantalla: si cambia un botón o un menú, hay
 * que cambiarlo también aquí.
 */

const CAJA: Rol[] = ["ADMIN", "CAJERO"];
const TRAMITE: Rol[] = ["ADMIN", "ANALISTA_CREDITO"];
const FIRMA: Rol[] = ["ADMIN", "ANALISTA_CREDITO", "APROBADOR", "GERENCIA"];
const FICHA: Rol[] = ["ADMIN", "CAJERO", "ANALISTA_CREDITO"];
const ANULA: Rol[] = ["ADMIN", "APROBADOR", "GERENCIA"];
const DIRECCION: Rol[] = ["ADMIN", "GERENCIA"];

export const MANUAL_PERSONAL: Capitulo[] = [
  {
    slug: "primeros-pasos",
    titulo: "Primeros pasos",
    resumen: "Qué preparar antes de atender al primer socio.",
    roles: ["ADMIN"],
    temas: [
      {
        id: "orden",
        titulo: "Preparar el sistema por primera vez",
        pasos: [
          "En «Configuración», pon el nombre y el logo de la cooperativa.",
          "Ahí mismo, revisa la tasa de interés de ahorros y aportaciones.",
          "En «Quién aprueba los préstamos», define los niveles y hasta qué monto firma cada uno.",
          "En «Tipos de préstamo», revisa los que vienen de ejemplo: interés, plazo, cargos, mora y avales.",
          "En «Usuarios», crea una cuenta para cada persona. No compartan cuentas: el sistema necesita saber quién hizo cada cosa.",
          "En «Socios», registra a los socios.",
        ],
        aviso:
          "Los valores que trae el sistema son un ejemplo. Confírmalos con tu reglamento y con tu contador antes de prestar.",
      },
      {
        id: "cuantas-personas",
        titulo: "Cuántas personas hacen falta",
        intro:
          "Quien solicita un préstamo no lo aprueba, nadie firma dos niveles y quien solicitó o aprobó no entrega el dinero. También aplica al administrador.",
        tabla: {
          columnas: ["Niveles que pide el préstamo", "Personas distintas"],
          filas: [
            ["1", "3"],
            ["2", "4"],
            ["3", "5"],
          ],
        },
      },
      {
        id: "socios-existentes",
        titulo: "Si la cooperativa ya tenía socios con saldo",
        pasos: [
          "Registra al socio.",
          "Con tu caja abierta, registra su saldo como un depósito y escribe «Saldo inicial» en la descripción. Usa «Transferencia» como método de pago, para que no cuente como efectivo de la caja.",
        ],
        notas: [
          "Los préstamos que ya estaban empezados no se pueden cargar con su historial. Consulta con quien te instaló el sistema antes de registrarlos como nuevos.",
        ],
      },
    ],
  },
  {
    slug: "acceso",
    titulo: "Tu cuenta",
    resumen: "Entrar, cambiar la contraseña y qué puede hacer cada rol.",
    temas: [
      {
        id: "entrar",
        titulo: "Entrar por primera vez",
        pasos: [
          "Entra en «Acceso de personal» con tu correo y la contraseña temporal que te dieron.",
          "Escribe una contraseña propia. Al guardarla tendrás que entrar de nuevo.",
        ],
        notas: [
          "Después de 5 intentos fallidos, la cuenta espera 15 minutos.",
          "La sesión dura 8 horas.",
          "Si olvidaste la contraseña, pide a un administrador que la restablezca.",
        ],
      },
      {
        id: "roles",
        titulo: "Qué puede hacer cada rol",
        tabla: {
          columnas: ["Rol", "Para qué sirve"],
          filas: [
            ["Cajero", "Registra socios, abre caja, cobra, recibe depósitos y entrega dinero."],
            ["Analista de crédito", "Registra socios, tramita solicitudes y firma el primer nivel."],
            ["Aprobador", "Firma préstamos y autoriza anulaciones."],
            ["Gerencia", "Firma, anula, revisa cajas, suspende socios y ve reportes y auditoría."],
            ["Administrador", "Todo lo anterior, más usuarios, tipos de préstamo y configuración."],
          ],
        },
        notas: ["Ningún rol puede aprobar o anular lo que registró la misma persona."],
      },
    ],
  },
  {
    slug: "socios",
    titulo: "Socios",
    resumen: "Registro, documentos, beneficiarios, portal y estado.",
    temas: [
      {
        id: "registrar",
        titulo: "Registrar un socio",
        roles: FICHA,
        pasos: [
          "En «Socios», elige «Nuevo socio».",
          "Llena los datos personales, la dirección y dos referencias personales.",
          "Elige «Registrar socio». El sistema le da su número y le abre una cuenta de ahorro y una de aportación.",
        ],
        notas: ["Dos socios no pueden tener el mismo DNI. Si ya existe, búscalo en «Socios»."],
      },
      {
        id: "documentos",
        titulo: "Guardar sus documentos",
        roles: FICHA,
        pasos: [
          "Abre la ficha del socio y entra en «Documentos».",
          "Sube cada archivo en su casilla: DNI por ambos lados, recibo de luz, RTN o constancia de trabajo.",
        ],
        notas: ["Cada archivo puede pesar hasta 8 MB. Subir otro en la misma casilla reemplaza al anterior."],
      },
      {
        id: "beneficiarios",
        titulo: "Registrar beneficiarios",
        roles: FICHA,
        intro: "Son quienes reciben los ahorros y aportaciones si el socio fallece.",
        pasos: [
          "En la ficha del socio, entra en «Beneficiarios» y elige «Agregar».",
          "Escribe nombre, parentesco y porcentaje de cada uno. Entre todos deben sumar 100 %.",
          "Elige «Guardar beneficiarios».",
        ],
        notas: ["El socio los ve en su portal, pero no puede cambiarlos. Conserva el documento firmado."],
      },
      {
        id: "portal",
        titulo: "Darle acceso al portal",
        roles: FICHA,
        pasos: [
          "En la ficha del socio, pestaña «Datos», busca «Acceso al portal de socios».",
          "Escribe su correo y elige «Activar acceso».",
          "Entrégale la contraseña temporal que aparece. Solo se muestra esa vez.",
        ],
        notas: ["Si la olvida, usa «Restablecer clave»: genera otra y cierra las sesiones abiertas."],
      },
      {
        id: "avisos",
        titulo: "Elegir cómo se le avisa",
        roles: FICHA,
        pasos: [
          "En la pestaña «Datos», busca «Avisos» y marca «Correo», «WhatsApp» o ambos.",
          "Elige «Guardar avisos».",
        ],
        notas: [
          "El correo usa la dirección del portal; sin ella no se envía. WhatsApp empieza apagado: actívalo cuando el socio lo acepte.",
        ],
      },
      {
        id: "estado",
        titulo: "Suspender o dar de baja",
        roles: DIRECCION,
        pasos: [
          "En la pestaña «Datos», busca «Estado del socio».",
          "Elige «Suspender» o «Dar de baja», escribe el motivo y confirma.",
        ],
        tabla: {
          columnas: ["Estado", "Qué cambia"],
          filas: [
            ["Suspendido", "No entra al portal, no retira ni recibe préstamos. Sí paga, deposita y gana interés."],
            ["De baja", "Ya no opera. Exige cuentas en cero, sin préstamos y sin ser aval de uno vigente."],
          ],
        },
        notas: ["Ambos se revierten con «Activar»."],
      },
      {
        id: "estado-cuenta",
        titulo: "Imprimir su estado de cuenta",
        pasos: ["En la ficha del socio, junto a «Estado de cuenta», elige el formato: PDF, XLSX (Excel) o CSV."],
      },
    ],
  },
  {
    slug: "caja",
    titulo: "Caja",
    resumen: "Abrir, registrar efectivo, contar y cerrar.",
    roles: CAJA,
    temas: [
      {
        id: "abrir",
        titulo: "Abrir la caja",
        intro: "Sin una caja abierta hoy no se puede cobrar, recibir ni entregar dinero.",
        pasos: [
          "En «Mi caja», escribe el efectivo con que empiezas y elige «Abrir caja».",
        ],
        notas: [
          "Cada persona usa su propia caja.",
          "Si quedó abierta la de otro día, primero hay que cerrarla.",
        ],
      },
      {
        id: "otros-movimientos",
        titulo: "Registrar un gasto o cambio traído del banco",
        pasos: [
          "En «Mi caja», ve a «Otro efectivo que entra o sale».",
          "Elige si entra o sale, escribe el monto y el motivo, y elige «Registrar».",
        ],
        notas: ["Pagos, depósitos, retiros y préstamos se anotan solos. No los registres aquí."],
      },
      {
        id: "cerrar",
        titulo: "Contar y cerrar",
        pasos: [
          "En «Mi caja», ve a «Contar y cerrar» y escribe cuántos billetes y monedas hay de cada uno, incluido el fondo inicial.",
          "Elige «Cerrar caja».",
          "Si no cuadra, cuenta de nuevo. Si la diferencia sigue, escríbela en «Explicación, si no cuadra» y cierra.",
          "Imprime el cierre desde «Mis últimos cierres» y fírmalo.",
        ],
        aviso:
          "El primer conteo que no cuadra queda en la auditoría aunque después lo corrijas. Una caja cerrada no se vuelve a abrir.",
      },
    ],
  },
  {
    slug: "ahorros",
    titulo: "Ahorros y aportaciones",
    resumen: "Depósitos, retiros, anulaciones e interés.",
    temas: [
      {
        id: "movimiento",
        titulo: "Registrar un depósito o un retiro",
        roles: CAJA,
        pasos: [
          "Abre la ficha del socio, pestaña «Ahorros», y elige «Ver movimientos» en la cuenta que corresponda.",
          "Elige depósito o retiro, el monto y el método de pago, y elige «Registrar».",
          "Imprime el comprobante con el enlace «Comprobante» del movimiento.",
        ],
        notas: ["No se puede retirar más de lo que hay en la cuenta, ni entregar más efectivo del que hay en tu caja."],
      },
      {
        id: "anular",
        titulo: "Anular un movimiento equivocado",
        roles: ANULA,
        pasos: [
          "Abre la cuenta del socio y busca el movimiento.",
          "Elige «Anular», escribe el motivo y confirma.",
        ],
        notas: [
          "Lo anula una persona distinta de quien lo registró.",
          "No se borra: se agrega un movimiento contrario, y el efectivo entra o sale de la caja que esté abierta.",
        ],
      },
      {
        id: "interes",
        titulo: "Cuándo se paga el interés",
        intro:
          "El día 1 de cada mes el sistema paga solo el interés del mes que terminó: saldo × tasa anual ÷ 12, con la tasa vigente el último día de ese mes.",
        notas: ["Se calcula sobre el saldo que hay al pagarlo, no sobre el promedio del mes."],
      },
    ],
  },
  {
    slug: "prestamos",
    titulo: "Préstamos",
    resumen: "De la solicitud a la entrega del dinero.",
    temas: [
      {
        id: "solicitud",
        titulo: "Registrar una solicitud",
        roles: TRAMITE,
        pasos: [
          "En la ficha del socio, pestaña «Préstamos», elige «Solicitar préstamo».",
          "Escribe el monto, el tipo de préstamo y los meses a pagar. Verás la cuota aproximada.",
          "Envía la solicitud. Queda «En aprobación».",
        ],
        notas: ["Quien la registra no puede aprobarla ni entregar el dinero."],
      },
      {
        id: "en-linea",
        titulo: "Revisar una solicitud en línea",
        roles: TRAMITE,
        pasos: [
          "En «Préstamos», abre la solicitud en «Solicitudes en línea por revisar».",
          "Elige «Enviar a aprobación», o escribe el motivo y elige «Rechazar».",
        ],
        notas: [
          "Quien la envía a aprobación cuenta como solicitante.",
          "El socio puede retirarla mientras nadie la haya revisado.",
        ],
      },
      {
        id: "avales",
        titulo: "Agregar avales",
        roles: TRAMITE,
        pasos: [
          "Abre el préstamo y ve a «Avales».",
          "Escribe el DNI. Si es socio, basta con eso; si no, agrega su nombre y teléfono.",
          "Elige «Agregar aval».",
        ],
        notas: [
          "Cada tipo de préstamo define cuántos hacen falta. Sin ellos no se puede aprobar.",
          "Después de la primera firma ya no se pueden cambiar.",
        ],
      },
      {
        id: "aprobar",
        titulo: "Aprobar o rechazar",
        roles: FIRMA,
        pasos: [
          "En «Préstamos», abre uno de «Pendientes de tu aprobación».",
          "Revisa el monto, el plazo, los avales y la ficha del socio.",
          "Elige «Aprobar este nivel», o escribe el motivo y elige «Rechazar».",
        ],
        notas: ["Un préstamo pasa por todos los niveles hasta el que cubre su monto, con una persona distinta en cada uno."],
      },
      {
        id: "entregar",
        titulo: "Entregar el dinero",
        roles: CAJA,
        pasos: [
          "Abre el préstamo «Aprobado».",
          "En «Cómo se entrega», elige efectivo, transferencia, cheque o la cuenta de ahorro del socio.",
          "Elige «Desembolsar préstamo» e imprime el «Comprobante» para que lo firme.",
        ],
        notas: [
          "Se entrega el monto menos los gastos administrativos y la comisión.",
          "Entregarlo en la cuenta de ahorro no necesita caja abierta.",
        ],
      },
      {
        id: "refinanciar",
        titulo: "Refinanciar",
        roles: FIRMA,
        intro:
          "Pasa a un préstamo nuevo el capital pendiente, el interés de las cuotas vencidas y la mora. No pasa el interés futuro.",
        pasos: [
          "Abre el préstamo y ve a «Refinanciamiento».",
          "Elige el tipo, el plazo y el motivo, y elige «Solicitar refinanciamiento».",
          "La solicitud pasa por aprobación. Al final, caja elige «Aplicar refinanciamiento» en el préstamo nuevo.",
        ],
        notas: ["El préstamo original sigue vigente hasta ese momento. Los gastos y la comisión se cobran aparte."],
      },
    ],
  },
  {
    slug: "cobros",
    titulo: "Cobros y mora",
    resumen: "Cuotas, abonos a capital, mora y recibos.",
    temas: [
      {
        id: "cobrar",
        titulo: "Cobrar una cuota",
        roles: CAJA,
        pasos: [
          "Abre el préstamo del socio y ve a «Pagos».",
          "Usa una de las sugerencias, como «Próxima cuota» o «Todo lo vencido», o escribe el monto recibido.",
          "Elige el método de pago y «Cobrar».",
          "Imprime el recibo desde la lista de pagos.",
        ],
        notas: [
          "El pago cubre primero la mora, luego el interés y después el capital, desde la cuota más antigua.",
          "Lo que sobre adelanta las cuotas siguientes con su interés. Para bajar capital usa un abono.",
        ],
      },
      {
        id: "abono",
        titulo: "Registrar un abono a capital",
        roles: CAJA,
        pasos: [
          "Abre el préstamo y ve a «Abono a capital extraordinario».",
          "Escribe el monto y elige «Registrar abono».",
        ],
        notas: [
          "Acorta el plazo: elimina las últimas cuotas y su interés. La cuota mensual no cambia.",
          "Si hay cuotas vencidas, primero se cobran.",
        ],
      },
      {
        id: "liquidar",
        titulo: "Cancelar un préstamo antes de tiempo",
        roles: CAJA,
        pasos: [
          "Mira el monto «Para liquidar hoy» en el préstamo.",
          "Cobra lo vencido como un pago normal.",
          "Registra el resto como abono a capital.",
        ],
      },
      {
        id: "mora",
        titulo: "Cómo se calcula la mora",
        intro:
          "Capital vencido de cada cuota × mora mensual ÷ 30 × días de atraso. Los días de gracia no se cobran y no hay mora sobre la mora.",
        notas: ["Ejemplo: L 1,000 de capital vencido, mora de 2 %, 15 días de atraso y 5 de gracia: 1,000 × 0.02 ÷ 30 × 10 = L 6.67."],
      },
      {
        id: "anular-pago",
        titulo: "Anular un pago",
        roles: ANULA,
        pasos: ["Abre el préstamo y busca el pago en «Pagos».", "Elige «Anular», escribe el motivo y confirma."],
        notas: [
          "Solo se anula el último pago, y lo hace alguien distinto de quien lo cobró. Todo vuelve a como estaba antes.",
        ],
      },
    ],
  },
  {
    slug: "supervision",
    titulo: "Supervisión y reportes",
    resumen: "Revisar cajas, cartera en riesgo y auditoría.",
    roles: DIRECCION,
    temas: [
      {
        id: "revisar-cajas",
        titulo: "Revisar las cajas del día",
        pasos: [
          "En «Cierre del día», elige la fecha y abre cada caja cerrada.",
          "Compara lo contado con lo que debe haber y lee la explicación si no cuadra.",
          "Elige «Marcar como revisada».",
        ],
        notas: [
          "No puede revisarla quien la abrió o la cerró.",
          "Si alguien dejó su caja abierta, puedes cerrarla en «Cerrar por el cajero». Queda registrado que fuiste tú.",
        ],
      },
      {
        id: "reportes",
        titulo: "Qué dice cada reporte",
        tabla: {
          columnas: ["Reporte", "Responde a"],
          filas: [
            ["Cartera y mora", "Cuánto nos deben, quién está atrasado y cuánto capital está en riesgo"],
            ["Cobros", "Cuánto se cobró en esas fechas y qué parte fue capital, interés y mora"],
            ["Préstamos entregados", "Cuánto se prestó, por tipo"],
          ],
        },
        notas: [
          "«Capital en riesgo» es lo que falta cobrar de los préstamos con más de 30 días de atraso.",
          "Todos se descargan con «Excel».",
        ],
      },
      {
        id: "auditoria",
        titulo: "Ver quién hizo qué",
        pasos: ["En «Auditoría», filtra por fechas, persona o acción y elige «Ver»."],
        notas: ["Nadie puede modificar ni borrar estos registros desde el sistema."],
      },
    ],
  },
  {
    slug: "administracion",
    titulo: "Administración",
    resumen: "Usuarios, tipos de préstamo, tasas, tareas y respaldos.",
    roles: ["ADMIN"],
    temas: [
      {
        id: "usuarios",
        titulo: "Crear o desactivar un usuario",
        pasos: [
          "En «Usuarios», elige «Nuevo usuario», llena sus datos y elige su rol.",
          "Si va a firmar préstamos, elige su «Nivel máximo de aprobación».",
          "Entrégale la contraseña temporal que aparece. Solo se muestra esa vez.",
        ],
        notas: [
          "Si alguien deja la cooperativa, ábrelo en «Usuarios» y ponlo «Inactivo»: pierde el acceso de inmediato y su historial se conserva.",
        ],
      },
      {
        id: "tipos",
        titulo: "Crear o cambiar un tipo de préstamo",
        pasos: [
          "En «Tipos de préstamo», elige «Nuevo tipo» o abre uno existente.",
          "Define interés, plazo, cargos, mora, días de gracia y avales, y elige «Guardar».",
        ],
        tabla: {
          columnas: ["Cálculo del interés", "Cómo funciona"],
          filas: [
            ["Fijo sobre el monto original", "El mismo interés en cada cuota, aunque ya se haya pagado parte"],
            ["Sobre saldo (cuota nivelada)", "Interés solo sobre lo que falta pagar; la cuota es siempre igual"],
          ],
        },
        notas: ["Los cambios aplican a préstamos nuevos. Los existentes conservan sus condiciones."],
      },
      {
        id: "tasas",
        titulo: "Cambiar las tasas o los niveles de aprobación",
        pasos: ["En «Configuración», cambia la tasa o los niveles y guarda."],
        notas: [
          "Cada mes se paga con la tasa vigente su último día.",
          "Las solicitudes en trámite siguen con los niveles que había al presentarlas.",
        ],
      },
      {
        id: "tareas",
        titulo: "Tareas automáticas",
        intro:
          "El sistema paga el interés, actualiza la mora, avisa las cuotas y guarda un respaldo sin que nadie haga nada. En «Configuración» se ve la última vez de cada una.",
        notas: [
          "Si una falla, el panel lo muestra y el sistema la repite cada 15 minutos, hasta 5 veces.",
          "Si el servidor estuvo apagado a esa hora, la tarea corre al encenderlo.",
        ],
      },
      {
        id: "respaldos",
        titulo: "Respaldos",
        intro:
          "Cada madrugada se guarda una copia completa, con los documentos de los socios. Se conservan las últimas 14.",
        notas: ["Para volver a un respaldo hace falta quien administra el servidor."],
        aviso:
          "Esas copias están en el mismo servidor. Asegúrate de que también se guarden fuera y prueba restaurar una cada cierto tiempo.",
      },
    ],
  },
];

const permitido = (roles: Rol[] | undefined, rol: Rol | undefined) =>
  !roles || (rol !== undefined && roles.includes(rol));

/** Los capítulos y temas que le sirven a ese rol. */
export function manualPara(rol: Rol | undefined): Capitulo[] {
  return MANUAL_PERSONAL.filter((c) => permitido(c.roles, rol))
    .map((c) => ({ ...c, temas: c.temas.filter((t) => permitido(t.roles, rol)) }))
    .filter((c) => c.temas.length > 0);
}
