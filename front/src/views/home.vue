<script>
import { mapActions, mapState } from "vuex";
import logo from "@/assets/logo.png";
import { apariencia, listaFondos, esVideoPortada } from "@/theme";

function mezclar(lista) {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
}

function publicado(item) {
    return item.publicado == true;
}

const disparadoresPropios = new WeakSet();
let escuchaLista = false;

function textoPlano(nodo) {
    return (nodo?.textContent || "").replace(/\s+/g, " ").trim();
}

function nombreAccesible(trigger) {
    const etiquetado = trigger.getAttribute("aria-labelledby");
    if (etiquetado) {
        return etiquetado
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent || "")
            .join(" ");
    }
    if (trigger.hasAttribute("aria-label")) {
        return trigger.getAttribute("aria-label");
    }
    const partes = [];
    trigger.querySelectorAll("img[alt]").forEach((img) => partes.push(img.alt));
    partes.push(trigger.textContent || "");
    const unido = partes.join(" ").replace(/\s+/g, " ").trim();
    return unido || trigger.getAttribute("title") || "";
}

function cablearFichas(raiz) {
    if (!raiz) {
        return;
    }
    raiz.querySelectorAll("[interestfor]").forEach((trigger) => {
        const hint = document.getElementById(trigger.getAttribute("interestfor"));
        if (!hint || hint.getAttribute("popover") !== "hint") {
            return;
        }
        const nombre = nombreAccesible(trigger).replace(/\s+/g, " ").trim();
        const texto = textoPlano(hint);
        if (nombre && nombre === texto) {
            return;
        }
        if (!hint.getAttribute("role")) {
            hint.setAttribute("role", "tooltip");
        }
        if (!nombre) {
            if (!trigger.hasAttribute("aria-labelledby")) {
                trigger.setAttribute("aria-labelledby", hint.id);
            }
            return;
        }
        const abre = trigger.getAttribute("popovertarget") === hint.id || trigger.getAttribute("commandfor") === hint.id;
        if (abre) {
            if (!trigger.hasAttribute("aria-expanded")) {
                trigger.setAttribute("aria-expanded", hint.matches(":popover-open") ? "true" : "false");
                disparadoresPropios.add(trigger);
            }
        } else if (!trigger.hasAttribute("aria-describedby")) {
            trigger.setAttribute("aria-describedby", hint.id);
        }
    });
}

function escucharFichas() {
    if (escuchaLista) {
        return;
    }
    escuchaLista = true;
    document.addEventListener("toggle", (evento) => {
        const hint = evento.target;
        if (!(hint instanceof Element) || !hint.id) {
            return;
        }
        document.querySelectorAll(`[interestfor="${CSS.escape(hint.id)}"]`).forEach((trigger) => {
            if (disparadoresPropios.has(trigger)) {
                trigger.setAttribute("aria-expanded", evento.newState === "open" ? "true" : "false");
            }
        });
    }, true);
    const sonda = document.createElement("div");
    sonda.popover = "hint";
    if (sonda.popover !== "hint") {
        document.addEventListener("beforetoggle", (evento) => {
            const hint = evento.target;
            if (!(hint instanceof Element) || evento.newState !== "open" || hint.getAttribute("popover") !== "hint") {
                return;
            }
            if (document.querySelector(`[popovertarget="${CSS.escape(hint.id)}"]`)) {
                hint.popover = "auto";
            }
        }, true);
    }
}

async function cargarApoyos() {
    if (!("interestForElement" in HTMLButtonElement.prototype)) {
        await import("interestfor");
    }
    if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
        await import("@oddbird/popover-polyfill");
    }
    if (!CSS.supports("anchor-name: --a")) {
        await import("@oddbird/css-anchor-positioning");
    }
}

