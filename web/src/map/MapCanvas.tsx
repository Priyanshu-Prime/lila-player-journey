import { useEffect, useRef } from "react";
import { tokens } from "../lib/theme";
import { useApp } from "../state/store";
import { MIN_ZONE } from "../state/zone";
import { CoordinateMapper } from "./CoordinateMapper";
import { onBasemapLoad } from "./layers/basemap";
import { LAYERS } from "./layers";
import type { Frame } from "./MapLayer";
import type { HoverTarget } from "../state/view";
import { ZoomControls } from "./ZoomControls";
import "./MapCanvas.css";


/**
 * Hosts the map canvas: sizing, redraw scheduling, and input (wheel/pinch zoom, drag pan, zone drawing, hover).
 * Drawing itself is delegated to the registered layers.
 */
export function MapCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const mapperRef = useRef(new CoordinateMapper());
  const zoning = useApp((s) => s.zoning);
  const zoomPct = useApp((s) => s.zoomPct);
  const mapLabel = useApp((s) => s.map);

  useEffect(() => {
    const canvas = canvasRef.current!, stage = stageRef.current!, mapper = mapperRef.current;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;

    const frame = (): Frame => {
      const state = useApp.getState();
      const t = state.mode === "heat" ? state.match?.duration ?? 0 : state.t;
      return { ctx, mapper, tokens: tokens(), state, match: state.match, t };
    };
    const draw = () => {
      raf = 0;
      ctx.clearRect(0, 0, mapper.width, mapper.height);
      const f = frame();
      for (const layer of LAYERS) layer.draw(f);
      // Player dots move (and events appear) under a still pointer during playback: keep the tooltip true.
      if (last && !pointers.size) hoverAt(last[0], last[1]);
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };
    const viewChanged = () => {
      useApp.getState().setZoomPct(Math.round(mapper.zoom * 100));
      stage.classList.toggle("zoomed", mapper.zoom > 1);
      schedule();
    };
    onBasemapLoad(schedule);

    const resize = () => {
      const r = window.devicePixelRatio || 1, w = stage.clientWidth, h = stage.clientHeight;
      canvas.width = Math.round(w * r);
      canvas.height = Math.round(h * r);
      ctx.setTransform(r, 0, 0, r, 0, 0);
      mapper.resize(w, h);
      viewChanged();
      draw();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    const unsub = useApp.subscribe(schedule);

    // ---- input ----
    const pointers = new Map<number, [number, number]>();
    let pinch: { d: number; m: [number, number] } | null = null;
    let pan: { x: number; y: number } | null = null;
    let drag: { u0: number; v0: number } | null = null;
    let last: [number, number] | null = null;    // pointer position over the map, for re-checking hover
    let press: [number, number] | null = null;   // where a possible click started
    const local = (e: PointerEvent | WheelEvent | MouseEvent): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const pinchInfo = () => {
      const [a, b] = [...pointers.values()];
      return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as [number, number] };
    };
    const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, local(e));
      try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone; the move handler recovers */ }
      useApp.getState().setHover(null);
      if (pointers.size === 2) {
        drag = null; pan = null; press = null; pinch = pinchInfo();
        useApp.getState().setDraftZone(null);
        stage.classList.add("panning");
        return;
      }
      const [x, y] = local(e);
      press = [x, y];
      if (useApp.getState().zoning) {
        press = null;
        const [u, v] = mapper.toUV(x, y);
        drag = { u0: clamp01(u), v0: clamp01(v) };
        return;
      }
      if (mapper.zoom > 1) { pan = { x, y }; stage.classList.add("panning"); }
    };
    const onMove = (e: PointerEvent) => {
      // A mouse moving with no button down cannot be mid-drag: finish any press whose release we never saw,
      // or hover would stay switched off.
      if (e.pointerType === "mouse" && e.buttons === 0 && pointers.size) { pointers.clear(); press = null; onEnd(e); }
      const [x, y] = local(e);
      last = [x, y];
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [x, y]);
      if (pinch && pointers.size === 2) {
        const now = pinchInfo();
        mapper.panBy(now.m[0] - pinch.m[0], now.m[1] - pinch.m[1]);   // two-finger drag pans
        mapper.zoomAt(now.d / pinch.d, now.m[0], now.m[1]);
        pinch = now;
        viewChanged();
        return;
      }
      if (pan) { mapper.panBy(x - pan.x, y - pan.y); pan = { x, y }; viewChanged(); return; }
      const s = useApp.getState();
      if (drag) {
        const [u, v] = mapper.toUV(x, y);
        s.setDraftZone({ u0: drag.u0, v0: drag.v0, u1: clamp01(u), v1: clamp01(v) });
        return;
      }
      if (pointers.size) return;
      hoverAt(x, y);
    };
    const hitAt = (x: number, y: number): HoverTarget | null => {
      const f = frame();
      let hit: HoverTarget | null = null;
      for (let i = LAYERS.length - 1; i >= 0 && !hit; i--) hit = LAYERS[i].hitTest?.(f, x, y) ?? null;   // topmost layer wins
      return hit;
    };
    const target = (h: HoverTarget | null) => (h ? ("event" in h ? h.event : h.actor) : null);
    // Tooltip target under (x, y); the pointer cursor over a marker or player beats the zoomed map's grab hand.
    const hoverAt = (x: number, y: number) => {
      const s = useApp.getState(), hit = hitAt(x, y);
      stage.classList.toggle("on-marker", hit !== null);
      const same = target(hit) === target(s.hover) && (!hit || (s.hover?.x === x && s.hover?.y === y));
      if (!same) s.setHover(hit ? { ...hit, x, y } : null);
    };
    // Esc or Z while dragging a zone leaves zone mode: forget the drag so releasing doesn't create a zone.
    const unsubZoning = useApp.subscribe((s, prev) => { if (prev.zoning && !s.zoning) drag = null; });
    const onEnd = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      // A click (press and release within a few px) on a player's dot focuses that player, like the roster does.
      if (press && !pointers.size) {
        const [x, y] = local(e), moved = Math.hypot(x - press[0], y - press[1]) > 4;
        press = null;
        const hit = moved ? null : hitAt(x, y);
        if (hit && "actor" in hit) useApp.getState().setFocus(hit.actor.id);
        hoverAt(x, y);
      }
      if (pointers.size < 2) pinch = null;
      if (!pointers.size) { pan = null; stage.classList.remove("panning"); }
      if (!drag) return;
      const s = useApp.getState(), d = s.draftZone;
      drag = null;
      s.setDraftZone(null);
      if (d && Math.abs(d.u1 - d.u0) > MIN_ZONE && Math.abs(d.v1 - d.v0) > MIN_ZONE) s.setZone(d);
      s.setZoning(false);
    };
    const onLeave = () => { last = null; stage.classList.remove("on-marker"); if (useApp.getState().hover) useApp.getState().setHover(null); };
    // Trackpad pinch arrives as wheel + ctrlKey. preventDefault stops the browser's page zoom, over the map only.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const [x, y] = local(e);
      if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) && mapper.zoom > 1) {
        mapper.panBy(-e.deltaX, -e.deltaY);
      } else {
        const unit = e.deltaMode === 1 ? 16 : 1;  // lines vs pixels
        mapper.zoomAt(Math.exp(-e.deltaY * unit * (e.ctrlKey ? 0.01 : 0.0025)), x, y);
      }
      viewChanged();
      if (!pointers.size) hoverAt(x, y);   // markers moved under a still pointer: re-check the tooltip
    };
    const stopGesture = (e: Event) => e.preventDefault();  // Safari's own pinch
    const onDbl = () => { mapper.reset(); viewChanged(); };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, select, textarea") || e.metaKey || e.ctrlKey) return;
      const c = () => [mapper.width / 2, mapper.height / 2] as const;
      if (e.key === "+" || e.key === "=") { mapper.zoomAt(1.5, ...c()); viewChanged(); }
      else if (e.key === "-") { mapper.zoomAt(1 / 1.5, ...c()); viewChanged(); }
      else if (e.key === "0") { mapper.reset(); viewChanged(); }
    };
    const onZoomCmd = (e: Event) => {
      const cmd = (e as CustomEvent<"in" | "out" | "fit">).detail;
      if (cmd === "fit") mapper.reset();
      else mapper.zoomAt(cmd === "in" ? 1.5 : 1 / 1.5, mapper.width / 2, mapper.height / 2);
      viewChanged();
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onEnd);
    canvas.addEventListener("pointercancel", onEnd);
    canvas.addEventListener("lostpointercapture", onEnd);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("dblclick", onDbl);
    stage.addEventListener("gesturestart", stopGesture);
    stage.addEventListener("gesturechange", stopGesture);
    stage.addEventListener("recon:zoom", onZoomCmd);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      unsub();
      unsubZoning();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onEnd);
      canvas.removeEventListener("pointercancel", onEnd);
      canvas.removeEventListener("lostpointercapture", onEnd);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("dblclick", onDbl);
      stage.removeEventListener("gesturestart", stopGesture);
      stage.removeEventListener("gesturechange", stopGesture);
      stage.removeEventListener("recon:zoom", onZoomCmd);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const zoom = (cmd: "in" | "out" | "fit") => stageRef.current?.dispatchEvent(new CustomEvent("recon:zoom", { detail: cmd }));

  return (
    <div ref={stageRef} className={`mapcanvas${zoning ? " zoning" : ""}`}>
      <canvas ref={canvasRef} role="img" aria-label={`${mapLabel} minimap with player journeys`} />
      <ZoomControls pct={zoomPct} onZoom={zoom} />
    </div>
  );
}
