/*
  Release notes of the app, newest first. They are shown in Settings -> Version and release notes.
  The first entry is the installed version number (VERSION in app.js).

  To publish a new version, add an entry AT THE TOP:
    { v: '1.8.0', en: ['What changed, in English'], es: ['Qué cambió, en español'] },
  (patch number = fix, minor number = new feature)
*/

const RELEASES = [
  {
    v: '1.36.4',
    en: [
      'PDF tickets and invoices also open on top while you add an expense. While a photo or PDF is open, the New expense form steps aside, and it comes back exactly as it was when you close the photo or PDF.',
    ],
    es: [
      'Los tickets y facturas en PDF también se abren encima mientras agregas un gasto. Mientras una foto o un PDF está abierto, el formulario de Nuevo gasto se oculta y regresa tal como estaba al cerrar la foto o el PDF.',
    ],
  },
  {
    v: '1.36.3',
    en: [
      'New design: tapping a ticket photo while adding an expense opened the photo behind the New expense form, so it could not be seen. Now photos, PDF previews and messages always open on top.',
    ],
    es: [
      'Nuevo diseño: al tocar la foto de un ticket mientras agregabas un gasto, la foto se abría detrás del formulario de Nuevo gasto y no se podía ver. Ahora las fotos, las vistas previas de PDF y los mensajes siempre se abren encima.',
    ],
  },
  {
    v: '1.36.2',
    en: [
      'Buttons now react when you tap them: they shrink a little and turn slightly grey while pressed, then spring back, so you can see which one you tapped. The icons of the bottom bar give a small bounce when selected. With "Reduce motion" turned on in the phone, only the grey tint is shown.',
    ],
    es: [
      'Los botones ahora reaccionan al tocarlos: se encogen un poco y se oscurecen ligeramente mientras los presionas, y luego regresan, así ves cuál tocaste. Los íconos de la barra inferior dan un pequeño rebote al seleccionarlos. Con "Reducir movimiento" activado en el teléfono, solo se muestra el tono gris.',
    ],
  },
  {
    v: '1.36.1',
    en: [
      'A red dot now appears on Expenses (Reports tab in the original design) when the open report has a repeated breakfast, lunch or dinner on the same day. If the orange draft dot is also shown, the red one is on top and the orange one just below.',
    ],
    es: [
      'Ahora aparece un punto rojo en Gastos (pestaña Reportes en el diseño original) cuando el reporte abierto tiene un desayuno, comida o cena repetidos el mismo día. Si también está el punto naranja de borradores, el rojo va arriba y el naranja justo debajo.',
    ],
  },
  {
    v: '1.36.0',
    en: [
      'When a new version is available and you tapped "Later", an orange dot now appears on Settings and on App updates, so you do not forget to update. It goes away after updating.',
    ],
    es: [
      'Cuando hay una nueva versión y tocaste "Más tarde", ahora aparece un punto naranja en Ajustes y en Actualizaciones de la app, para que no olvides actualizar. Desaparece al actualizar.',
    ],
  },
  {
    v: '1.35.7',
    en: [
      'New design: the orange dot that says there are drafts is now on Expenses in the bottom bar (where the drafts are listed) instead of on Report and on the + button.',
    ],
    es: [
      'Nuevo diseño: el punto naranja que indica que hay borradores ahora aparece en Gastos de la barra inferior (donde están los borradores) en lugar de en Reporte y en el botón +.',
    ],
  },
  {
    v: '1.35.6',
    en: [
      'Lists (Type, Currency, report and others) now have exactly the same height as the text fields next to them. On iPhone the phone drew them shorter, so they did not line up.',
    ],
    es: [
      'Las listas (Tipo, Moneda, reporte y otras) ahora tienen exactamente la misma altura que los campos de texto junto a ellas. En iPhone el teléfono las dibujaba más bajas y no quedaban alineadas.',
    ],
  },
  {
    v: '1.35.5',
    en: [
      'New expense: ticking "Different currency" no longer opens the currency list by itself, so the screen does not move. The currency fields appear and you choose the currency when you want.',
    ],
    es: [
      'Nuevo gasto: al marcar "Otra moneda" ya no se abre sola la lista de monedas, así la pantalla no se mueve. Aparecen los campos de moneda y eliges la moneda cuando quieras.',
    ],
  },
  {
    v: '1.35.4',
    en: [
      'New design: like Settings and Expenses, the Report, Expenses and Archived screens now show their name as a big title at the very top (above any notice), so you always know where you are.',
    ],
    es: [
      'Nuevo diseño: igual que Ajustes y Gastos, las pantallas Reporte, Gastos y Archivados ahora muestran su nombre como título grande hasta arriba (antes de cualquier aviso), para saber siempre dónde estás.',
    ],
  },
  {
    v: '1.35.3',
    en: [
      'New design: the + button in the bottom right corner now says "Expense" under the +, so it is clear that it adds an expense and not a new report.',
    ],
    es: [
      'Nuevo diseño: el botón + de la esquina inferior derecha ahora dice "Gasto" debajo del +, para que quede claro que agrega un gasto y no un reporte nuevo.',
    ],
  },
  {
    v: '1.35.2',
    en: [
      'The buttons to jump to the end or the top of the page are back. On iPhone a field could stay selected after closing the form or adding an expense, and the buttons stayed hidden as if you were still typing. Now they are only hidden while the keyboard is really open.',
    ],
    es: [
      'Regresan los botones para ir al final o al inicio de la página. En iPhone un campo podía quedar seleccionado después de cerrar el formulario o agregar un gasto, y los botones se quedaban ocultos como si siguieras escribiendo. Ahora solo se ocultan mientras el teclado está realmente abierto.',
    ],
  },
  {
    v: '1.35.1',
    en: [
      'After adding an expense the app stays on the screen you were on. Before, continuing a draft from the Expenses list switched to the Report screen. In the original design the page goes back to where you were in the list.',
    ],
    es: [
      'Después de agregar un gasto, la app se queda en la pantalla donde estabas. Antes, al continuar un borrador desde la lista de Gastos cambiaba a la pantalla Reporte. En el diseño original la página regresa a donde estabas en la lista.',
    ],
  },
  {
    v: '1.35.0',
    en: [
      'Several drafts: you can now keep more than one unfinished expense. "Save draft" leaves it at the top of the expense list and empties the form, so + always starts a new expense. Useful to scan several tickets in a row and fill in the details later.',
      'Tap a draft (or Continue) to open it in the form; if another one was in the form, it is kept as a draft first. Each draft keeps its own tickets and invoice files.',
      'Each draft belongs to the report where you started it and only appears in that report. Switching report no longer asks Keep / Discard: what is in the form stays as a draft of its report.',
      'Original design: new "Save as draft" button next to "Add expense". When the app opens it tells you how many unfinished expenses the report has.',
    ],
    es: [
      'Varios borradores: ahora puedes tener más de un gasto sin terminar. "Guardar borrador" lo deja al inicio de la lista de gastos y vacía el formulario, así + siempre empieza un gasto nuevo. Útil para escanear varios tickets seguidos y llenar los datos después.',
      'Toca un borrador (o Continuar) para abrirlo en el formulario; si había otro en el formulario, primero se guarda como borrador. Cada borrador conserva sus propios tickets y archivos de factura.',
      'Cada borrador pertenece al reporte donde lo empezaste y solo aparece en ese reporte. Al cambiar de reporte ya no se pregunta Conservar / Descartar: lo que esté en el formulario queda como borrador de su reporte.',
      'Diseño original: nuevo botón "Guardar como borrador" junto a "Agregar gasto". Al abrir la app te dice cuántos gastos sin terminar tiene el reporte.',
    ],
  },
  {
    v: '1.34.0',
    en: [
      'Unfinished expense (draft): when you save the draft it now appears at the top of the expense list, in violet with a dashed border and a DRAFT tag, so it stands out from the added expenses.',
      'The draft row shows the description, amount, type, date and files, and says it does not count in the total or the PDF until you add it. Tap it or Continue to open the form with the draft; Discard deletes it. Once you tap "Add expense" it becomes a normal expense.',
    ],
    es: [
      'Gasto sin terminar (borrador): al guardar el borrador ahora aparece al inicio de la lista de gastos, en color violeta con borde punteado y la etiqueta BORRADOR, para que resalte de los gastos ya agregados.',
      'La fila del borrador muestra descripción, importe, tipo, fecha y archivos, y aclara que no cuenta en el total ni en el PDF hasta que lo agregues. Tócala o toca Continuar para abrir el formulario con el borrador; Descartar lo elimina. Al tocar "Agregar gasto" se vuelve un gasto normal.',
    ],
  },
  {
    v: '1.33.6',
    en: [
      'New design: the Settings button in the bottom bar now has a gear icon, the usual symbol for settings.',
    ],
    es: [
      'Nuevo diseño: el botón Ajustes de la barra inferior ahora tiene un ícono de engrane, el símbolo habitual de los ajustes.',
    ],
  },
  {
    v: '1.33.5',
    en: [
      'Design review on computer, iPad, iPhone and Android:',
      'Original design, small phones (320–360 px wide): the Reports / Archived / Settings tabs no longer go past the right edge of the screen.',
      'New design: the jump button (↑/↓) no longer stays on screens that have nothing to scroll, such as Archived or a Settings page.',
      'New design, computer and iPad landscape: the four buttons of the bottom bar stay together in the middle instead of spreading to the edges.',
      'New design, phone in landscape: the jump button is next to the + button instead of above it, so they cover less of the screen.',
    ],
    es: [
      'Revisión de diseño en computadora, iPad, iPhone y Android:',
      'Diseño original, teléfonos pequeños (320–360 px de ancho): las pestañas Reportes / Archivados / Ajustes ya no se salen del borde derecho de la pantalla.',
      'Nuevo diseño: el botón de salto (↑/↓) ya no se queda en pantallas que no tienen nada que desplazar, como Archivados o una página de Ajustes.',
      'Nuevo diseño, computadora e iPad horizontal: los cuatro botones de la barra inferior quedan juntos al centro en lugar de separarse hasta las orillas.',
      'Nuevo diseño, teléfono en horizontal: el botón de salto queda junto al botón + en lugar de encima, así tapan menos la pantalla.',
    ],
  },
  {
    v: '1.33.4',
    en: [
      'New design: the arrow of the ⋯ panel now points exactly at the centre of the ⋯ button, on any screen size.',
    ],
    es: [
      'Nuevo diseño: la flecha del panel ⋯ ahora apunta exactamente al centro del botón ⋯, en cualquier tamaño de pantalla.',
    ],
  },
  {
    v: '1.33.3',
    en: [
      'New design: the elastic bounce at the top and bottom of the page is back. Now only the content bounces; the bottom bar and the + button stay in place.',
    ],
    es: [
      'Nuevo diseño: regresa el rebote elástico al inicio y al final de la página. Ahora solo rebota el contenido; la barra inferior y el botón + se quedan en su lugar.',
    ],
  },
  {
    v: '1.33.2',
    en: [
      'iPhone, new design: the bottom bar no longer moves when you scroll past the top or the bottom of the page. The elastic bounce at the ends of the page is turned off.',
    ],
    es: [
      'iPhone, nuevo diseño: la barra inferior ya no se mueve al desplazarte más allá del inicio o del final de la página. Se quitó el rebote elástico en los extremos de la página.',
    ],
  },
  {
    v: '1.33.1',
    en: [
      'iPhone, new design: after typing in a field, the bottom bar could stay in the middle of the screen. Now it goes back to the bottom when the keyboard closes.',
      'While the keyboard is open, the bottom bar and the + and jump buttons are hidden so they do not cover the form.',
      'The status bar area (clock, battery) now has the app background, so the page no longer shows behind it when you scroll.',
    ],
    es: [
      'iPhone, nuevo diseño: después de escribir en un campo, la barra inferior podía quedarse a media pantalla. Ahora regresa abajo al cerrar el teclado.',
      'Mientras el teclado está abierto, la barra inferior y los botones + y de salto se ocultan para no tapar el formulario.',
      'La zona de la barra de estado (hora, batería) ahora tiene el fondo de la app, así la página ya no se ve detrás al desplazarte.',
    ],
  },
  {
    v: '1.33.0',
    en: [
      'First start: when the app opens on a device with no data, it asks how you want to start: restore a security backup, do the initial setup, or continue without data. It is asked only once.',
      'Initial setup guides you step by step: language, your name and user ID (required), approver, report currency, number and period of your first report, PDF logo (optional) and design. At the end it shows a summary of what was saved. Everything can be changed later in Settings.',
    ],
    es: [
      'Primer inicio: cuando la app se abre en un dispositivo sin datos, pregunta cómo quieres empezar: restaurar un respaldo de seguridad, hacer la configuración inicial o continuar sin datos. Solo se pregunta una vez.',
      'La configuración inicial te lleva paso a paso: idioma, tu nombre e ID de usuario (obligatorios), aprobador, moneda del reporte, número y periodo de tu primer reporte, logo del PDF (opcional) y diseño. Al final muestra un resumen de lo guardado. Todo se puede cambiar después en Ajustes.',
    ],
  },
  {
    v: '1.32.4',
    en: ['New design → Expenses: tap the report label under the title to go to the Report screen.'],
    es: [
      'Nuevo diseño → Gastos: al tocar la etiqueta del reporte debajo del título, la app te lleva a la pantalla Reporte.',
    ],
  },
  {
    v: '1.32.3',
    en: [
      'New design → Expenses: under the title, a label shows the report the listed expenses belong to (for example "Expenses Report SR3-073 · 2026-12"). The report is changed in the Report tab.',
    ],
    es: [
      'Nuevo diseño → Gastos: debajo del título, una etiqueta muestra a qué reporte pertenecen los gastos de la lista (por ejemplo "Reporte de Gastos SR3-073 · 2026-12"). El reporte se cambia en la pestaña Reporte.',
    ],
  },
  {
    v: '1.32.1',
    en: [
      'New design: the panel that opens with the ⋯ button is now shaded in your app color, with a border and a small arrow pointing to ⋯, so it is clear it belongs to that button.',
    ],
    es: [
      'Nuevo diseño: el panel que se abre con el botón ⋯ ahora está sombreado con el color de tu app, con borde y una pequeña flecha que apunta al ⋯, para que se vea que pertenece a ese botón.',
    ],
  },
  {
    v: '1.32.0',
    en: [
      'Unfinished expenses are no longer lost: the New expense form (with its ticket and invoice files) is saved on the device while you fill it in. If the app is closed, the next time it offers "Continue" or "Discard".',
      'Switching, creating, deleting or opening a report no longer clears the form without asking: you choose "Keep" (to add it to the report now open) or "Discard".',
      'A dot shows there is an unfinished expense: on the Reports tab (original design, with a notice and "Go to the form") or on the + button (new design). In the new design "Cancel" becomes "Save draft", with a separate "Discard".',
    ],
    es: [
      'Los gastos sin terminar ya no se pierden: el formulario Nuevo gasto (con sus tickets y facturas) se guarda en el dispositivo mientras lo llenas. Si la app se cierra, la siguiente vez ofrece "Continuar" o "Descartar".',
      'Cambiar, crear, eliminar o abrir un reporte ya no borra el formulario sin preguntar: eliges "Conservar" (para agregarlo al reporte que quedó abierto) o "Descartar".',
      'Un punto indica que hay un gasto sin terminar: en la pestaña Reportes (diseño original, con un aviso e "Ir al formulario") o en el botón + (nuevo diseño). En el nuevo diseño "Cancelar" pasa a ser "Guardar borrador", con un "Descartar" aparte.',
    ],
  },
  {
    v: '1.31.1',
    en: [
      'New design: Settings is now a grouped list (your profile, Report and PDF, Data and security, Appearance) showing the current value of each setting; tap a row to open it and "← Settings" to go back.',
    ],
    es: [
      'Nuevo diseño: Ajustes ahora es una lista agrupada (tu perfil, Reporte y PDF, Datos y seguridad, Apariencia) que muestra el valor actual de cada ajuste; toca una fila para abrirla y "← Ajustes" para regresar.',
    ],
  },
  {
    v: '1.31.0',
    en: [
      'New design (optional): choose it in Settings → Design. It has a bottom tab bar (Report, Expenses, Archived, Settings), a summary card with the total, tickets and invoices, the expenses grouped by day with filters (Without invoice, Warnings), the New expense form as a sheet opened with the + button, and the report actions behind the ⋯ button. Employee details move to Settings. Everything works the same; you can go back to the original design at any time.',
    ],
    es: [
      'Nuevo diseño (opcional): elígelo en Ajustes → Diseño. Tiene una barra de pestañas abajo (Reporte, Gastos, Archivados, Ajustes), una tarjeta de resumen con el total, los tickets y las facturas, los gastos agrupados por día con filtros (Sin factura, Avisos), el formulario de Nuevo gasto como una hoja que se abre con el botón +, y las acciones del reporte en el botón ⋯. Los datos del empleado pasan a Ajustes. Todo funciona igual; puedes volver al diseño original en cualquier momento.',
    ],
  },
  {
    v: '1.30.0',
    en: [
      'Expenses vs. documents: new "By category" block with the total of each category (amount + tip), its share of the report and a bar, largest first. Breakfast, lunch and dinner are added together as "Meals", with how many of each. Also in archived reports.',
    ],
    es: [
      'Gastos y documentos: nuevo bloque "Por categoría" con el total de cada categoría (importe + propina), su porcentaje del reporte y una barra, de mayor a menor. Desayunos, comidas y cenas se suman juntos como "Comidas", indicando cuántos hay de cada uno. También en reportes archivados.',
    ],
  },
  {
    v: '1.29.1',
    en: [
      'The update notice now shows the correct number of the new version (it always showed v1.8.0). Settings → App updates also shows the new version number.',
    ],
    es: [
      'El aviso de actualización ahora muestra el número correcto de la versión nueva (siempre mostraba v1.8.0). Ajustes → Actualizaciones de la app también muestra el número de la versión nueva.',
    ],
  },
  {
    v: '1.29.0',
    en: [
      'The company logo is no longer part of the app, to improve the security of the company\'s information. Each user chooses the PDF logo in Settings → PDF logo; without it, the PDF has no logo. "Remove logo" deletes your logo.',
    ],
    es: [
      'El logo de la empresa ya no forma parte de la app, para mejorar la seguridad de la información de la empresa. Cada usuario elige el logo del PDF en Ajustes → Logo del PDF; sin él, el PDF no lleva logo. "Quitar logo" borra tu logo.',
    ],
  },
  {
    v: '1.28.2',
    en: ['Removed the PDF logo notice from the Reports tab (the change is announced by email).'],
    es: [
      'Se quitó el aviso del logo del PDF de la pestaña Reportes (el cambio se avisa por correo).',
    ],
  },
  {
    v: '1.28.0',
    en: [
      'New in Settings → PDF logo: choose your own logo for the exported PDF. It replaces the company logo (logo.png) on this device; "Use company logo" goes back to it. The logo is resized automatically and is saved in the security backup.',
    ],
    es: [
      'Nuevo en Ajustes → Logo del PDF: elige tu propio logo para el PDF exportado. Reemplaza el logo de la empresa (logo.png) en este dispositivo; "Usar logo de la empresa" regresa a él. El logo se ajusta de tamaño automáticamente y se guarda en el respaldo de seguridad.',
    ],
  },
  {
    v: '1.27.3',
    en: ['The libraries folder is now called "lib" (before: "libs").'],
    es: ['La carpeta de librerías ahora se llama "lib" (antes: "libs").'],
  },
  {
    v: '1.27.2',
    en: [
      'If the ZIP or PDF tool is not loaded, the app now tries to load it again before giving up, and the message says exactly why: no internet yet on this device, or the file is missing on the server (libs folder not uploaded).',
      'Opening a report file that cannot be read now shows the real reason instead of a ZIP tool message.',
    ],
    es: [
      'Si la herramienta de ZIP o de PDF no está cargada, la app ahora intenta cargarla otra vez antes de rendirse, y el mensaje dice exactamente por qué: todavía no hay internet en este dispositivo, o falta el archivo en el servidor (no se subió la carpeta libs).',
      'Al abrir un archivo de reporte que no se puede leer ahora se muestra la razón real en lugar del mensaje de la herramienta de ZIP.',
    ],
  },
  {
    v: '1.27.1',
    en: [
      'The PDF library (jsPDF 2.5.1) is now also part of the app, so exporting the PDF, the ZIP and "Export all" work without internet, and the app no longer loads any code from other sites.',
      "Stricter security policy: only the app's own files can run.",
    ],
    es: [
      'La librería de PDF (jsPDF 2.5.1) ahora también es parte de la app, así que exportar el PDF, el ZIP y "Exportar todo" funcionan sin internet, y la app ya no carga código de otros sitios.',
      'Política de seguridad más estricta: solo se pueden ejecutar los archivos propios de la app.',
    ],
  },
  {
    v: '1.27.0',
    en: [
      'Works offline from the first time it is opened: the ZIP and PDF preview libraries are now part of the app (libs folder) instead of being downloaded from another site.',
      'PDF preview updated to PDF.js 6, which also removes the PDF viewer security flaw (CVE-2024-4367) for good.',
    ],
    es: [
      'Funciona sin internet desde la primera vez que se abre: las librerías del ZIP y de la vista previa de PDF ahora son parte de la app (carpeta libs) en lugar de descargarse de otro sitio.',
      'La vista previa de PDF se actualizó a PDF.js 6, que además elimina por completo la falla de seguridad del visor de PDF (CVE-2024-4367).',
    ],
  },
  {
    v: '1.26.0',
    en: [
      'Repeated meal warning: if a day already has a breakfast, lunch or dinner and you add another one of the same kind, the new expense shows "⚠ 2nd lunch this day" (tap it to see the other one) and a short notice appears when you add it. It is only a warning: nothing is blocked. Spanish type names (Desayuno, Comida, Almuerzo, Cena) are recognized too.',
    ],
    es: [
      'Aviso de comida repetida: si un día ya tiene un desayuno, una comida o una cena y agregas otro del mismo tipo, el gasto nuevo muestra "⚠ 2.ª comida del día" (tócalo para ver el otro) y aparece un aviso breve al agregarlo. Es solo un aviso: no se bloquea nada. También se reconocen los tipos en español (Desayuno, Comida, Almuerzo, Cena).',
    ],
  },
  {
    v: '1.25.0',
    en: [
      'Security review. Report and backup files opened in the app are now checked: only real images and documents are accepted, and anything else is ignored, so a manipulated file cannot run code in the app.',
      'PDF preview hardened against a known flaw in the PDF viewer (CVE-2024-4367), and files are always opened as PDF, never as a web page.',
      'Added a security policy to the page: the app only runs its own code and the PDF/ZIP libraries, and does not send the page address to other sites.',
    ],
    es: [
      'Revisión de seguridad. Los archivos de reportes y respaldos que se abren en la app ahora se revisan: solo se aceptan imágenes y documentos reales y lo demás se ignora, así un archivo manipulado no puede ejecutar código en la app.',
      'La vista previa de PDF se protegió contra una falla conocida del visor de PDF (CVE-2024-4367), y los archivos siempre se abren como PDF, nunca como página web.',
      'Se agregó una política de seguridad a la página: la app solo ejecuta su propio código y las librerías de PDF/ZIP, y no envía la dirección de la página a otros sitios.',
    ],
  },
  {
    v: '1.24.1',
    en: [
      'Invoice amount check: the invoice total is now compared only with the amount without tip, because tips are not invoiced and are not in the XML.',
    ],
    es: [
      'Revisión del importe de la factura: el total de la factura ahora se compara solo con el importe sin propina, porque las propinas no se facturan y no vienen en el XML.',
    ],
  },
  {
    v: '1.24.0',
    en: [
      'Invoice amount check: when an expense has an XML invoice, the app compares the invoice total with the amount entered. In the New expense form the invoice total is shown under the invoice files, with a warning if it is different. In the list, the expense shows "⚠ Invoice amount differs"; tap it to see both amounts and the difference. It is only a warning: nothing is blocked. The amount matches if it equals the invoice total with or without the tip; an invoice in another currency is compared with the amount in that currency.',
    ],
    es: [
      'Revisión del importe de la factura: cuando un gasto tiene factura XML, la app compara el total de la factura con el importe capturado. En el formulario Nuevo gasto se muestra el total de la factura debajo de los archivos, con un aviso si es diferente. En la lista, el gasto muestra "⚠ Importe de factura distinto"; tócalo para ver ambos importes y la diferencia. Es solo un aviso: no se bloquea nada. El importe coincide si es igual al total de la factura con o sin propina; una factura en otra moneda se compara con el importe en esa moneda.',
    ],
  },
  {
    v: '1.23.1',
    en: [
      'Scan ticket, Photos from gallery and PDF tickets now always have the same size. On larger iPhones the gallery button wrapped to two lines and looked taller.',
    ],
    es: [
      'Escanear ticket, Fotos de la galería y Tickets PDF ahora siempre tienen el mismo tamaño. En iPhones grandes el botón de la galería se partía en dos líneas y se veía más alto.',
    ],
  },
  {
    v: '1.23.0',
    en: [
      'Employee details can be collapsed to save space. It starts collapsed once your name and user ID are filled in, and shows them in one short line; tap it to open.',
      'Next report no. moved to My reports, next to the report selection.',
    ],
    es: [
      'Datos del empleado se puede contraer para ahorrar espacio. Inicia contraído cuando ya tienes nombre e ID de usuario, y los muestra en una línea corta; tócalo para abrirlo.',
      'Siguiente no. de reporte se movió a Mis reportes, junto a la selección del reporte.',
    ],
  },
  {
    v: '1.22.1',
    en: [
      'More space at the end of the page, so the round jump button no longer covers the version line at the bottom.',
    ],
    es: [
      'Más espacio al final de la página, para que el botón redondo ya no tape la línea de la versión de abajo.',
    ],
  },
  {
    v: '1.22.0',
    en: [
      'New round button in the bottom-right corner to move through long pages: near the top it shows ↓ and takes you to the end; further down it shows ↑ and takes you back to the top. It appears only when the page is long, and hides while you type.',
    ],
    es: [
      'Nuevo botón redondo en la esquina inferior derecha para moverte en páginas largas: cerca del inicio muestra ↓ y te lleva al final; más abajo muestra ↑ y te regresa al inicio. Aparece solo cuando la página es larga y se oculta mientras escribes.',
    ],
  },
  {
    v: '1.21.2',
    en: [
      'iPhone: tapping a field after Edit no longer zooms the screen in. All fields now use text large enough for Safari not to zoom.',
    ],
    es: [
      'iPhone: tocar un campo después de Editar ya no agranda la pantalla. Todos los campos usan ahora letra lo bastante grande para que Safari no haga zoom.',
    ],
  },
  {
    v: '1.21.1',
    en: [
      'Expenses vs. documents: expenses paid in other currencies are now added up in the summary, in a new "other currencies (not in total)" box. With more than one currency, each one is totaled separately on its own line. Also in archived reports.',
    ],
    es: [
      'Gastos y documentos: los gastos pagados en otras monedas ahora se suman en el resumen, en un nuevo recuadro "otras monedas (fuera del total)". Si hay varias monedas, cada una se suma por separado en su propia línea. También en reportes archivados.',
    ],
  },
  {
    v: '1.21.0',
    en: [
      'Duplicate warning: when adding or editing an expense, or attaching files, the app warns if it looks like another expense in any report (same date and amount, same invoice — same CFDI UUID or file — or same ticket file). Expenses that look duplicated show a "Possible duplicate" tag; tap it to see which ones. It is only a warning.',
    ],
    es: [
      'Aviso de duplicados: al agregar o editar un gasto, o al adjuntar archivos, la app avisa si se parece a otro gasto de cualquier reporte (misma fecha e importe, misma factura —mismo UUID del CFDI o mismo archivo— o mismo archivo de ticket). Los gastos que parecen duplicados muestran la etiqueta "Posible duplicado"; tócala para ver con cuáles. Es solo un aviso.',
    ],
  },
  {
    v: '1.20.1',
    en: [
      'Each expense is now shown as its own tinted tile with a colored left edge, alternating shades, so expenses are easy to tell apart (also in archived reports).',
    ],
    es: [
      'Cada gasto ahora se muestra en su propio recuadro con fondo de color y borde izquierdo de color, con tonos alternados, para distinguir fácilmente los gastos (también en reportes archivados).',
    ],
  },
  {
    v: '1.20.0',
    en: [
      'The app checks for updates automatically every 15 minutes while it is open (and when it opens or comes back to the screen).',
      'Tapping "Later" on the update bar now skips the automatic check for 24 hours; Settings → App updates shows this and until when. Check for updates still works at any time.',
    ],
    es: [
      'La app busca actualizaciones automáticamente cada 15 minutos mientras está abierta (y al abrirse o volver a la pantalla).',
      'Tocar "Más tarde" en la barra de actualización ahora omite la búsqueda automática durante 24 horas; Ajustes → Actualizaciones de la app lo indica y hasta cuándo. Buscar actualizaciones sigue funcionando en cualquier momento.',
    ],
  },
  {
    v: '1.19.2',
    en: [
      'The update bar now uses the app color chosen in Settings → Colors instead of a fixed blue.',
    ],
    es: [
      'La barra de actualización ahora usa el color de la app elegido en Ajustes → Colores en lugar de un azul fijo.',
    ],
  },
  {
    v: '1.19.1',
    en: [
      'Updating is safe without internet: the app first checks that the new version can be downloaded and, if not, changes nothing and keeps working.',
      'Update checks that fail for lack of connection are retried the next time the app opens.',
      'The blue update bar has a "Later" button (it comes back after 24 hours).',
      'If the security backup is out of date (reports changed and the last backup is 7+ days old, or there is none), a new backup is required before updating.',
    ],
    es: [
      'Actualizar es seguro sin internet: la app primero comprueba que la nueva versión se puede descargar y, si no, no cambia nada y sigue funcionando.',
      'Las búsquedas de actualización que fallan por falta de conexión se reintentan la próxima vez que se abre la app.',
      'La barra azul de actualización tiene un botón "Más tarde" (vuelve a aparecer después de 24 horas).',
      'Si el respaldo de seguridad está desactualizado (los reportes cambiaron y el último respaldo tiene 7 días o más, o no hay ninguno), se requiere un respaldo nuevo antes de actualizar.',
    ],
  },
  {
    v: '1.19.0',
    en: [
      'The app now checks for updates by itself when it opens or comes back to the screen (at most once an hour) and shows a blue bar at the top when a new version is available. Tap the bar to update.',
    ],
    es: [
      'La app ahora busca actualizaciones por sí sola al abrirse o al volver a la pantalla (como máximo una vez por hora) y muestra una barra azul arriba cuando hay una nueva versión. Toca la barra para actualizar.',
    ],
  },
  {
    v: '1.18.0',
    en: [
      'Expenses and documents: each expense now has an Edit button instead of always-open fields. Edit description, date, type, Hotel/Flight dates, amount, tip and other currency; the Save button appears once something changed, and Cancel asks before discarding the changes.',
    ],
    es: [
      'Gastos y documentos: cada gasto ahora tiene un botón Editar en lugar de campos siempre abiertos. Edita descripción, fecha, tipo, fechas de Hotel/Vuelo, importe, propina y otra moneda; el botón Guardar aparece cuando algo cambió, y Cancelar pregunta antes de descartar los cambios.',
    ],
  },
  {
    v: '1.17.0',
    en: [
      'Expenses and documents: the description of an expense that was already added can be edited. It cannot be left empty.',
    ],
    es: [
      'Gastos y documentos: se puede editar la descripción de un gasto ya agregado. No puede quedar vacía.',
    ],
  },
  {
    v: '1.16.0',
    en: [
      'Exported PDF: digital-signature fields over the three signature lines (employee, approver, accounting). In Adobe Acrobat / Reader each person clicks their field and signs with their certificate.',
    ],
    es: [
      'PDF exportado: campos de firma digital sobre las tres líneas de firma (empleado, aprobador, contabilidad). En Adobe Acrobat / Reader cada persona hace clic en su campo y firma con su certificado.',
    ],
  },
  {
    v: '1.15.0',
    en: [
      'Expenses and documents: the date of an expense that was already added can be changed. The list is re-sorted by date and renumbered.',
    ],
    es: [
      'Gastos y documentos: se puede cambiar la fecha de un gasto ya agregado. La lista se reordena por fecha y se renumera.',
    ],
  },
  {
    v: '1.14.0',
    en: [
      'Automatic backup on PC (Chrome / Edge): in Settings → Security backup, choose a folder once (for example a OneDrive folder) and every change is backed up there automatically, one file per day, keeping the last 14 days.',
    ],
    es: [
      'Respaldo automático en PC (Chrome / Edge): en Ajustes → Respaldo de seguridad, elige una carpeta una vez (por ejemplo una carpeta de OneDrive) y cada cambio se respalda ahí automáticamente, un archivo por día, conservando los últimos 14 días.',
    ],
  },
  {
    v: '1.13.1',
    en: [
      'Backup reminder: now only a notice on the Reports tab (the buttons are in Settings → Security backup). It appears only when the reports were changed and the last backup is 7 or more days old, or when no backup was ever made.',
    ],
    es: [
      'Recordatorio de respaldo: ahora es solo un aviso en la pestaña Reportes (los botones están en Ajustes → Respaldo de seguridad). Aparece solo cuando los reportes se modificaron y el último respaldo tiene 7 días o más, o cuando nunca se ha hecho un respaldo.',
    ],
  },
  {
    v: '1.13.0',
    en: [
      'Backup reminder: the Reports tab shows a notice when there is no security backup in the last 7 days (or none yet), with a button to create it. "Later" hides it for one day.',
      'The app asks the browser to keep its data even when the device is low on space (persistent storage). Settings → Security backup shows whether the storage is protected on this device.',
    ],
    es: [
      'Recordatorio de respaldo: la pestaña Reportes muestra un aviso cuando no hay respaldo de seguridad en los últimos 7 días (o ninguno), con un botón para crearlo. "Más tarde" lo oculta por un día.',
      'La app le pide al navegador conservar sus datos aunque el dispositivo tenga poco espacio (almacenamiento persistente). Ajustes → Respaldo de seguridad indica si el almacenamiento está protegido en este dispositivo.',
    ],
  },
  {
    v: '1.12.4',
    en: ['PDF header date now uses the day.month.year format: 04.12.2026.'],
    es: ['La fecha del encabezado del PDF ahora usa el formato día.mes.año: 04.12.2026.'],
  },
  {
    v: '1.12.3',
    en: ['Document date in the PDF header changed to 12.04.2026 (config.js).'],
    es: ['La fecha del documento en el encabezado del PDF cambió a 12.04.2026 (config.js).'],
  },
  {
    v: '1.12.2',
    en: [
      'Exported PDF: thinner header box (same data and alignment). Document date in the header: 11.12.2026 (config.js).',
    ],
    es: [
      'PDF exportado: caja del encabezado más delgada (mismos datos y alineación). Fecha del documento en el encabezado: 11.12.2026 (config.js).',
    ],
  },
  {
    v: '1.12.1',
    en: ['Exported PDF: the "Total (amount + tips)" line is now centered on the page.'],
    es: [
      'PDF exportado: el renglón "Total (importe + propinas)" ahora está centrado en la página.',
    ],
  },
  {
    v: '1.12.0',
    en: [
      'The Account field was removed from "This report" (and from the PDF).',
      'Exported PDF: the total (amount + tips) is shown on its own line under the table.',
      'Expenses and documents: the amount of an expense that was already added can be corrected.',
      'An expense can now have its only ticket removed, but then the PDF and the ZIP cannot be exported until a ticket is added again. The expense shows "No ticket" and a warning.',
    ],
    es: [
      'Se retiró el campo Cuenta de "Este reporte" (y del PDF).',
      'PDF exportado: el total (importe + propinas) se muestra en su propio renglón debajo de la tabla.',
      'Gastos y documentos: se puede corregir el importe de un gasto ya agregado.',
      'Ahora se puede quitar el único ticket de un gasto, pero entonces no se pueden exportar el PDF ni el ZIP hasta agregar un ticket de nuevo. El gasto muestra "Sin ticket" y un aviso.',
    ],
  },
  {
    v: '1.11.0',
    en: [
      'Merge a report changed on two devices: the app compares each expense and its files, lists the expenses and files that only the file has, and lets you choose which ones to add to the report on this device. Works when opening a single file and when importing a ZIP or backup.',
    ],
    es: [
      'Combinar un reporte modificado en dos dispositivos: la app compara cada gasto y sus archivos, muestra los gastos y archivos que solo tiene el archivo y te deja elegir cuáles agregar al reporte de este dispositivo. Funciona al abrir un archivo y al importar un ZIP o respaldo.',
    ],
  },
  {
    v: '1.10.0',
    en: [
      'Reports with the same number created separately on two devices are detected when importing: the imported one can get the next free number, or both can keep the same number.',
      "A report changed on both devices since they were last in sync is detected and never replaced automatically: you choose which version to keep, or keep both (the file's copy gets a new number). In a ZIP or backup, this device's version is kept and the file's copy is added with a new number.",
    ],
    es: [
      'Al importar se detectan los reportes con el mismo número creados por separado en dos dispositivos: al importado se le puede asignar el siguiente número libre, o ambos pueden conservar el mismo número.',
      'Un reporte modificado en ambos dispositivos desde la última sincronización se detecta y nunca se reemplaza automáticamente: eliges qué versión conservar, o conservas ambas (la copia del archivo recibe un número nuevo). En un ZIP o respaldo se conserva la versión de este dispositivo y la copia del archivo se agrega con un número nuevo.',
    ],
  },
  {
    v: '1.9.0',
    en: [
      'New Security backup in Settings: "Create backup (ZIP)" saves every report (open and archived) with tickets and invoices, plus the settings. "Restore from backup" brings them back on any device.',
      'Update now first checks that the New expense form has no ticket or data that was not added, and offers to create a security backup before updating.',
    ],
    es: [
      'Nuevo Respaldo de seguridad en Ajustes: "Crear respaldo (ZIP)" guarda todos los reportes (abiertos y archivados) con tickets y facturas, más los ajustes. "Restaurar desde respaldo" los recupera en cualquier dispositivo.',
      'Actualizar ahora primero revisa que el formulario Nuevo gasto no tenga un ticket o datos sin agregar, y ofrece crear un respaldo de seguridad antes de actualizar.',
    ],
  },
  {
    v: '1.8.1',
    en: [
      'PDF invoices can now be previewed too: tap the file name in the New expense form, in the expense list or in an archived report.',
    ],
    es: [
      'Ahora también se pueden ver las facturas en PDF: toca el nombre del archivo en el formulario Nuevo gasto, en la lista de gastos o en un reporte archivado.',
    ],
  },
  {
    v: '1.8.0',
    en: [
      'PDF tickets can now be previewed: tap the file name, both in the New expense form and in the expenses already added (also in archived reports).',
    ],
    es: [
      'Ahora se pueden ver los tickets en PDF: toca el nombre del archivo, tanto en el formulario Nuevo gasto como en los gastos ya agregados (también en reportes archivados).',
    ],
  },
  {
    v: '1.7.2',
    en: [
      'Internal change: the release notes are now kept in their own file (releases.js). No visible changes.',
    ],
    es: [
      'Cambio interno: las notas de versión ahora están en su propio archivo (releases.js). Sin cambios visibles.',
    ],
  },
  {
    v: '1.7.1',
    en: [
      'The "report archived" message now disappears by itself after a few seconds instead of staying on the screen.',
    ],
    es: [
      'El mensaje "reporte archivado" ahora desaparece solo después de unos segundos en lugar de quedarse en la pantalla.',
    ],
  },
  {
    v: '1.7.0',
    en: [
      'Every report now has a version number and the date of its last change. It goes up when the report is changed and is shown in the report list.',
      'Archived tab: "Export all archived reports (ZIP)" saves each archived report as its own .json file inside one ZIP.',
      '"Open reports from file" accepts a .json or a .zip. Before importing, each report\'s version is compared with the one on the device: new and newer reports are imported, out-of-date files are flagged and skipped.',
    ],
    es: [
      'Cada reporte ahora tiene número de versión y la fecha de su último cambio. Sube cuando el reporte se modifica y se muestra en la lista de reportes.',
      'Pestaña Archivados: "Exportar todos los reportes archivados (ZIP)" guarda cada reporte archivado como su propio archivo .json dentro de un ZIP.',
      '"Abrir reportes desde archivo" acepta un .json o un .zip. Antes de importar se compara la versión de cada reporte con la del dispositivo: se importan los nuevos y los más recientes; los archivos desactualizados se marcan y se omiten.',
    ],
  },
  {
    v: '1.5.6',
    en: [
      'No visible changes. The user guide (English and Spanish, with screenshots) is distributed separately as PDF files.',
    ],
    es: [
      'Sin cambios visibles. La guía de usuario (inglés y español, con capturas de pantalla) se distribuye por separado en archivos PDF.',
    ],
  },
  {
    v: '1.5.5',
    en: [
      'Fixed the Different currency and Tip fields looking squeezed on narrow screens: they now keep their size and wrap to a second line.',
    ],
    es: [
      'Se corrigieron los campos Otra moneda y Propina que se veían comprimidos en pantallas angostas: ahora conservan su tamaño y pasan a una segunda línea.',
    ],
  },
  {
    v: '1.5.4',
    en: [
      'Fixed controls out of alignment in the expense list: buttons, tags and checkboxes now line up and have the same height.',
    ],
    es: [
      'Se corrigieron controles desalineados en la lista de gastos: botones, etiquetas y casillas ahora quedan alineados y con la misma altura.',
    ],
  },
  {
    v: '1.5.3',
    en: ['The whole Version and release notes section in Settings now starts collapsed.'],
    es: ['Toda la sección Versión y notas de la versión en Configuración ahora aparece contraída.'],
  },
  {
    v: '1.5.2',
    en: ['Release notes in Settings now start collapsed; tap a version to see its notes.'],
    es: [
      'Las notas de versión en Configuración ahora aparecen contraídas; toca una versión para ver sus notas.',
    ],
  },
  {
    v: '1.5.1',
    en: [
      'Expenses are always listed in date order (oldest first) and numbered in that order, including reports opened from a file and archived reports.',
    ],
    es: [
      'Los gastos siempre se listan por fecha (del más antiguo al más reciente) y se numeran en ese orden, incluidos los reportes abiertos desde un archivo y los archivados.',
    ],
  },
  {
    v: '1.5.0',
    en: [
      'Continue a report on another device: "Save report to file" saves the whole report (fields, expenses, tickets and invoices) and "Open report from file" opens it on any device.',
    ],
    es: [
      'Continuar un reporte en otro dispositivo: "Guardar reporte en archivo" guarda todo el reporte (campos, gastos, tickets y facturas) y "Abrir reporte desde archivo" lo abre en cualquier dispositivo.',
    ],
  },
  {
    v: '1.4.1',
    en: [
      'ZIP: ticket files are now named with the expense number + description + type (for example "01-Walmart Lunch.jpg") instead of always "meal ticket".',
    ],
    es: [
      'ZIP: los archivos de ticket ahora se llaman con número de gasto + descripción + tipo (por ejemplo "01-Walmart Comida.jpg") en lugar de siempre "meal ticket".',
    ],
  },
  {
    v: '1.4.0',
    en: [
      'New button "Export all (PDF + files) and share": creates one ZIP with the report PDF plus the tickets and invoices, ready to share or save. Also available for archived reports.',
    ],
    es: [
      'Nuevo botón "Exportar todo (PDF + archivos) y compartir": crea un solo ZIP con el PDF del reporte más los tickets y facturas, listo para compartir o guardar. También disponible en reportes archivados.',
    ],
  },
  {
    v: '1.3.5',
    en: [
      'PDF header: the title box is no longer filled black; it is now white with a black title.',
    ],
    es: [
      'Encabezado del PDF: la caja del título ya no va rellena de negro; ahora es blanca con título en negro.',
    ],
  },
  {
    v: '1.3.4',
    en: [
      'Fix: new versions now always load. Files are requested with the version number, and the offline copy is refreshed on every update.',
    ],
    es: [
      'Corrección: las versiones nuevas ahora siempre cargan. Los archivos se piden con el número de versión y la copia sin conexión se renueva en cada actualización.',
    ],
  },
  {
    v: '1.3.3',
    en: ['PDF header color changed from blue to black (set in config.js).'],
    es: ['El color del encabezado del PDF cambió de azul a negro (se define en config.js).'],
  },
  {
    v: '1.3.2',
    en: [
      'Fix: the Update now button now refreshes every app file before reloading, so the new version really installs.',
    ],
    es: [
      'Corrección: el botón Actualizar ahora renueva todos los archivos de la app antes de recargar, para que la nueva versión sí se instale.',
    ],
  },
  {
    v: '1.3.1',
    en: [
      'ZIP: invoice files are now named "01-Description invoice.pdf" and "01-Description xml.xml".',
    ],
    es: [
      'ZIP: los archivos de factura ahora se llaman "01-Descripción invoice.pdf" y "01-Descripción xml.xml".',
    ],
  },
  {
    v: '1.3.0',
    en: [
      'Cleaner, more stylish PDF header: aligned cells and a single accent bar.',
      'Code split into index.html, styles.css, app.js and translations.js (easier to maintain).',
      'Version number and release notes in Settings.',
    ],
    es: [
      'Encabezado del PDF más limpio y elegante: celdas alineadas y una sola barra de color.',
      'Código separado en index.html, styles.css, app.js y translations.js (más fácil de mantener).',
      'Número de versión y notas de la versión en Configuración.',
    ],
  },
  {
    v: '1.2.0',
    en: [
      'PDF header in the company document format, set by the owner in config.js, with a fixed logo.',
      'Account field, Hotel/Flight start and end dates, advance payment form.',
      'Different currency per expense, with separate totals.',
    ],
    es: [
      'Encabezado del PDF con el formato de documento de la empresa, definido por el dueño en config.js, con logo fijo.',
      'Campo Cuenta, fechas de inicio y fin para Hotel/Vuelo, formulario de anticipo.',
      'Moneda distinta por gasto, con totales separados.',
    ],
  },
  {
    v: '1.1.0',
    en: [
      'Spanish version, colors, custom expense types and currencies in Settings.',
      'Tips with amount and separate total; archived reports tab; check for updates.',
      'PDF preview with Save / Share.',
    ],
    es: [
      'Versión en español, colores, tipos de gasto y monedas personalizados en Configuración.',
      'Propinas con monto y total separado; pestaña de reportes archivados; buscar actualizaciones.',
      'Vista previa del PDF con Guardar / Compartir.',
    ],
  },
  {
    v: '1.0.0',
    en: [
      'Numbered expense reports, expenses with tickets and invoices (PDF + XML).',
      'PDF export for approval and ZIP of tickets and invoices.',
      'Works offline; install on the home screen.',
    ],
    es: [
      'Reportes de gastos numerados, gastos con tickets y facturas (PDF + XML).',
      'Exportación a PDF para aprobación y ZIP de tickets y facturas.',
      'Funciona sin conexión; se instala en la pantalla de inicio.',
    ],
  },
];