export default {
    data() {
        return {
            idIPS: "1",
            logo,
            servicios: [],
            clases: [],
            tienda: [],
            actuales: { servicios: 0, clases: 0, tienda: 0 },
            estados: { servicios: "", clases: "", tienda: "" },
            vistos: {},
            relojFondo: null,
            fondosVisibles: ["", ""],
            capaActiva: 0,
            fondoActual: "",
            fondoToken: 0,
            rotacion: {},
            relojFotos: null,
            datoAbierto: "quienes",
            datoEmpresa: null,
            catalogoId: "",
        };
    },
    methods: {
        ...mapActions("Auth", ["getDataIPSbyParam"]),
        ...mapActions("vitrina", ["load_Vitrina"]),
        tamanoLogoCss(value) {
            const parsed = Number.parseInt(value, 10);
            const pixels = Number.isFinite(parsed) ? Math.max(48, parsed) : 112;
            return `${pixels}px`;
        },
        rellenoLogoCss(value) {
            const parsed = Number.parseInt(value, 10);
            const pixels = Number.isFinite(parsed) ? Math.min(80, Math.max(0, parsed)) : 0;
            return `${pixels}px`;
        },
        estiloLogoEmpresa(empresa) {
            return {
                "--tamano-logo": this.tamanoLogoCss(empresa && empresa.tamanoLogo),
                "--relleno-logo": this.rellenoLogoCss(empresa && empresa.paddingLogo),
            };
        },
        manejarMensaje(mensaje) {
            this.enviarWhatsApp(`Hola, me interesa ${mensaje} desde la página web`);
        },
        enviarWhatsApp(texto) {
            const celular = this.DataEmpresa?.[0]?.wsp;
            if (!celular) {
                return false;
            }
            window.open(`https://wa.me/${celular}?text=${encodeURIComponent(texto)}`);
            return true;
        },
        pistaDe(origen) {
            return origen.closest(".inicio-carril")?.querySelector(".inicio-carril-pista");
        },
        indiceVisible(pista) {
            const centro = pista.scrollLeft + pista.clientWidth / 2;
            let mejor = 0;
            let distancia = Infinity;
            [...pista.children].forEach((slide, indice) => {
                const medio = slide.offsetLeft + slide.offsetWidth / 2;
                const diferencia = Math.abs(medio - centro);
                if (diferencia < distancia) {
                    distancia = diferencia;
                    mejor = indice;
                }
            });
            return mejor;
        },
        desplazamiento() {
            return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
        },
        desplazarA(pista, indice) {
            const slide = pista.children[indice];
            if (!slide) {
                return;
            }
            const left = slide.offsetLeft - (pista.clientWidth - slide.offsetWidth) / 2;
            pista.scrollTo({ left: Math.max(0, left), behavior: this.desplazamiento() });
            this.actuales[pista.dataset.carril] = indice;
        },
        mover(evento) {
            const pista = this.pistaDe(evento.currentTarget);
            const total = pista?.children.length || 0;
            if (!total) {
                return;
            }
            const actual = this.indiceVisible(pista);
            const adelante = evento.currentTarget.dataset.direction === "next";
            let siguiente = adelante ? actual + 1 : actual - 1;
            if (total >= 3) {
                siguiente = (siguiente + total) % total;
            } else {
                siguiente = Math.min(total - 1, Math.max(0, siguiente));
            }
            this.desplazarA(pista, siguiente);
        },
        irA(evento, indice) {
            const pista = this.pistaDe(evento.currentTarget);
            if (pista) {
                this.desplazarA(pista, indice);
            }
        },
        sincronizarBotones(pista) {
            const total = pista.children.length;
            const indice = this.indiceVisible(pista);
            const seccion = pista.closest(".inicio-carril");
            const anterior = seccion.querySelector('[data-direction="previous"]');
            const siguiente = seccion.querySelector('[data-direction="next"]');
            if (total >= 3) {
                anterior.disabled = false;
                siguiente.disabled = false;
                return;
            }
            const sinAnterior = indice <= 0;
            const sinSiguiente = indice >= total - 1;
            if (sinAnterior && document.activeElement === anterior) {
                siguiente.focus();
            }
            if (sinSiguiente && document.activeElement === siguiente) {
                anterior.focus();
            }
            anterior.disabled = sinAnterior;
            siguiente.disabled = sinSiguiente;
        },
        alDesplazar(evento) {
            const pista = evento.currentTarget;
            if (pista.dataset.cuadro) {
                return;
            }
            pista.dataset.cuadro = "1";
            requestAnimationFrame(() => {
                delete pista.dataset.cuadro;
                const id = pista.dataset.carril;
                const indice = this.indiceVisible(pista);
                if (this.actuales[id] !== indice) {
                    this.actuales[id] = indice;
                }
                if (!("onscrollend" in window)) {
                    clearTimeout(pista._espera);
                    pista._espera = setTimeout(() => this.alAsentar({ currentTarget: pista }), 120);
                }
            });
        },
        ajustarCarriles() {
            if (!this.$el) {
                return;
            }
            this.$el.querySelectorAll(".inicio-carril-pista").forEach((pista) => this.sincronizarBotones(pista));
            cablearFichas(this.$el);
        },
        fichaId(item, ambito = "") {
            return `ficha-${ambito}${item.id}`;
        },
        ancla(item, ambito = "") {
            return `--ficha-${ambito}${item.id}`;
        },
        valoresDe(item) {
            if (Array.isArray(item.precios) && item.precios.length) {
                return item.precios.map((fila) => ({ cant: fila.cant, precio: fila.precio }));
            }
            if (item.precio != null && item.precio !== "") {
                return [{ cant: item.cant || 1, precio: item.precio }];
            }
            return [];
        },
        moneda(valor) {
            const numero = Number(valor);
            if (!Number.isFinite(numero)) {
                return valor ?? "";
            }
            return new Intl.NumberFormat("es-CO", {
                style: "currency",
                currency: "COP",
                maximumFractionDigits: 0,
            }).format(numero);
        },
        esVideo(url) {
            return esVideoPortada(url);
        },
        reducirMovimiento() {
            return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        },
        mediosDeCapa(indice) {
            if (!this.$el) {
                return [];
            }
            return [...this.$el.querySelectorAll(`.inicio-fondo[data-capa="${indice}"] img, .inicio-fondo[data-capa="${indice}"] video`)];
        },
        esperarMedio(medio) {
            if (medio.tagName === "IMG") {
                if (medio.complete) {
                    return Promise.resolve();
                }
                return new Promise((resolve) => {
                    medio.addEventListener("load", resolve, { once: true });
                    medio.addEventListener("error", resolve, { once: true });
                });
            }
            medio.muted = true;
            if (medio.readyState >= 2) {
                return Promise.resolve();
            }
            return new Promise((resolve) => {
                medio.addEventListener("loadeddata", resolve, { once: true });
                medio.addEventListener("error", resolve, { once: true });
            });
        },
        reproducirCapa(indice) {
            this.mediosDeCapa(indice).forEach((medio) => {
                if (medio.tagName !== "VIDEO") {
                    return;
                }
                if (this.reducirMovimiento()) {
                    medio.pause();
                    return;
                }
                medio.muted = true;
                medio.play().catch(() => {});
            });
        },
        pausarCapa(indice) {
            this.mediosDeCapa(indice).forEach((medio) => {
                if (medio.tagName === "VIDEO") {
                    medio.pause();
                }
            });
        },
        async mostrarFondo(url) {
            const token = ++this.fondoToken;
            if (!url) {
                this.fondosVisibles = ["", ""];
                this.capaActiva = 0;
                return;
            }
            if (!this.fondosVisibles[this.capaActiva]) {
                this.fondosVisibles.splice(0, 1, url);
                this.capaActiva = 0;
                await this.$nextTick();
                if (token !== this.fondoToken) {
                    return;
                }
                await Promise.all(this.mediosDeCapa(0).map((medio) => this.esperarMedio(medio)));
                this.reproducirCapa(0);
                return;
            }
            if (this.fondosVisibles[this.capaActiva] === url) {
                this.reproducirCapa(this.capaActiva);
                return;
            }
            const destino = this.capaActiva === 0 ? 1 : 0;
            this.fondosVisibles.splice(destino, 1, url);
            await this.$nextTick();
            await Promise.all(this.mediosDeCapa(destino).map((medio) => this.esperarMedio(medio)));
            if (token !== this.fondoToken) {
                return;
            }
            this.capaActiva = destino;
            this.reproducirCapa(destino);
            this.pausarCapa(1 - destino);
        },
        imagenesDe(item) {
            const lista = Array.isArray(item?.imagenes) ? item.imagenes.filter(Boolean) : [];
            if (lista.length) {
                return lista.slice(0, 3);
            }
            return item?.img ? [item.img] : [];
        },
        idItem(item) {
            return String(item?.id || item?.nombre || "");
        },
        prepararRotacion() {
            const siguiente = {};
            this.paneles.forEach((panel) => {
                panel.items.forEach((item) => {
                    const lista = this.imagenesDe(item);
                    if (!lista.length) {
                        return;
                    }
                    const id = this.idItem(item);
                    const previa = this.rotacion[id];
                    if (previa && lista.includes(previa.actual)) {
                        siguiente[id] = previa;
                        return;
                    }
                    const actual = lista[Math.floor(Math.random() * lista.length)];
                    siguiente[id] = { capas: [actual, ""], activa: 0, actual };
                });
            });
            this.rotacion = siguiente;
            this.programarFotos();
        },
        programarFotos() {
            clearInterval(this.relojFotos);
            this.relojFotos = null;
            if (this.reducirMovimiento() || !this.hayVariasFotos) {
                return;
            }
            this.relojFotos = setInterval(() => {
                this.avanzarFotos();
            }, this.segundosFoto * 1000);
        },
        async avanzarFotos() {
            const trabajos = [];
            this.paneles.forEach((panel) => {
                panel.items.forEach((item) => {
                    const lista = this.imagenesDe(item);
                    const estado = this.rotacion[this.idItem(item)];
                    if (!estado || lista.length < 2) {
                        return;
                    }
                    const otras = lista.filter((url) => url !== estado.actual);
                    const siguiente = otras[Math.floor(Math.random() * otras.length)];
                    trabajos.push(this.fundirFoto(estado, siguiente));
                });
            });
            await Promise.all(trabajos);
        },
        fundirFoto(estado, url) {
            return new Promise((resolve) => {
                const imagen = new Image();
                const terminar = async () => {
                    const destino = estado.activa === 0 ? 1 : 0;
                    estado.capas.splice(destino, 1, url);
                    await this.$nextTick();
                    await new Promise((listo) => {
                        requestAnimationFrame(() => requestAnimationFrame(listo));
                    });
                    estado.activa = destino;
                    estado.actual = url;
                    resolve();
                };
                imagen.onload = terminar;
                imagen.onerror = terminar;
                imagen.src = url;
            });
        },
        capasDe(item) {
            return this.rotacion[this.idItem(item)]?.capas || this.imagenesDe(item).slice(0, 1);
        },
        activaDe(item) {
            return this.rotacion[this.idItem(item)]?.activa || 0;
        },
        fotoActual(item) {
            return this.rotacion[this.idItem(item)]?.actual || this.imagenesDe(item)[0] || "";
        },
        abrirDato(clave, empresa) {
            this.datoAbierto = clave;
            this.datoEmpresa = empresa;
            this.$nextTick(() => this.$refs.datoDialog?.showModal());
        },
        cablearDato() {
            this.cablearDialog(this.$refs.datoDialog);
            this.cablearDialog(this.$refs.catalogoDialog);
        },
        cablearDialog(dialog) {
            if (!dialog || dialog.dataset.luz === "1" || "closedBy" in HTMLDialogElement.prototype) {
                return;
            }
            dialog.dataset.luz = "1";
            const fuera = (evento) => {
                const caja = dialog.getBoundingClientRect();
                return evento.clientX < caja.left || evento.clientX > caja.right || evento.clientY < caja.top || evento.clientY > caja.bottom;
            };
            let presionadoFuera = false;
            dialog.addEventListener("pointerdown", (evento) => {
                presionadoFuera = fuera(evento);
            });
            dialog.addEventListener("pointerup", (evento) => {
                if (presionadoFuera && fuera(evento)) {
                    dialog.close();
                }
            });
        },
        abrirCatalogo(id) {
            this.catalogoId = id;
            this.$nextTick(() => {
                this.$refs.catalogoDialog?.showModal();
                cablearFichas(this.$refs.catalogoDialog);
            });
        },
        programarFondos() {
            clearInterval(this.relojFondo);
            this.relojFondo = null;
            const lista = listaFondos(apariencia.fondoPortada);
            if (!lista.length) {
                this.fondoActual = "";
                this.mostrarFondo("");
                return;
            }
            if (!lista.includes(this.fondoActual)) {
                this.fondoActual = lista[Math.floor(Math.random() * lista.length)];
                this.mostrarFondo(this.fondoActual);
            } else {
                this.reproducirCapa(this.capaActiva);
            }
            if (lista.length < 2) {
                return;
            }
            this.relojFondo = setInterval(() => {
                const otras = lista.filter((item) => item !== this.fondoActual);
                this.fondoActual = otras[Math.floor(Math.random() * otras.length)];
                this.mostrarFondo(this.fondoActual);
            }, 10000);
        },
        alAsentar(evento) {
            const pista = evento.currentTarget;
            const id = pista.dataset.carril;
            const total = pista.children.length;
            if (!total) {
                return;
            }
            const indice = this.indiceVisible(pista);
            this.actuales[id] = indice;
            this.sincronizarBotones(pista);
            if (this.vistos[id] === undefined) {
                this.vistos[id] = indice;
                return;
            }
            if (this.vistos[id] !== indice) {
                this.vistos[id] = indice;
                this.estados[id] = `Elemento ${indice + 1} de ${total}`;
            }
        },
    },
    created() {
        Promise.all([
            this.getDataIPSbyParam(this.paramsPagina),
            this.getDataIPSbyParam(this.paramsEmpresa),
            this.load_Vitrina(),
        ]);
    },
    mounted() {
        escucharFichas();
        this.$nextTick(async () => {
            this.ajustarCarriles();
            await cargarApoyos();
            cablearFichas(this.$el);
            this.programarFondos();
            this.prepararRotacion();
            this.cablearDato();
        });
    },
    beforeUnmount() {
        clearInterval(this.relojFondo);
        clearInterval(this.relojFotos);
    },
    computed: {
        ...mapState("Auth", ["DataPagina", "DataEmpresa"]),
        ...mapState("vitrina", { entradas: "entry" }),
        paramsPagina() {
            return [{
                bd: "datos_pagina",
                parametro: "id_ips",
                valor: this.idIPS,
                mutation: "setStatePagina",
            }];
        },
        paramsEmpresa() {
            return [{
                bd: "datos_empresa",
                parametro: "id_ips",
                valor: this.idIPS,
                mutation: "setStateEmpresa",
            }];
        },
        segundosFoto() {
            return apariencia.segundosImagen;
        },
        hayVariasFotos() {
            return this.paneles.some((panel) => panel.items.some((item) => this.imagenesDe(item).length > 1));
        },
        tituloDato() {
            return {
                quienes: "Quiénes somos",
                mision: "Misión",
                vision: "Visión",
                contacto: "Contacto",
            }[this.datoAbierto] || "Información";
        },
        textoDato() {
            const pagina = this.DataPagina?.[0] || {};
            const textos = {
                quienes: pagina.quienessomos,
                mision: pagina.mision,
                vision: pagina.vision,
            };
            return String(textos[this.datoAbierto] || "").trim();
        },
        tieneContacto() {
            const empresa = this.datoEmpresa;
            return Boolean(empresa && (empresa.direccion || empresa.celular || empresa.wsp));
        },
        fondosPortada() {
            return listaFondos(apariencia.fondoPortada);
        },
        paneles() {
            const pagina = this.DataPagina?.[0] || {};
            return [
                {
                    id: "servicios",
                    titulo: "Servicios",
                    texto: pagina.nuestrosservicios,
                    mas: pagina.nuestrosservicios_lm,
                    items: this.servicios,
                },
                {
                    id: "clases",
                    titulo: "Clases",
                    texto: pagina.clasesrutinas,
                    mas: pagina.clasesrutinas_lm,
                    items: this.clases,
                },
                {
                    id: "tienda",
                    titulo: "Tienda",
                    texto: pagina.tiendaonline,
                    mas: pagina.tiendaonline_lm,
                    items: this.tienda,
                },
            ].filter((panel) => Array.isArray(panel.items) && panel.items.length);
        },
        catalogo() {
            return this.paneles.find((panel) => panel.id === this.catalogoId) || null;
        },
    },
    watch: {
        entradas: {
            immediate: true,
            handler(lista) {
                const base = Array.isArray(lista) ? lista : [];
                this.servicios = mezclar(base.filter((item) => (item.tipo === "fisioterapia" || item.tipo === "consulta") && publicado(item)));
                this.clases = mezclar(base.filter((item) => item.tipo === "clase" && publicado(item)));
                this.tienda = mezclar(base.filter((item) => item.tipo === "producto" && publicado(item) && Number(item.cant) > 0));
                this.prepararRotacion();
                this.$nextTick(() => this.ajustarCarriles());
            },
        },
        segundosFoto() {
            this.programarFotos();
        },
        fondosPortada: {
            immediate: true,
            handler() {
                this.programarFondos();
            },
        },
    },
};
</script>

