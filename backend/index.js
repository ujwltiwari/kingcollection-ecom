import express from 'express'
import mongoose from 'mongoose'
import cors from 'cors'
import dotenv from 'dotenv'

import authRoutes from './routes/authRoutes.js'
import adminRoutes from './routes/adminRoutes.js'
import productRoutes from './routes/productRoutes.js'
import orderRoutes from './routes/orderRoutes.js'
import analyticsRoutes from './routes/analyticsRoutes.js'
import stockLogRoutes from './routes/stockLogRoutes.js'

dotenv.config()

const app = express()

// ================= MIDDLEWARE =================
app.use(cors())
app.use(express.json())

// ================= ROUTES =================
app.use('/api/auth', authRoutes) // Login / Register
app.use('/api/admin', adminRoutes) // Admin routes
app.use('/api/products', productRoutes) // Products
app.use('/api/orders', orderRoutes) // Orders
app.use('/api/analytics', analyticsRoutes) // Analytics
app.use('/api/admin/stock-logs', stockLogRoutes)

// ================= TEST ROUTE =================
app.get('/', (req, res) => {
  res.send('API running 🚀')
})

// ================= DATABASE =================
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected ✅'))
  .catch((error) => console.error('MongoDB connection error ❌', error))

// ================= SERVER =================
const PORT = process.env.PORT || 5000
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})
