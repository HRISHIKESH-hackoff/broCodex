import express from "express"
import { createServer } from "http"
import { Server } from "socket.io"
import { YSocketIO } from "y-socket.io/dist/server"

const port = Number(process.env.PORT || 3000)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535")
}
const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:5173"

const app = express()
app.use(express.static("public"))


const httpServer = createServer(app)

const io = new Server(httpServer, {
    cors: {
        origin: corsOrigin,
        methods: [ "GET", "POST" ]
    }
})


const ySocketIO = new YSocketIO(io)
ySocketIO.initialize()


app.get('/health', (req, res) => {
    res.status(200).json({
        message: "ok",
        success: true,
        uptime: process.uptime(),
        activeConnections: io.of("/").sockets.size
    })
})


httpServer.listen(port, () => {
    console.log(`Server is running on port ${port}`)
})