<template>
<div class="inicio">
    <section class="inicio-empresa" v-for="empresa in DataEmpresa" :key="empresa.id || empresa.nombre">
        <div class="inicio-fondos" aria-hidden="true">
            <div
                v-for="(url, indice) in fondosVisibles"
                :key="indice"
                class="inicio-fondo"
                :class="{ 'inicio-fondo-visible': indice === capaActiva && url }"
                :data-capa="indice"
            >
                <video v-if="esVideo(url)" :src="url" muted playsinline loop preload="auto"></video>
                <img v-else-if="url" :src="url" alt="" />
            </div>
        </div>
        <img class="inicio-logo" :src="empresa.logo || logo" :alt="`Logo de ${empresa.nombre}`" :style="estiloLogoEmpresa(empresa)" />
        <div class="inicio-presentacion">
            <p class="inicio-saludo">Bienvenido</p>
            <h1>{{ empresa.nombre }}</h1>
            <p class="inicio-desc">{{ empresa.desc }}</p>
        </div>
        <div class="inicio-institucion">
            <button type="button" @click="abrirDato('quienes', empresa)">Quiénes somos</button>
            <button type="button" @click="abrirDato('mision', empresa)">Misión</button>
            <button type="button" @click="abrirDato('vision', empresa)">Visión</button>
            <button type="button" @click="abrirDato('contacto', empresa)">Contacto</button>
        </div>
    </section>

    <div class="inicio-paneles">
        <section class="inicio-panel" v-for="panel in paneles" :key="panel.id">
            <header class="inicio-rubro">
                <h2 class="inicio-rubro-titulo">
                    <span class="inicio-rubro-icono" aria-hidden="true">
                        <svg v-if="panel.id === 'servicios'" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M3 12h4l2.2-5.5L13 18l2.2-6H21" />
                        </svg>
                        <svg v-else-if="panel.id === 'clases'" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="8" cy="8" r="2.4" />
                            <circle cx="16" cy="9" r="2" />
                            <path d="M3.2 18.5c.7-2.4 2.6-3.7 4.8-3.7s4.1 1.3 4.8 3.7" />
                            <path d="M14.2 15.1c1.3-.4 2.6-.3 3.8.6 1 .8 1.6 1.8 2 2.8" />
                        </svg>
                        <svg v-else viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M6.2 8.2h11.6l-.9 11.2H7.1L6.2 8.2z" />
                            <path d="M9 8.2V7.1a3 3 0 0 1 6 0v1.1" />
                        </svg>
                    </span>
                    <span>{{ panel.titulo }}</span>
                </h2>
                <p v-if="panel.texto">{{ panel.texto }}</p>
                <details v-if="panel.mas">
                    <summary>Leer más</summary>
                    <p>{{ panel.mas }}</p>
                </details>
                <button type="button" class="inicio-ver-todos" @click="abrirCatalogo(panel.id)">Ver todos</button>
            </header>

            <div class="inicio-carril" aria-roledescription="carousel" :aria-label="panel.titulo">
                <div class="inicio-carril-fila">
                    <button type="button" data-direction="previous" :aria-label="`Anterior en ${panel.titulo}`" @click="mover"><span aria-hidden="true">‹</span></button>
                    <div
                    class="inicio-carril-pista"
                    role="group"
                    tabindex="0"
                    :data-carril="panel.id"
                    :aria-label="`Elementos de ${panel.titulo}`"
                    @scroll="alDesplazar"
                    @scrollend="alAsentar"
                >
                    <article
                        class="inicio-carta"
                        v-for="(item, indice) in panel.items"
                        :key="item.id || item.nombre"
                        role="group"
                        aria-roledescription="slide"
                        :aria-label="`${indice + 1} de ${panel.items.length}`"
                    >
                        <button
                            type="button"
                            class="inicio-carta-vista"
                            :interestfor="fichaId(item)"
                            :popovertarget="fichaId(item)"
                            popovertargetaction="show"
                            :style="{ anchorName: ancla(item) }"
                        >
                            <span class="inicio-carta-fotos">
                                <template v-for="(url, fotoIndice) in capasDe(item)" :key="`${idItem(item)}-${fotoIndice}`">
                                    <img
                                        v-if="url"
                                        :src="url"
                                        alt=""
                                        :class="{ 'inicio-foto-visible': fotoIndice === activaDe(item) }"
                                    />
                                </template>
                            </span>
                            <h3>{{ item.nombre }}</h3>
                        </button>
                        <div
                            :id="fichaId(item)"
                            popover="hint"
                            class="inicio-ficha"
                            :style="{ positionAnchor: ancla(item) }"
                        >
                            <img :src="fotoActual(item)" alt="" />
                            <h3>{{ item.nombre }}</h3>
                            <p class="inicio-ficha-desc">{{ item.desc }}</p>
                            <table v-if="valoresDe(item).length" class="inicio-ficha-valores">
                                <caption>Valores</caption>
                                <thead>
                                    <tr>
                                        <th scope="col">Cantidad</th>
                                        <th scope="col">Precio</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="(fila, filaIndice) in valoresDe(item)" :key="filaIndice">
                                        <td>{{ fila.cant }}</td>
                                        <td>{{ moneda(fila.precio) }}</td>
                                    </tr>
                                </tbody>
                            </table>
                            <p v-else>Sin valores publicados.</p>
                        </div>
                        <button type="button" class="inicio-solicitar" @click="manejarMensaje(item.nombre)">Solicitar</button>
                    </article>
                    </div>
                    <button type="button" data-direction="next" :aria-label="`Siguiente en ${panel.titulo}`" @click="mover"><span aria-hidden="true">›</span></button>
                </div>
                <p class="inicio-estado" role="status" aria-live="polite">{{ estados[panel.id] }}</p>
                <nav class="inicio-marcas" :aria-label="`Elegir en ${panel.titulo}`">
                    <button
                        v-for="(item, indice) in panel.items"
                        :key="`${panel.id}-${item.id || indice}`"
                        type="button"
                        :aria-current="actuales[panel.id] === indice ? 'true' : undefined"
                        :aria-label="`Ir al elemento ${indice + 1} de ${panel.items.length}`"
                        @click="irA($event, indice)"
                    ></button>
                </nav>
            </div>
        </section>
    </div>

    <dialog ref="datoDialog" class="inicio-dialog" closedby="any" aria-labelledby="inicio-dato-titulo">
        <h1 id="inicio-dato-titulo">{{ tituloDato }}</h1>
        <dl v-if="datoAbierto === 'contacto' && tieneContacto" class="inicio-dato-contacto">
            <div v-if="datoEmpresa?.direccion">
                <dt>Dirección</dt>
                <dd>{{ datoEmpresa.direccion }}</dd>
            </div>
            <div v-if="datoEmpresa?.celular">
                <dt>Celular</dt>
                <dd>{{ datoEmpresa.celular }}</dd>
            </div>
            <div v-if="datoEmpresa?.wsp">
                <dt>WhatsApp</dt>
                <dd>{{ datoEmpresa.wsp }}</dd>
            </div>
        </dl>
        <p v-else>{{ datoAbierto === 'contacto' ? "Sin información publicada." : (textoDato || "Sin información publicada.") }}</p>
        <form method="dialog">
            <button type="submit" autofocus>Cerrar</button>
        </form>
    </dialog>

    <dialog ref="catalogoDialog" class="inicio-dialog inicio-catalogo" closedby="any" aria-labelledby="catalogo-titulo">
        <h1 id="catalogo-titulo">{{ catalogo?.titulo || "Catálogo" }}</h1>
        <div class="inicio-catalogo-lista" v-if="catalogo">
            <article
                class="inicio-carta"
                v-for="(item, indice) in catalogo.items"
                :key="item.id || item.nombre"
            >
                <button
                    type="button"
                    class="inicio-carta-vista"
                    :interestfor="fichaId(item, 'todos-')"
                    :popovertarget="fichaId(item, 'todos-')"
                    popovertargetaction="show"
                    :style="{ anchorName: ancla(item, 'todos-') }"
                    :aria-label="`${item.nombre}, ${indice + 1} de ${catalogo.items.length}`"
                >
                    <span class="inicio-carta-fotos">
                        <template v-for="(url, fotoIndice) in capasDe(item)" :key="`todos-${idItem(item)}-${fotoIndice}`">
                            <img
                                v-if="url"
                                :src="url"
                                alt=""
                                :class="{ 'inicio-foto-visible': fotoIndice === activaDe(item) }"
                            />
                        </template>
                    </span>
                    <h3>{{ item.nombre }}</h3>
                </button>
                <div
                    :id="fichaId(item, 'todos-')"
                    popover="hint"
                    class="inicio-ficha"
                    :style="{ positionAnchor: ancla(item, 'todos-') }"
                >
                    <img :src="fotoActual(item)" alt="" />
                    <h3>{{ item.nombre }}</h3>
                    <p class="inicio-ficha-desc">{{ item.desc }}</p>
                    <table v-if="valoresDe(item).length" class="inicio-ficha-valores">
                        <caption>Valores</caption>
                        <thead>
                            <tr>
                                <th scope="col">Cantidad</th>
                                <th scope="col">Precio</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(fila, filaIndice) in valoresDe(item)" :key="filaIndice">
                                <td>{{ fila.cant }}</td>
                                <td>{{ moneda(fila.precio) }}</td>
                            </tr>
                        </tbody>
                    </table>
                    <p v-else>Sin valores publicados.</p>
                </div>
                <button type="button" class="inicio-solicitar" @click="manejarMensaje(item.nombre)">Solicitar</button>
            </article>
        </div>
        <form method="dialog">
            <button type="submit">Cerrar</button>
        </form>
    </dialog>
