"use client";

import { useEffect, type SyntheticEvent } from "react";
import { startApp } from "@/lib/ngate/app";

/** Swaps the remote NETKON logo for a text mark when it cannot load. */
function logoFallback(e: SyntheticEvent<HTMLImageElement>) {
  const b = document.createElement("b");
  b.textContent = "NETKON";
  b.style.cssText = "color:#ff4747;font-family:var(--f-display)";
  e.currentTarget.replaceWith(b);
}

/**
 * Renders the workbench shell (header, library, 3D view, inspector, status line)
 * and hands it to the imperative app, which wires the scene, simulation and UI.
 */
export default function Simulator() {
  useEffect(() => startApp(), []);

  return (
    <>
<div id="app">
  <header>
    <button className="btn sm" id="libtoggle" aria-label="Malzeme kütüphanesi">☰ Malzeme</button>
    <div className="brand">
      <a href="https://netkon.com.tr/" target="_blank" rel="noopener" title="NETKON"><img src="https://netkon.com.tr/images/218/17341661/images-eAoGAvTIP4bHs3qK_-TxTQ.png" alt="NETKON" onError={logoFallback} /></a>
      <div><b>nGATE <span>3D</span></b><span className="by">Pano Simülatörü</span></div>
    </div>
    <input id="pname" defaultValue="Yeni pano" aria-label="Proje adı" />
    <div className="hbtns">
      <button className="btn" id="bEx">Örnekler</button>
      <button className="btn hide-m" id="bNew">Yeni</button>
      <button className="btn" id="bSave">Kaydet / Aç</button>
      <button className="btn hide-m" id="bShare">Paylaş</button>
      <button className="btn" id="bBom">Malzeme listesi</button>
      <button className="btn" id="bChk">Kontrol</button>
      <button className="btn hide-m" id="bFault">Arıza koy</button>
      <button className="btn hide-m" id="bAbout">NETKON</button>
      <button className="btn" id="bHelp">?</button>
    </div>
  </header>
  <aside id="lib"><input id="libsearch" placeholder="Malzeme ara: kontaktör, otomat…" aria-label="Malzeme ara" /><div id="liblist"></div></aside>
  <main id="view">
    <div id="tools">
      <button className="tb on" data-tool="select">Seç <kbd>V</kbd></button>
      <button className="tb" data-tool="wire">Kablo <kbd>W</kbd></button>
      <button className="tb" data-tool="meter">Multimetre <kbd>M</kbd></button>
      <button className="tb" data-tool="clamp">Pens <kbd>A</kbd></button>
      <span className="tsep"></span>
      <button className="tb" id="bDoor">Kapak: açık <kbd>D</kbd></button>
      <button className="tb" id="bDuct">Kanal kapağı</button>
      <button className="tb" id="bLive">Gerilim</button>
    </div>
    <div id="wireopts" hidden></div>
    <div id="mm" hidden>
      <div className="lcd" id="mmlcd">---</div>
      <div className="modes" id="mmmodes"><button data-m="V">V~</button><button data-m="R">Ω</button><button data-m="C">·))</button><button data-m="A">A</button></div>
      <p id="mmhelp"></p>
      <div className="probes"><span id="pr1" style={{borderLeft:"3px solid #e33"}}>Kırmızı: –</span><span id="pr2" style={{borderLeft:"3px solid #ddd"}}>Siyah: –</span></div>
    </div>
    <div id="viewbtns"><button className="btn sm" data-cam="front">Önden</button><button className="btn sm" data-cam="iso">Açılı</button><button className="btn sm" data-cam="door">Kapak</button><button className="btn sm" data-cam="field">Saha</button><button className="btn sm" id="insptoggle">Özellikler</button></div>
    <div id="power"><div className="lbl">ENERJİ<small id="psub">Kesik</small></div><button id="pbtn" aria-label="Enerji ver / kes"></button></div>
    <div id="tip" hidden></div>
  </main>
  <aside id="insp"></aside>
  <footer id="stat"><span id="statmsg" className="lv-info">Hazır.</span><button className="btn sm" id="bLog">Olay günlüğü</button><button className="btn sm" id="bUndo" title="Geri al (Ctrl+Z)">Geri al</button></footer>
</div>
<div id="modal" hidden><div className="box"><div className="mh"><b id="mt"></b><button className="btn sm" id="mclose">Kapat</button></div><div className="mb" id="mbody"></div></div></div>
    </>
  );
}
