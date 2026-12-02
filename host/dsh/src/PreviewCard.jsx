import { React } from "./host.js";
import { answer, envelope, resourceAddress } from "./protocol.js";
import { clearDraft, previewDraftKey, readDraft, writeDraft } from "./draft.js";
import { format, joinList, strings } from "./i18n.js";
import { Button, CardShell, Notice, focusSoon, useRoving } from "./ui.jsx";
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

const PURPOSE_TITLE = { stage: "title", final: "titleFinal", delivered: "titleDelivered" };
const PURPOSE_LABEL = { stage: "purposeStage", final: "purposeFinal", delivered: "purposeDelivered" };
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const pageNo = (slide, position) => slide.index ?? position + 1;

/**
 * One preview card, shaped by its purpose.
 *
 * stage: a look while production runs; "继续制作" skips the round, a budget
 *        ends the wait by itself.
 * final: the whole-deck review; a request on the card blocks "下一批" and
 *        "批准整稿" until it is sent or removed, and only "批准整稿" on the
 *        last batch lets the workflow export.
 * delivered: the exported deck; open it, report a problem, or end the view.
 *
 * A request is bound to the page that was showing when "修改第 N 页" was
 * clicked: its roster page number and file travel with it. Browsing to
 * another page never moves a request; only the request's own select does.
 */