</div>
</template>

<style>
.inicio {
    container-type: inline-size;
    container-name: inicio;
    display: grid;
    gap: 1.25rem;
    min-inline-size: 0;
    max-inline-size: 100%;
}

.inicio > * {
    min-inline-size: 0;
    max-inline-size: 100%;
}

.inicio-empresa {
    position: relative;
    isolation: isolate;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.85rem;
    min-block-size: 22rem;
    margin-block-start: 3.4rem;
    padding: 2.4rem 1.5rem 4.6rem;
    text-align: center;
    color: var(--color-titulo-portada);
    background-color: var(--color-primario);
    border: 0;
    border-radius: 0;
    overflow: hidden;
    max-inline-size: 100%;
}

.inicio-empresa::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    background: var(--velo-portada);
    pointer-events: none;
}

.inicio-fondos {
    position: absolute;
    inset: 0;
    z-index: 0;
    overflow: hidden;
    pointer-events: none;
}

.inicio-fondo {
    position: absolute;
    inset: 0;
    opacity: 0;
}

@media (prefers-reduced-motion: no-preference) {
    .inicio-fondo {
        transition: opacity 1.1s ease;
    }
}

.inicio-fondo-visible {
    opacity: 1;
}

.inicio-fondo img,
.inicio-fondo video {
    position: absolute;
    inset: 0;
    display: block;
    inline-size: 100%;
    block-size: 100%;
    max-inline-size: 100%;
    max-block-size: 100%;
    object-fit: cover;
    object-position: center center;
}

