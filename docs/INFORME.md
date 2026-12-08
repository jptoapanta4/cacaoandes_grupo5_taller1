# Informe de la práctica

**Autor o integrantes:** [Completar con el nombre del estudiante o integrantes]

**Fecha de elaboración y validación:** 7 de diciembre de 2026

**Versión de Node.js utilizada para las pruebas de esta copia:** v22.16.0. La actividad requiere Node.js 24; por ello, la validación debe repetirse en Node.js 24.22.1 antes de entregar. El diagnóstico oficial no aprobó por la versión inferior.

**Identificador de la entrega:** `cacaoandes-semana1-2026-12-07` (paquete ZIP; no se declara un commit Git).

## Decisión sobre la arquitectura

Se adopta una **red privada y permisionada como hipótesis para el piloto**, porque los participantes del caso son organizaciones identificadas —productor, cooperativa, transportista y exportador— y no cualquier usuario de Internet. El consorcio necesita decidir quién puede registrar eventos, quién puede validar bloques y quién administra las identidades. El acceso debe concederse según el rol: el productor registra el lote, el transportista declara el despacho, el exportador declara la recepción y las organizaciones autorizadas participan en la aprobación. La cooperativa interviene como participante verificador, aunque no sea emisora de los seis eventos iniciales.

Una **base de datos central compartida** sería una alternativa suficiente si las cuatro organizaciones aceptaran a una autoridad administradora única —por ejemplo, la cooperativa—, confiaran en sus controles de acceso y auditoría y existiera un procedimiento aceptado para resolver discrepancias, conservar versiones y demostrar quién realizó cada cambio. Esta opción puede ser más sencilla y económica; su principal dependencia es la confianza en la autoridad central y en sus controles.

Una **red pública** ofrece validación y acceso más abiertos, pero no coincide necesariamente con la necesidad del consorcio de limitar participantes, gestionar permisos y evitar exponer operaciones empresariales a una red abierta. También puede incorporar costos y características operativas que el caso no requiere.

La red privada permisionada permite asignar identidades conocidas y aplicar una política común de aprobación. Sin embargo, el simulador solo representa esa arquitectura mediante funciones y archivos locales: no demuestra que existan nodos independientes ni que las organizaciones sean independientes en la realidad. Por tanto, la elección es una hipótesis razonable para continuar el piloto, no una justificación suficiente para desplegarlo en producción.

## Aplicación técnica

Se completaron las seis funciones de `src/actividad.mjs`. La implementación se tomó como referencia del laboratorio guiado MediRuta porque sus contratos y herramientas criptográficas coinciden con los de CacaoAndes. Se conservaron los parámetros, los tipos de retorno y las herramientas de `src/core.mjs`; no fue necesario cambiar el contrato, los datos, las pruebas ni el núcleo criptográfico.

1. **`validarEvento(evento, organizaciones)`.** Comprueba que el evento sea un objeto y tenga exactamente los campos `id`, `lote`, `tipo`, `emisor`, `cantidad` y `fecha`. Verifica cadenas no vacías, tipo permitido, emisor perteneciente a la lista de organizaciones, cantidad como entero seguro positivo y fecha UTC existente. Rechaza campos adicionales. Esta función valida la estructura de la declaración; no demuestra que la cantidad de sacos exista físicamente.
2. **`verificarAutoria(tx, actores, red)`.** Obtiene el emisor del evento, consulta su clave pública en el registro autorizado `actores` y verifica la firma sobre el evento con el dominio `EVENTO:${red}`. No confía en una clave aportada por la propia transacción. Así, una modificación del contenido, una firma de otra identidad o el uso de otra red provoca rechazo.
3. **`verificarInclusion(tx, prueba, raiz)`.** Delega en `verificarPrueba` la comprobación de la transacción completa —evento y firma—, su posición y los hashes hermanos frente a la raíz recibida. No calcula una raíz alternativa para aceptar la prueba. La confianza en el resultado depende de que la raíz de referencia proceda de una fuente confiable.
4. **`evaluarQuorum(votos, validadores, hashBloque, red)`.** Utiliza `examinarVotos` para comprobar identidad, firma, bloque, red y duplicaciones. Acepta solo si existen al menos tres votos válidos, corresponden al menos a tres organizaciones diferentes y no hay errores. La política es deliberadamente estricta: un voto inválido hace rechazar la propuesta, aunque existan tres votos válidos.
5. **`validarCadena(cadena, contexto, checkpoint)`.** Integra `inspeccionarCadena` con las reglas de validación de evento, autoría y quórum. Pasa el checkpoint recibido sin sustituirlo por un valor recalculado desde la cadena examinada. Esto permite detectar el truncamiento frente a una referencia conservada externamente.
6. **`recuperarCapacidad(respaldo, contrasena, huellaEsperada, desafio)`.** Restaura la clave con `restaurarClave`, compara la huella pública con la esperada, firma el desafío en el dominio `RECUPERACION:AULA-S1` y verifica esa firma. Cualquier excepción o discrepancia devuelve `false`. La clave restaurada solo se utiliza en memoria durante la prueba.

