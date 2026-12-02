"use client";

import dynamic from "next/dynamic";

// WebGL, canvas textures and localStorage only exist in the browser.
const Simulator = dynamic(() => import("./Simulator"), {
  ssr: false,
  loading: () => <div className="boot">nGATE 3D yükleniyor…</div>,
});

export default function SimulatorClient() {
  return <Simulator />;
}