.inicio-logo,
.inicio-presentacion,
.inicio-institucion {
    position: relative;
    z-index: 2;
}

.inicio-institucion {
    position: absolute;
    inset-inline: 0.75rem;
    inset-block-end: 0.75rem;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.4rem;
}

.inicio-institucion button {
    border: 0;
    border-radius: 999px;
    padding: 0.42rem 0.8rem;
    background: color-mix(in srgb, white 90%, transparent);
    color: var(--color-primario);
    font: inherit;
    font-size: 0.86rem;
    font-weight: 700;
    cursor: pointer;
    touch-action: manipulation;
}

.inicio-institucion button:hover {
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.2);
}

.inicio-institucion button:active {
    scale: 0.97;
}

.inicio-institucion button:focus-visible,
.inicio-dialog button:focus-visible {
    outline: 2px solid CanvasText;
    outline-offset: 3px;
}

.inicio-logo {
    display: block;
    flex: 0 0 auto;
    box-sizing: content-box;
    inline-size: var(--tamano-logo, 7rem);
    block-size: auto;
    max-inline-size: none;
    padding: var(--relleno-logo, 0px);
    object-fit: contain;
    background: transparent;
}

.inicio-presentacion {
    display: grid;
    justify-items: center;
    gap: 0.35rem;
    max-inline-size: 42rem;
}

