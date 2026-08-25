const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

const connectDB = require("./config/db");
connectDB();  
  

// API route
const vendorRoutes = require('./routes/vendorRoutes');
const itemRoutes = require('./routes/itemRoutes');
const purchaseOrderRoutes = require("./routes/purchaseOrderRoutes");
const grnRoutes = require("./routes/grnRoutes");
const customerRoutes = require("./routes/customerRoutes");
const bomRoute = require("./routes/bomRoute");
const salesRoutes = require("./routes/salesRoutes");
const authRoutes = require("./routes/authRoutes");
const workOrderRoutes = require('./routes/workorderRoutes');
const s3Routes = require('./routes/s3Routes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const DefectiveRoutes = require('./routes/defective');
const ReportsRoutes = require('./routes/reports');
const adminRoutes = require("./routes/admin");
const PaymentRoutes = require("./routes/paymentRoutes");
const unitRoutes = require("./routes/unitRoutes");
const productionRoutes = require("./routes/productionRoutes");









app.use('/customer', customerRoutes);
app.use('/vendors', vendorRoutes);
app.use('/items', itemRoutes);
app.use('/po', purchaseOrderRoutes);
app.use('/grn', grnRoutes);
app.use('/bom', bomRoute);
app.use('/sales', salesRoutes);
app.use('/auth', authRoutes);
app.use('/workorder', workOrderRoutes);
app.use('/s3', s3Routes);
app.use('/inventory', inventoryRoutes);
app.use('/defective', DefectiveRoutes);
app.use('/reports', ReportsRoutes);
app.use("/admin", adminRoutes);
app.use("/payments", PaymentRoutes);
app.use("/units", unitRoutes);
app.use("/production", productionRoutes);






// Basic Route
app.get('/', (req, res) => {
  res.send('Hello World from Techorses Inventory Backendd !');
});

// Server
const PORT = process.env.PORT || 3500;
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