export function PreviewCard({ detail, pending, question }) {
  const t = strings(detail.lang);
  const lang = detail.lang;
  const preview = detail.preview || {};
  const purpose = PURPOSE_TITLE[preview.purpose] ? preview.purpose : "final";
  const slides = preview.slides || [];
  const failed = preview.failed || [];
  const delivered = preview.delivered || null;
  const restored = preview.draft || null;
  const diff = restored?.diff || null;
  const batch = preview.batch || {
    from: slides.length ? pageNo(slides[0], 0) : 0,
    to: slides.length ? pageNo(slides[slides.length - 1], slides.length - 1) : 0,
    of: slides.length,
  };
  const uid = `pptmdsh-${String(detail.nonce).slice(0, 8)}`;
  const key = previewDraftKey(detail, purpose, slides.map((slide, position) => pageNo(slide, position)));
  const sessionId = detail.session?.id;

  // The first mount decides where the card opens: a project draft (another
  // session's "保存并稍后继续"), else what this browser staged while the
  // user typed (a reload or a closed card), else the first page.
  const [start] = React.useState(() => {
    if (restored?.requests?.length) return { page: restored.page, requests: restored.requests, source: "project" };
    const local = readDraft(key);
    if (local?.requests?.length) {
      return {
        page: local.page, requests: local.requests,
        source: same(local.signature, preview.signature) ? "local" : "local-stale",
      };
    }
    return { page: restored?.page, requests: [], source: null };
  });
  const pageAt = (index) => slides.findIndex((slide, position) => pageNo(slide, position) === index);
  const [selected, setSelected] = React.useState(() => {
    const at = pageAt(start.page);
    return at > 0 ? at : 0;
  });
  const [requests, setRequests] = React.useState(start.requests);
  const [busy, setBusy] = React.useState(false);
  const [busyAction, setBusyAction] = React.useState(null);
  const [failure, setFailure] = React.useState(null);
  const [opening, setOpening] = React.useState(null);
  const [openError, setOpenError] = React.useState(null);
  const sending = React.useRef(false);
  const addRef = React.useRef(null);
  const errorRef = React.useRef(null);
  const tabRefs = React.useRef([]);
  const textRefs = React.useRef([]);
  const current = slides[Math.min(selected, slides.length - 1)];
  const currentIndex = current ? pageNo(current, selected) : null;
  const url = useSvgUrl(current?.svg);
  const snapshot = useCardSnapshot(pending);
  // No countdown (an untimed preview) may arrive as undefined or null.
  const countdown = snapshot?.countdown ?? undefined;
  const held = countdown !== undefined
    && snapshot.waitState !== "counting"
    && snapshot.waitState !== "continued";

  const live = requests.filter((request) => request.text.trim());
  const flaggedPages = new Set([...(diff?.changed || []), ...(diff?.removed || [])]);
  const isFlagged = (request) => Boolean(start.source === "local-stale" && request.index != null)
    || (request.index != null && flaggedPages.has(request.index));
  const firstFlagged = requests.findIndex((request) => isFlagged(request));

  // Typing is staged locally: a reload or a closed card must not eat it.
  React.useEffect(() => {
    if (requests.length) writeDraft(key, { page: currentIndex, requests, signature: preview.signature });
    else clearDraft(key);
  }, [key, requests, currentIndex, preview.signature]);

  async function send(fields, action) {
    if (sending.current) return; // a second click during a send changes nothing
    sending.current = true;
    setBusy(true);
    setBusyAction(action || null);
    setFailure(null);
    try {
      await answer(pending, question, envelope(detail, fields));
      clearDraft(key);
    } catch (error) {
      setFailure(error?.message || t.failedToSend);
      setBusy(false);
      setBusyAction(null);
      sending.current = false;
    }
  }

  async function open(address, target) {
    setOpening(target);
    setOpenError(null);
    const result = address ? await openResource(address) : { ok: false, reason: "unavailable" };
    setOpening(null);
    if (!result.ok) setOpenError({ target, reason: result.reason });
  }

  // Editing freezes the budget, like the stock card: the tool keeps waiting
  // while the user writes, instead of timing out under their hands.
  const engage = () => pending?.engage?.();
  const takeTime = () => pending?.takeTime?.();

  function addRequest() {
    engage();
    // The request is bound to the page on screen right now, by number and file.
    const bound = { index: currentIndex, file: current?.file ?? null };
    setRequests((previous) => [...previous, { ...bound, text: "" }]);
    const at = requests.length;
    focusSoon(() => textRefs.current[at] ?? addRef.current);
  }

  function removeRequest(index) {
    setRequests((previous) => previous.filter((_item, position) => position !== index));
    focusSoon(addRef.current);
  }

  function updateRequest(index, patch) {
    setRequests((previous) => previous.map((item, position) => (
      position === index ? { ...item, ...patch } : item
    )));
  }

  function payloadRequests() {
    return requests
      .filter((request) => request.text.trim())
      .map((request) => ({ index: request.index ?? null, file: request.file ?? null, text: request.text.trim() }));
  }

  function fixPage(page) {
    // A page that cannot be previewed becomes a request to repair it; the
    // typed requests travel along so nothing typed is set aside.
    const repair = { index: page.index ?? null, file: page.file ?? null, text: format(t.fixRequest, { error: page.error }) };
    send({ action: "revise", requests: [...payloadRequests(), repair] }, "revise");
  }

  // Thumbnails are tabs: one tab stop, arrows move between pages.
  const onTabKey = useRoving(slides.length, Math.min(selected, Math.max(0, slides.length - 1)), (next) => {
    setSelected(next);
  }, tabRefs);

  // ---- what the card says and offers ---------------------------------------
  const warnings = slides.flatMap((slide, position) => (slide.warnings || []).map((warning) => ({
    position,
    text: [warning.icon ? `icon ${warning.icon}` : "", warning.image ? `image ${warning.image}` : "", warning.reason]
      .filter(Boolean).join(": "),
  })));
  const fileName = delivered ? (delivered.openable || delivered.path || "").split("/").at(-1) : null;
  const meta = purpose === "delivered"
    ? [detail.projectName, fileName].filter(Boolean).join(" · ")
    : `${detail.projectName} · ${format(t.pageOf, { total: preview.total ?? slides.length })}`;
  const statusId = `${uid}-status`;
  const blockedBy = { "aria-describedby": statusId };

  const statusText = live.length
    ? `${format(t.pendingCount, { count: live.length })} · ${t.resolveFirst}`
    : purpose === "delivered"
      ? format(t.pagesInDeck, { total: preview.total ?? slides.length })
      : format(t.pageOfBatch, { from: batch.from, to: batch.to, total: preview.total ?? slides.length })
        + (preview.more ? ` · ${t.batchNote}` : purpose === "final" ? ` · ${t.approveFinalHint}` : "");

  const save = (
    <Button key="save" disabled={busy} onClick={() => send({ action: "save", draft: { page: currentIndex, requests } }, "save")}
      busy={busyAction === "save"} busyLabel={t.sendingSave} data-ppt-master-dsh-save>
      {t.saveLater}
    </Button>
  );
  // "提交修改要求" is a primary action whenever there is something to send;
  // then it is the only one, and the way forward (下一批 / 批准整稿) waits.
  const revise = (primary) => (requests.length ? (
    <Button key="revise" primary={primary} disabled={busy || !live.length}
      onClick={() => send({ action: "revise", requests: payloadRequests() }, "revise")}
      busy={busyAction === "revise"} busyLabel={t.sendingRevise} data-ppt-master-dsh-revise>
      {t.revise}
    </Button>
  ) : null);
  const forward = (label, action, fields, extraDisabled = false) => (
    <Button key={action} primary={!live.length} disabled={busy || Boolean(live.length) || extraDisabled}
      onClick={() => send(fields, action)} busy={busyAction === action} busyLabel={t.sendingSubmit}
      {...blockedBy} data-ppt-master-dsh-approve>
      {label}
    </Button>
  );

  let actions;
  if (purpose === "delivered") {
    actions = [
      <Button key="close" disabled={busy} onClick={() => send({ action: "close" }, "close")} data-ppt-master-dsh-close>{t.endView}</Button>,
      requests.length ? null : (
        <Button key="feedback" disabled={busy || !slides.length} onClick={addRequest} data-ppt-master-dsh-feedback>{t.feedback}</Button>
      ),
      revise(true),
      <Button key="open" primary={!live.length} disabled={busy || !delivered?.openable}
        onClick={() => open(resourceAddress(sessionId, delivered?.openable), "deck")}
        busy={opening === "deck"} busyLabel={t.opening} data-ppt-master-dsh-open-deck>
        {t.openPptx}
      </Button>,
    ];
  } else if (purpose === "stage") {
    actions = [save, revise(Boolean(live.length)), forward(t.continueStage, "skip", { action: "skip" })];
  } else {
    // The whole deck can be approved only once every requested page could be
    // shown: a page that failed is repaired first (the notice offers the way).
    actions = [
      save,
      revise(Boolean(live.length)),
      preview.more
        ? forward(t.nextBatch, "next", { action: "next" })
        : forward(t.approveFinal, "approve", { action: "approve" }, failed.length > 0 || !slides.length || preview.assets?.some(asset => asset.status !== "Placed")),
    ];
  }
  if (preview.errorKind === "save_failed" || preview.errorKind === "save_conflict") {
    actions = [<Button key="leave" disabled={busy} onClick={() => send({ action: "later" }, "later")}>{t.leaveNoSave}</Button>, ...actions];
  }

  const restoredBanner = start.source && requests.length ? (
    <Notice tone="status">
      <p data-ppt-master-dsh-focus={firstFlagged < 0 && detail.focus === "resume" ? "" : undefined} tabIndex={-1}>
        {format(t.restored, { count: requests.filter((request) => request.text.trim()).length })}
      </p>
      {diff?.changed?.length ? (
        <p>{t.pageChanged} {joinList(lang, diff.changed.map((index) => format(t.page, { index })))}</p>
      ) : null}
      {diff?.removed?.length ? (
        <p>{t.pageRemoved} {joinList(lang, diff.removed.map((index) => format(t.page, { index })))}</p>
      ) : null}
      {firstFlagged >= 0 ? (
        <p>
          <Button small onClick={() => focusSoon(() => textRefs.current[firstFlagged])}
            data-ppt-master-dsh-focus={detail.focus === "resume" ? "" : undefined}>
            {t.checkChanges}
          </Button>
        </p>
      ) : null}
    </Notice>
  ) : null;

  const errorNode = preview.error ? (
    <Notice tone="error" title={t.errorTitle} focusRef={errorRef}>
      <p data-ppt-master-dsh-focus tabIndex={-1}>{preview.error}</p>
      {preview.errorDetail ? <p className="ppt-master-dsh-note-detail">{preview.errorDetail}</p> : null}
    </Notice>
  ) : failure ? (
    <Notice tone="error" title={t.errorTitle} focusRef={errorRef}>
      <p data-ppt-master-dsh-focus tabIndex={-1}>{failure}</p>
    </Notice>
  ) : openError?.target === "deck" ? (
    <Notice tone="error" title={t.failedToOpen} focusRef={errorRef}>
      <p data-ppt-master-dsh-focus tabIndex={-1}>{openError.reason}</p>
      <p className="ppt-master-dsh-mono">{format(t.fileAt, { path: delivered?.path || "" })}</p>
      <p>
        <Button small onClick={() => open(resourceAddress(sessionId, delivered?.openable), "deck")} data-ppt-master-dsh-retry>{t.retry}</Button>
      </p>
    </Notice>
  ) : null;

  return (
    <CardShell
      detail={detail}
      view="preview"
      kicker={t[PURPOSE_LABEL[purpose]]}
      title={t[PURPOSE_TITLE[purpose]]}
      meta={meta}
      error={errorNode}
      bar={{ status: statusText, statusId, label: t[PURPOSE_LABEL[purpose]], actions }}
      headerExtra={countdown !== undefined ? (
        <>
          <span className="ppt-master-dsh-mono" data-ppt-master-dsh-countdown>
            {held ? t.pausedHint : format(t.countdownHint, { seconds: Math.ceil(countdown.remainingMs / 1000) })}
          </span>
          <Button small disabled={busy} onClick={takeTime}>{t.takeTime}</Button>
        </>
      ) : preview.budget_s ? (
        <span className="ppt-master-dsh-mono">{format(t.budgetHint, { seconds: preview.budget_s })}</span>
      ) : null}
    >
      {restoredBanner}
      {purpose === "final" && preview.confirmedStyle && <details className="ppt-master-dsh-details">
        <summary className="ppt-master-dsh-summary">{t.styleSample} · {preview.confirmedStyle.label}</summary>
        <figure className="ppt-master-dsh-paper">
          {preview.confirmedStyle.cover && <img src={preview.confirmedStyle.cover} alt={preview.confirmedStyle.label} />}
          <figcaption>{preview.confirmedStyle.desc}</figcaption>
        </figure>
      </details>}
      {preview.assets?.length > 0 && <section aria-label={t.aiPictures}>
        <strong>{t.aiPictures}</strong>
        {preview.assets.map(asset => <p key={asset.id}>{format(t.page, {index: asset.page})} · {asset.purpose} · {t.assetStates?.[asset.status] || asset.status}</p>)}
      </section>}
      {slides.length ? null : <Notice tone="warn">{t.nothingToShow}</Notice>}

      {delivered && purpose === "delivered" ? (
        <>
          <p className="ppt-master-dsh-file" data-ppt-master-dsh-file>{delivered.path}</p>
          <Notice>{t.previewSource}</Notice>
        </>
      ) : null}

      {failed.length ? (
        <Notice tone="warn">
          <p>{purpose === "final" ? t.brokenPages : t.failedSlides}</p>
          <ul>
            {failed.map((page) => (
              <li key={page.file}>
                {page.index ? `${format(t.page, { index: page.index })} · ` : ""}{page.file} — {page.error}
                {purpose === "final" ? (
                  <>
                    {" "}
                    <Button small disabled={busy} onClick={() => fixPage(page)} data-ppt-master-dsh-fix={page.file}>
                      {page.index ? format(t.fixPage, { index: page.index }) : t.feedback}
                    </Button>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </Notice>
      ) : null}

      {slides.length ? (
        <>
          <div
            className="ppt-master-dsh-stage"
            role="tabpanel"
            id={`${uid}-panel`}
            aria-labelledby={`${uid}-tab-${selected}`}
            data-ppt-master-dsh-stage-current={current.file}
          >
            {current.omitted ? <Notice tone="warn">{t.omittedNote}</Notice> : null}
            {url ? <img src={url} alt={format(t.page, { index: currentIndex })} /> : <p className="ppt-master-dsh-mono">{t.loading}</p>}
            {current.openable ? (
              <div className="ppt-master-dsh-row">
                <Button small disabled={busy} onClick={() => open(resourceAddress(sessionId, current.openable), "page")}
                  busy={opening === "page"} busyLabel={t.opening} data-ppt-master-dsh-open-page>
                  {t.openSidebar}
                </Button>
                {openError?.target === "page" ? (
                  <>
                    <span className="ppt-master-dsh-mono" role="alert">{t.failedToOpen} {openError.reason}</span>
                    <Button small onClick={() => open(resourceAddress(sessionId, current.openable), "page")} data-ppt-master-dsh-retry>{t.retry}</Button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="ppt-master-dsh-film" role="tablist" aria-label={t.thumbsLabel} onKeyDown={onTabKey} data-ppt-master-dsh-thumbs>
            {slides.map((slide, position) => {
              const index = pageNo(slide, position);
              return (
                <button
                  type="button"
                  key={slide.file}
                  role="tab"
                  id={`${uid}-tab-${position}`}
                  ref={(node) => { tabRefs.current[position] = node; }}
                  className="ppt-master-dsh-thumb"
                  aria-selected={position === selected}
                  aria-controls={`${uid}-panel`}
                  tabIndex={position === selected ? 0 : -1}
                  aria-label={format(t.page, { index })}
                  data-ppt-master-dsh-slide={slide.file}
                  onClick={() => setSelected(position)}
                >
                  <SlideImage svg={slide.svg} />
                  <span>{format(t.page, { index })}</span>
                </button>
              );
            })}
          </div>
        </>
      ) : null}

      {warnings.length ? (
        <Notice tone="warn">
          <p>{t.warnings}</p>
          <ul>
            {warnings.map((warning, position) => (
              <li key={`${warning.position}-${position}`}>
                {format(t.page, { index: pageNo(slides[warning.position], warning.position) })}: {warning.text}
              </li>
            ))}
          </ul>
        </Notice>
      ) : null}

      {purpose === "delivered" && !requests.length ? <p className="ppt-master-dsh-hint">{t.feedbackHint}</p> : null}

      <section className="ppt-master-dsh-requests" aria-label={t.requestsLabel} data-ppt-master-dsh-requests>
        {requests.map((request, index) => {
          const page = request.index == null ? null : request.index;
          const textLabel = page == null ? t.requestTextWhole : format(t.requestTextFor, { index: page });
          const flag = isFlagged(request);
          return (
            <div
              className={`ppt-master-dsh-req${flag ? " ppt-master-dsh-req-flag" : ""}`}
              key={index}
              role="group"
              aria-label={page == null ? t.requestGroupWhole : format(t.requestGroupFor, { index: page })}
              data-ppt-master-dsh-request={index}
            >
              <label className="ppt-master-dsh-req-target">
                <span>{t.requestTarget}</span>
                <select
                  value={page ?? ""}
                  disabled={busy}
                  onFocus={engage}
                  onChange={(event) => updateRequest(index, {
                    index: event.target.value === "" ? null : Number(event.target.value),
                    file: event.target.value === "" ? null : fileOf(event.target.value),
                  })}
                >
                  <option value="">{t.wholeDeck}</option>
                  {slides.map((slide, position) => (
                    <option key={slide.file} value={pageNo(slide, position)}>
                      {format(t.page, { index: pageNo(slide, position) })}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ppt-master-dsh-req-text">
                <span>{textLabel}</span>
                <textarea
                  className="ppt-master-dsh-ta"
                  rows={2}
                  placeholder={t.requestPlaceholder}
                  value={request.text}
                  disabled={busy}
                  ref={(node) => { textRefs.current[index] = node; }}
                  onFocus={engage}
                  onChange={(event) => updateRequest(index, { text: event.target.value })}
                />
              </label>
              <Button small disabled={busy} onClick={() => removeRequest(index)} aria-label={t.removeRequest}
                data-ppt-master-dsh-remove>×</Button>
              {flag ? <span className="ppt-master-dsh-badge ppt-master-dsh-badge-flag">{t.checkTag}</span> : null}
            </div>
          );
        })}
        {purpose !== "delivered" || requests.length ? (
          <div className="ppt-master-dsh-row">
            <Button small disabled={busy || !slides.length} onClick={addRequest} buttonRef={addRef} data-ppt-master-dsh-add>
              {currentIndex ? format(t.addForPage, { index: currentIndex }) : t.addRequest}
            </Button>
          </div>
        ) : null}
      </section>
    </CardShell>
  );

  // The skill names pages by file; the 1-based index is the roster position.
  function fileOf(index) {
    return slides.find((slide, position) => pageNo(slide, position) === index)?.file ?? null;
  }
}

/** One thumbnail; each keeps its own Blob URL. */
function SlideImage({ svg }) {
  const url = useSvgUrl(svg);
  return url
    ? <img src={url} alt="" loading="lazy" />
    : <span className="ppt-master-dsh-ph" style={{ aspectRatio: "16/10" }} />;
}