El archivo `datos/caso.json` aporta seis eventos en dos lotes. Cada transacción se firma con la identidad del emisor. El programa agrupa las transacciones en tres bloques de dos eventos; cada cabecera incorpora la referencia al bloque anterior y la raíz de Merkle. El registro público conserva las claves públicas de actores y validadores. El checkpoint conserva la red, el número de bloques y el hash final. La prueba de inclusión permite comprobar una transacción contra la raíz de Merkle del bloque.

## Registro de decisiones

| Decisión | Alternativa considerada | Justificación | Riesgo o limitación |
|---|---|---|---|
| Umbral de aprobación | Dos votos o mayoría simple | Se exige un mínimo de tres votos válidos de tres organizaciones diferentes. Con cuatro validadores disponibles, una ausencia permite aprobar; con solo dos votos no se alcanza el mínimo. | El umbral no equivale a Raft, PBFT ni tolerancia bizantina. La regla rechaza además cualquier conjunto que contenga un voto incorrecto. |
| Independencia de organizaciones | Contar únicamente claves criptográficas | Se cuentan organizaciones distintas, no solo claves. La prueba Q05 asigna tres validadores a una misma organización y el sistema rechaza el quórum. | El programa confía en la atribución del registro. La independencia legal, administrativa, financiera y operativa exige verificación externa. |
| Origen del registro público de claves | Aceptar claves incluidas en cada transacción | Las claves deben provenir de un registro autorizado administrado bajo gobierno del consorcio. La transacción se verifica contra la clave pública ya registrada para su emisor. | Si el registro inicial es falso, se altera sin autorización o se sustituye, una clave no legítima podría aparecer como autorizada. Se necesita un proceso de altas, bajas, rotación y auditoría. |
| Conservación del checkpoint | Recalcularlo desde la copia revisada | El checkpoint debe mantenerse como referencia confiable separada de la copia cuya integridad se evalúa. C04 compara el historial con esa referencia y detecta la eliminación del último bloque. | Si el atacante también sustituye el checkpoint o controla su custodia, pierde valor como referencia independiente. |
| Custodia y recuperación de claves | Guardar la clave privada o la contraseña junto al ledger | El ejercicio cifra la clave y comprueba huella y firma de desafío. En producción, respaldo y secreto deben estar bajo custodias separadas, con responsables y suplentes. | La demostración genera una contraseña efímera en memoria; el archivo cifrado de la sesión no constituye por sí solo una recuperación duradera entre sesiones. |

## Resultados y evidencias

La ejecución completa de `node scripts/ejecutar.mjs` produjo **29/29 comprobaciones correctas**, con 0 pendientes y 0 errores. La ejecución de `node --test test/*.test.mjs` produjo **39/39 pruebas aprobadas**. Los grupos fueron: E 5/5, F 4/4, M 3/3, Q 7/7, C 6/6 y R 4/4.

