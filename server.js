const express = require('express');
const path = require('path');
const app = express();
const PORT = 3000;

// Le decimos a Express que la carpeta 'public' contiene los archivos estáticos
app.use(express.static(path.join(__dirname, 'public')));

// Levantamos el servidor
app.listen(PORT, () => {
    console.log(`🚀 Servidor listo y corriendo en http://localhost:${PORT}`);
});