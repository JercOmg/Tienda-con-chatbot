"""Genera las gráficas del informe de pruebas a partir de los resultados de k6.

Uso (en cualquier entorno con matplotlib):  python perf/graficas.py
Salida: docs/graficas/*.png
"""
import csv
import gzip
import json
from collections import defaultdict
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

RAIZ = Path(__file__).resolve().parent
RES = RAIZ / "resultados"
OUT = RAIZ.parent / "docs" / "graficas"
OUT.mkdir(parents=True, exist_ok=True)

# Paleta categórica validada (orden fijo) + tokens de texto/superficie
AZUL, NARANJA, AQUA = "#2a78d6", "#eb6834", "#1baf7a"
TXT, TXT2, GRID, SURF = "#0b0b0b", "#52514e", "#e6e5e0", "#fcfcfb"

plt.rcParams.update({
    "figure.facecolor": SURF, "axes.facecolor": SURF, "savefig.facecolor": SURF,
    "axes.edgecolor": GRID, "axes.labelcolor": TXT2, "xtick.color": TXT2, "ytick.color": TXT2,
    "axes.spines.top": False, "axes.spines.right": False, "axes.grid": True, "grid.color": GRID,
    "grid.linewidth": 0.8, "axes.axisbelow": True, "font.size": 10, "axes.titlesize": 12,
    "axes.titleweight": "bold", "axes.titlecolor": TXT, "axes.titlelocation": "left", "legend.frameon": False,
})


def summary(nombre):
    return json.loads((RES / f"{nombre}.json").read_text(encoding="utf-8"))["metrics"]


def fig_latencias():
    esc = [
        ("Catálogo\nvía gateway", summary("catalogo-gateway")["http_req_duration"]),
        ("Catálogo\ndirecto", summary("catalogo-directo")["http_req_duration"]),
        ("Login\n(20 req/s)", summary("login-chatbot")["http_req_duration{endpoint:login}"]),
        ("Chatbot\n(20 usuarios)", summary("login-chatbot")["http_req_duration{endpoint:chatbot}"]),
        ("Checkout Saga\n(hasta 100 usuarios)", summary("checkout-estres")["checkout_duracion"]),
    ]
    fig, ax = plt.subplots(figsize=(9, 4.4))
    w = 0.26
    for i, (clave, nombre, color) in enumerate([("med", "p50", AZUL), ("p(95)", "p95", NARANJA), ("p(99)", "p99", AQUA)]):
        xs = [j + (i - 1) * (w + 0.02) for j in range(len(esc))]
        vals = [m[clave] for _, m in esc]
        ax.bar(xs, vals, width=w, color=color, label=nombre, edgecolor=SURF, linewidth=1.5)
        for x, v in zip(xs, vals):
            ax.text(x, v * 1.12, f"{v:,.0f}" if v >= 10 else f"{v:.1f}", ha="center", va="bottom", fontsize=7.5, color=TXT2)
    ax.set_yscale("log")
    ax.set_ylim(1, 3000)
    ax.set_xticks(range(len(esc)), [e[0] for e in esc])
    ax.set_ylabel("Latencia (ms, escala log)")
    ax.set_title("Latencia por escenario de carga (k6)")
    ax.legend(ncols=3, loc="upper left")
    ax.axhline(500, color=TXT2, lw=0.8, ls="--")
    ax.text(-0.45, 560, "umbral 500 ms", ha="left", va="bottom", fontsize=8, color=TXT2)
    fig.tight_layout()
    fig.savefig(OUT / "latencias-escenarios.png", dpi=180)
    plt.close(fig)


def fig_antes_despues():
    """Misma carga que la práctica anterior (autocannon): 50 conexiones al catálogo / 10 al login, sin pausas, 15 s."""
    m = lambda n: summary(n)  # noqa: E731
    filas = [  # (nombre, antes_p50, antes_rps, despues_metricas)
        ("Catálogo vía gateway", 3466, 970, m("comp-catalogo-gateway")),
        ("Catálogo directo", 16, 2945, m("comp-catalogo-directo")),
        ("Login vía gateway", 4056, 14.6, m("comp-login-gateway")),
    ]
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10, 3.4), sharey=True)
    ys = range(len(filas))
    for i, (nombre, a50, arps, d) in enumerate(filas):
        d50 = d["http_req_duration"]["med"]
        drps = d["http_reqs"]["rate"]
        ax1.barh(i + 0.19, a50, height=0.36, color=NARANJA, edgecolor=SURF, label="Antes (práctica anterior)" if i == 0 else None)
        ax1.barh(i - 0.19, d50, height=0.36, color=AZUL, edgecolor=SURF, label="Después (proyecto final)" if i == 0 else None)
        ax1.text(a50 * 1.15, i + 0.19, f"{a50:,.0f}", va="center", fontsize=8, color=TXT2)
        ax1.text(d50 * 1.15, i - 0.19, f"{d50:,.0f}", va="center", fontsize=8, color=TXT)
        ax2.barh(i + 0.19, arps, height=0.36, color=NARANJA, edgecolor=SURF)
        ax2.barh(i - 0.19, drps, height=0.36, color=AZUL, edgecolor=SURF)
        ax2.text(arps + 40, i + 0.19, f"{arps:,.0f}", va="center", fontsize=8, color=TXT2)
        ax2.text(drps + 40, i - 0.19, f"{drps:,.0f}", va="center", fontsize=8, color=TXT)
    ax1.set_xscale("log")
    ax1.set_xlim(1, 30000)
    ax1.set_xlabel("Latencia mediana (ms, log) — menor es mejor")
    ax1.set_yticks(list(ys), [f[0] for f in filas])
    ax1.invert_yaxis()
    ax2.set_xlim(0, 3700)
    ax2.set_xlabel("Peticiones por segundo — mayor es mejor")
    for ax in (ax1, ax2):
        ax.grid(axis="y", visible=False)
    fig.suptitle("Antes vs. después en las mismas condiciones de carga", x=0.01, ha="left", fontweight="bold", color=TXT)
    fig.legend(loc="upper right", ncols=2, bbox_to_anchor=(0.99, 1.0))
    fig.tight_layout(rect=(0, 0, 1, 0.9))
    fig.savefig(OUT / "antes-despues.png", dpi=180)
    plt.close(fig)