| Caso | Esperado | Obtenido | Archivo o comando | Interpretación |
|---|---|---|---|---|
| Evento y firma válidos | Aceptar | Aceptado (E01 y F01) | `resultados.json`; grupos E y F | El evento cumple el contrato y su firma corresponde a la clave pública autorizada para el emisor. |
| Dato modificado | Rechazar | Rechazado (F02 y C02) | `resultados.json`; `cadena.json` | La firma original ya no verifica el evento modificado; el historial alterado también falla la inspección. |
| Firma de otra identidad | Rechazar | Rechazada (F03) | `resultados.json` | La firma puede ser criptográficamente válida, pero no corresponde a la clave autorizada del emisor declarado. |
| Inclusión válida y prueba alterada | Aceptar la original y rechazar la alterada | Cumplido (M01, M02 y M03) | `inclusion.json`; grupo M | La transacción se comprueba contra la raíz recibida; modificar la transacción o un hash hermano invalida la prueba. |
| Tres votos independientes | Aceptar | Aceptado con cuatro validadores y con tres (Q01 y Q02) | `resultados.json`; grupo Q | Con cuatro participantes se tolera una ausencia bajo esta regla; tres votos de tres organizaciones alcanzan el umbral. |
| Solo dos votos | Rechazar | Rechazado (Q03) | `resultados.json`; grupo Q | No se alcanza el mínimo de tres aprobaciones. |
| Voto repetido | Rechazar | Rechazado (Q04) | `resultados.json`; grupo Q | Repetir el mismo voto no genera una organización ni una aprobación adicional válida. |
| Tres claves de una organización | Rechazar | Rechazado (Q05) | `resultados.json`; grupo Q | Se exigen tres organizaciones diferentes, no únicamente tres claves. |
| Cadena truncada con checkpoint | Rechazar | Rechazada (C04) | `cadena.json`; `referencias/checkpoint.json` | El número de bloques y el hash final no coinciden con la referencia conservada. |
| Prefijo válido sin checkpoint | Aceptar internamente y explicar | Aceptado internamente (C05) | `cadena.json`; grupo C | El prefijo conserva coherencia interna. Sin una referencia externa no se sabe que se eliminó un bloque posterior. |
| Restauración de identidad autorizada | Aceptar | Aceptada (R01) | `respaldo_cifrado.json`; `resultados.json` | La huella coincide con la autorizada y la clave restaurada firma correctamente el desafío. |
| Contraseña incorrecta o huella diferente | Rechazar | Rechazado (R02 y R03) | `resultados.json`; grupo R | La restauración no se considera válida si falla el descifrado o si la identidad no coincide. |
| Respaldo manipulado | Rechazar | Rechazado (R04) | `resultados.json`; grupo R | El respaldo alterado no permite recuperar de forma válida la clave. |

La salida de `node scripts/trazabilidad.mjs CAC-201` reconstruyó CA-001 (registro), CA-002 (despacho) y CA-003 (recepción), con 150 sacos y en orden cronológico. `node scripts/trazabilidad.mjs CAC-202` reconstruyó CA-004, CA-005 y CA-006, con 90 sacos y en orden cronológico. Las cuatro copias de `evidencias/nodos/` corresponden al historial generado en la misma ejecución.

**Limitación de entorno que debe quedar registrada:** las comprobaciones funcionales se ejecutaron en Node.js v22.16.0. Los grupos, las 29 comprobaciones y las 39 pruebas automáticas terminaron correctamente en esa versión, pero `node scripts/diagnostico.mjs` rechazó el entorno porque el ejercicio exige Node.js 24. Antes de entregar, se debe repetir diagnóstico, ejecución, pruebas y trazabilidad en Node.js 24.22.1 y conservar juntas las evidencias de esa nueva ejecución. No se presenta el diagnóstico como aprobado.

## Reflexión crítica

### 1. ¿Qué demuestra que cuatro archivos coincidan y qué aspectos de distribución no se han comprobado?

