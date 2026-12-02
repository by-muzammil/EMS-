
import { Inngest } from "inngest";
import Attendance from "../Models/AttendanceModel.js";
import EMPLOYEE from "../Models/EmployeeModel.js";
import LeaveApplication from "../Models/LeaveModel.js";
import sendEmail from "../config/nodemailer.js";

export const inngest = new Inngest({
  id: "EMPLOYEE-MANAGEMENT-SYSTEM"
});

// Auto checkout reminder
const autoCheckOut = inngest.createFunction(
  {
    id: "auto-check-out",
    triggers: { event: "employee/check-out" }
  },
  async ({ event, step }) => {
    const { employeeId, attendanceId } = event.data;

    await step.sleepUntil(
      "wait for 9 hours",
      new Date(Date.now() + 9 * 60 * 60 * 1000)
    );

    let attendance = await Attendance.findById(attendanceId);

    if (!attendance || attendance.checkOut) return;

    const employee = await EMPLOYEE.findById(employeeId);

    if (!employee) return;

    await sendEmail({
      to: employee.email,
      subject: "Attendance Check-Out Reminder",
      body: `
        <div style="max-width: 600px;">
          <h2>Hi ${employee.firstName}, 👋</h2>
          <p>You checked in at ${attendance.checkIn?.toLocaleTimeString()}.</p>
          <p>Please make sure to check out in one hour.</p>
          <p>Best Regards,</p>
          <p>EMS</p>
        </div>
      `
    });

    await step.sleepUntil(
      "wait for one hour",
      new Date(Date.now() + 60 * 60 * 1000)
    );

    attendance = await Attendance.findById(attendanceId);

    if (attendance && !attendance.checkOut) {
      attendance.checkOut = new Date(
        new Date(attendance.checkIn).getTime() + 4 * 60 * 60 * 1000
      );

      attendance.workingHours = 4;
      attendance.dayType = "Half Day";
      attendance.status = "LATE";

      await attendance.save();
    }
  }
);

// Leave application reminder
const LeaveApplicationReminder = inngest.createFunction(
  {
    id: "leave-application-reminder",
    triggers: { event: "leave/pending" }
  },
  async ({ event, step }) => {
    const { leaveApplicationId } = event.data;

    await step.sleepUntil(
      "wait for 24 hours",
      new Date(Date.now() + 24 * 60 * 60 * 1000)
    );

    const leaveApplication = await LeaveApplication.findById(
      leaveApplicationId
    );

    if (!leaveApplication || leaveApplication.status !== "PENDING") return;

    const employee = await EMPLOYEE.findById(leaveApplication.employeeId);

    if (!employee) return;

    await sendEmail({
      to: process.env.ADMIN_EMAIL,
      subject: "Leave Application Reminder",
      body: `
        <div style="max-width: 600px;">
          <h2>Hello Admin,</h2>
          <p>A leave application is still pending.</p>
          <p>Employee: ${employee.firstName} ${employee.lastName}</p>
          <p>Department: ${employee.department}</p>
          <p>Leave Type: ${leaveApplication.type}</p>
          <p>Please review this application.</p>
          <p>Best Regards,</p>
          <p>EMS</p>
        </div>
      `
    });
  }
);

// Attendance reminder cron

const attendanceReminderCron = inngest.createFunction(
  {
    id: "attendance-reminder-cron",
    // 11:30 AM Pakistan time = 06:30 UTC
    triggers: { cron: "30 6 * * *" }
  },
  async ({ step }) => {

    // Get today's date range in Pakistan time
    const today = await step.run("get-today-date", () => {
      const dateParts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Karachi",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).formatToParts(new Date());

      const parts = Object.fromEntries(
        dateParts.map(({ type, value }) => [type, value])
      );

      const dateString = `${parts.year}-${parts.month}-${parts.day}`;

      const startUTC = new Date(`${dateString}T00:00:00+05:00`);
      const endUTC = new Date(startUTC.getTime() + 24 * 60 * 60 * 1000);

      return {
        startUTC: startUTC.toISOString(),
        endUTC: endUTC.toISOString()
      };
    });

    // Get all active, non-deleted employees
    const activeEmployees = await step.run(
      "get-active-employees",
      async () => {
        const employees = await EMPLOYEE.find({
          isDeleted: false,
          employmentStatus: "Active"
        }).lean();

        return employees.map((e) => ({
          _id: e._id.toString(),
          firstName: e.firstName,
          lastName: e.lastName,
          email: e.email,
          department: e.department
        }));
      }
    );

    // Get employees on approved leave today
    const onLeaveIds = await step.run(
      "get-on-leave-ids",
      async () => {
        const leaves = await LeaveApplication.find({
          status: "APPROVED",
          startDate: { $lte: new Date(today.endUTC) },
          endDate: { $gte: new Date(today.startUTC) }
        }).lean();

        return leaves.map((l) => l.employeeId.toString());
      }
    );

    // Get employees who already checked in today
    const checkedInIds = await step.run(
      "get-checked-in-ids",
      async () => {
        const attendance = await Attendance.find({
          date: {
            $gte: new Date(today.startUTC),
            $lt: new Date(today.endUTC)
          }
        }).lean();

        return attendance.map((a) => a.employeeId.toString());
      }
    );

    // Filter absent employees
    const absentEmployees = activeEmployees.filter(
      (emp) =>
        !onLeaveIds.includes(emp._id) &&
        !checkedInIds.includes(emp._id)
    );

    // Diagnostic information
    console.log("ATTENDANCE REMINDER DIAGNOSTICS:", {
      totalActive: activeEmployees.length,
      onLeave: onLeaveIds.length,
      checkedIn: checkedInIds.length,
      absent: absentEmployees.length,
      employees: absentEmployees.map((emp) => ({
        name: `${emp.firstName} ${emp.lastName}`,
        emailLoaded: !!emp.email
      }))
    });

    // Send reminder emails and capture SMTP responses
    if (absentEmployees.length > 0) {
      await step.run("send-reminder-emails", async () => {

        const results = await Promise.all(
          absentEmployees.map(async (emp) => {

            if (!emp.email) {
              throw new Error(
                `Missing email for employee ${emp.firstName} ${emp.lastName}`
              );
            }

            const response = await sendEmail({
              to: emp.email,
              subject: "Attendance Reminder - Please mark your attendance",
              body: `
                <div style="max-width: 600px; font-family: Arial, sans-serif;">
                  <h2>Hi ${emp.firstName}, 👋</h2>
                  <p>We noticed you haven't marked your attendance today.</p>
                  <p>The deadline was <strong>11:30 AM</strong>.</p>
                  <p>Please check in as soon as possible.</p>
                  <p>Department: ${emp.department}</p>
                  <p>Best Regards,</p>
                  <strong>QuickEMS</strong>
                </div>
              `
            });

            return {
              employee: `${emp.firstName} ${emp.lastName}`,
              recipient: emp.email,
              accepted: response.accepted,
              rejected: response.rejected,
              messageId: response.messageId
            };
          })
        );

        console.log("EMAIL DELIVERY RESULTS:", results);

        return {
          emailsSent: results.length,
          results
        };
      });
    }

    return {
      totalActive: activeEmployees.length,
      onLeave: onLeaveIds.length,
      checkedIn: checkedInIds.length,
      absent: absentEmployees.length,
      emailStepExecuted: absentEmployees.length > 0
    };
  }
);


export const functions = [
  autoCheckOut,
  LeaveApplicationReminder,
  attendanceReminderCron
];
