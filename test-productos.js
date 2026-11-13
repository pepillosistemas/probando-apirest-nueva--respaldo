async function consultarDatos() {
    // Pega tu token aquí
    const MI_TOKEN = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI0NDhiZjdlMy02OTQ2LTQ3MWMtYTUyOC1iMjk3Yzk5OWExMTYiLCJzZXNzaW9uSWQiOiI5ZjlkNDMxYy00MDJlLTRkNzgtOTIwYy03YzQ1NmQ4NWVlMjAiLCJyb2xlSWQiOiJhZG1pbmlzdHJhZG9yIiwidGlwb1VzdWFyaW8iOiJBRE1JTklTVFJBRE9SIiwiaXNzIjoiYWRtaW4tdXNlcnMtYXBpIiwiYXVkIjoidHVjb21wcmFwcmFjdGljYS13ZWIiLCJpYXQiOjE3OTMxMTgyMDcsImV4cCI6MTc5MzIwNDYwNywianRpIjoiM2VjNDU5ZmQtNDFhZS00NmE1LThjOTctNWE5ODU5ODBmZjFjIn0.NA4wz_HjdilYcDZcGpPOtFrzJDB2UDijJPTuM60CSr3l7_V3nHjX48kZKgCLOJZaHW-1_-YulJRIqV6YTfy1dS1l_Y52WMEaZHpFSCSt1GQzpHT2ThaT7uejhF8cnnq6dikrJ4SZ3k2tl6lz1lB4qc_BHqO_GLDs2-iLcShW0ujmXxvJIrduQ62xNzPyAtt3NpPswff1u6RftNASqdbF04VqehmFoHBZD6Hq9wfYL8KnfsOXaNt_f0G_hAIWx0zFAzZ371byXpSQA7PYBKMi5nEn8oHZVmL5fynr5gpWzKgRl_SLLZxvwbeh4rIKL3kwwwoF3dSReqC2yYWcEfuiIA';

    // Vamos a consultar la lista de presubastas para obtener IDs válidos
    const url = "https://cdnnyw7x00.execute-api.us-east-1.amazonaws.com/presubastas";

    try {
        const respuesta = await fetch(url, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${MI_TOKEN}`
            }
        });

        const datos = await respuesta.json();
        console.log("Respuesta de la API:");
        console.log(JSON.stringify(datos, null, 2));

    } catch (error) {
        console.error("Error al conectar:", error);
    }
}

consultarDatos();