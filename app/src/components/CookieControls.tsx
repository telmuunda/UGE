import { useState } from 'react';
import { clearLegacyLanguage, enableLanguagePersistence, setLang } from '../i18n';
import { clearCookieError, clearPreferenceCookies, setCookieConsent, useCookieConsent, useCookieError } from '../lib/cookies';
import { clearLegacyState, enableStatePersistence, resetState } from '../lib/store';

function message(error: unknown) {
  const detail = error instanceof Error ? error.message : 'Тохиргоог хадгалах үед алдаа гарлаа.';
  console.error('Cookie preference action failed.', error);
  return detail;
}

export function acceptCookieStorage() {
  setCookieConsent('accepted');
  enableStatePersistence();
  enableLanguagePersistence();
}

export function rejectCookieStorage() {
  setCookieConsent('rejected');
  clearPreferenceCookies();
}

export function deleteSavedData() {
  rejectCookieStorage();
  clearLegacyState();
  clearLegacyLanguage();
  resetState();
  setLang('cyrl');
}

export function CookieConsent() {
  const consent = useCookieConsent();
  const [actionError, setActionError] = useState('');
  const storageError = useCookieError();
  const error = actionError || storageError;
  if (consent !== null && !error) return null;

  const accept = () => {
    try { acceptCookieStorage(); setActionError(''); clearCookieError(); }
    catch (e) { setActionError(message(e)); }
  };
  const reject = () => {
    try { rejectCookieStorage(); setActionError(''); clearCookieError(); }
    catch (e) { setActionError(message(e)); }
  };

  return (
    <aside className="cookie-consent card" role="dialog" aria-labelledby="cookie-consent-title">
      <h2 id="cookie-consent-title">{error ? 'Cookie хадгалалтын мэдэгдэл' : consent === null ? 'Тохиргоо, суралцах явцаа хадгалах уу?' : 'Cookie тохиргоо'}</h2>
      <p className="small">
        Зөвшөөрвөл энэ төхөөрөмжийн first-party cookie-д таны хэл, өнгө, нэр/анги болон суралцах явц хадгалагдана.
        Сканы зураг, гар бичмэл, хөрвүүлж буй бичвэр хадгалахгүй. Татгалзсан ч апп ажиллана; шинэ өөрчлөлт зөвхөн энэ нээлттэй хуудсанд үлдэнэ.
      </p>
      {error && <p className="small" role="alert">{error}</p>}
      <div className="row cookie-actions">
        {consent === 'accepted' ? (
          <button className="btn ghost sm" onClick={reject}>Зөвшөөрлийг цуцлах</button>
        ) : (
          <button className="btn sm" onClick={accept}>Зөвшөөрөх</button>
        )}
        {consent === null && <button className="btn ghost sm" onClick={reject}>Татгалзах</button>}
        {consent === 'rejected' && <button className="btn ghost sm" onClick={accept}>Зөвшөөрч хадгалах</button>}
        {error && <button className="btn quiet sm" onClick={consent === 'accepted' ? accept : reject}>Дахин оролдох</button>}
        <a className="small" href="#/cookies">Cookie-ийн бодлого</a>
      </div>
    </aside>
  );
}

export function CookieSettings() {
  const consent = useCookieConsent();
  const [status, setStatus] = useState('');
  const action = (run: () => void, success: string) => {
    try { run(); setStatus(success); clearCookieError(); }
    catch (error) { setStatus(message(error)); }
  };

  return (
    <section className="card stack cookie-settings" aria-labelledby="cookie-settings-title">
      <h2 id="cookie-settings-title">Таны сонголт</h2>
      <p>Одоогийн төлөв: {consent === 'accepted' ? 'Зөвшөөрсөн' : consent === 'rejected' ? 'Татгалзсан' : 'Сонгоогүй'}.</p>
      <div className="row cookie-actions">
        {consent === 'accepted' ? (
          <button className="btn ghost" onClick={() => action(rejectCookieStorage, 'Зөвшөөрлийг цуцаллаа.')}>Зөвшөөрлийг цуцлах</button>
        ) : (
          <button className="btn" onClick={() => action(acceptCookieStorage, 'Cookie хадгалалтыг зөвшөөрлөө.')}>Зөвшөөрч хадгалах</button>
        )}
        <button className="btn ghost" onClick={() => action(deleteSavedData, 'Хадгалсан мэдээллийг устгалаа.')}>Хадгалсан мэдээллийг устгах</button>
      </div>
      {status && <p role="status">{status}</p>}
      <p className="small muted">Хуучин хувилбараас үлдсэн localStorage мэдээллийг татгалзсан үед өөрчлөхгүй. Устгах товчоор cookie болон хуучин мэдээллийг арилгана.</p>
    </section>
  );
}
