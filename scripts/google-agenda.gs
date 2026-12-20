/**
 * VPF : le pont entre l'app et TON Google Agenda (visio de départ).
 *
 * À coller sur https://script.google.com, connecté au compte Google dont
 * l'agenda doit recevoir les visios :
 *   1. Nouveau projet, tout remplacer par ce fichier.
 *   2. SECRET_HASH est l'empreinte SHA-256 d'AGENDA_SECRET (.env.local) : la clé
 *      elle-même n'est jamais ici, le fichier peut être commité.
 *   3. Déployer > Nouveau déploiement > Application Web.
 *      Exécuter en tant que : Moi. Qui a accès : Tout le monde.
 *   4. Autoriser l'accès, puis copier l'URL (…/exec) : c'est AGENDA_URL.
 *
 * Sans le secret, personne ne peut rien lire ni écrire.
 */
const SECRET_HASH = 'd82c7bbc5048a1f816a8f4c17bc28776be169284f1afda10780363e3dee79e6f';

function doGet() {
  return ContentService.createTextOutput('VPF : agenda branché.');
}

function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents);
    if (sha256(req.secret) !== SECRET_HASH) throw new Error('secret refusé');
    // un appel à la fois : deux joueurs ne prennent jamais le même créneau
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      out = Object.assign({ ok: true }, handle(req));
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function sha256(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text || ''), Utilities.Charset.UTF_8)
    .map(function (b) {
      return ('0' + (b & 0xff).toString(16)).slice(-2);
    })
    .join('');
}

function handle(req) {
  switch (req.action) {
    case 'ping':
      return { calendar: CalendarApp.getDefaultCalendar().getName() };
    case 'busy':
      return { busy: busyBetween(req.from, req.to, req.key) };
    case 'book':
      return book(req);
    case 'cancel':
      removeEvent(req.key);
      return {};
    default:
      throw new Error('action inconnue');
  }
}

function propKey(key) {
  return 'visio_' + key;
}

/** Les créneaux pris : pas les journées entières, ni ce que tu as refusé, ni « Disponible ». */
function busyBetween(from, to, key) {
  const own = key ? PropertiesService.getScriptProperties().getProperty(propKey(key)) : null;
  return CalendarApp.getDefaultCalendar()
    .getEvents(new Date(from), new Date(to))
    .filter(function (ev) {
      if (own && ev.getId() === own) return false;
      if (ev.isAllDayEvent()) return false;
      if (ev.getMyStatus() === CalendarApp.GuestStatus.NO) return false;
      return !(typeof ev.getTransparency === 'function' && String(ev.getTransparency()) === 'TRANSPARENT');
    })
    .map(function (ev) {
      return { start: ev.getStartTime().getTime(), end: ev.getEndTime().getTime() };
    });
}

function book(req) {
  if (busyBetween(req.start, req.end, req.key).length > 0) return { booked: false };
  removeEvent(req.key);
  const ev = CalendarApp.getDefaultCalendar().createEvent(req.title, new Date(req.start), new Date(req.end), {
    description: req.description || '',
  });
  ev.addPopupReminder(60);
  ev.addPopupReminder(10);
  PropertiesService.getScriptProperties().setProperty(propKey(req.key), ev.getId());
  return { booked: true };
}

function removeEvent(key) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(propKey(key));
  if (!id) return;
  try {
    const ev = CalendarApp.getDefaultCalendar().getEventById(id);
    if (ev) ev.deleteEvent();
  } catch (err) {
    // déjà supprimé à la main dans l'agenda : rien à faire
  }
  props.deleteProperty(propKey(key));
}