def fig_checkout_tiempo():
    """Serie temporal del estrés: usuarios virtuales, throughput y p95 (tres paneles, un eje Y cada uno)."""
    vus, reqs, durs = {}, defaultdict(int), defaultdict(list)
    with gzip.open(RES / "checkout-estres.csv.gz", "rt", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            t = int(r["timestamp"])
            if r["metric_name"] == "vus":
                vus[t] = float(r["metric_value"])
            elif r["url"].endswith("/checkout") and r["metric_name"] == "http_reqs":
                reqs[t // 5] += 1
            elif r["url"].endswith("/checkout") and r["metric_name"] == "http_req_duration":
                durs[t // 5].append(float(r["metric_value"]))
    t0 = min(vus)
    tv = sorted(vus)
    bins = sorted(reqs)
    p95 = lambda xs: sorted(xs)[int(0.95 * (len(xs) - 1))]  # noqa: E731

    fig, axs = plt.subplots(3, 1, figsize=(9, 6.2), sharex=True)
    axs[0].plot([t - t0 for t in tv], [vus[t] for t in tv], color=TXT2, lw=2)
    axs[0].set_title("Prueba de estrés del checkout: carga aplicada y respuesta del sistema")
    axs[0].set_ylabel("Usuarios\nvirtuales")
    axs[1].plot([b * 5 - t0 for b in bins], [reqs[b] / 5 for b in bins], color=AZUL, lw=2)
    axs[1].set_ylabel("Compras / s")
    axs[2].plot([b * 5 - t0 for b in bins], [p95(durs[b]) for b in bins], color=NARANJA, lw=2)
    axs[2].set_ylabel("p95 checkout\n(ms)")
    axs[2].set_ylim(0, 1000)
    axs[2].set_xlabel("Tiempo (s)")
    pico = max(bins, key=lambda b: reqs[b])
    axs[1].annotate(f"pico {reqs[pico] / 5:.0f} compras/s", (pico * 5 - t0, reqs[pico] / 5), textcoords="offset points",
                    xytext=(-90, -14), fontsize=8.5, color=TXT)
    fig.tight_layout()
    fig.savefig(OUT / "checkout-estres.png", dpi=180)
    plt.close(fig)


def fig_chatbot():
    d = json.loads((RES / "chatbot-modelo.json").read_text(encoding="utf-8"))
    cv = d["validacion_cruzada"]
    fig, ax = plt.subplots(figsize=(6.5, 3))
    xs = range(1, len(cv["accuracy_por_pliegue"]) + 1)
    ax.bar(xs, [a * 100 for a in cv["accuracy_por_pliegue"]], color=AZUL, width=0.55, edgecolor=SURF)
    for x, a in zip(xs, cv["accuracy_por_pliegue"]):
        ax.text(x, a * 100 + 1.5, f"{a * 100:.1f} %", ha="center", fontsize=8.5, color=TXT2)
    ax.axhline(cv["accuracy_media"] * 100, color=TXT2, ls="--", lw=0.8)
    ax.text(5.4, cv["accuracy_media"] * 100 + 1, f"media {cv['accuracy_media'] * 100:.1f} %", ha="right", fontsize=8.5, color=TXT)
    ax.axhline(100 / 15, color=NARANJA, lw=1)
    ax.text(5.4, 100 / 15 + 1.5, "azar (15 intenciones) 6,7 %", ha="right", fontsize=8.5, color=TXT2)
    ax.set_ylim(0, 105)
    ax.set_xticks(list(xs), [f"Pliegue {x}" for x in xs])
    ax.set_ylabel("Exactitud (%)")
    ax.set_title("Modelo de intenciones de NEXI: validación cruzada (k = 5)")
    ax.grid(axis="x", visible=False)
    fig.tight_layout()
    fig.savefig(OUT / "chatbot-validacion-cruzada.png", dpi=180)
    plt.close(fig)


if __name__ == "__main__":
    fig_latencias()
    fig_antes_despues()
    fig_checkout_tiempo()
    fig_chatbot()
    print("Gráficas generadas en", OUT)
