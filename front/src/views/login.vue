<script>
import { loginWithPassword } from "@/api/session";
import { apariencia as tema } from "@/theme";

export default {
    data: () => ({
        user: "",
        pass: "",
        loading: false,
        errorMessage: "",
    }),
    computed: {
        tema() {
            return tema;
        },
    },
    methods: {
        async login() {
            this.loading = true;
            this.errorMessage = "";

            try {
                const usuario = await loginWithPassword(this.user, this.pass);
                if (usuario?.debeCambiarClave === true || usuario?.debeCambiarClave === 1 || usuario?.debeCambiarClave === "1") {
                    this.$router.push({ name: "cuenta" });
                    return;
                }
                const redirect = this.$route.query.redirect || { name: "home", query: { openMenu: "1" } };
                this.$router.push(redirect);
            } catch (error) {
                this.errorMessage = error?.response?.data?.error || "No se pudo iniciar sesión. Revisa el correo y la contraseña.";
            } finally {
                this.loading = false;
            }
        },
    },
}
</script>

<template>
<div class="login-bg">
    <form class="login-form" @submit.prevent="login">
        
        <img v-if="tema.logoLogin" class="login-logo" :src="tema.logoLogin" alt="Logo de ingreso" />
        <img v-else class="login-logo" src="https://img.icons8.com/?size=100&id=94&format=png&color=000000" alt="Logo" />
        <h2 class="login-title">Bienvenido a OrtoRehab Vertel</h2>
        <p class="login-subtitle">Accede a tu cuenta</p>
        <div class="login-input-group">
            <label for="user">Usuario</label>
            <input type="email" id="user" v-model="user" placeholder="Ingresa tu usuario" autocomplete="username" required />
        </div>
        <div class="login-input-group">
            <label for="pass">Contraseña</label>
            <input type="password" id="pass" v-model="pass" placeholder="Ingresa tu contraseña" autocomplete="current-password" required />
        </div>

        <div v-if="errorMessage" class="alert alert-danger w-100 py-2" role="alert">
            {{ errorMessage }}
        </div>

        <button class="login-btn" type="submit" :disabled="loading">
            <span v-if="loading" class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
            {{ loading ? "Cargando sesión..." : "Ingresar" }}
        </button>


    </form>
</div>
</template>

<style>
.login-bg {
    min-height: 100vh;
    width: 100%;
    margin: 0;
    padding: 1.5rem;
    overflow: auto;
    display: flex;
    align-items: center;
    justify-content: center;
    background-image: url('@/assets/images/fisio_inicio.jpg');
    background-size: cover;
    background-position: center;
}

.login-logo {
    inline-size: 162px;
    block-size: auto;
    margin-bottom: 1rem;
}

.login-form {
    background: rgba(255, 255, 255, 0.97);
    border-radius: 1.5rem;
    box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.18);
    padding: clamp(1.2rem, 4vw, 2.5rem) clamp(1rem, 4vw, 2rem);
    inline-size: min(100%, 23rem);
    max-inline-size: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
}

.login-title {
    font-size: 1rem;
    font-weight: 700;
    color: var(--color-titulo);
    margin-bottom: 0.5rem;
    text-align: center;
}

.login-subtitle {
    font-size: 1rem;
    color: #4a5568;
    margin-bottom: 1.5rem;
    text-align: center;
}

.login-input-group {
    width: 100%;
    margin-bottom: 1.2rem;
    display: flex;
    flex-direction: column;
}

.login-input-group label {
    font-size: 0.95rem;
    color: #2d3748;
    margin-bottom: 0.3rem;
}

.login-input-group input {
    padding: 0.7rem 1rem;
    border: 1px solid #cbd5e1;
    border-radius: 0.7rem;
    font-size: 1rem;
    background: #f7fafc;
    transition: border 0.2s;
}

.login-input-group input:focus {
    border-color: var(--color-primario);
    outline: none;
}

.login-btn {
    width: 100%;
    padding: 0.8rem 0;
    background: var(--color-primario);
    color: #fff;
    color: contrast-color(var(--color-primario));
    font-size: 1.1rem;
    font-weight: 600;
    border: none;
    border-radius: 0.8rem;
    cursor: pointer;
}

.login-btn:hover:not(:disabled) {
    background: color-mix(in srgb, var(--color-primario) 82%, black);
}



.setup-admin-box {
    width: 100%;
    margin-top: 1rem;
    border: 1px solid #d5e3ea;
    border-radius: 12px;
    padding: 0.9rem;
    background: #f8fbff;
}

.setup-admin-box h5 {
    margin-bottom: 0.8rem;
    color: #1e3a8a;
}
</style>
