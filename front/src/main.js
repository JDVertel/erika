import { createApp } from "vue";
import App from "./App.vue";
import { loadTheme } from "./theme";
import router from "./router/routes";
import store from "./store/index.js";
import "bootstrap/dist/css/bootstrap.css";
import "./assets/style.css";
import bootstrap from "bootstrap/dist/js/bootstrap.bundle.js";
import { vigilarTablas } from "./tablas";

const app = createApp(App);

// Hacer bootstrap disponible globalmente
window.bootstrap = bootstrap;

// Error handler global para capturar y manejar errores de render
app.config.errorHandler = (error, instance, info) => {
    // Ignorar error de parentNode null que ocurre durante transiciones de rutas
    if (error && error.message && error.message.includes("parentNode")) {
        console.warn("Warning: parentNode access during route transition", error);
        return; // No propagar el error
    }

    console.error(`Error: ${info}`, error);
};

app.use(store);
app.use(router);
loadTheme();
app.mount("#app");
vigilarTablas();



