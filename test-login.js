async function probarLogin() {
    const url = "https://cdnnyw7x00.execute-api.us-east-1.amazonaws.com/login";
    
    // Como el JSON dice que el body es genérico, los campos más comunes son email y password.
    // Si tu sistema usa "username" o "usuario", cámbialo aquí.
    const credenciales = {
        correo: "admin@gmail.com", 
        password: "123456",
        access_type: "admin" 

    };

    try {
        const respuesta = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(credenciales)
        });

        const datos = await respuesta.json();

        if (respuesta.ok) {
            console.log("¡Conexión exitosa! Aquí está tu Token:");
            // El servidor generalmente devuelve el token bajo la propiedad "token", "accessToken" o similar
            console.log(datos); 
        } else {
            console.error("Error en el login. El servidor dice:", datos);
        }
    } catch (error) {
        console.error("Fallo de red o servidor caído:", error);
    }
}

probarLogin();