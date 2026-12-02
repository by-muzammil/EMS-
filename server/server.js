import sendEmail from './config/nodemailer.js';
import express from 'express'
import cors from 'cors'
import 'dotenv/config'
console.log("Current directory:", process.cwd());

console.log("SMTP USER loaded:", !!process.env.SMTP_USER);
console.log("SMTP PASS loaded:", !!process.env.SMTP_PASS);
console.log("SENDER EMAIL loaded:", !!process.env.SENDER_EMAIL);

import multer from 'multer'
import connectDb from './config/db.js';
import authRouter from './Routes/authRouter.js';
import employeeRouter from './Routes/employeeRoute.js';
import profileRouter from './Routes/profileRoutes.js';
import attendanceRouter from './Routes/attendanceRoutes.js';
import leaveRoutes from './Routes/leaveRoutes.js';
import payslipRoute from './Routes/paysliproute.js';
import dashboardRouter from './Routes/dashboardroutes.js';
import { serve } from "inngest/express";
import { inngest, functions } from "./inngest/index.js"


const app = express()

const PORT = process.env.PORT || 4000 

// middleware

app.use(cors())
app.use(express.json())
app.use(multer().none())

// route

app.get('/', (req, res)=>{
    res.send('Server is running')
})

// Temporary email testing route
app.post('/api/test-email', async (req, res) => {
    try {
        const { secret } = req.headers;

        if (!process.env.EMAIL_TEST_SECRET ||
            secret !== process.env.EMAIL_TEST_SECRET) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
        }

        await sendEmail({
            to: process.env.ADMIN_EMAIL,
            subject: "EMS - SMTP Test Email",
            body: `
                <div style="font-family: Arial, sans-serif;">
                    <h2>Congratulations!</h2>
                    <p>Your EMS email functionality is working.</p>
                    <p>Brevo SMTP connection successful.</p>
                    <strong>Employee Management System</strong>
                </div>
            `
        });

        res.status(200).json({
            success: true,
            message: "Test email sent successfully!"
        });

    } catch (error) {
        console.error("Email test failed:", error.message);

        res.status(500).json({
            success: false,
            message: "Email delivery failed",
            error: error.message
        });
    }
});

app.use('/api/auth', authRouter)
app.use('/api/employees', employeeRouter)
app.use('/api/profile', profileRouter)
app.use('/api/attendance', attendanceRouter)
app.use('/api/leave', leaveRoutes)
app.use('/api/payslips', payslipRoute)
app.use('/api/dashboard', dashboardRouter)

// Set up the "/api/inngest" (recommended) routes with the serve handler
app.use("/api/inngest", serve({ client: inngest, functions }));

await connectDb()
app.listen(PORT, ()=>console.log(`server is listening on port ${PORT}`)
)