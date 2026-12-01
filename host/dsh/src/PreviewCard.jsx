import { React } from "./host.js";
import { answer, envelope, resourceAddress } from "./protocol.js";
import { format, strings } from "./i18n.js";
import { CSS } from "./styles.js";
import { Button, Notice } from "./ui.jsx";
import { openResource } from "./sidebar.js";

/** A Blob URL for one SVG, revoked when the slide changes or the card unmounts. */
function useSvgUrl(svg) {
  const [url, setUrl] = React.useState(null);
  React.useEffect(() => {
    if (!svg) {
      setUrl(null);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [svg]);
  return url;
}

const IDLE_SNAPSHOT = { countdown: undefined, waitState: "counting", closed: false };
const subscribeNoop = () => () => {};

/** Live card state (the carrier owns the countdown, even while hidden). */
function useCardSnapshot(pending) {
  const subscribe = pending?.subscribe ?? subscribeNoop;
  const getSnapshot = pending?.getSnapshot ?? (() => IDLE_SNAPSHOT);
  return React.useSyncExternalStore(subscribe, getSnapshot, () => IDLE_SNAPSHOT);
}

export function PreviewCard({ detail, pending, question }) {
  const t = strings(detail.lang);
  const preview = detail.preview || {};
  const slides = preview.slides || [];
  const failed = preview.failed || [];
  const [selected, setSelected] = React.useState(0);
  const [requests, setRequests] = React.useState([]);
  const [busy, setBusy] = React.useState(false);
  const [failure, setFailure] = React.useState(null);
  const current = slides[Math.min(selected, slides.length - 1)];
  const url = useSvgUrl(current?.svg);
  const sessionId = detail.session?.id;
  const snapshot = useCardSnapshot(pending);
  const countdown = snapshot?.countdown;
  const held = countdown !== undefined
    && snapshot.waitState !== "counting"
    && snapshot.waitState !== "continued";

  async function send(fields) {
    setBusy(true);
    setFailure(null);
    try {
      await answer(pending, question, envelope(detail, fields));
    } catch (error) {
      setFailure(error?.message || t.failedToSend);
      setBusy(false);
    }
  }

  function open(relative) {
    const address = resourceAddress(sessionId, relative);
    if (!address || !openResource(address)) setFailure(t.failedToOpen);
  }

  function updateRequest(index, patch) {
    setRequests((previous) => previous.map((item, position) => (
      position === index ? { ...item, ...patch } : item
    )));
  }

  // Editing freezes the budget, like the stock card: the tool keeps waiting
  // while the user writes, instead of timing out under their hands.
  const engage = () => pending?.engage?.();
  const takeTime = () => pending?.takeTime?.();

  // The skill names pages by file; the 1-based index is the roster position.
  const fileOf = (index) => slides.find((slide, position) => (slide.index ?? position + 1) === index)?.file ?? null;

  const warnings = slides.flatMap((slide, position) => (slide.warnings || []).map((warning) => ({
    position,
    text: [warning.icon ? `icon ${warning.icon}` : "", warning.image ? `image ${warning.image}` : "", warning.reason]
      .filter(Boolean).join(": "),
  })));

  return (
    <div className="ppt-master-dsh" lang={detail.lang} data-ppt-master-dsh-view="preview">
      <style>{CSS}</style>
      <header className="ppt-master-dsh-h">
        <div>
          <h2>{t.title}</h2>
          <p>
            {detail.projectName} · {format(t.pageOf, { total: preview.total ?? slides.length })}
            {countdown !== undefined
              ? ` · ${held ? t.pausedHint : format(t.countdownHint, { seconds: Math.ceil(countdown.remainingMs / 1000) })}`
              : preview.budget_s ? ` · ${format(t.budgetHint, { seconds: preview.budget_s })}` : ""}
          </p>
        </div>
        <div className="ppt-master-dsh-row">
          {countdown !== undefined ? (
            <Button small disabled={busy} onClick={takeTime}>{t.takeTime}</Button>
          ) : null}
          <Button onClick={() => send({ action: "later" })} disabled={busy}>{t.later}</Button>
        </div>
      </header>

      {failure ? <Notice tone="error">{failure}</Notice> : null}
      {slides.length ? null : <Notice tone="warn">{t.nothingToShow}</Notice>}
      {failed.length ? (
        <Notice tone="warn">
          <p>{t.failedSlides}</p>
          <ul>{failed.map((slide) => <li key={slide.file}>{slide.file} — {slide.error}</li>)}</ul>
        </Notice>
      ) : null}

      {slides.length ? (
        <>
          <div className="ppt-master-dsh-film" role="list">
            {slides.map((slide, position) => (
              <button
                type="button"
                key={slide.file}
                role="listitem"
                className="ppt-master-dsh-thumb"
                aria-pressed={position === Math.min(selected, slides.length - 1)}
                aria-label={format(t.page, { index: slide.index ?? position + 1 })}
                data-ppt-master-dsh-slide={slide.file}
                onClick={() => setSelected(position)}
              >
                <SlideImage svg={slide.svg} />
                <span>{format(t.page, { index: slide.index ?? position + 1 })}</span>
              </button>
            ))}
          </div>

          <div className="ppt-master-dsh-stage" data-ppt-master-dsh-stage-current={current.file}>
            {current.omitted ? <Notice tone="warn">{t.omittedNote}</Notice> : null}
            {url ? <img src={url} alt={format(t.page, { index: current.index ?? selected + 1 })} /> : <p className="ppt-master-dsh-mono">{t.loading}</p>}
            <div className="ppt-master-dsh-row">
              {current.openable ? (
                <Button disabled={busy} onClick={() => open(current.openable)}>{t.openSidebar}</Button>
              ) : null}
              {preview.delivered?.openable ? (
                <Button primary disabled={busy} onClick={() => open(preview.delivered.openable)}>
                  {t.openDelivered}
                </Button>
              ) : null}
            </div>
          </div>
        </>
      ) : null}

      {warnings.length ? (
        <Notice tone="warn">
          <p>{t.warnings}</p>
          <ul>
            {warnings.map((warning, position) => (
              <li key={`${warning.position}-${position}`}>
                {format(t.page, { index: slides[warning.position]?.index ?? warning.position + 1 })}: {warning.text}
              </li>
            ))}
          </ul>
        </Notice>
      ) : null}

      <section className="ppt-master-dsh-sec" data-ppt-master-dsh-requests>
        {requests.map((request, index) => (
          <div className="ppt-master-dsh-req" key={index}>
            <select
              aria-label={t.requestTarget}
              value={request.index ?? ""}
              disabled={busy}
              onFocus={engage}
              onChange={(event) => updateRequest(index, {
                index: event.target.value === "" ? null : Number(event.target.value),
              })}
            >
              <option value="">{t.wholeDeck}</option>
              {slides.map((slide, position) => (
                <option key={slide.file} value={slide.index ?? position + 1}>
                  {format(t.page, { index: slide.index ?? position + 1 })}
                </option>
              ))}
            </select>
            <textarea
              className="ppt-master-dsh-ta"
              rows={2}
              placeholder={t.requestPlaceholder}
              value={request.text}
              disabled={busy}
              onFocus={engage}
              onChange={(event) => updateRequest(index, { text: event.target.value })}
            />
          </div>
        ))}
        <Button small disabled={busy} onClick={() => setRequests((previous) => [...previous, { index: null, text: "" }])}>
          {t.addRequest}
        </Button>
      </section>

      <footer className="ppt-master-dsh-foot">
        <span className="ppt-master-dsh-spacer" />
        <Button onClick={() => send({ action: "later" })} disabled={busy}>{t.later}</Button>
        <Button
          disabled={busy || !requests.some((request) => request.text.trim())}
          onClick={() => send({
            action: "revise",
            requests: requests
              .filter((request) => request.text.trim())
              .map((request) => ({
                index: request.index,
                file: request.index == null ? null : fileOf(request.index),
                text: request.text.trim(),
              })),
          })}
        >
          {busy ? t.sending : t.revise}
        </Button>
        <Button primary disabled={busy || (preview.more ? requests.some((item) => item.text.trim()) : !slides.length || failed.length > 0)} onClick={() => send({ action: preview.more ? "next" : "approve" })} data-ppt-master-dsh-approve>
          {busy ? t.sending : preview.more ? t.next : t.approve}
        </Button>
      </footer>
    </div>
  );
}

/** One thumbnail; each keeps its own Blob URL. */
function SlideImage({ svg }) {
  const url = useSvgUrl(svg);
  return url ? <img src={url} alt="" loading="lazy" /> : <span className="ppt-master-dsh-ph" style={{ aspectRatio: "16/10" }} />;
}
