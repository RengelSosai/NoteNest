import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

// Load PDF.js on demand for notes and private reviews.
const library = "/pdfjs/build/pdf.min.mjs";
async function loadReader() {
  const pdfjs = await import(library);
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/build/pdf.worker.min.mjs";
  return pdfjs;
}

function Page({
  doc,
  pdfjs,
  number,
  width,
  ratio,
  visible,
  receipt,
  onProofReady,
}) {
  const [pageRatio, setRatio] = useState(ratio);
  const [status, setStatus] = useState("loading");
  const [retry, setRetry] = useState(0);
  const surface = useRef(null);
  useEffect(() => {
    if (!visible || !width) return;
    let closed = false,
      task,
      layer,
      page;
    const host = surface.current;
    async function paint() {
      setStatus("loading");
      page = await doc.getPage(number);
      if (closed) return;
      const unit = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: width / unit.width });
      setRatio(viewport.width / viewport.height);
      // Limit canvas memory even on large scans and high-density phone screens.
      const dpi = Math.min(
        Math.max(window.devicePixelRatio, 1.35),
        2,
        Math.sqrt(5000000 / (viewport.width * viewport.height)),
        8192 / Math.max(viewport.width, viewport.height),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width * dpi);
      canvas.height = Math.ceil(viewport.height * dpi);
      canvas.setAttribute("aria-hidden", "true");
      task = page.render({
        canvas,
        canvasContext: canvas.getContext("2d"),
        viewport,
        transform: [dpi, 0, 0, dpi, 0, 0],
      });
      await task.promise;
      if (closed) return;
      host.replaceChildren(canvas);
      setStatus("ready");
      if (number === 1 && receipt) onProofReady?.(receipt);
      // Scans can have no text. Text selection is optional and must never
      // prevent a rendered page from being read.
      const text = document.createElement("div");
      text.className = "pdfText";
      text.style.setProperty(
        "--total-scale-factor",
        viewport.scale * unit.userUnit,
      );
      host.append(text);
      try {
        layer = new pdfjs.TextLayer({
          container: text,
          viewport,
          textContentSource: page.streamTextContent(),
        });
        await layer.render();
      } catch {
        text.remove();
      }
    }
    paint().catch(() => {
      if (!closed) setStatus("error");
    });
    return () => {
      closed = true;
      task?.cancel();
      layer?.cancel();
      host.replaceChildren();
      page?.cleanup();
    };
  }, [doc, pdfjs, number, width, visible, retry, receipt, onProofReady]);
  return (
    <div
      className="noteSheet"
      role="group"
      aria-label={"Page " + number}
      data-page={number}
      style={{ aspectRatio: pageRatio }}
    >
      <div className="sheetSurface" ref={surface} />
      {visible && status === "error" && (
        <button onClick={() => setRetry((n) => n + 1)}>
          Retry page {number}
        </button>
      )}
      {visible && status === "loading" && <p>Loading page {number}…</p>}
    </div>
  );
}