Que los cuatro archivos de `evidencias/nodos/` coincidan demuestra que el simulador generó copias con el mismo contenido del ledger en esa ejecución. Sirve para ilustrar replicación de datos y facilitar la comparación entre participantes. No demuestra que existan cuatro máquinas, cuatro procesos autónomos ni comunicación de red entre organizaciones. Tampoco prueba independencia administrativa, tolerancia a fallos, elección de líder, resistencia a particiones, ordenamiento distribuido ni ejecución de un protocolo de consenso. El código genera las copias secuencialmente en un solo proceso; por eso la igualdad de los archivos no debe presentarse como consenso distribuido real.

### 2. ¿Por qué una cadena cuyos hashes se recalcularon sigue siendo rechazada?

Recalcular la raíz de Merkle y los hashes de cabecera puede hacer que la estructura de hashes parezca enlazada, pero no reconstruye las firmas digitales de los eventos ni las aprobaciones originales. La firma se calculó sobre el contenido original y el dominio de la red. Al modificar, por ejemplo, la cantidad, el mensaje deja de corresponder con esa firma. Además, si cambia el hash del bloque, los votos previos dejan de estar vinculados al nuevo hash. La prueba C03 demuestra que recalcular hashes no sustituye la autoría ni las aprobaciones.

### 3. ¿Qué diferencia existe entre integridad, autoría, inclusión y veracidad física?

- **Integridad:** permite detectar que el contenido o la estructura cambió respecto de una referencia criptográfica confiable.
- **Autoría:** vincula un mensaje con la clave privada que produjo su firma y permite contrastarla con la clave pública autorizada. No identifica por sí sola a una persona física ni acredita que la clave nunca fue comprometida.
- **Inclusión:** demuestra que una transacción forma parte de un árbol de Merkle asociado a una raíz concreta. La raíz debe provenir de una fuente confiable.
- **Veracidad física:** se refiere a que los sacos realmente existen, corresponden al lote y fueron despachados o recibidos en las condiciones declaradas. El simulador no lo comprueba; hacen falta pesajes, actas, inspecciones y controles operacionales.

Estas propiedades son complementarias, pero no intercambiables. Un evento puede estar firmado e incluido en un bloque y aun así contener una declaración físicamente falsa.

### 4. ¿Qué ocurriría si una persona controla las claves de tres organizaciones?

Si el registro atribuye esas tres claves a tres organizaciones distintas, el algoritmo podría contar tres organizaciones y aceptar el quórum, aunque en la realidad exista un solo controlador. La prueba Q05 demuestra que el programa rechaza tres claves cuando el registro las atribuye a una misma organización; no puede descubrir por sí solo una atribución falsa. El consorcio debe verificar beneficiarios, control societario, administración de infraestructura, custodios de claves y relaciones operativas, además de exigir separación efectiva de responsabilidades.

### 5. ¿Qué cambia si un adversario reemplaza también el registro público o el checkpoint?

Si reemplaza el registro público, podría asociar una identidad declarada con una clave controlada por él. Las firmas podrían verificarse matemáticamente, pero contra una identidad cuya autorización fue falsificada. Si reemplaza el checkpoint, podría presentar una cadena truncada como si ese fuera el historial completo y hacer que la comparación use una referencia manipulada. Ambos elementos son raíces de confianza: deben conservarse fuera del alcance de quien puede modificar el ledger, protegerse con controles de acceso, firmas de responsables, versiones, auditoría y copias independientes.

### 6. ¿Por qué cambiar la contraseña de un keystore no revoca una clave privada ya expuesta?

La contraseña protege el archivo cifrado, pero no cambia la clave criptográfica ni invalida las firmas que esa clave puede producir. Si un tercero obtuvo la clave privada, cambiar la contraseña del keystore no elimina su copia ni impide que siga firmando. La respuesta debe incluir revocar la clave pública anterior en el registro autorizado, generar una identidad nueva, verificarla y distribuir la actualización mediante un procedimiento confiable. También debe registrarse desde cuándo se considera comprometida la identidad y conservar la trazabilidad de los eventos históricos firmados antes de la revocación.

## Procedimiento de custodia

