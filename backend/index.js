const express =require('express');
const cors=require('cors');
require('dotenv').config();
const connectDB=require('./config/db');   
const organisationRoutes=require('./routes/organisationRoutes');
const userRoutes = require("./routes/userRoutes");
const app=express();

app.use(cors());
app.use(express.json());
app.use("/api/organisations", organisationRoutes);
app.use("/api/users", userRoutes);
const PORT=Number(process.env.PORT) || 3000;

app.get('/', (req, res) => {
    res.send("DevTrack Backend is running");
});

connectDB().then(()=>{
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });     
});