.inicio-saludo,
.inicio-presentacion h1,
.inicio-desc {
    display: block;
    margin: 0;
    text-shadow: var(--sombra-titulo, none);
}

.inicio-saludo,
.inicio-desc {
    color: var(--color-titulo-portada);
}

.inicio-saludo {
    font-weight: 600;
    letter-spacing: 0.04em;
}

.inicio-presentacion h1 {
    font-weight: 600;
    color: var(--color-titulo-portada);
    max-inline-size: 36rem;
}

.inicio-paneles {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
}

.inicio-panel {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    min-inline-size: 0;
    padding: 0.15rem;
    background: transparent;
    border: 0;
    border-radius: 0.35rem;
}

.inicio-rubro {
    display: grid;
    gap: 0.35rem;
    padding-block: 0.1rem 0;
}

.inicio-rubro-titulo {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    margin: 0;
    color: var(--color-titulo, var(--color-primario));
    font-weight: 700;
    letter-spacing: -0.03em;
    line-height: 1.1;
    text-wrap: balance;
}

.inicio-rubro-titulo::after {
    content: "";
    flex: 1;
    block-size: 2px;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--color-primario), transparent);
}

.inicio-rubro-icono {
    display: grid;
    place-items: center;
    flex: none;
    inline-size: 2.75rem;
    block-size: 2.75rem;
    border-radius: 0.85rem;
    background: color-mix(in srgb, var(--color-primario) 14%, white);
    color: var(--color-primario);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--color-primario) 32%, white);
}

.inicio-carta h3 {
    text-wrap: balance;
    margin: 0;
}

.inicio-panel header p {
    margin: 0;
    max-inline-size: 42rem;
    color: var(--color-texto);
    font-size: 1.02rem;
    line-height: 1.45;
}

.inicio-panel summary {
    cursor: pointer;
    font-weight: 700;
    color: var(--color-primario);
}

.inicio-vacio {
    margin: 0;
}

.inicio-carril {
    position: relative;
    display: grid;
    gap: 0.6rem;
    min-inline-size: 0;
}

.inicio-carril-fila {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    min-inline-size: 0;
    max-inline-size: 100%;
}

.inicio-carril-fila > button,
.inicio-solicitar,
.inicio-marcas button {
    touch-action: manipulation;
}

.inicio-carril-fila > button {
    flex: none;
    inline-size: 1.5rem;
    block-size: 1.5rem;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: #fff;
    color: var(--color-texto);
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.16);
    font-size: 1.15rem;
    line-height: 1;
}

