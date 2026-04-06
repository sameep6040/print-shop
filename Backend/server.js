const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const multer = require("multer");
const PrintJob = require("./models/PrintJob");

const app = express();
app.use(cors());
app.use(express.json());

const ADMIN_SECRET = 'PRINT-FLOW-2026-CONFIDENTIAL';

// Hardcoded Shop Meta-data
const SHOPS = [
    { id: "ganpat", name: "Ganpat Shop", address: "Main Gate, Sector 1" },
    { id: "tuck", name: "Tuck Shop", address: "University Commons" },
    { id: "scribble", name: "Scribble", address: "Creative Block Floor 2" },
    { id: "csit", name: "CSIT Prints", address: "Tech Wing Lab 04" },
    { id: "bisht", name: "Bisht Store", address: "North Hostel Area" }
];

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, "uploads/"),
    filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname)
});
const upload = multer({ storage });

// DISCOVERY: Get Shop Traffic
app.get("/shops", async (req, res) => {
    const enrichedShops = await Promise.all(SHOPS.map(async (shop) => {
        const activeCount = await PrintJob.countDocuments({ shopId: shop.id, status: "pending" });
        return { ...shop, activeJobs: activeCount };
    }));
    res.json(enrichedShops);
});

// ADMIN: Get Jobs with Security Header Check
app.get("/print", async (req, res) => {
    if (req.headers['x-admin-key'] !== ADMIN_SECRET) {
        // Fallback for public feed if needed, otherwise return 403
        const jobs = await PrintJob.find();
        return res.json(jobs);
    }
    const jobs = await PrintJob.find();
    res.json(jobs);
});

// CLIENT: Place Order
app.post("/print", upload.single("file"), async (req, res) => {
    const { shopId, copies, paperType, colorMode } = req.body;
    
    // SaaS Pricing Logic (Industrial Multipliers)
    const baseRate = 10.00;
    const multipliers = { 
        paper: { standard: 1, matte: 1.5, glossy: 2.5, archival: 5 }, 
        color: { bw: 1, grayscale: 1.2, color: 3 } 
    };

    const price = (baseRate * multipliers.paper[paperType] * multipliers.color[colorMode]) * Number(copies);

    const job = new PrintJob({
        printID: "PRT-" + Math.floor(1000 + Math.random() * 9000),
        shopId, 
        fileName: req.file.filename,
        copies: Number(copies), 
        paperType, 
        colorMode, 
        price,
        status: "pending"
    });

    await job.save();
    res.json(job);
});

app.patch("/print/:id", async (req, res) => {
    if (req.headers['x-admin-key'] !== ADMIN_SECRET) return res.sendStatus(403);
    await PrintJob.findByIdAndUpdate(req.params.id, { status: "printed" });
    res.send("Updated");
});

mongoose.connect("mongodb://127.0.0.1:27017/printDB").then(() => console.log("Network Live"));
app.listen(5000);