function Pages({ doc, pdfjs, ratio, sample, receipt, onProofReady }) {
  const bar = useRef(null),
    list = useRef(null),
    scroller = useRef(null);
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [active, setActive] = useState(1);
  const [editing, setEditing] = useState(null);
  const [visible, setVisible] = useState(new Set());
  const anchor = useRef(null);
  const count = doc.numPages;
  useLayoutEffect(() => {
    const container = list.current;
    const measure = () => setWidth(container.clientWidth);
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(container);
    // Keep only the current and nearby pages rendered. Empty page frames
    // preserve the scroll position when moving through long documents.
    const observer = new IntersectionObserver(
      (entries) => {
        setVisible((previous) => {
          const next = new Set(previous);
          for (const entry of entries) {
            const page = Number(entry.target.dataset.page);
            if (entry.isIntersecting) next.add(page);
            else next.delete(page);
          }
          return next;
        });
      },
      { rootMargin: "600px 0px" },
    );
    for (const sheet of container.children) observer.observe(sheet);
    let frame;
    function scroll() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        const edge =
          bar.current.offsetHeight + Math.min(110, innerHeight * 0.18);
        let lo = 0,
          hi = count - 1;
        while (lo < hi) {
          const mid = Math.floor((lo + hi) / 2);
          if (container.children[mid].getBoundingClientRect().bottom < edge)
            lo = mid + 1;
          else hi = mid;
        }
        setActive(lo + 1);
      });
    }
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", scroll);
    return () => {
      observer.disconnect();
      sizes.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", scroll);
    };
  }, [count]);
  function jump(target) {
    setEditing(null);
    if (!target || !Number.isInteger(Number(target))) return;
    const index = Math.max(1, Math.min(count, Number(target)));
    const page = list.current.children[index - 1];
    window.scrollBy(
      0,
      page.getBoundingClientRect().top - bar.current.offsetHeight - 12,
    );
    setActive(index);
  }
  function resize(next) {
    if (next === zoom) return;
    const rect = list.current.children[active - 1].getBoundingClientRect();
    const y = bar.current.offsetHeight + 12;
    if (rect.top < y)
      anchor.current = { active, offset: (y - rect.top) / rect.height, y };
    setZoom(next);
  }
  useLayoutEffect(() => {
    const pos = anchor.current;
    if (pos) {
      const rect =
        list.current.children[pos.active - 1].getBoundingClientRect();
      window.scrollBy(0, rect.top + rect.height * pos.offset - pos.y);
      anchor.current = null;
    }
    const box = scroller.current;
    box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
  }, [zoom]);
  return (
    <>
      <div className="readerBar" ref={bar}>
        <b className="readerMode">
          {sample ? "Paid preview" : "Full document"}
        </b>
        <div className="readerTools" role="group" aria-label="Page navigation">
          <button
            type="button"
            disabled={active === 1}
            aria-label="Previous page"
            onClick={() => jump(active - 1)}
          >
            ‹
          </button>
          <label>
            <input
              aria-label="Page number"
              type="text"
              inputMode="numeric"
              value={editing ?? active}
              onFocus={(e) => {
                setEditing(String(active));
                e.target.select();
              }}
              onChange={(e) => setEditing(e.target.value.replace(/\D/g, ""))}
              onBlur={(e) => {
                const value = e.currentTarget.value;
                if (value === String(active)) setEditing(null);
                else jump(value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.target.blur();
                if (e.key === "Escape") {
                  e.currentTarget.value = String(active);
                  e.target.blur();
                }
              }}
            />
            <span>of {count}</span>
          </label>
          <button
            type="button"
            disabled={active === count}
            aria-label="Next page"
            onClick={() => jump(active + 1)}
          >
            ›
          </button>
        </div>
        <div className="readerTools" role="group" aria-label="Zoom">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={zoom <= 50}
            onClick={() => resize(zoom - 25)}
          >
            −
          </button>
          <button
            type="button"
            className="readerFit"
            aria-label="Fit to width"
            title="Fit to width"
            onClick={() => resize(100)}
          >
            {zoom}%
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={zoom >= 250}
            onClick={() => resize(zoom + 25)}
          >
            +
          </button>
        </div>
        <button
          type="button"
          className="readerTop"
          aria-label="Back to resource details"
          title="Back to resource details"
          onClick={() => window.scrollTo(0, 0)}
        >
          ↑
        </button>
      </div>
      <div className="sheetScroller" ref={scroller}>
        <div className="sheetList" ref={list} style={{ width: zoom + "%" }}>
          {Array.from({ length: count }, (_, i) => (
            <Page
              key={i}
              number={i + 1}
              receipt={receipt}
              onProofReady={onProofReady}
              doc={doc}
              pdfjs={pdfjs}
              ratio={ratio}
              width={width}
              visible={visible.has(i + 1)}
            />
          ))}
        </div>
      </div>
      <div className="readerEnd">
        End of {sample ? "preview" : "document"} · {count}{" "}
        {count === 1 ? "page" : "pages"}
        <button onClick={() => window.scrollTo(0, 0)}>Back to top ↑</button>
      </div>
    </>
  );
}