.inicio-carril-pista {
    display: flex;
    justify-content: safe center;
    gap: 0.75rem;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    overscroll-behavior-x: contain;
    flex: 1;
    min-inline-size: 0;
    scroll-padding-inline: 0.4rem;
    touch-action: manipulation;
    --fade-size: 2.5rem;
    --fade-dir: right;
    --fade-start-pos: 0;
    --fade-end-pos: 100%;
    mask:
        linear-gradient(black, black) no-clip subtract,
        linear-gradient(to var(--fade-dir), black, transparent) var(--fade-start-pos) 0 / var(--fade-start) 100% no-repeat no-clip,
        linear-gradient(to var(--fade-dir), transparent, black) var(--fade-end-pos) 0 / var(--fade-end) 100% no-repeat no-clip;
    animation: inicio-fade-inicio linear both, inicio-fade-fin linear both;
    animation-timeline: scroll(self inline);
    animation-range: 0 var(--fade-size), calc(100% - var(--fade-size)) 100%;
}

@property --fade-start {
    syntax: "<length>";
    inherits: false;
    initial-value: 0px;
}

@property --fade-end {
    syntax: "<length>";
    inherits: false;
    initial-value: 0px;
}

@keyframes inicio-fade-inicio {
    to { --fade-start: var(--fade-size); }
}

@keyframes inicio-fade-fin {
    from { --fade-end: var(--fade-size); }
}

@media (prefers-reduced-motion: no-preference) {
    .inicio-carril-pista {
        scroll-behavior: smooth;
    }
}

.inicio-carta {
    flex: 0 0 min(13rem, 100%);
    inline-size: min(13rem, 100%);
    min-inline-size: 0;
    scroll-snap-align: center;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding: 0.45rem;
    background: color-mix(in srgb, var(--color-superficie) 86%, white);
    border: 1px solid color-mix(in srgb, var(--color-primario) 16%, white);
    border-radius: 0.95rem;
    box-shadow: 0 8px 22px rgb(0 0 0 / 0.06);
    transition: box-shadow 150ms ease-out;
}

.inicio-carta-vista {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    align-items: stretch;
    inline-size: 100%;
    margin: 0;
    padding: 0;
    overflow: clip;
    border: 0;
    border-radius: 0.65rem;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: help;
    --interest-delay-start: 0.2s;
    --interest-delay-end: 0.1s;
    interest-delay: var(--interest-delay-start) var(--interest-delay-end);
    interest-delay-start: var(--interest-delay-start);
    interest-delay-end: var(--interest-delay-end);
}

.inicio-paneles:has([interestfor]:is(:interest-source, .interest-source)) [interestfor] {
    --interest-delay-start: 0s;
    interest-delay-start: var(--interest-delay-start);
}

.inicio-carta-aviso {
    font-size: 1.2rem;
    font-weight: 700;
    color: var(--color-primario);
}

.inicio-carta-fotos {
    position: relative;
    display: block;
    inline-size: 100%;
    block-size: 8.5rem;
    overflow: clip;
    border-radius: 0.4rem;
    background: #fff;
}

.inicio-carta-fotos img,
.inicio-carta img {
    width: 100%;
    max-inline-size: 100%;
    block-size: 8.5rem;
    object-fit: cover;
    border-radius: 0.4rem;
    background: #fff;
}

.inicio-carta-fotos img {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    margin: 0;
    border-radius: 0;
    opacity: 0;
}

.inicio-carta-fotos img.inicio-foto-visible {
    opacity: 1;
}


@container inicio (inline-size < 40rem) {
    .inicio-empresa {
        min-block-size: 16rem;
        padding: 1.15rem 0.8rem 4.4rem;
    }

    .inicio-carta-fotos {
        block-size: min(8.5rem, 46cqi);
    }

    .inicio-carril-fila > button {
        inline-size: 1.5rem;
        block-size: 1.5rem;
    }

    .inicio-carta {
        flex-basis: 100%;
        inline-size: 100%;
    }

    .inicio-carta img {
        block-size: min(8.5rem, 46cqi);
    }
}

.inicio-carta h3,
.inicio-carta p {
    margin: 0;
    padding-inline: 0.15rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.25;
    white-space: normal;
    overflow: visible;
    text-overflow: unset;
    text-wrap: balance;
}

.inicio-carta p {
    margin: 0;
}

.inicio-precio {
    font-weight: 700;
}

.inicio-solicitar {
    margin-top: auto;
    border: 0;
    border-radius: 0.4rem;
    padding: 0.35rem 0.5rem;
    font-size: 1.05rem;
    background: var(--color-primario);
    color: #fff;
    color: contrast-color(var(--color-primario));
}

.inicio-carril button:hover {
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.2);
}

.inicio-carta:hover,
.inicio-carta:focus-within {
    box-shadow: 0 16px 32px color-mix(in srgb, var(--color-primario) 18%, transparent);
}

.inicio-carril button:active {
    scale: 0.97;
}

.inicio-carta-vista:focus-visible {
    outline: none;
}

.inicio-carta:has(.inicio-carta-vista:focus-visible) {
    outline: 2px solid CanvasText;
    outline-offset: 3px;
}

.inicio-carril-fila > button:focus-visible,
.inicio-solicitar:focus-visible,
.inicio-marcas button:focus-visible,
.inicio-panel summary:focus-visible {
    outline: 2px solid CanvasText;
    outline-offset: 3px;
}

@media (prefers-reduced-motion: no-preference) {
    .inicio-carta-fotos img {
        transition: opacity var(--foto-fundido, 1.1s) ease, scale 180ms ease-out;
    }

    .inicio-carta:hover .inicio-carta-vista img,
    .inicio-carta:focus-within .inicio-carta-vista img {
        scale: 1.045;
    }

    @supports ((animation-timeline: view()) and (animation-range: entry)) {
        @keyframes inicio-rubro-llega {
            from {
                opacity: 0;
                translate: 0 0.8rem;
            }
        }

        @keyframes inicio-carta-llega {
            from {
                scale: 0.94;
            }
        }

        .inicio-rubro {
            animation: inicio-rubro-llega linear backwards;
            animation-timeline: view();
            animation-range: entry 0% cover 18%;
        }

        .inicio-carta {
            animation: inicio-carta-llega linear backwards;
            animation-timeline: view(inline);
            animation-range: entry 0% entry 80%;
        }
    }
}

.inicio-estado {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
}

.inicio-marcas {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.35rem;
}

