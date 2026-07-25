require("dotenv").config()
const { Pool } = require("pg")
const express = require("express")

const app = express()

const PORT = process.env.PORT || 3500

const pool = new Pool(
    { connectionString: process.env.DB_URL }
)

app.get("/productos", async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM productos")

        res.json({
            ok: true,
            count: result.rowCount,
            data: result.rows
        })
    } catch (error) {
        console.error(error)

        res.status(500).json({
            ok: false,
            message: "Ocurrió un error inesperado"
        })
    }
})

app.get("/clientes", async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM clientes")

        res.json({
            ok: true,
            count: result.rowCount,
            data: result.rows
        })
    } catch (error) {
        console.error(error)

        res.status(500).json({
            ok: false,
            message: "Ocurrió un error inesperado"
        })
    }
})

app.post('/orden', async (req, res) => {
    // info de la compra
    const {
        rut,
        id_direccion,
        productos, // productos será un arreglo de ID y Cantidad
    } = req.body // cliente, dirección, lista de productos comprados por el cliente

    const client = await pool.connect()

    try {
        await client.query("BEGIN")
        const orden = await client.query({
            text: "INSERT INTO orden (rut, id_direccion) VALUES ($1, $2) RETURNING id_orden",
            values: [rut, id_direccion]
        })

        const lista_productos = await client.query({
            text: "INSERT INTO lista_productos (id_orden, id_producto, cantidad_producto) VALUES ($1,$2,$3)",
            values: [orden.rows[0].id_orden, productos[0].id_producto, productos[0].cantidad_producto]
        })

        const precio_orden = await client.query({
            text: "SELECT SUM(p.precio * lp.cantidad_producto) as precio_total FROM productos p JOIN lista_productos lp ON p.id_producto = lp.id_producto WHERE lp.id_orden = $1",
            values: [orden.rows[0].id_orden]
        })

        const ordenActualizada = await client.query({
            text: "UPDATE orden SET precio_total = $1 WHERE id_orden = $2 RETURNING id_orden, id_direccion",
            values: [precio_orden.rows[0].precio_total, orden.rows[0].id_orden]
        })

        const { direccion_act, orden_act } = ordenActualizada.rows[0]

        const despacho = await client.query({
            text: "INSERT INTO despachos (id_orden, id_direccion) VALUES ($1, $2)",
            values: [orden_act, direccion_act]
        })

        await client.query("COMMIT")

        res.status(201).json({
            ok: true,
            data: {
                despacho: despacho.rows[0]
            }
        })

    } catch (error) {
        console.error(error)
        await client.query("ROLLBACK")
        res.status(500).json({
            ok: true,
            message: "Hubo un error inesperado"
        })
    } finally {
        client.release()
    }
})

app.listen(PORT, () => {
    console.log(`server running on http://localhost:${PORT}`)
})