// An ID opens inside a dialog. Keep its controls independent of page scrolling.
function IdentityPages({ doc, pdfjs, ratio, receipt, onProofReady }) {
  const [number, show] = useState(1);
  const [width, measure] = useState(0);
  const host = useRef(null);
  useLayoutEffect(() => {
    const el = host.current;
    const sizes = new ResizeObserver(() => measure(el.clientWidth));
    sizes.observe(el);
    return () => sizes.disconnect();
  }, []);
  return (
    <>
      {doc.numPages > 1 && (
        <div className="readerBar">
          <button
            type="button"
            disabled={number === 1}
            onClick={() => show(number - 1)}
          >
            Previous
          </button>
          <span>
            {number} of {doc.numPages}
          </span>
          <button
            type="button"
            disabled={number === doc.numPages}
            onClick={() => show(number + 1)}
          >
            Next
          </button>
        </div>
      )}
      <div ref={host} className="identityPages">
        <Page
          key={number}
          doc={doc}
          pdfjs={pdfjs}
          ratio={ratio}
          width={width}
          number={number}
          receipt={receipt}
          onProofReady={onProofReady}
          visible
        />
      </div>
    </>
  );
}

export function PreviewHint({ count }) {
  const sample = count === 1 ? "Top half of the only page" :
    count === 2 ? "Page 1 of 2" : count > 2 ? "Pages 1–2 of " + count : "Up to two pages";
  return <p className="previewHint">
    <strong>Free preview · {sample}</strong><br />
    Complete simulated checkout to read and download the full PDF. No real money is charged.
  </p>;
}

export default function NoteReader({
  id,
  sample = false,
  guest = false,
  proof = false,
  identity,
  onProofReady,
}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let closed = false,
      task;
    async function start() {
      const pdfjs = await loadReader();
      if (closed) return;
      const url = process.env.NOTENEST_CATALOGUE === "1" ? "/samples/" + id + ".pdf" : guest
        ? "/api/catalogue/" + encodeURIComponent(id) + "/preview"
        : "/api/preview/" + encodeURIComponent(id);
      let source = { url },
        receipt;
      if (identity) {
        receipt = identity.receipt;
        source = { data: await identity.content.arrayBuffer() };
        if (closed) return;
      } else if (proof) {
        const response = await fetch(url + "?proof=1", { cache: "no-store" });
        if (!response.ok) throw Error("Permission file unavailable.");
        receipt = response.headers.get("X-NoteNest-Review");
        source = { data: await response.arrayBuffer() };
        if (closed) return;
      }
      if (sample) {
        // Never fall back to the original if partial rendering fails.
        const response = await fetch(url, { cache: "no-store" });
        if (response.status === 402) {
          if (!closed)
            setError(
              "Partial preview unavailable. The full PDF is locked until checkout.",
            );
          return;
        }
        if (!response.ok) throw Error();
        source = { data: await response.arrayBuffer() };
        if (closed) return;
      }
      task = pdfjs.getDocument({
        ...source,
        cMapUrl: "/pdfjs/cmaps/",
        cMapPacked: true,
        standardFontDataUrl: "/pdfjs/standard_fonts/",
        wasmUrl: "/pdfjs/wasm/",
        iccUrl: "/pdfjs/iccs/",
        disableStream: true,
        disableAutoFetch: true,
        rangeChunkSize: 524288,
      });
      const doc = await task.promise;
      const first = await doc.getPage(1);
      const view = first.getViewport({ scale: 1 });
      if (!closed)
        setData({ doc, pdfjs, receipt, ratio: view.width / view.height });
    }
    start().catch((err) => {
      if (!closed)
        setError(
          err.status === 401
            ? "Your session ended. Please sign in again."
            : "This PDF could not be opened. Check your connection or try again.",
        );
    });
    return () => {
      closed = true;
      task?.destroy().catch(() => {});
    };
  }, [id, attempt, proof, identity, sample, guest]);
  return (
    <div className="noteReader" role="region" aria-label="PDF reader">
      {error ? (
        <div role="alert" className="readerMessage">
          {error}{" "}
          {!error.startsWith("No sample") && (
            <button
              onClick={() => {
                setError("");
                retry((n) => n + 1);
              }}
            >
              Try again
            </button>
          )}
        </div>
      ) : data && identity ? (
        <IdentityPages {...data} onProofReady={onProofReady} />
      ) : data ? (
        <Pages {...data} sample={sample} onProofReady={onProofReady} />
      ) : (
        <div role="status" className="readerMessage">
          Opening PDF…
        </div>
      )}
    </div>
  );
}
