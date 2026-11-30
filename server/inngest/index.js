import { Inngest } from "inngest";
import Attendance from "../Models/AttendanceModel.js";
import EMPLOYEE from "../Models/EmployeeModel.js";
import LeaveApplication from "../Models/LeaveModel.js";
import sendEmail from "../config/nodemailer.js";

// Create a client to send and receive events
export const inngest = new Inngest({ id: "EMPLOYEE-MANAGEMENT-SYSTEM" });

// Auto checkout for employee

const autoCheckOut = inngest.createFunction(
  {
    id: "auto-check-out",
    triggers: { event: "employee/check-out" }
  },
  async ({ event, step }) => {
    const {employeeId, attendanceId} = event.data

    // wait for 9 hours
    await step.sleepUntil("wait for 9 hours", new Date(new Date().getTime()+ 9 * 60 *60 * 1000))

    // get attendance data

    let attendance =  await Attendance.findById(attendanceId)
    
    if(!attendance?.checkOut){
        // get emp data
        const employee = await EMPLOYEE.findById(employeeId)

        // send reminder email to emp
        await sendEmail({
          to: employee.email,
          subject: "Attendance Check-Out Reminder",
          body: `<div style="max-width: 600px;">
                  <h2>Hi ${employee.firstName}, 👋</h2>
                  <p style="font-size: 16px;">You have a check-in in ${employee.department} today:</p>
                  <p style="font-size: 18px; font-weight: bold; color: #007bff; margin: 8px 0;">${attendance?.checkIn?.toLocaleTimeString()}</p>
                  <p style="font-size: 16px;">Please make sure to check-out in one hour.</p>
                  <p style="font-size: 16px;">If you have any questions, please contact your admin.</p>
                  <br />
                  <p style="font-size: 16px;">Best Regards,</p>
                  <p style="font-size: 16px;">EMS</p>
                </div>`
        })

        // after 10 hours mark attendance as checkedout with status late

        await step.sleepUntil('wait for one hour', new Date(new Date().getTime()+ 1 * 60 *60 * 1000))
        attendance = await Attendance.findById(attendanceId)
        if(!attendance?.checkOut){
            attendance.checkOut = new Date(attendance.checkIn).getTime()+4 * 60 *60 * 1000
            attendance.workingHours = 4
            attendance.dayType =  'Half Day'
            attendance.status = 'LATE'

            await attendance.save();
        }
    }

  },
);

// sent email to admin if he doesnot take action on leave application with in 24 hrs
const LeaveApplicationReminder = inngest.createFunction(
  {
    id: "leave-application-reminder",
    triggers: { event: "leave/pending" }
  },
  async ({ event, step }) => {
    const {leaveApplicationId} = event.data

    // wait for 24 hours
    await step.sleepUntil("wait for 24 hours", new Date(new Date().getTime()+ 24 * 60 *60 * 1000))

    const leaveApplication =  await LeaveApplication.findById(leaveApplicationId)
    
    if(leaveApplication?.status === 'PENDING'){
        // get emp data
        const employee = await EMPLOYEE.findById(leaveApplication.employeeId)

        // send reminder email to admin to take action on leavestatus
        await sendEmail({
          to: process.env.ADMIN_EMAIL,
          subject: `Leave Application Reminder`,
          body: `<div style="max-width: 600px;">
                  <h2>Hi ${employee.firstName}, 👋</h2>
                  <p style="font-size: 16px;">You have a check-in in ${employee.department} today:</p>
                  <p style="font-size: 18px; font-weight: bold; color: #007bff; margin: 8px 0;">${attendance?.checkIn?.toLocaleTimeString("en-US", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit" })}</p>
                  <p style="font-size: 16px;">Please make sure to check-out in one hour.</p>
                  <p style="font-size: 16px;">If you have any questions, please contact your admin.</p>
                  <br />
                  <p style="font-size: 16px;">Best Regards,</p>
                  <p style="font-size: 16px;">EMS</p>
                </div>`
        })
    }

  },
);

// Cron: Check attendance at 11:30 AM IST (06:00 UTC) and email absent employees

const attendanceReminderCron = inngest.createFunction(
  {
    id: "attendance-reminder-cron",
    triggers: { cron: "0 0 6 * * * " }
  },
  async ({ step }) => {
    
    // get today date range
    const today = await step.run("get-today-date", ()=>{
      const startUTC = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" }) + "T00:00:00+05:00");

      const endUTC = new Date(startUTC.getTime() + 24 * 60 * 60 * 1000)
      return {startUTC: startUTC.toISOString(), endUTC: endUTC.toISOString()}
    })
      
    // Get all active non deleted employees

    const activeEmployees = await step.run("get-active-employees", async () => {
      const employees = await EMPLOYEE.find({
        isDeleted: false,
        employeementStatus: 'ACTIVE',
      }).lean()

      return employees.map((e)=>(
        {_id: e._id.toString(),
          firstName: e.firstName,
          lastName: e.lastName,
          email: e.email,
          department: e.department
        }
      ))
    })

    // get employee id on approved leave today
      const onLeaveIds = await step.run("get-on-leave-ids", async () => {
        const leaves = await LeaveApplication.find({
          status: 'APPROVED',
          startDate: {$lte: new Date(today.endUTC)},
          endDate: {$gte: new Date(today.startUTC)}
        }).lean()

        return leaves.map((l)=> l.employeeId.toString())
      }) 

      // get employee id who already checked in today 

      const checkedInIds= await step.run("get-checked-in-ids", async ()=>{
        const attendance = await Attendance.find({
          date: {$gte: new Date(today.startUTC), $lte: new Date(today.endUTC)}
        }).lean()

        return attendance.map((a)=> a.employeeId.toString())
      })
     
      // filter absent employees

      const absentEmployees = activeEmployees.filter((emp)=> !onLeaveIds.includes(emp._id) && 
      !checkedInIds.includes(emp._id))

      // send reminder emails
      if(absentEmployees.length  > 0) {
        await step.run("send-reminder-emails", async () => {
          const emailPromises = absentEmployees.map((emp)=> {
            // send email
            
            sendEmail({
              to:emp.email,
              subject: `Attendance Reminder - Please mark your attendance `,
              body: `<div style="max-width: 600px; font-family: Arial, sans-serif;">
                      <h2>Hi ${emp.firstName}, 👋</h2>
                      <p style="font-size: 16px;">We noticed you haven't marked your attendance yet today.</p>
                      <p style="font-size: 16px;">The deadline was <strong>11:30 AM</strong> and your attendance is still missing.</p>
                      <p style="font-size: 16px;">Please check in as soon as possible or contact your admin if you're facing any issues.</p>
                      <br />
                      <p style="font-size: 14px; color: #666;">Department: ${emp.department}</p>
                      <br />
                      <p style="font-size: 16px;">Best Regards,</p>
                      <p style="font-size: 16px;"><strong>QuickEMS</strong></p>
                    </div>`
            })

          })
          await Promise.all(sendEmail)
          return {emailsSent: absentEmployees.length}
        })
      }
      
      return {
        totalActive: activeEmployees.length,
        onLeave: onLeaveIds.length,
        checkedIn: checkedInIds.length,
        absent: absentEmployees.lenght
      }
  },
);


// Create an empty array where we'll export future Inngest functions
export const functions = [autoCheckOut, LeaveApplicationReminder, attendanceReminderCron];