.inicio-marcas button {
    width: 0.7rem;
    height: 0.7rem;
    padding: 0.45rem;
    border: 0;
    border-radius: 50%;
    background: color-mix(in srgb, var(--color-texto) 40%, white) content-box;
    cursor: pointer;
}

.inicio-marcas button[aria-current="true"] {
    background-color: var(--color-primario);
    outline: 2px solid var(--color-primario);
    outline-offset: 2px;
}

.inicio-ficha {
    inline-size: min(22rem, calc(100vw - 2rem));
    max-block-size: min(70vh, 32rem);
    overflow: auto;
    padding: 0.8rem;
    border: 1px solid color-mix(in srgb, var(--color-primario) 25%, white);
    border-radius: 0.8rem;
    background: #fff;
    color: var(--color-texto);
    box-shadow: 0 8px 28px rgb(0 0 0 / 0.18);
    opacity: 0;
    inset: auto;
    margin: 0;
    top: anchor(bottom);
    left: anchor(left);
}

.inicio-ficha img {
    inline-size: 100%;
    block-size: 12rem;
    object-fit: cover;
    border-radius: 0.45rem;
}

.inicio-ficha h3,
.inicio-ficha p {
    margin: 0.45rem 0 0;
    line-height: 1.4;
    white-space: normal;
    overflow: visible;
    text-overflow: unset;
}

.inicio-ficha-valores {
    inline-size: 100%;
    margin-top: 0.6rem;
    border-collapse: collapse;
    font-size: 0.9rem;
}

.inicio-ficha-valores caption {
    caption-side: top;
    text-align: start;
    font-weight: 700;
    margin-bottom: 0.3rem;
}

.inicio-ficha-valores th,
.inicio-ficha-valores td {
    padding: 0.3rem 0.4rem;
    text-align: start;
    border-block-end: 1px solid color-mix(in srgb, var(--color-texto) 15%, white);
}

@supports (position-area: block-end) {
    .inicio-ficha {
        top: auto;
        left: auto;
        position-area: block-end span-inline-end;
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
    }
}

.inicio-ficha:is(:popover-open, .\:popover-open) {
    opacity: 1;
}

@starting-style {
    .inicio-ficha:is(:popover-open, .\:popover-open) {
        opacity: 0;
    }
}

@media (prefers-reduced-motion: no-preference) {
    .inicio-ficha {
        transition: opacity, display, overlay;
        transition-duration: 0.2s;
        transition-behavior: allow-discrete;
    }
}

@supports not selector(:popover-open) {
    [popover]:not(.\:popover-open) {
        display: none;
    }
}

.inicio-dialog.inicio-catalogo {
    inline-size: min(56rem, calc(100dvw - 2rem));
    max-block-size: min(88dvh, 48rem);
}

.inicio-ver-todos {
    justify-self: start;
    border: 0;
    border-radius: 999px;
    padding: 0.4rem 0.85rem;
    background: var(--color-primario);
    color: contrast-color(var(--color-primario));
    font: inherit;
    font-weight: 700;
    cursor: pointer;
}

.inicio-catalogo-lista {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(13rem, 100%), 13rem));
    justify-content: start;
    gap: 0.75rem;
    inline-size: 100%;
}

.inicio-catalogo .inicio-carta {
    animation: none;
}

.inicio-dialog {
    inline-size: min(34rem, calc(100vw - 2rem));
    max-block-size: min(70vh, 36rem);
    overflow: auto;
    margin: auto;
    padding: 1.35rem 1.35rem 1.1rem;
    border: 0;
    border-radius: 1.15rem;
    background: color-mix(in srgb, var(--color-superficie) 94%, white);
    color: var(--color-texto);
    box-shadow: 0 24px 60px rgb(0 0 0 / 0.28);
    opacity: 0;
    transition-property: opacity, scale, display, overlay;
    transition-duration: 0.3s;
    transition-timing-function: ease-out;
    transition-behavior: allow-discrete;
}

.inicio-dialog[open] {
    opacity: 1;
}

.inicio-dialog h1 {
    margin: 0 0 0.75rem;
    color: var(--color-primario);
}

.inicio-dialog p {
    margin: 0;
    line-height: 1.55;
    white-space: pre-wrap;
}

.inicio-dato-contacto {
    display: grid;
    gap: 0.7rem;
    margin: 0;
}

.inicio-dato-contacto div {
    display: grid;
    gap: 0.15rem;
}

.inicio-dato-contacto dt {
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--color-primario);
}

.inicio-dato-contacto dd {
    margin: 0;
    font-size: 1.05rem;
}

.inicio-dialog form {
    display: flex;
    justify-content: flex-end;
    margin-top: 1.15rem;
}

.inicio-dialog button[type="submit"] {
    border: 0;
    border-radius: 999px;
    padding: 0.48rem 0.95rem;
    background: var(--color-primario);
    color: contrast-color(var(--color-primario));
    font: inherit;
    font-weight: 700;
    cursor: pointer;
}

.inicio-dialog:modal {
    overscroll-behavior: contain;
}

.inicio-dialog::backdrop {
    background-color: rgb(0 0 0 / 0);
    overflow: hidden;
    overscroll-behavior: contain;
    transition-property: background-color, display, overlay;
    transition-duration: 0.3s;
    transition-timing-function: ease-out;
    transition-behavior: allow-discrete;
}

.inicio-dialog[open]::backdrop {
    background-color: rgb(0 0 0 / 0.45);
    backdrop-filter: blur(6px);
}

@starting-style {
    .inicio-dialog[open] {
        opacity: 0;
    }

    .inicio-dialog[open]::backdrop {
        background-color: rgb(0 0 0 / 0);
    }
}

@media (prefers-reduced-motion: no-preference) {
    .inicio-dialog {
        scale: 0.94;
    }

    .inicio-dialog[open] {
        scale: 1;
    }
}

@media (prefers-reduced-motion: no-preference) {
    @starting-style {
        .inicio-dialog[open] {
            scale: 0.94;
        }
    }
}

@media (prefers-reduced-motion: reduce) {
    .inicio-dialog,
    .inicio-dialog::backdrop {
        transition-duration: 0.1s;
    }
}
</style>
