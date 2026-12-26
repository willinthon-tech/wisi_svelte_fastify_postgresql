import {
  getUsuariosModel, createUsuarioModel, updateUsuarioModel, deleteUsuarioModel,
  getSalasModel, createSalaModel, updateSalaModel, deleteSalaModel,
  getPaginasModel, createPaginaModel, updatePaginaModel, deletePaginaModel,
  getModulosModel, createModuloModel, updateModuloModel, deleteModuloModel, reorderModulosModel,
  getDispositivosModel, createDispositivoModel, updateDispositivoModel, injectDispositivoPushConfigModel, injectHikvisionIsapiHttpListeningModel, deleteDispositivoModel,
  getAttlogsModel, getLatestAttlogsModel, getAttlogsCountModel, getAttlogsFilterOptionsModel, getAttlogsStatsModel, syncAttlogsModel, getLastAttlogEventTimeModel, getAttlogPositionModel, getAttlogDetailModel,
  getConfiguracionModel, updateConfiguracionModel,
  getUserSalasMapModel, updateUserSalasModel, getUserPermissionsMapModel, updateUserPermissionsModel,
  getDepartamentosModel, getDepartamentosFilterOptionsModel, createDepartamentoModel, updateDepartamentoModel, deleteDepartamentoModel,
  getAreasModel, getAreasFilterOptionsModel, createAreaModel, updateAreaModel, deleteAreaModel,
  getCargosModel, getCargosFilterOptionsModel, createCargoModel, updateCargoModel, deleteCargoModel,
  getEmpleadosModel, getEmpleadosFilterOptionsModel, checkEmpleadoCedulaModel, getEmpleadoDispositivosModel, createEmpleadoModel, updateEmpleadoModel, deleteEmpleadoModel,
  getDepartamentosCiclosModel, getDepartamentosCiclosFilterOptionsModel,
  getPlantillasHorariosModel, getPlantillasHorariosFilterOptionsModel, createPlantillaHorarioModel, updatePlantillaHorarioModel, deletePlantillaHorarioModel,
  getDepartamentoEmpleadosCiclosModel, updateDepartamentoEmpleadosCiclosModel,
  getFeriadosModel, getFeriadosFilterOptionsModel, createFeriadoModel, updateFeriadoModel, deleteFeriadoModel,
  getCumpleanosModel, getCarnetsModel,
  getCortesModel, getCorteByIdModel, createCorteModel, deleteCorteModel, getCortesFilterOptionsModel,
  getDescargasModel, getLatestDescargasModel, createDescargaUploadModel, deleteDescargaModel,
  getJuegosModel, getJuegosFilterOptionsModel, createJuegoModel, updateJuegoModel, deleteJuegoModel,
  getMesasModel, getMesasFilterOptionsModel, createMesaModel, updateMesaModel, softDeleteMesaModel, restoreMesaModel, purgeMesaModel,
  getEstadosModel, createEstadoModel, updateEstadoModel, deleteEstadoModel,
  getSociedadesModel, createSociedadModel, updateSociedadModel, deleteSociedadModel,
  getValoresModel, createValorModel, updateValorModel, deleteValorModel,
  getJuegosMaquinasModel, createJuegoMaquinaModel, updateJuegoMaquinaModel, deleteJuegoMaquinaModel,
  getMarcasModel, createMarcaModel, updateMarcaModel, deleteMarcaModel,
  getModelosModel, createModeloModel, updateModeloModel, deleteModeloModel, getModelosFilterOptionsModel,
  getTiposModel, createTipoModel, updateTipoModel, deleteTipoModel,
  getModosModel, createModoModel, updateModoModel, deleteModoModel,
  getLegalModel, createLegalModel, updateLegalModel, deleteLegalModel,
  getExcepcionesModel, createExcepcionModel, updateExcepcionModel, deleteExcepcionModel,
  getFechasPatriasModel, createFechaPatriaModel, updateFechaPatriaModel, deleteFechaPatriaModel,
  getMaquinasModel, getMaquinaByIdModel, createMaquinaModel, createMaquinasBatchModel, updateMaquinaModel, deleteMaquinaModel, getMaquinasFilterOptionsModel,
  saveMaquinasReporteModel, getMaquinasReporteByUuidModel,
  getLlavesModel, getLlavesFilterOptionsModel, createLlaveModel, updateLlaveModel, softDeleteLlaveModel, restoreLlaveModel, purgeLlaveModel,
  getLibrosModel, getLibroByIdModel, getLibrosFilterOptionsModel, createLibroModel, updateLibroModel, deleteLibroModel,
  getLibroDropMesasModel, createLibroDropMesaModel, deleteLibroDropMesaModel,
  getLibroArqueoFichasModel, createOrUpdateLibroArqueoFichaModel, deleteLibroArqueoFichaModel,
  getLibroConteoMaquinasModel, createLibroConteoMaquinaModel, updateLibroConteoMaquinaModel, deleteLibroConteoMaquinaModel,
  getLibroControlLlavesModel, createLibroControlLlavesModel, updateLibroControlLlavesHorasModel, deleteLibroControlLlavesModel,
  getLibroIncidenciasGeneralesModel, createLibroIncidenciaGeneralModel, updateLibroIncidenciaGeneralHoraModel, deleteLibroIncidenciaGeneralModel,
  getLibroControlClientesModel, getClientesSugerenciasModel, createLibroControlClienteModel, updateLibroControlClienteModel, deleteLibroControlClienteModel,
  getLibroDatosModel, saveLibroDatosModel,
  getLibroNovedadesMesasModel, saveLibroNovedadesMesaModel, deleteLibroNovedadesMesaModel,
  getLibroResumenModel, saveLibroReporteModel, getLibroReporteModel,
  getTipoClientesModel, createTipoClienteModel, updateTipoClienteModel, deleteTipoClienteModel,
  getMetodosPagoModel, createMetodoPagoModel, updateMetodoPagoModel, deleteMetodoPagoModel,
  getTipoIncidenciasModel, createTipoIncidenciaModel, updateTipoIncidenciaModel, deleteTipoIncidenciaModel,
  getClientesModel, getClientesFilterOptionsModel, createClienteModel, updateClienteModel, deleteClienteModel,
  getRangosModel, createRangoModel, updateRangoModel, deleteRangoModel,
  getLibroAportesModel, createLibroAporteModel, updateLibroAporteModel, deleteLibroAporteModel,
  getLibrosBingoModel, getLibroBingoByIdModel, getLibrosBingoFilterOptionsModel, createLibroBingoModel, updateLibroBingoModel, deleteLibroBingoModel,
  getRangosBingoModel, createRangoBingoModel, updateRangoBingoModel, deleteRangoBingoModel,
  getLongitudesSeriesBingoModel, createLongitudSerieBingoModel, updateLongitudSerieBingoModel, deleteLongitudSerieBingoModel,
  getValoresCartonesModel, createValorCartonModel, updateValorCartonModel, deleteValorCartonModel,
  getPreciosBingoModel, createPrecioBingoModel, updatePrecioBingoModel, deletePrecioBingoModel,
  getConfiguracionBingoModel, upsertConfiguracionBingoModel,
  getSubeYBajaLibroBingoModel, createSubeYBajaLibroBingoModel, updateSubeYBajaLibroBingoModel, deleteSubeYBajaLibroBingoModel,
  getDeltaSyncModel
} from '../models/master.model.js';
import { broadcastMasterSync, broadcastSystemVersionUpdate, broadcastLibroUpdate } from '../config/websocket.js';

function parseIds(val) {
  if (!val) return null;
  const list = Array.isArray(val) ? val : String(val).split(',');
  const parsed = list.map(s => String(s).trim()).filter(s => s.length > 0 && s !== '-1');
  return parsed.length > 0 ? parsed : null;
}

function parseStrings(val) {
  if (!val) return null;
  const list = Array.isArray(val) ? val : String(val).split(',');
  const parsed = list.map(s => String(s).trim().toLowerCase()).filter(Boolean);
  return parsed.length > 0 ? parsed : null;
}