1. **Responsable y suplente:** el comité de gobierno del consorcio designa un responsable de identidades y un suplente formal. Las altas, bajas y rotaciones requieren una solicitud documentada, aprobación de dos responsables y registro de auditoría.
2. **Separación de funciones:** el respaldo cifrado queda bajo custodia del área de seguridad o de un custodio designado. La contraseña o el mecanismo para reconstruirla queda bajo custodia de otra persona o de un mecanismo de control compartido. Ningún custodio debe poder recuperar unilateralmente la identidad.
3. **Protección del registro público y checkpoint:** mantener versiones firmadas y copias de solo lectura en ubicaciones independientes. El checkpoint debe publicarse o sellarse periódicamente por un mecanismo externo al nodo que almacena el ledger. Registrar quién lo generó, quién lo aprobó y cuándo se conservó.
4. **Recuperación controlada:** abrir un caso de recuperación autorizado, verificar la integridad del respaldo, restaurar la clave en un entorno aislado, comparar su huella con el registro autorizado y firmar un desafío de prueba. Registrar el resultado y destruir de forma segura las copias temporales no necesarias.
5. **Pruebas periódicas:** ejecutar ejercicios programados de recuperación con claves de prueba o con un procedimiento aprobado que no exponga la clave de producción. Comprobar que el responsable y el suplente conocen el procedimiento y que el registro público puede consultarse.
6. **Respuesta ante compromiso:** suspender temporalmente la identidad afectada, revocar su clave pública, generar y validar una nueva identidad, actualizar el registro y notificar a las organizaciones. Investigar el intervalo de exposición y revisar las transacciones firmadas durante ese periodo. Mantener los registros históricos y añadir el evento de revocación para no reescribir silenciosamente el pasado.

El prototipo utiliza Ed25519 para las firmas, scrypt para derivar la clave de cifrado y AES-GCM para proteger el respaldo. La contraseña es aleatoria y permanece en memoria durante la ejecución; la restauración se comprueba dentro de esa misma sesión. El archivo cifrado exportado no incluye la contraseña y no permite, por sí solo, reproducir la recuperación en otra sesión. El mecanismo propuesto para producción debe resolver la custodia duradera del secreto y su recuperación bajo doble control.

## Limitaciones y mejoras

El simulador comprueba reglas de formato, firmas, inclusión de Merkle, umbral de aprobación, coherencia de bloques, contraste con checkpoint y recuperación de una identidad temporal. También permite observar rechazos ante cambios, firmas incorrectas, votos repetidos, quórum insuficiente, truncamiento y respaldo alterado.

No verifica la existencia física de cacao, no inspecciona documentos externos, no establece la identidad civil de quien controla una clave, no audita la independencia corporativa, no despliega nodos en máquinas separadas y no implementa comunicación distribuida ni consenso real. La confianza en el registro público y en el checkpoint se presupone. La política de tres organizaciones es una regla didáctica del caso y no una demostración de tolerancia bizantina.

**Recomendación:** continuar el piloto en alcance controlado, sin autorizar todavía un despliegue empresarial de producción. La demostración acredita que las reglas implementadas funcionan en los casos de prueba, pero aún faltan las garantías operativas, organizacionales y distribuidas que requiere un servicio real.

**Dos mejoras prioritarias:**

1. **Desplegar validadores en infraestructuras administrativamente independientes y adoptar un protocolo de consenso apropiado.** Cada organización debe operar su nodo, autenticar comunicaciones, registrar disponibilidad y someter a pruebas la pérdida de nodos y particiones. Esto reduce la dependencia de un único proceso y permite evaluar realmente disponibilidad, independencia y resistencia a fallos.
2. **Vincular cada evento digital con evidencia operacional verificable.** Incorporar actas de pesaje, comprobantes de despacho y recepción, identificación de responsables e inspecciones, con controles de auditoría y muestreo. Esto reduce el riesgo de que una declaración falsa sea registrada correctamente desde el punto de vista criptográfico y luego se confunda con una entrega física comprobada.

La conclusión es que el piloto ofrece una base técnica útil para estudiar trazabilidad y autorización, pero la confianza empresarial dependerá tanto de la tecnología como del gobierno de identidades, la custodia de referencias y los controles físicos sobre el cacao.
