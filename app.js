/* Reporte Alianza Código Rojo IPS — construcción de gráficas con Plotly */
(function () {
  "use strict";

  var DATA = window.REPORT_DATA;

  // Si por alguna razón no hay datos o Plotly, avisar en lugar de quedar en blanco.
  if (!DATA) {
    console.error("No se encontró window.REPORT_DATA (data.js no cargó).");
    return;
  }
  /* Animación de aparición al hacer scroll */
  (function reveal() {
    var els = document.querySelectorAll(".intro, .stats, section.panel, footer");
    els.forEach(function (el) { el.classList.add("reveal"); });
    if (!("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    els.forEach(function (el) { io.observe(el); });
  })();

  var hayPlotly = typeof Plotly !== "undefined";
  if (!hayPlotly) {
    document.querySelectorAll(".chart").forEach(function (el) {
      el.style.height = "auto";
      el.innerHTML =
        '<div style="padding:24px;color:#9d0208;font-size:.9rem">No se pudo cargar la ' +
        "librería de gráficos (plotly.min.js). Verifica que el archivo esté en la carpeta y recarga.</div>";
    });
  }

  var ROJO = "#d62828",
    ROJO_OSC = "#9d0208";
  var ESCALA_ROJA = [[0, "#fde0dc"], [0.5, "#e85d5d"], [1, "#9d0208"]];
  var FONT = { family: "Inter,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif", color: "#14161c" };
  var CFG = { responsive: true, displayModeBar: false };
  function fmt(n) { return n.toLocaleString("es-CO"); }

  /* ---- Tarjetas de cifras ---- */
  var periodo = DATA.months.length
    ? DATA.months[0].label + " – " + DATA.months[DATA.months.length - 1].label
    : "—";
  var cards = [
    { ic: "🚑", num: fmt(DATA.total), lab: "Atenciones analizadas" },
    { ic: "🏥", num: DATA.ips.length, lab: "IPS atendidas" },
    { ic: "📍", num: DATA.centers.length, lab: "Conglomerados (K-means)" },
    { ic: "🗓️", num: periodo, lab: "Periodo" }
  ];
  document.getElementById("stats").innerHTML = cards
    .map(function (c) {
      return '<div class="stat"><span class="ic">' + c.ic + '</span><div class="num">' +
        c.num + '</div><div class="lab">' + c.lab + "</div></div>";
    })
    .join("");

  /* ---- Conclusiones (derivadas de los datos; no dependen de Plotly) ---- */
  var byPctDesc = DATA.centers.slice().sort(function (a, b) { return b.pct - a.pct; });
  var top = byPctDesc[0], bot = byPctDesc[byPctDesc.length - 1];
  var ipsSorted = DATA.ips.slice().sort(function (a, b) { return b.n - a.n; });
  var ipsT = ipsSorted[0];
  var ipsShare = ((ipsT.n / DATA.total) * 100).toFixed(0);
  var pico = DATA.months.slice().sort(function (a, b) { return b.n - a.n; })[0];
  var items = [
    { h: "Demanda concentrada", p: "El <b>Centro " + top.id + "</b> concentra el <b>" + top.pct.toFixed(1) +
      "%</b> de las atenciones —más de 1 de cada 5—, frente al <b>" + bot.pct.toFixed(1) + "%</b> del Centro " +
      bot.id + ". La demanda no se distribuye de forma uniforme en la ciudad." },
    { h: "Ubicación de recursos", p: "Los 7 conglomerados ofrecen una partición de Bogotá útil para priorizar " +
      "dónde situar bases de ambulancia y reducir los tiempos de respuesta hacia las zonas de mayor concentración." },
    { h: "IPS predominante", p: "<b>" + ipsT.ips + "</b> reúne cerca del <b>" + ipsShare + "%</b> de los registros (" +
      fmt(ipsT.n) + " atenciones), por lo que marca la pauta de la operación." },
    { h: "Comportamiento temporal", p: "El volumen mensual alcanza su punto más alto en <b>" + pico.label +
      "</b> (" + fmt(pico.n) + " atenciones); el seguimiento mensual permite anticipar picos de demanda." }
  ];
  document.getElementById("conclu").innerHTML = items
    .map(function (i) { return '<div class="item"><h3>' + i.h + "</h3><p>" + i.p + "</p></div>"; })
    .join("");

  if (!hayPlotly) return;

  /* ---- Mapa: calor + centros ---- */
  var lat = DATA.points.map(function (p) { return p.lat; });
  var lon = DATA.points.map(function (p) { return p.lon; });
  var cen = DATA.centers.slice().sort(function (a, b) { return a.id - b.id; });
  Plotly.newPlot("mapa", [
    { type: "densitymapbox", lat: lat, lon: lon, radius: 14, colorscale: ESCALA_ROJA,
      showscale: false, hoverinfo: "skip", opacity: 0.75 },
    { type: "scattermapbox", lat: cen.map(function (c) { return c.lat; }),
      lon: cen.map(function (c) { return c.lon; }), mode: "markers+text",
      text: cen.map(function (c) { return String(c.id); }),
      textfont: { color: "#fff", size: 12, family: "Arial Black" },
      marker: { size: cen.map(function (c) { return 14 + c.pct * 1.4; }), color: ROJO_OSC, opacity: 0.95 },
      customdata: cen.map(function (c) { return c.pct; }),
      hovertemplate: "<b>Centro %{text}</b><br>%{customdata:.2f}% de atenciones<extra></extra>" }
  ], { mapbox: { style: "carto-positron", center: { lat: 4.66, lon: -74.09 }, zoom: 9.6 },
       margin: { t: 0, r: 0, b: 0, l: 0 }, font: FONT, showlegend: false }, CFG);

  /* ---- Mapa: ubicación idónea de las ambulancias (centros K-means) ---- */
  Plotly.newPlot("mapaAmbulancias", [
    { type: "scattermapbox", lat: lat, lon: lon, mode: "markers",
      marker: { size: 5, color: "rgba(120,130,140,.30)" }, hoverinfo: "skip" },
    { type: "scattermapbox", lat: cen.map(function (c) { return c.lat; }),
      lon: cen.map(function (c) { return c.lon; }), mode: "markers+text",
      text: cen.map(function (c) { return String(c.id); }),
      textfont: { color: "#fff", size: 13, family: "Arial Black" },
      marker: { size: cen.map(function (c) { return 20 + c.pct * 1.6; }),
                color: cen.map(function (c) { return c.pct; }), colorscale: ESCALA_ROJA, opacity: 0.97 },
      customdata: cen.map(function (c) { return [c.pct, c.n]; }),
      hovertemplate: "<b>Base %{text}</b><br>Cubre %{customdata[0]:.2f}% de las atenciones" +
        "<br>%{customdata[1]} registros<extra></extra>" }
  ], { mapbox: { style: "carto-positron", center: { lat: 4.66, lon: -74.09 }, zoom: 9.6 },
       margin: { t: 0, r: 0, b: 0, l: 0 }, font: FONT, showlegend: false }, CFG);

  /* ---- Cobertura por centro ---- */
  var cov = DATA.centers.slice().sort(function (a, b) { return a.pct - b.pct; });
  Plotly.newPlot("cobertura", [{
    type: "bar", orientation: "h",
    y: cov.map(function (c) { return "Centro " + c.id; }), x: cov.map(function (c) { return c.pct; }),
    text: cov.map(function (c) { return c.pct.toFixed(1) + "%"; }), textposition: "auto",
    marker: { color: cov.map(function (c) { return c.pct; }), colorscale: ESCALA_ROJA },
    hovertemplate: "%{y}: %{x:.2f}%<extra></extra>"
  }], { margin: { t: 10, r: 20, b: 36, l: 84 }, font: FONT,
        xaxis: { title: "% de atenciones", ticksuffix: "%", gridcolor: "#eef0f2", zeroline: false },
        yaxis: { automargin: true }, plot_bgcolor: "rgba(0,0,0,0)", paper_bgcolor: "rgba(0,0,0,0)" }, CFG);

  /* ---- Evolución mensual ---- */
  Plotly.newPlot("meses", [{
    type: "scatter", mode: "lines+markers",
    x: DATA.months.map(function (m) { return m.label; }), y: DATA.months.map(function (m) { return m.n; }),
    line: { color: ROJO, width: 3, shape: "spline" }, marker: { color: ROJO_OSC, size: 7 },
    fill: "tozeroy", fillcolor: "rgba(214,40,40,.12)",
    hovertemplate: "%{x}: %{y} atenciones<extra></extra>"
  }], { margin: { t: 10, r: 16, b: 50, l: 50 }, font: FONT,
        xaxis: { tickangle: -30, automargin: true },
        yaxis: { title: "Atenciones", gridcolor: "#eef0f2", zeroline: false, rangemode: "tozero" },
        plot_bgcolor: "rgba(0,0,0,0)", paper_bgcolor: "rgba(0,0,0,0)" }, CFG);

  /* ---- Atenciones por IPS ---- */
  var ips = DATA.ips.slice().sort(function (a, b) { return b.n - a.n; });
  Plotly.newPlot("ips", [{
    type: "bar", orientation: "h",
    y: ips.map(function (d) { return d.ips; }).reverse(),
    x: ips.map(function (d) { return d.n; }).reverse(),
    text: ips.map(function (d) { return fmt(d.n); }).reverse(), textposition: "auto",
    marker: { color: ROJO },
    hovertemplate: "%{y}: %{x} atenciones<extra></extra>"
  }], { margin: { t: 10, r: 24, b: 40, l: 140 }, font: FONT,
        xaxis: { title: "Atenciones", gridcolor: "#eef0f2", zeroline: false },
        yaxis: { automargin: true }, plot_bgcolor: "rgba(0,0,0,0)", paper_bgcolor: "rgba(0,0,0,0)" }, CFG);
  document.getElementById("ipsCap").innerHTML =
    "<b>" + ipsT.ips + "</b> concentra el <b>" + ((ipsT.n / DATA.total) * 100).toFixed(1) +
    "%</b> de las atenciones (" + fmt(ipsT.n) + " de " + fmt(DATA.total) + ").";
})();