export async function getAttlogsStats(request, reply) {
  try {
    const salaIds = parseIds(request.query?.sala_ids);
    const startDate = request.query?.start_date || request.query?.fecha_desde || null;
    const endDate = request.query?.end_date || request.query?.fecha_hasta || null;

    const stats = await getAttlogsStatsModel(salaIds, startDate, endDate);
    return reply.send({ success: true, data: stats });
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getLastAttlogEventTime(request, reply) {
  try {
    const { id } = request.params || {};
    const lastEventTime = await getLastAttlogEventTimeModel(id || null);
    return reply.send({ success: true, dispositivo_id: id || null, last_event_time: lastEventTime });
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getAttlogPosition(request, reply) {
  try {
    const { id } = request.params;
    const salaIds = parseIds(request.query?.sala_ids || request.query?.user_sala_ids);
    const estados = parseStrings(request.query?.estados);
    const pos = await getAttlogPositionModel(id, salaIds, estados);
    if (!pos) return reply.status(404).send({ success: false, error: 'Marcaje no encontrado' });
    return reply.send({ success: true, data: pos });
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getAttlogDetail(request, reply) {
  try {
    const { id } = request.params;
    const detail = await getAttlogDetailModel(id);
    if (!detail) {
      return reply.status(404).send({ success: false, error: 'Marcaje no encontrado' });
    }
    return reply.send({ success: true, data: detail.record, position: detail.position });
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getUsuarios(request, reply) {
  const users = await getUsuariosModel();
  return reply.send({ success: true, data: users });
}

function parseBody(body) {
  if (!body) return {};
  if (Buffer.isBuffer(body)) {
    try {
      const str = body.toString('utf-8').trim();
      return str ? JSON.parse(str) : {};
    } catch {
      return {};
    }
  }
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body;
}

export async function createUsuario(request, reply) {
  try {
    const data = parseBody(request.body);
    const user = await createUsuarioModel(data);
    return reply.status(201).send({ success: true, data: user });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateUsuario(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const user = await updateUsuarioModel(id, data);
    return reply.send({ success: true, data: user });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteUsuario(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteUsuarioModel(id);
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getSalas(request, reply) {
  const salas = await getSalasModel();
  return reply.send({ success: true, data: salas });
}

export async function createSala(request, reply) {
  const data = parseBody(request.body);
  const sala = await createSalaModel(data);
  return reply.status(201).send({ success: true, data: sala });
}

export async function updateSala(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const sala = await updateSalaModel(id, data);
    return reply.send({ success: true, data: sala });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteSala(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteSalaModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getPaginas(request, reply) {
  const paginas = await getPaginasModel();
  return reply.send({ success: true, data: paginas });
}

export async function createPagina(request, reply) {
  try {
    const data = parseBody(request.body);
    const pagina = await createPaginaModel(data);
    return reply.status(201).send({ success: true, data: pagina });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updatePagina(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const pagina = await updatePaginaModel(id, data);
    return reply.send({ success: true, data: pagina });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deletePagina(request, reply) {
  try {
    const { id } = request.params;
    const result = await deletePaginaModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getModulos(request, reply) {
  const modulos = await getModulosModel();
  return reply.send({ success: true, data: modulos });
}

export async function createModulo(request, reply) {
  try {
    const data = parseBody(request.body);
    const modulo = await createModuloModel(data);
    return reply.status(201).send({ success: true, data: modulo });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateModulo(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const modulo = await updateModuloModel(id, data);
    return reply.send({ success: true, data: modulo });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteModulo(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteModuloModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function reorderModulos(request, reply) {
  try {
    const body = parseBody(request.body);
    const items = Array.isArray(body) ? body : (body.items || body.modulos || []);
    const result = await reorderModulosModel(items);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getDispositivos(request, reply) {
  const { sala_id, sala_ids } = request.query || {};
  const dispositivos = await getDispositivosModel(sala_id, sala_ids);
  return reply.send({ success: true, data: dispositivos });
}

export async function createDispositivo(request, reply) {
  try {
    const data = parseBody(request.body);
    const dispositivo = await createDispositivoModel(data);
    return reply.status(201).send({ success: true, data: dispositivo });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateDispositivo(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const dispositivo = await updateDispositivoModel(id, data);
    return reply.send({ success: true, data: dispositivo });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function injectDispositivoPushConfig(request, reply) {
  try {
    const { id } = request.params;
    const { server_url } = parseBody(request.body) || {};
    const result = await injectDispositivoPushConfigModel(id, server_url);
    return reply.send({
      success: true,
      message: `Configuración HTTP Push inyectada exitosamente en el dispositivo '${result.nombre}'`,
      data: result
    });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function injectHikvisionIsapiHttpListening(request, reply) {
  try {
    const { id } = request.params;
    const config = parseBody(request.body) || {};
    const result = await injectHikvisionIsapiHttpListeningModel(id, config);
    if (!result.success) {
      return reply.status(400).send(result);
    }
    return reply.send({
      success: true,
      message: result.message || `Configuración HTTP Listening ISAPI inyectada a '${result.nombre || id}'`,
      data: result
    });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteDispositivo(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteDispositivoModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getAttlogs(request, reply) {
  return getLatestAttlogs(request, reply);
}

export async function getLatestAttlogs(request, reply) {
  try {
    const limit = Number(request.query?.limit) || 10;
    const page = Number(request.query?.page);
    const offset = !isNaN(page) && page > 0 ? (page - 1) * limit : (Number(request.query?.offset) || 0);
    const search = request.query?.search || '';
    const sortBy = request.query?.sortBy || 'event_time';
    const sortDir = request.query?.sortDir || request.query?.sortOrder || 'desc';

    const userSalaIds = parseIds(request.query?.user_sala_ids);
    const salaIds = parseIds(request.query?.sala_ids);
    const dispositivoIds = parseIds(request.query?.dispositivo_ids);
    const estados = parseStrings(request.query?.estados);
    const verifyModes = parseStrings(request.query?.verify_modes);
    const hasPhoto = request.query?.has_photo || null;
    const estatusEmpleados = parseStrings(request.query?.estatus_empleados);
    const departamentoIds = parseIds(request.query?.departamento_ids);
    const areaIds = parseIds(request.query?.area_ids);
    const cargoIds = parseIds(request.query?.cargo_ids);
    const sexo = parseStrings(request.query?.sexo);
    const onlyRealMarcajes = request.query?.only_real_marcajes === 'true';

    const filterOpts = {
      userSalaIds,
      salaIds,
      dispositivoIds,
      estados,
      verifyModes,
      hasPhoto,
      estatusEmpleados,
      departamentoIds,
      areaIds,
      cargoIds,
      sexo,
      onlyRealMarcajes
    };

    const [attlogs, total] = await Promise.all([
      getLatestAttlogsModel(limit, offset, salaIds, search, sortBy, sortDir, filterOpts),
      getAttlogsCountModel(salaIds, search, filterOpts)
    ]);

    // Strict uniqueness check on IDs
    const seenIds = new Set();
    const uniqueAttlogs = (attlogs || []).filter(item => {
      if (!item || item.id === undefined || item.id === null) return false;
      if (seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
    });

    return reply.send({ success: true, data: uniqueAttlogs, total, limit, offset });
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getAttlogsFilterOptions(request, reply) {
  try {
    const userSalaIds = parseIds(request.query?.user_sala_ids);
    const salaIds = parseIds(request.query?.sala_ids);
    const dispositivoIds = parseIds(request.query?.dispositivo_ids);
    const estados = parseStrings(request.query?.estados);
    const verifyModes = parseStrings(request.query?.verify_modes);
    const hasPhoto = request.query?.has_photo || null;
    const estatusEmpleados = parseStrings(request.query?.estatus_empleados);
    const departamentoIds = parseIds(request.query?.departamento_ids);
    const areaIds = parseIds(request.query?.area_ids);
    const cargoIds = parseIds(request.query?.cargo_ids);
    const sexo = parseStrings(request.query?.sexo);
    const search = request.query?.search || '';

    const options = await getAttlogsFilterOptionsModel({
      userSalaIds,
      salaIds,
      dispositivoIds,
      estados,
      verifyModes,
      hasPhoto,
      estatusEmpleados,
      departamentoIds,
      areaIds,
      cargoIds,
      sexo,
      search
    });

    return reply.send({ success: true, data: options });
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

function findTag(str, tag) {
  const startTag = '<' + tag + '>';
  const endTag = '</' + tag + '>';
  const sIdx = str.indexOf(startTag);
  if (sIdx !== -1) {
    const eIdx = str.indexOf(endTag, sIdx + startTag.length);
    if (eIdx !== -1) return str.substring(sIdx + startTag.length, eIdx).trim();
  }
  const jsonKey = '"' + tag + '"';
  const jIdx = str.indexOf(jsonKey);
  if (jIdx !== -1) {
    const sub = str.substring(jIdx + jsonKey.length);
    const colIdx = sub.indexOf(':');
    if (colIdx !== -1) {
      const valSub = sub.substring(colIdx + 1).trim();
      if (valSub.startsWith('"')) {
        const endQuote = valSub.indexOf('"', 1);
        if (endQuote !== -1) return valSub.substring(1, endQuote).trim();
      }
    }
  }
  return null;
}

function extractHikvisionPushData(obj, rawStr = null) {
  if (!obj && !rawStr) return null;

  if (rawStr && typeof rawStr === 'string') {
    const emp = findTag(rawStr, 'employeeNoString') || findTag(rawStr, 'employeeNo') || findTag(rawStr, 'cardNo');
    const nm = findTag(rawStr, 'name') || findTag(rawStr, 'employeeName');
    const tm = findTag(rawStr, 'dateTime') || findTag(rawStr, 'time') || findTag(rawStr, 'eventTime') || findTag(rawStr, 'date');
    const picUrl = findTag(rawStr, 'pictureURL') || findTag(rawStr, 'pictureUrl') || findTag(rawStr, 'URL');
    const picB64 = findTag(rawStr, 'pictureBase64') || findTag(rawStr, 'pictureData') || findTag(rawStr, 'base64Data');
    const subEvt = findTag(rawStr, 'subEventType') || findTag(rawStr, 'minor') || findTag(rawStr, 'eventType');
    const majEvt = findTag(rawStr, 'major');
    const cvmEvt = findTag(rawStr, 'currentVerifyMode') || findTag(rawStr, 'verifyMode') || findTag(rawStr, 'currentverifymode');
    const asEVT = findTag(rawStr, 'attendanceStatus') || findTag(rawStr, 'attendancestatus');
    const devIp = findTag(rawStr, 'ipAddress') || findTag(rawStr, 'deviceIP') || findTag(rawStr, 'devIp') || findTag(rawStr, 'IPAddress') || findTag(rawStr, 'localIP') || findTag(rawStr, 'localControllerID');

    if (emp) {
      let resolvedVerifyMode = cvmEvt;
      if (!resolvedVerifyMode && subEvt) {
        const subNum = Number(subEvt);
        if (subNum === 75 || subNum === 0x4b) resolvedVerifyMode = 'face';
        else if (subNum === 1 || subNum === 0x01) resolvedVerifyMode = 'card';
        else if (subNum === 38 || subNum === 0x26) resolvedVerifyMode = 'fingerprint';
        else if (subNum === 80) resolvedVerifyMode = 'faceOrCard';
      }
      return { empNo: emp, name: nm, rawTime: tm, pictureURL: picUrl, fotoBase64: picB64, subEventType: subEvt, major: majEvt, currentVerifyMode: resolvedVerifyMode, attendanceStatus: asEVT, deviceIp: devIp };
    }
  }

  if (typeof obj === 'string') {
    try {
      obj = JSON.parse(obj);
    } catch (e) {
      return extractHikvisionPushData(null, obj);
    }
  }

  if (Array.isArray(obj)) {
    for (const item of obj) {
      const res = extractHikvisionPushData(item, rawStr);
      if (res) return res;
    }
    return null;
  }

  if (typeof obj !== 'object' || obj === null) return null;

  const targetObj = obj.AccessControllerEvent || obj.eventLog || obj.event_log || obj.AcsEvent || obj.acsEvent || obj.EventNotification || obj.infoList || (Array.isArray(obj.InfoList) ? obj.InfoList[0] : obj.InfoList) || obj.data || obj.event || obj.params || obj;

  const empNo = targetObj.employeeNoString || targetObj.employeeNo || targetObj.cardNo || targetObj.cardNoString || targetObj.employeeNoDB || targetObj.userID || targetObj.personID || targetObj.subEventNo || obj.employeeNoString || obj.employeeNo || obj.cardNo;
  const name = targetObj.name || targetObj.employeeName || targetObj.userName || obj.name || obj.employeeName;
  const rawTime = targetObj.dateTime || targetObj.time || targetObj.eventTime || targetObj.date || obj.dateTime || obj.time || obj.eventTime;
  const pictureURL = targetObj.pictureURL || targetObj.pictureUrl || targetObj.URL || obj.pictureURL;
  const fotoBase64 = targetObj.pictureBase64 || targetObj.pictureData || targetObj.base64Data || obj.pictureBase64;
  const subEventType = targetObj.subEventType || targetObj.minor || targetObj.eventType || obj.subEventType || obj.minor;
  const major = targetObj.major || obj.major;
  const rawVerifyMode = targetObj.currentVerifyMode || targetObj.currentverifymode || targetObj.verifyMode || targetObj.verifymode || obj.currentVerifyMode || obj.currentverifymode || null;
  const attendanceStatus = targetObj.attendanceStatus || targetObj.attendancestatus || obj.attendanceStatus || obj.attendancestatus || null;
  const deviceIp = targetObj.ipAddress || targetObj.deviceIP || targetObj.devIp || targetObj.IPAddress || targetObj.localIP || targetObj.localControllerID || targetObj.ip || obj.ipAddress || obj.deviceIP || obj.devIp || null;

  let resolvedVerifyMode = rawVerifyMode;
  if (!resolvedVerifyMode && subEventType) {
    const subNum = Number(subEventType);
    if (subNum === 75 || subNum === 0x4b) resolvedVerifyMode = 'face';
    else if (subNum === 1 || subNum === 0x01) resolvedVerifyMode = 'card';
    else if (subNum === 38 || subNum === 0x26) resolvedVerifyMode = 'fingerprint';
    else if (subNum === 80) resolvedVerifyMode = 'faceOrCard';
  }

  if (empNo) {
    return { empNo, name, rawTime, pictureURL, fotoBase64, subEventType, major, currentVerifyMode: resolvedVerifyMode, attendanceStatus, deviceIp };
  }

  for (const key of Object.keys(obj)) {
    if (typeof obj[key] === 'object' && obj[key] !== null) {
      const res = extractHikvisionPushData(obj[key], rawStr);
      if (res) return res;
    }
  }

  return null;
}

function formatLocalDateTime(rawTime) {
  if (rawTime) {
    return String(rawTime).trim();
  }
  return new Date().toISOString();
}

let cachedDispositivos = null;
let lastDevFetch = 0;
const JPEG_START = Buffer.from([0xff, 0xd8, 0xff]);
const JPEG_END = Buffer.from([0xff, 0xd9]);

const deviceStateMap = new Map();

async function getCachedDispositivos() {
  const now = Date.now();
  if (!cachedDispositivos || (now - lastDevFetch > 60000)) {
    try {
      cachedDispositivos = await getDispositivosModel();
      lastDevFetch = now;
    } catch (e) {
      if (!cachedDispositivos) cachedDispositivos = [];
    }
  }
  return cachedDispositivos;
}

export async function syncAttlogs(request, reply) {
  try {
    let body = request.body;
    let rawBuf = null;

    if (Buffer.isBuffer(body)) {
      rawBuf = body;
      const rawStr = rawBuf.toString('utf8');
      try {
        body = JSON.parse(rawStr);
      } catch (e) {
        body = rawStr;
      }
    }
    //console.log('willinthon')
    //console.log(body)

    // Case 1: Standard Agent Payload ({ dispositivo_id: 1, attlogs: [...] })
    if (body && typeof body === 'object' && Array.isArray(body.attlogs)) {
      const result = await syncAttlogsModel(body);
      return reply.status(201).send({ success: true, ...result });
    }

    // Case 2: Direct Hikvision Push Event (XML, JSON, or Multipart string/buffer)
    let rawStr = '';
    if (rawBuf) {
      // Optimización de memoria: solo convertir los primeros 64KB a string para buscar tags XML/JSON
      // Los datos binarios de la imagen JPEG se procesan directamente sobre el buffer nativo
      const headerLength = Math.min(rawBuf.length, 65536);
      rawStr = rawBuf.subarray(0, headerLength).toString('utf8');
    } else if (typeof body === 'string') {
      rawStr = body;
    } else {
      rawStr = JSON.stringify(body || {});
    }

    // Extract clean client IP (supports direct TCP and Reverse Proxy / NGINX Cloud headers)
    const rawIp = (request.headers['x-forwarded-for'] || request.ip || '').split(',')[0].trim();
    const callerIp = rawIp.replace(/^.*:/, '').trim();

    const extracted = extractHikvisionPushData(body, rawStr);

    if (!extracted || !extracted.empNo) {
      console.log(`\x1b[33m[HIKVISION]\x1b[0m No se extrajo empNo del payload. CallerIp: ${callerIp} | Content-Type: ${request.headers['content-type']} | BodyBytes: ${rawBuf ? rawBuf.length : 'N/A'} | BodyPreview: ${rawStr.substring(0, 300)}`);
      return reply.status(200).send({ status: "OK", statusCode: 1, statusString: "OK" });
    }

    // Log real-time biometric event cleanly
    const evtInfo = extracted.subEventType ? `(Evento: ${extracted.subEventType})` : '';
    console.log(`\x1b[36m[HIKVISION]\x1b[0m Evento recibido | empNo: ${extracted.empNo} | status: ${extracted.attendanceStatus} | verifyMode: ${extracted.currentVerifyMode} | devIp: ${extracted.deviceIp || 'N/A'} | callerIp: ${callerIp} ${evtInfo}`);

    const dispositivos = await getCachedDispositivos();
    let matchedDev = null;

    // 1. Buscar por IP local explícita reportada en el paquete
    const targetLocalIp = extracted.deviceIp ? String(extracted.deviceIp).trim() : null;
    if (targetLocalIp) {
      matchedDev = dispositivos.find(d => {
        const loc = (d.ip_local || '').trim();
        return loc && (loc === targetLocalIp || loc.includes(targetLocalIp) || targetLocalIp.includes(loc));
      });
    }

    // 2. Buscar si alguna IP local de la tabla dispositivos está contenida dentro del payload raw
    if (!matchedDev && rawStr) {
      matchedDev = dispositivos.find(d => {
        const loc = (d.ip_local || '').trim();
        return loc && loc.length >= 7 && rawStr.includes(loc);
      });
    }

    // 3. Si la conexión viene de una IP local directa (red local o VPN), comparar contra ip_local
    if (!matchedDev && callerIp) {
      matchedDev = dispositivos.find(d => {
        const loc = (d.ip_local || '').trim();
        return loc && (callerIp === loc || loc.includes(callerIp) || callerIp.includes(loc));
      });
    }

    // 4. Seguridad multi-sala: Si no coincide ninguna IP local específica, NO asignar ciegamente a dispositivos[0]
    // para evitar contaminar salas ajenas con marcajes de origen desconocido.
    if (!matchedDev) {
      console.log(`\x1b[33m[HIKVISION]\x1b[0m No se encontró dispositivo para IP ${callerIp}. Registrando sin sala asignada para evitar contaminación.`);
    } else {
      console.log(`\x1b[32m[HIKVISION]\x1b[0m Dispositivo matched: ${matchedDev.nombre} (sala: ${matchedDev.sala_nombre || matchedDev.sala_uuid})`);
    }

    const devNombre = matchedDev ? (matchedDev.nombre || `Biométrico (${matchedDev.ip_local || callerIp})`) : `Biométrico (${callerIp || 'IP desconocida'})`;
    const salaNombre = matchedDev ? (matchedDev.sala_nombre || null) : null;

    // Connection state tracking ONLY (Conectado / Desconectado)
    const now = Date.now();
    let state = deviceStateMap.get(callerIp);
    if (!state) {
      state = { lastSeen: now, isOnline: true, devNombre, salaNombre };
      deviceStateMap.set(callerIp, state);
    } else {
      state.devNombre = devNombre;
      state.salaNombre = salaNombre;
      if (!state.isOnline) {
        state.isOnline = true;
      }
      state.lastSeen = now;
    }

    const eventTimeStr = formatLocalDateTime(extracted.rawTime);

    let fotoBase64 = extracted.fotoBase64 || null;
    if (!fotoBase64 && rawBuf) {
      const startIdx = rawBuf.indexOf(JPEG_START);
      const endIdx = rawBuf.lastIndexOf(JPEG_END);
      if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
        fotoBase64 = rawBuf.subarray(startIdx, endIdx + 2).toString('base64');
      }
    }

    const payload = {
      dispositivo_uuid: matchedDev?.uuid || null,
      dispositivo_id: matchedDev?.uuid || null,
      dispositivo_nombre: devNombre,
      sala_uuid: matchedDev?.sala_uuid || null,
      sala_id: matchedDev?.sala_uuid || null,
      sala_nombre: salaNombre,
      timestamp: new Date().toISOString(),
      attlogs: [{
        employee_no: String(extracted.empNo),
        event_time: eventTimeStr,
        attendanceStatus: extracted.attendanceStatus,
        currentVerifyMode: extracted.currentVerifyMode,
        nombre: extracted.name || null,
        foto_base64: fotoBase64
      }]
    };

    const result = await syncAttlogsModel(payload);
    return reply.status(200).send({ status: "OK", statusCode: 1, statusString: "OK", ...result });
  } catch (err) {
    console.error('Error procesando Push en Backend:', err);
    return reply.status(200).send({ status: "OK", statusCode: 1, statusString: "OK" });
  }
}

export async function getConfiguracion(request, reply) {
  try {
    const config = await getConfiguracionModel();
    return reply.send({ success: true, data: config });
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getSystemVersion(request, reply) {
  try {
    const latestRes = await getLatestDescargasModel();
    const downloads = latestRes?.data || {};

    const winDescarga = downloads.windows || null;
    const androidDescarga = downloads.android || null;

    const winVersionNum = winDescarga?.version_num || 1;
    const androidVersionNum = androidDescarga?.version_num || 1;

    const versionData = {
      windows: {
        version_num: winVersionNum,
        version_str: `v${winVersionNum}`,
        archivo: winDescarga?.archivo || null,
        download_url: winDescarga?.archivo_url || (winDescarga?.archivo ? `/api/downloads/${winDescarga.archivo}` : null),
        peso: winDescarga?.peso || null,
        fecha: winDescarga?.fecha || null
      },
      android: {
        version_num: androidVersionNum,
        version_str: `v${androidVersionNum}`,
        archivo: androidDescarga?.archivo || null,
        download_url: androidDescarga?.archivo_url || (androidDescarga?.archivo ? `/api/downloads/${androidDescarga.archivo}` : null),
        peso: androidDescarga?.peso || null,
        fecha: androidDescarga?.fecha || null
      },
      version_windows: `v${winVersionNum}`,
      version_android: `v${androidVersionNum}`,
      url_descarga_windows: winDescarga?.archivo_url || '',
      url_descarga_android: androidDescarga?.archivo_url || '',
      updated_at: new Date().toISOString()
    };
    return reply.send({ success: true, data: versionData });
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function updateConfiguracion(request, reply) {
  try {
    const body = parseBody(request.body) || {};
    let dataToUpdate = body;
    if (body.clave && body.valor !== undefined) {
      dataToUpdate = { [body.clave]: body.valor };
    }

    const versionKeys = [
      'version_web', 'version_windows', 'version_android',
      'url_descarga_windows', 'url_descarga_android',
      'notas_version', 'forzar_actualizacion'
    ];
    const isVersionChange = Object.keys(dataToUpdate).some(k => versionKeys.includes(k));

    if (isVersionChange) {
      dataToUpdate.version_updated_at = new Date().toISOString();
    }

    const result = await updateConfiguracionModel(dataToUpdate);

    if (isVersionChange) {
      try {
        broadcastSystemVersionUpdate({
          version_web: result.version_web || '1.0.0',
          version_windows: result.version_windows || '1.0.0',
          version_android: result.version_android || '1.0.0',
          url_descarga_windows: result.url_descarga_windows || '',
          url_descarga_android: result.url_descarga_android || '',
          notas_version: result.notas_version || '',
          forzar_actualizacion: result.forzar_actualizacion === 'true' || result.forzar_actualizacion === true,
          updated_at: result.version_updated_at || new Date().toISOString()
        });
      } catch (wsErr) {
        console.warn('Error broadcasting version update:', wsErr);
      }
    }

    return reply.send({ success: true, message: 'Configuración actualizada exitosamente', data: result });
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getUserSalasMap(request, reply) {
  try {
    const data = await getUserSalasMapModel();
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function updateUserSalas(request, reply) {
  try {
    const { userId } = request.params;
    const body = parseBody(request.body);
    const result = await updateUserSalasModel(userId, body.salas || body);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getUserPermissionsMap(request, reply) {
  try {
    const data = await getUserPermissionsMapModel();
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function updateUserPermissions(request, reply) {
  try {
    const { userId } = request.params;
    const body = parseBody(request.body);
    const result = await updateUserPermissionsModel(userId, body.permissions || body);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}


// --- DEPARTAMENTOS ---
export async function getDepartamentosFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);

    const result = await getDepartamentosFilterOptionsModel({
      userSalaIds,
      salaIds,
      search: q.search
    });
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getDepartamentos(request, reply) {
  const result = await getDepartamentosModel(request.query);
  return reply.send(result);
}

export async function createDepartamento(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createDepartamentoModel(data);
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateDepartamento(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updateDepartamentoModel(id, data);
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteDepartamento(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteDepartamentoModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}


// --- JUEGOS (MESAS EN VIVO) ---
export async function getJuegosFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);

    const result = await getJuegosFilterOptionsModel({
      userSalaIds,
      salaIds,
      search: q.search
    });
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getJuegos(request, reply) {
  const result = await getJuegosModel(request.query);
  return reply.send(result);
}

export async function createJuego(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createJuegoModel(data);
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateJuego(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updateJuegoModel(id, data);
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteJuego(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteJuegoModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}


// --- MESAS (MESAS EN VIVO) ---
export async function getMesasFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);
    const juegoIds = parseIds(q.juego_ids);

    const result = await getMesasFilterOptionsModel({
      active: q.active,
      userSalaIds,
      salaIds,
      juegoIds,
      search: q.search
    });
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getMesas(request, reply) {
  const result = await getMesasModel(request.query);
  return reply.send(result);
}

export async function createMesa(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createMesaModel(data);
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateMesa(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updateMesaModel(id, data);
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// Soft delete: marcar como borrada (active = 0)
export async function deleteMesa(request, reply) {
  try {
    const { id } = request.params;
    const result = await softDeleteMesaModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// Restaurar mesa desde mesas borradas (active = 1)
export async function restoreMesa(request, reply) {
  try {
    const { id } = request.params;
    const result = await restoreMesaModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// Purgar definitivamente mesa
export async function purgeMesa(request, reply) {
  try {
    const { id } = request.params;
    const result = await purgeMesaModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}




// --- ÁREAS ---
export async function getAreasFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);
    const departamentoIds = parseIds(q.departamento_ids);

    const result = await getAreasFilterOptionsModel({
      userSalaIds,
      salaIds,
      departamentoIds,
      search: q.search
    });
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getAreas(request, reply) {
  const result = await getAreasModel(request.query);
  return reply.send(result);
}

export async function createArea(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createAreaModel(data);
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateArea(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updateAreaModel(id, data);
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteArea(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteAreaModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}


// --- CARGOS ---
export async function getCargosFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);
    const departamentoIds = parseIds(q.departamento_ids);
    const areaIds = parseIds(q.area_ids);

    const result = await getCargosFilterOptionsModel({
      userSalaIds,
      salaIds,
      departamentoIds,
      areaIds,
      search: q.search
    });
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getCargos(request, reply) {
  const result = await getCargosModel(request.query);
  return reply.send(result);
}

export async function createCargo(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createCargoModel(data);
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateCargo(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updateCargoModel(id, data);
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteCargo(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteCargoModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}


// --- EMPLEADOS ---
export async function getEmpleadosFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);
    const departamentoIds = parseIds(q.departamento_ids);
    const areaIds = parseIds(q.area_ids);
    const cargoIds = parseIds(q.cargo_ids);
    const sexo = parseStrings(q.sexo);

    const result = await getEmpleadosFilterOptionsModel({
      userSalaIds,
      salaIds,
      departamentoIds,
      areaIds,
      cargoIds,
      sexo,
      activo: q.activo ?? 'true',
      search: q.search
    });
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getEmpleados(request, reply) {
  const result = await getEmpleadosModel(request.query);
  return reply.send(result);
}

export async function checkEmpleadoCedula(request, reply) {
  try {
    const { cedula, excludeId, excludeUuid } = request.query || {};
    const targetExclude = excludeUuid || excludeId;
    const result = await checkEmpleadoCedulaModel(cedula, targetExclude);
    return reply.send({ success: true, ...result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getEmpleadoDispositivos(request, reply) {
  try {
    const { id } = request.params;
    const result = await getEmpleadoDispositivosModel(id);
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function createEmpleado(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createEmpleadoModel(data);
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateEmpleado(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updateEmpleadoModel(id, data);
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteEmpleado(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteEmpleadoModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}


// --- PLANTILLAS HORARIOS ---
export async function getPlantillasHorariosFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);
    const tipo = parseStrings(q.tipo);

    const result = await getPlantillasHorariosFilterOptionsModel({
      userSalaIds,
      salaIds,
      tipo,
      search: q.search
    });
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getPlantillasHorarios(request, reply) {
  try {
    const result = await getPlantillasHorariosModel(request.query || {});
    return reply.send(result);
  } catch (err) {
    console.error('Error in getPlantillasHorarios:', err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function createPlantillaHorario(request, reply) {
  try {
    const body = parseBody(request.body);
    const result = await createPlantillaHorarioModel(body);
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    console.error('Error in createPlantillaHorario:', err);
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updatePlantillaHorario(request, reply) {
  try {
    const { id } = request.params;
    const body = parseBody(request.body);
    const result = await updatePlantillaHorarioModel(id, body);
    return reply.send({ success: true, data: result });
  } catch (err) {
    console.error('Error in updatePlantillaHorario:', err);
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deletePlantillaHorario(request, reply) {
  try {
    const { id } = request.params;
    const result = await deletePlantillaHorarioModel(id);
    return reply.send(result);
  } catch (err) {
    console.error('Error in deletePlantillaHorario:', err);
    return reply.status(400).send({ success: false, error: err.message });
  }
}



export async function getDepartamentosCiclos(request, reply) {
  try {
    const res = await getDepartamentosCiclosModel(request.query || {});
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getDepartamentosCiclosFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);

    const res = await getDepartamentosCiclosFilterOptionsModel({
      userSalaIds,
      salaIds,
      search: q.search
    });
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getDepartamentoEmpleadosCiclos(request, reply) {
  try {
    const { deptId } = request.params;
    const search = request.query?.search || '';
    const res = await getDepartamentoEmpleadosCiclosModel(deptId, search);
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function updateDepartamentoEmpleadosCiclos(request, reply) {
  try {
    const { deptId } = request.params;
    const payload = request.body || {};
    const res = await updateDepartamentoEmpleadosCiclosModel(deptId, payload);
    return reply.send(res);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// ==========================================
// 📅 CONTROLADORES DE FERIADOS / CALENDARIO
// ==========================================

export async function getFeriados(request, reply) {
  try {
    const res = await getFeriadosModel(request.query);
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getFeriadosFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);
    const res = await getFeriadosFilterOptionsModel({
      userSalaIds,
      salaIds,
      search: q.search
    });
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function createFeriado(request, reply) {
  try {
    const data = request.body || {};
    if (!data.nombre || !data.nombre.trim()) {
      return reply.status(400).send({ success: false, error: 'El nombre es obligatorio' });
    }
    if (!data.sala_id) {
      return reply.status(400).send({ success: false, error: 'La sala es obligatoria' });
    }
    const res = await createFeriadoModel(data);
    return reply.status(201).send({ success: true, data: res });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateFeriado(request, reply) {
  try {
    const { id } = request.params;
    const data = request.body || {};
    const res = await updateFeriadoModel(id, data);
    return reply.send({ success: true, data: res });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteFeriado(request, reply) {
  try {
    const { id } = request.params;
    const res = await deleteFeriadoModel(id);
    if (!res.success) {
      return reply.status(409).send(res);
    }
    return reply.send(res);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getCumpleanos(request, reply) {
  try {
    const data = await getCumpleanosModel(request.query);
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getCarnets(request, reply) {
  try {
    const data = await getCarnetsModel(request.query);
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

// ==========================================
// 📊 CONTROLADORES DE CORTES HISTÓRICOS
// ==========================================

export async function getCortes(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);

    const res = await getCortesModel({
      page: q.page,
      limit: q.limit,
      search: q.search,
      sortBy: q.sortBy || q.sort_by,
      sortDir: q.sortDir || q.sort_order,
      userSalaIds,
      salaIds
    });
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getCorteById(request, reply) {
  try {
    const { id } = request.params;
    const res = await getCorteByIdModel(id);
    if (!res.success) {
      return reply.status(404).send(res);
    }
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function createCorte(request, reply) {
  try {
    const body = request.body || {};
    if (!body.fecha_desde || !body.fecha_hasta) {
      return reply.status(400).send({ success: false, error: 'Las fechas desde y hasta son obligatorias' });
    }

    const res = await createCorteModel(body);
    return reply.status(201).send(res);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteCorte(request, reply) {
  try {
    const { id } = request.params;
    const res = await deleteCorteModel(id);
    return reply.send(res);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getCortesFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const res = await getCortesFilterOptionsModel({ userSalaIds });
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getDescargas(request, reply) {
  try {
    const res = await getDescargasModel();
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getLatestDescargas(request, reply) {
  try {
    const res = await getLatestDescargasModel();
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function uploadDescarga(request, reply) {
  try {
    const body = request.body || {};
    if (!body.fileBase64 || !body.filename) {
      return reply.status(400).send({ success: false, error: 'Debe proporcionar archivo y nombre' });
    }
    const res = await createDescargaUploadModel(body);
    if (res?.success && res?.data) {
      try {
        broadcastMasterSync('descargas', 'INSERT', res.data);
        broadcastSystemVersionUpdate({
          platform: res.data.plataforma,
          version: res.data.version_num,
          version_str: res.data.version_str || `v${res.data.version_num}`,
          filename: res.data.archivo,
          download_url: res.data.archivo_url || `/api/downloads/${res.data.archivo}`,
          peso: res.data.peso,
          fecha: res.data.fecha
        });
      } catch (wsErr) {
        console.warn('Error broadcasting descarga version update:', wsErr?.message || wsErr);
      }
    }
    return reply.status(201).send(res);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteDescarga(request, reply) {
  try {
    const { id } = request.params;
    const res = await deleteDescargaModel(id);
    if (res?.success) {
      try {
        broadcastMasterSync('descargas', 'DELETE', { id, uuid: id });
        const latest = await getLatestDescargasModel();
        broadcastSystemVersionUpdate({
          action: 'DELETED',
          latest: latest?.data
        });
      } catch (e) {}
    }
    return reply.send(res);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// =========================================================================
// 🎰 CONTROLADORES DE CONFIGURACIÓN DE MÁQUINAS (CONF.M: MAQUINAS)
// =========================================================================

function buildCrudControllers(getModel, createModel, updateModel, deleteModel) {
  return {
    get: async function(request, reply) {
      const result = await getModel(request.query);
      return reply.send(result);
    },
    create: async function(request, reply) {
      try {
        const data = parseBody(request.body);
        const result = await createModel(data);
        return reply.status(201).send({ success: true, data: result });
      } catch (err) {
        return reply.status(400).send({ success: false, error: err.message });
      }
    },
    update: async function(request, reply) {
      try {
        const { id } = request.params;
        const data = parseBody(request.body);
        const result = await updateModel(id, data);
        return reply.send({ success: true, data: result });
      } catch (err) {
        return reply.status(400).send({ success: false, error: err.message });
      }
    },
    delete: async function(request, reply) {
      try {
        const { id } = request.params;
        const result = await deleteModel(id);
        return reply.send(result);
      } catch (err) {
        return reply.status(400).send({ success: false, error: err.message });
      }
    }
  };
}

// 1. Estados
const estadosCtrl = buildCrudControllers(getEstadosModel, createEstadoModel, updateEstadoModel, deleteEstadoModel);
export const getEstados = estadosCtrl.get;
export const createEstado = estadosCtrl.create;
export const updateEstado = estadosCtrl.update;
export const deleteEstado = estadosCtrl.delete;

// 2. Sociedades
const sociedadesCtrl = buildCrudControllers(getSociedadesModel, createSociedadModel, updateSociedadModel, deleteSociedadModel);
export const getSociedades = sociedadesCtrl.get;
export const createSociedad = sociedadesCtrl.create;
export const updateSociedad = sociedadesCtrl.update;
export const deleteSociedad = sociedadesCtrl.delete;

// 3. Valores
const valoresCtrl = buildCrudControllers(getValoresModel, createValorModel, updateValorModel, deleteValorModel);
export const getValores = valoresCtrl.get;
export const createValor = valoresCtrl.create;
export const updateValor = valoresCtrl.update;
export const deleteValor = valoresCtrl.delete;

// 4. Juegos Máquinas
const juegosMaquinasCtrl = buildCrudControllers(getJuegosMaquinasModel, createJuegoMaquinaModel, updateJuegoMaquinaModel, deleteJuegoMaquinaModel);
export const getJuegosMaquinas = juegosMaquinasCtrl.get;
export const createJuegoMaquina = juegosMaquinasCtrl.create;
export const updateJuegoMaquina = juegosMaquinasCtrl.update;
export const deleteJuegoMaquina = juegosMaquinasCtrl.delete;

// 5. Marcas
const marcasCtrl = buildCrudControllers(getMarcasModel, createMarcaModel, updateMarcaModel, deleteMarcaModel);
export const getMarcas = marcasCtrl.get;
export const createMarca = marcasCtrl.create;
export const updateMarca = marcasCtrl.update;
export const deleteMarca = marcasCtrl.delete;

// 6. Modelos
const modelosCtrl = buildCrudControllers(getModelosModel, createModeloModel, updateModeloModel, deleteModeloModel);
export const getModelos = modelosCtrl.get;
export const createModelo = modelosCtrl.create;
export const updateModelo = modelosCtrl.update;
export const deleteModelo = modelosCtrl.delete;

export async function getModelosFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const res = await getModelosFilterOptionsModel({
      marcaIds: parseIds(q.marca_ids),
      search: q.search || ''
    });
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

// 7. Tipos
const tiposCtrl = buildCrudControllers(getTiposModel, createTipoModel, updateTipoModel, deleteTipoModel);
export const getTipos = tiposCtrl.get;
export const createTipo = tiposCtrl.create;
export const updateTipo = tiposCtrl.update;
export const deleteTipo = tiposCtrl.delete;

// 8. Modos
const modosCtrl = buildCrudControllers(getModosModel, createModoModel, updateModoModel, deleteModoModel);
export const getModos = modosCtrl.get;
export const createModo = modosCtrl.create;
export const updateModo = modosCtrl.update;
export const deleteModo = modosCtrl.delete;

// 9. Legal
const legalCtrl = buildCrudControllers(getLegalModel, createLegalModel, updateLegalModel, deleteLegalModel);
export const getLegal = legalCtrl.get;
export const createLegal = legalCtrl.create;
export const updateLegal = legalCtrl.update;
export const deleteLegal = legalCtrl.delete;

// 10. Excepciones
const excepcionesCtrl = buildCrudControllers(getExcepcionesModel, createExcepcionModel, updateExcepcionModel, deleteExcepcionModel);
export const getExcepciones = excepcionesCtrl.get;
export const createExcepcion = excepcionesCtrl.create;
export const updateExcepcion = excepcionesCtrl.update;
export const deleteExcepcion = excepcionesCtrl.delete;

// 11. Fechas Patrias
const fechasPatriasCtrl = buildCrudControllers(getFechasPatriasModel, createFechaPatriaModel, updateFechaPatriaModel, deleteFechaPatriaModel);
export const getFechasPatrias = fechasPatriasCtrl.get;
export const createFechaPatria = fechasPatriasCtrl.create;
export const updateFechaPatria = fechasPatriasCtrl.update;
export const deleteFechaPatria = fechasPatriasCtrl.delete;

// 12. Máquinas
export async function getMaquinas(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = q.user_sala_ids !== undefined ? parseIds(q.user_sala_ids) : undefined;
    const salaIds = q.sala_ids !== undefined ? parseIds(q.sala_ids) : undefined;
    const grupoIds = (q.grupo_ids || q.grupo_sala_ids) !== undefined ? parseIds(q.grupo_ids || q.grupo_sala_ids) : undefined;
    const marcaIds = q.marca_ids !== undefined ? parseIds(q.marca_ids) : undefined;
    const modeloIds = q.modelo_ids !== undefined ? parseIds(q.modelo_ids) : undefined;
    const juegoIds = q.juego_ids !== undefined ? parseIds(q.juego_ids) : undefined;
    const estadoIds = q.estado_ids !== undefined ? parseIds(q.estado_ids) : undefined;
    const sociedadIds = q.sociedad_ids !== undefined ? parseIds(q.sociedad_ids) : undefined;
    const valorIds = q.valor_ids !== undefined ? parseIds(q.valor_ids) : undefined;
    const tipoIds = q.tipo_ids !== undefined ? parseIds(q.tipo_ids) : undefined;
    const modoIds = q.modo_ids !== undefined ? parseIds(q.modo_ids) : undefined;
    const legalIds = q.legal_ids !== undefined ? parseIds(q.legal_ids) : undefined;
    const rangoIds = (q.rango_ids || q.rango_uuids || q.rangos) !== undefined ? parseIds(q.rango_ids || q.rango_uuids || q.rangos) : undefined;

    const res = await getMaquinasModel({
      page: q.page,
      limit: q.limit,
      search: q.search,
      searchNombre: q.search_nombre || q.searchNombre,
      searchSerial: q.search_serial || q.searchSerial,
      sortBy: q.sortBy || q.sort_by,
      sortDir: q.sortDir || q.sort_order,
      maquinas_reportes: q.maquinas_reportes || q.masquinas_reportes || q.reporte_uuid || q.reporte,
      userSalaIds,
      salaIds,
      grupoIds,
      marcaIds,
      modeloIds,
      juegoIds,
      estadoIds,
      sociedadIds,
      valorIds,
      tipoIds,
      modoIds,
      legalIds,
      rangoIds
    });
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getMaquinasFilterOptions(request, reply) {
  try {
    const q = request.query || {};

    const res = await getMaquinasFilterOptionsModel({
      maquinas_reportes: q.maquinas_reportes || q.masquinas_reportes || q.reporte_uuid || q.reporte,
      userSalaIds: q.user_sala_ids !== undefined ? parseIds(q.user_sala_ids) : undefined,
      salaIds: q.sala_ids !== undefined ? parseIds(q.sala_ids) : undefined,
      grupoIds: (q.grupo_ids || q.grupo_sala_ids) !== undefined ? parseIds(q.grupo_ids || q.grupo_sala_ids) : undefined,
      marcaIds: q.marca_ids !== undefined ? parseIds(q.marca_ids) : undefined,
      modeloIds: q.modelo_ids !== undefined ? parseIds(q.modelo_ids) : undefined,
      juegoIds: q.juego_ids !== undefined ? parseIds(q.juego_ids) : undefined,
      estadoIds: q.estado_ids !== undefined ? parseIds(q.estado_ids) : undefined,
      sociedadIds: q.sociedad_ids !== undefined ? parseIds(q.sociedad_ids) : undefined,
      valorIds: q.valor_ids !== undefined ? parseIds(q.valor_ids) : undefined,
      tipoIds: q.tipo_ids !== undefined ? parseIds(q.tipo_ids) : undefined,
      modoIds: q.modo_ids !== undefined ? parseIds(q.modo_ids) : undefined,
      legalIds: q.legal_ids !== undefined ? parseIds(q.legal_ids) : undefined,
      rangoIds: (q.rango_ids || q.rango_uuids || q.rangos) !== undefined ? parseIds(q.rango_ids || q.rango_uuids || q.rangos) : undefined,
      searchNombre: q.search_nombre || q.searchNombre || '',
      searchSerial: q.search_serial || q.searchSerial || '',
      search: q.search || ''
    });
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getMaquinaById(request, reply) {
  try {
    const { id } = request.params;
    const item = await getMaquinaByIdModel(id);
    if (!item) return reply.status(404).send({ success: false, error: 'Máquina no encontrada' });
    return reply.send({ success: true, data: item });
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function createMaquina(request, reply) {
  try {
    const item = await createMaquinaModel(request.body);
    return reply.send({ success: true, data: item });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function createMaquinasBatch(request, reply) {
  try {
    const body = parseBody(request.body);
    const list = Array.isArray(body) ? body : (Array.isArray(body?.maquinas) ? body.maquinas : [body]);
    const result = await createMaquinasBatchModel(list);
    for (const item of (result.data || [])) {
      try { broadcastMasterSync('maquinas', 'create', item); } catch (e) {}
    }
    return reply.status(201).send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateMaquina(request, reply) {
  try {
    const { id } = request.params;
    const item = await updateMaquinaModel(id, request.body);
    if (!item) return reply.status(404).send({ success: false, error: 'Máquina no encontrada' });
    return reply.send({ success: true, data: item });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteMaquina(request, reply) {
  try {
    const { id } = request.params;
    const res = await deleteMaquinaModel(id);
    return reply.send(res);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function saveMaquinasReporte(request, reply) {
  try {
    const { subtipo, filtros } = request.body || {};
    const result = await saveMaquinasReporteModel({ subtipo, filtros });
    return reply.send({ success: true, data: result });
  } catch (err) {
    console.error('Error en saveMaquinasReporte controller:', err);
    return reply.status(500).send({ success: false, error: err.message || 'Error al guardar reporte de máquinas' });
  }
}

export async function getMaquinasReporte(request, reply) {
  try {
    const { id, uuid } = request.params || {};
    const targetUuid = id || uuid;
    const result = await getMaquinasReporteByUuidModel(targetUuid);
    if (!result) {
      return reply.status(404).send({ success: false, error: 'Reporte de máquinas no encontrado' });
    }
    return reply.send({ success: true, data: result });
  } catch (err) {
    console.error('Error en getMaquinasReporte controller:', err);
    return reply.status(500).send({ success: false, error: err.message || 'Error al consultar reporte de máquinas' });
  }
}

// =========================================================================
// 🔑 CONTROLADORES DE LLAVES (CECOM: ACTIVAS Y BORRADAS)
// =========================================================================

export async function getLlavesFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);

    const result = await getLlavesFilterOptionsModel({
      active: q.active,
      userSalaIds,
      salaIds,
      search: q.search
    });
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getLlaves(request, reply) {
  const result = await getLlavesModel(request.query);
  return reply.send(result);
}

export async function createLlave(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createLlaveModel(data);
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateLlave(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updateLlaveModel(id, data);
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// Soft delete: marcar como borrada (active = 0)
export async function deleteLlave(request, reply) {
  try {
    const { id } = request.params;
    const result = await softDeleteLlaveModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// Restaurar llave desde llaves borradas (active = 1)
export async function restoreLlave(request, reply) {
  try {
    const { id } = request.params;
    const result = await restoreLlaveModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// Purgar definitivamente llave
export async function purgeLlave(request, reply) {
  try {
    const { id } = request.params;
    const result = await purgeLlaveModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// =========================================================================
// 📖 CONTROLADORES DE LIBROS (CECOM: LIBRO)
// =========================================================================

export async function getLibrosFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);

    const result = await getLibrosFilterOptionsModel({
      userSalaIds,
      salaIds,
      search: q.search
    });
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getLibros(request, reply) {
  const result = await getLibrosModel(request.query);
  return reply.send(result);
}

export async function getLibroById(request, reply) {
  try {
    const { id } = request.params;
    const result = await getLibroByIdModel(id);
    if (!result.success) {
      return reply.status(404).send(result);
    }
    return reply.send(result);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function createLibro(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createLibroModel(data);
    try { broadcastLibroUpdate({ libroId: result?.uuid || result?.id, modulo: 'libro', action: 'create', data: result }); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateLibro(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updateLibroModel(id, data);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'libro', action: 'update', data: result }); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteLibro(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteLibroModel(id);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'libro', action: 'delete', data: { id } }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// =========================================================================
// 🎱 CONTROLADORES DE LIBROS BINGO (BINGO: OPERACION)
// =========================================================================

export async function getLibrosBingoFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);

    const result = await getLibrosBingoFilterOptionsModel({
      userSalaIds,
      salaIds,
      search: q.search
    });
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getLibrosBingo(request, reply) {
  try {
    const result = await getLibrosBingoModel(request.query);
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getLibroBingoById(request, reply) {
  try {
    const { id } = request.params;
    const result = await getLibroBingoByIdModel(id);
    if (!result.success) {
      return reply.status(404).send(result);
    }
    return reply.send(result);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function createLibroBingo(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createLibroBingoModel(data);
    try { broadcastLibroUpdate({ libroId: result?.uuid || result?.id, modulo: 'libro_bingo', action: 'create', data: result }); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateLibroBingo(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updateLibroBingoModel(id, data);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'libro_bingo', action: 'update', data: result }); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteLibroBingo(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteLibroBingoModel(id);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'libro_bingo', action: 'delete', data: { id } }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// =========================================================================
// ⚙️ CONTROLADORES DE CONFIGURACIÓN BINGO (RANGOS BINGO & VALORES CARTONES)
// =========================================================================

export async function getRangosBingo(request, reply) {
  try {
    const result = await getRangosBingoModel(request.query || {});
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function createRangoBingo(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createRangoBingoModel(data);
    try { broadcastMasterSync('rangos_bingo', 'create', result); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateRangoBingo(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updateRangoBingoModel(id, data);
    try { broadcastMasterSync('rangos_bingo', 'update', result); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteRangoBingo(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteRangoBingoModel(id);
    try { broadcastMasterSync('rangos_bingo', 'delete', { id }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getValoresCartones(request, reply) {
  try {
    const result = await getValoresCartonesModel(request.query || {});
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function createValorCarton(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createValorCartonModel(data);
    try { broadcastMasterSync('valores_cartones', 'create', result); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateValorCarton(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updateValorCartonModel(id, data);
    try { broadcastMasterSync('valores_cartones', 'update', result); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteValorCarton(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteValorCartonModel(id);
    try { broadcastMasterSync('valores_cartones', 'delete', { id }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getPreciosBingo(request, reply) {
  try {
    const result = await getPreciosBingoModel(request.query || {});
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function createPrecioBingo(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createPrecioBingoModel(data);
    try { broadcastMasterSync('precios_bingo', 'create', result); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updatePrecioBingo(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updatePrecioBingoModel(id, data);
    try { broadcastMasterSync('precios_bingo', 'update', result); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deletePrecioBingo(request, reply) {
  try {
    const { id } = request.params;
    const result = await deletePrecioBingoModel(id);
    try { broadcastMasterSync('precios_bingo', 'delete', { id }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getConfiguracionBingo(request, reply) {
  try {
    const result = await getConfiguracionBingoModel(request.query || {});
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function saveConfiguracionBingo(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await upsertConfiguracionBingoModel(data);
    try { broadcastMasterSync('configuracion_bingo', 'update', result); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getLongitudesSeriesBingo(request, reply) {
  try {
    const result = await getLongitudesSeriesBingoModel(request.query || {});
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function createLongitudSerieBingo(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createLongitudSerieBingoModel(data);
    try { broadcastMasterSync('longitudes_series_bingo', 'create', result); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateLongitudSerieBingo(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updateLongitudSerieBingoModel(id, data);
    try { broadcastMasterSync('longitudes_series_bingo', 'update', result); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteLongitudSerieBingo(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteLongitudSerieBingoModel(id);
    try { broadcastMasterSync('longitudes_series_bingo', 'delete', { id }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// =========================================================================
// 🎱 SUBE Y BAJA LIBRO BINGO (BINGO: OPERACION)
// =========================================================================

export async function getSubeYBajaLibroBingo(request, reply) {
  try {
    const { id } = request.params;
    const data = await getSubeYBajaLibroBingoModel(id);
    return reply.send({ success: true, data });
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function createSubeYBajaLibroBingo(request, reply) {
  try {
    const { id } = request.params;
    const body = parseBody(request.body);
    const result = await createSubeYBajaLibroBingoModel({ ...body, libro_bingo_uuid: id });
    try { broadcastLibroUpdate({ libroId: id, modulo: 'sube_y_baja_bingo', action: 'create', data: result }); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateSubeYBajaLibroBingo(request, reply) {
  try {
    const { id, rowId } = request.params;
    const body = parseBody(request.body);
    const result = await updateSubeYBajaLibroBingoModel(rowId, id, body);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'sube_y_baja_bingo', action: 'update', data: result }); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteSubeYBajaLibroBingo(request, reply) {
  try {
    const { id, rowId } = request.params;
    const result = await deleteSubeYBajaLibroBingoModel(rowId);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'sube_y_baja_bingo', action: 'delete', data: { id: rowId } }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// --- DROP DE MESAS ---
export async function getLibroDropMesas(request, reply) {
  try {
    const { id } = request.params;
    const data = await getLibroDropMesasModel(id, request.query?.multisala_uuid);
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function createLibroDropMesa(request, reply) {
  try {
    const { id } = request.params;
    const body = parseBody(request.body);
    const data = { ...body, libro_id: id, multisala_uuid: body.multisala_uuid || request.query?.multisala_uuid };
    const result = await createLibroDropMesaModel(data);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'drop_mesas', action: 'create', data: result }); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteLibroDropMesa(request, reply) {
  try {
    const { id, dropId } = request.params;
    const result = await deleteLibroDropMesaModel(dropId, id);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'drop_mesas', action: 'delete', data: { dropId } }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// --- CONTEO DE MÁQUINAS (CECOM: LIBRO CONTEO MÁQUINAS) ---
export async function getLibroConteoMaquinas(request, reply) {
  try {
    const { id } = request.params;
    const data = await getLibroConteoMaquinasModel(id, request.query?.multisala_uuid);
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function createLibroConteoMaquina(request, reply) {
  try {
    const { id } = request.params;
    const body = parseBody(request.body);
    const data = { ...body, libro_id: id, multisala_uuid: body.multisala_uuid || request.query?.multisala_uuid };
    const result = await createLibroConteoMaquinaModel(data);
    try { broadcastMasterSync('libro_conteo_maquinas', 'create', result); } catch (e) {}
    try { broadcastLibroUpdate({ libroId: id, modulo: 'conteo_maquinas', action: 'create', data: result }); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateLibroConteoMaquina(request, reply) {
  try {
    const { id, conteoId } = request.params;
    const body = parseBody(request.body);
    const result = await updateLibroConteoMaquinaModel(conteoId, id, body);
    try { broadcastMasterSync('libro_conteo_maquinas', 'update', result); } catch (e) {}
    try { broadcastLibroUpdate({ libroId: id, modulo: 'conteo_maquinas', action: 'update', data: result }); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteLibroConteoMaquina(request, reply) {
  try {
    const { id, conteoId } = request.params;
    const result = await deleteLibroConteoMaquinaModel(conteoId, id);
    try { broadcastMasterSync('libro_conteo_maquinas', 'delete', { id: conteoId, uuid: conteoId, libro_id: id }); } catch (e) {}
    try { broadcastLibroUpdate({ libroId: id, modulo: 'conteo_maquinas', action: 'delete', data: { conteoId } }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// --- ARQUEO DE FICHAS (CECOM: LIBRO ARQUEO FICHAS) ---
export async function getLibroArqueoFichas(request, reply) {
  try {
    const { id } = request.params;
    const data = await getLibroArqueoFichasModel(id, request.query?.multisala_uuid);
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function createOrUpdateLibroArqueoFicha(request, reply) {
  try {
    const { id } = request.params;
    const body = parseBody(request.body);
    const data = { ...body, libro_id: id, multisala_uuid: body.multisala_uuid || request.query?.multisala_uuid };
    const result = await createOrUpdateLibroArqueoFichaModel(data);
    try { broadcastMasterSync('libro_arqueo_fichas', 'save', result); } catch (e) {}
    try { broadcastLibroUpdate({ libroId: id, modulo: 'arqueo_fichas', action: 'save', data: result }); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteLibroArqueoFicha(request, reply) {
  try {
    const { id, targetId } = request.params;
    const result = await deleteLibroArqueoFichaModel(targetId, id);
    try { broadcastMasterSync('libro_arqueo_fichas', 'delete', { id: targetId, uuid: targetId, libro_id: id }); } catch (e) {}
    try { broadcastLibroUpdate({ libroId: id, modulo: 'arqueo_fichas', action: 'delete', data: { targetId } }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// --- CONTROL DE LLAVES (CECOM: LIBRO CONTROL DE LLAVES) ---
export async function getLibroControlLlaves(request, reply) {
  try {
    const { id } = request.params;
    const data = await getLibroControlLlavesModel(id, request.query?.multisala_uuid);
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function createLibroControlLlaves(request, reply) {
  try {
    const { id } = request.params;
    const body = parseBody(request.body);
    const data = { ...body, libro_id: id, multisala_uuid: body.multisala_uuid || request.query?.multisala_uuid };
    const result = await createLibroControlLlavesModel(data);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'control_llaves', action: 'create', data: result }); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateLibroControlLlavesHoras(request, reply) {
  try {
    const { id, controlId } = request.params;
    const body = parseBody(request.body);
    const result = await updateLibroControlLlavesHorasModel(controlId, id, body);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'control_llaves', action: 'update', data: result }); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteLibroControlLlaves(request, reply) {
  try {
    const { id, controlId } = request.params;
    const result = await deleteLibroControlLlavesModel(controlId, id);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'control_llaves', action: 'delete', data: { controlId } }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// --- INCIDENCIAS GENERALES (CECOM: LIBRO INCIDENCIAS GENERALES) ---
export async function getLibroIncidenciasGenerales(request, reply) {
  try {
    const { id } = request.params;
    const data = await getLibroIncidenciasGeneralesModel(id, request.query?.multisala_uuid);
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function createLibroIncidenciaGeneral(request, reply) {
  try {
    const { id } = request.params;
    const body = parseBody(request.body);
    const data = { ...body, libro_id: id, multisala_uuid: body.multisala_uuid || request.query?.multisala_uuid };
    const result = await createLibroIncidenciaGeneralModel(data);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'incidencias', action: 'create', data: result }); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateLibroIncidenciaGeneralHora(request, reply) {
  try {
    const { id, incidenciaId } = request.params;
    const body = parseBody(request.body);
    const result = await updateLibroIncidenciaGeneralHoraModel(incidenciaId, id, body);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'incidencias', action: 'update', data: result }); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export const updateLibroIncidenciaGeneral = updateLibroIncidenciaGeneralHora;

export async function deleteLibroIncidenciaGeneral(request, reply) {
  try {
    const { id, incidenciaId } = request.params;
    const result = await deleteLibroIncidenciaGeneralModel(incidenciaId, id);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'incidencias', action: 'delete', data: { incidenciaId } }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// --- Control de Clientes (CECOM: Libro Control de Clientes) ---
export async function getLibroControlClientes(request, reply) {
  try {
    const { id } = request.params;
    const data = await getLibroControlClientesModel(id, request.query?.multisala_uuid);
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getClientesSugerencias(request, reply) {
  try {
    const query = request.query?.q || '';
    const libroId = request.params?.id || request.query?.libro_id || null;
    const salaId = request.query?.sala_id || null;
    const data = await getClientesSugerenciasModel(query, { libroId, salaId });
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function createLibroControlCliente(request, reply) {
  try {
    const { id } = request.params;
    const body = parseBody(request.body);
    const data = { ...body, libro_id: id, multisala_uuid: body.multisala_uuid || request.query?.multisala_uuid };
    const result = await createLibroControlClienteModel(data);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'control_clientes', action: 'create', data: result }); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateLibroControlCliente(request, reply) {
  try {
    const { id, controlId } = request.params;
    const body = parseBody(request.body);
    const result = await updateLibroControlClienteModel(controlId, id, body);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'control_clientes', action: 'update', data: result }); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteLibroControlCliente(request, reply) {
  try {
    const { id, controlId } = request.params;
    const result = await deleteLibroControlClienteModel(controlId, id);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'control_clientes', action: 'delete', data: { controlId } }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// --- DATOS OPERATIVOS DEL LIBRO (CECOM: LIBRO DATOS) ---
export async function getLibroDatos(request, reply) {
  try {
    const { id } = request.params;
    const data = await getLibroDatosModel(id, request.query?.multisala_uuid);
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function saveLibroDatos(request, reply) {
  try {
    const { id } = request.params;
    const body = parseBody(request.body);
    const result = await saveLibroDatosModel(id, body, request.query?.multisala_uuid);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'datos', action: 'save', data: result }); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// --- NOVEDADES DE MESAS (CECOM: LIBRO NOVEDADES MESAS) ---
export async function getLibroNovedadesMesas(request, reply) {
  try {
    const { id } = request.params;
    const data = await getLibroNovedadesMesasModel(id, request.query?.multisala_uuid);
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function saveLibroNovedadesMesa(request, reply) {
  try {
    const { id } = request.params;
    const body = parseBody(request.body);
    const result = await saveLibroNovedadesMesaModel(id, body, request.query?.multisala_uuid);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'novedades_mesas', action: 'save', data: result }); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteLibroNovedadesMesa(request, reply) {
  try {
    const { id, recordId } = request.params;
    const result = await deleteLibroNovedadesMesaModel(recordId);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'novedades_mesas', action: 'delete', data: { recordId } }); } catch (e) {}
    return reply.send({ success: true, ...result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// --- RESUMEN Y REPORTE CONSOLIDADO (TABLA libro_reporte - CECOM) ---
export async function getLibroResumen(request, reply) {
  try {
    const { id } = request.params;
    const data = await getLibroResumenModel(id);
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function getLibroReporte(request, reply) {
  try {
    const { id } = request.params;
    const auto = request.query?.auto === 'true';
    const result = await getLibroReporteModel(id, auto);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function saveLibroReporte(request, reply) {
  try {
    const { id } = request.params;
    const result = await saveLibroReporteModel(id);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'resumen', action: 'save', data: result }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// ==========================================
// 🏷️ TIPO CLIENTES (CONFIGURACIÓN)
// ==========================================
const tipoClientesCtrl = buildCrudControllers(getTipoClientesModel, createTipoClienteModel, updateTipoClienteModel, deleteTipoClienteModel);
export const getTipoClientes = tipoClientesCtrl.get;
export const createTipoCliente = tipoClientesCtrl.create;
export const updateTipoCliente = tipoClientesCtrl.update;
export const deleteTipoCliente = tipoClientesCtrl.delete;

// ==========================================
// 💳 MÉTODOS DE PAGO (CONFIGURACIÓN)
// ==========================================
const metodosPagoCtrl = buildCrudControllers(getMetodosPagoModel, createMetodoPagoModel, updateMetodoPagoModel, deleteMetodoPagoModel);
export const getMetodosPago = metodosPagoCtrl.get;
export const createMetodoPago = metodosPagoCtrl.create;
export const updateMetodoPago = metodosPagoCtrl.update;
export const deleteMetodoPago = metodosPagoCtrl.delete;

// ==========================================
// ⚠️ TIPOS DE INCIDENCIA (CONF.M: CECOM)
// ==========================================
const tipoIncidenciasCtrl = buildCrudControllers(getTipoIncidenciasModel, createTipoIncidenciaModel, updateTipoIncidenciaModel, deleteTipoIncidenciaModel);
export const getTipoIncidencias = tipoIncidenciasCtrl.get;
export const createTipoIncidencia = tipoIncidenciasCtrl.create;
export const updateTipoIncidencia = tipoIncidenciasCtrl.update;
export const deleteTipoIncidencia = tipoIncidenciasCtrl.delete;

// ==========================================
// 👥 CLIENTES (CECOM)
// ==========================================
export async function getClientesFilterOptions(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids);
    const salaIds = parseIds(q.sala_ids);
    const tipoClienteIds = parseIds(q.tipo_cliente_ids);

    const result = await getClientesFilterOptionsModel({
      userSalaIds,
      salaIds,
      tipoClienteIds,
      search: q.search
    });
    return reply.send(result);
  } catch (err) {
    request.log.error(err);
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function getClientes(request, reply) {
  try {
    const result = await getClientesModel(request.query);
    return reply.send(result);
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

export async function createCliente(request, reply) {
  try {
    const data = parseBody(request.body);
    const result = await createClienteModel(data);
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateCliente(request, reply) {
  try {
    const { id } = request.params;
    const data = parseBody(request.body);
    const result = await updateClienteModel(id, data);
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteCliente(request, reply) {
  try {
    const { id } = request.params;
    const result = await deleteClienteModel(id);
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

// ==========================================
// 🏅 RANGOS (CONF.M: MAQUINAS)
// ==========================================
const rangosCtrl = buildCrudControllers(getRangosModel, createRangoModel, updateRangoModel, deleteRangoModel);
export const getRangos = rangosCtrl.get;
export const createRango = rangosCtrl.create;
export const updateRango = rangosCtrl.update;
export const deleteRango = rangosCtrl.delete;

// ==========================================
// 💰 APORTES DE LIBRO (CECOM: LIBRO APORTES)
// ==========================================
export async function getLibroAportes(request, reply) {
  try {
    const { id } = request.params;
    const data = await getLibroAportesModel(id, request.query?.multisala_uuid);
    return reply.send({ success: true, data });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function createLibroAporte(request, reply) {
  try {
    const { id } = request.params;
    const body = parseBody(request.body);
    const data = { ...body, libro_id: id, multisala_uuid: body.multisala_uuid || request.query?.multisala_uuid };
    const result = await createLibroAporteModel(data);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'aportes', action: 'create', data: result }); } catch (e) {}
    return reply.status(201).send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function updateLibroAporte(request, reply) {
  try {
    const { id, aporteId } = request.params;
    const body = parseBody(request.body);
    const result = await updateLibroAporteModel(aporteId, id, body);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'aportes', action: 'update', data: result }); } catch (e) {}
    return reply.send({ success: true, data: result });
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

export async function deleteLibroAporte(request, reply) {
  try {
    const { id, aporteId } = request.params;
    const result = await deleteLibroAporteModel(aporteId, id);
    try { broadcastLibroUpdate({ libroId: id, modulo: 'aportes', action: 'delete', data: { aporteId } }); } catch (e) {}
    return reply.send(result);
  } catch (err) {
    return reply.status(400).send({ success: false, error: err.message });
  }
}

/**
 * Endpoint de sincronización delta para Local-First.
 */
export async function getDeltaSync(request, reply) {
  try {
    const q = request.query || {};
    const userSalaIds = parseIds(q.user_sala_ids || q.user_salas || q.sala_ids || request.headers['x-user-salas']);
    const result = await getDeltaSyncModel({ ...q, userSalaIds });
    return reply.send({ success: true, ...result });
  } catch (err) {
    return reply.status(500).send({ success: false, error: err.message });
  }
}

