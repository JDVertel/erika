<script>
import { camposHc } from "@/hc/camposHc";
import {
    mapActions,
    mapGetters,
    mapState
} from "vuex";

export default {
    mixins: [camposHc],
    data() {
        return {
            /*  */
            idPaciente: "111",
            idhc: "1",
            bd: "hc10_analisis",
            Data_analisis: "",

        };
    },

    mounted() {
        this.idPaciente = this.idpaciente;
        this.idhc = this.idfactura;
    },
    methods: {

        ...mapActions("hc", ["SaveDatos10"]),
        async guardarInfo10() {

            this.arrayDatosConsulta = [{
                idpaciente: this.StateNumRegHC.idpaciente,
                idprofesional: this.StateNumRegHC.idprofesional,
                idips: this.StateNumRegHC.idips,
                idhc: this.StateNumRegHC.idHC,
                fecha: this.StateNumRegHC.fecha,
                bd: this.bd,
                Data_analisis: this.Data_analisis,
            }, ];
            this.SaveDatos10(this.arrayDatosConsulta[0]);
            console.log("Datos guardados:", this.arrayDatosConsulta);
        },
    },
    computed:{
        ...mapState("hc",["StateNumRegHC"])
    }
};
</script>

<template>
<div class="accordion-item">
    <h2 class="accordion-header">
        <button class="accordion-button collapsed hc-seccion hc-seccion-analisis" type="button" data-bs-toggle="collapse" data-bs-target="#panelsStayOpen-collapse10" aria-expanded="false" aria-controls="panelsStayOpen-collapse10">
            Analisis
        </button>
    </h2>
    <div id="panelsStayOpen-collapse10" class="accordion-collapse collapse">
        <div class="accordion-body">
            <div class="mb-3">
                <textarea class="form-control textarea" id="exampleFormControlTextarea1" rows="3" v-model="Data_analisis" placeholder="Detalle el analisis de la consulta"></textarea>
            </div>
            <!--         <button class="btn btn-warning" @click="guardarInfo10">+ Guardar</button> -->
        </div>
    </div>
</div>
</template>

<!-- hc10_analisis -->
